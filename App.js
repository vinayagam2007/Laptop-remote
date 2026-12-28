import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import NetInfo from '@react-native-community/netinfo';
import { checkServer, discoverLaptop } from './src/discovery';
import {
  checkHealth,
  confirmPendingAction,
  pairWithServer,
  sendVoiceCommand,
} from './src/api';
import {
  getDeviceId,
  getLanguagePreference,
  getSavedServer,
  saveLanguagePreference,
  saveServer,
} from './src/storage';
import { getLanguage, getRecognitionOptions, LANGUAGES } from './src/speechConfig';
import { addHistoryEntry, loadHistory } from './src/historyStore';
import { UI_TEXT, localize } from './src/i18n';
import { QUICK_COMMANDS } from './src/constants';
import ConfirmDialog from './src/components/ConfirmDialog';
import HistoryScreen from './src/screens/HistoryScreen';

function speak(text, languageId) {
  try {
    Speech.stop();
    if (text) Speech.speak(text, { language: getLanguage(languageId).ttsLang, rate: 1 });
  } catch {
    // On-screen feedback remains even if the device lacks a TTS voice.
  }
}

export default function App() {
  const [status, setStatus] = useState(UI_TEXT.searching);
  const [connected, setConnected] = useState(false);
  const [message, setMessage] = useState('Press and hold the microphone to speak');
  const [recognized, setRecognized] = useState('');
  const [interpretation, setInterpretation] = useState(null);
  const [actionResult, setActionResult] = useState('');
  const [listening, setListening] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const serverRef = useRef(null);
  const languageRef = useRef('auto');
  const listeningRef = useRef(false);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const pulse = useRef(new Animated.Value(0)).current;

  const reply = useCallback((text, lang) => {
    const localized = localize(text, lang || languageRef.current);
    setMessage(localized);
    speak(localized, lang || languageRef.current);
    return localized;
  }, []);

  useEffect(() => {
    (async () => {
      const savedLang = await getLanguagePreference();
      languageRef.current = savedLang;
      setLanguage(savedLang);
      setHistoryCount((await loadHistory()).length);
    })();
  }, []);

  useEffect(() => {
    if (!listening) {
      pulse.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [listening, pulse]);

  const connect = useCallback(async () => {
    setStatus(UI_TEXT.searching);
    setConnected(false);
    try {
      const net = await NetInfo.fetch();
      if (net.isConnected === false) {
        setStatus(UI_TEXT.noWifi);
        return;
      }
      const deviceId = await getDeviceId();
      const saved = await getSavedServer();
      let found = null;
      if (saved) {
        try {
          await checkHealth(saved);
          found = await checkServer(saved.host, saved.port);
        } catch {
          found = await discoverLaptop();
        }
      } else {
        found = await discoverLaptop();
      }
      if (!found) {
        serverRef.current = null;
        setStatus(UI_TEXT.notFound);
        return;
      }
      await pairWithServer({
        host: found.host,
        port: found.port,
        deviceId,
        deviceName: Platform.OS,
      });
      const server = { host: found.host, port: found.port, deviceId };
      await saveServer(server);
      serverRef.current = server;
      setConnected(true);
      setStatus(`${UI_TEXT.connected} · ${found.host}`);
      setMessage('Ready · press and hold the microphone');
    } catch (err) {
      setStatus(err.message || 'Connection failed');
    }
  }, []);

  useEffect(() => {
    connect();
    const netSub = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) {
        setConnected(false);
        setStatus(UI_TEXT.noWifi);
      }
    });
    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && serverRef.current) {
        checkHealth(serverRef.current)
          .then(() => setConnected(true))
          .catch(() => setConnected(false));
      }
    });
    const healthTimer = setInterval(() => {
      const server = serverRef.current;
      if (!server) return;
      checkHealth(server)
        .then(() => {
          if (mountedRef.current) {
            setConnected(true);
            setStatus(`${UI_TEXT.connected} · ${server.host}`);
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setConnected(false);
            setStatus(`${UI_TEXT.disconnected} · tap Reconnect`);
          }
        });
    }, 8000);

    return () => {
      mountedRef.current = false;
      clearInterval(healthTimer);
      netSub();
      appSub.remove();
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Ignore if not running.
      }
      Speech.stop();
    };
  }, [connect]);

  const selectLanguage = async (id) => {
    languageRef.current = id;
    setLanguage(id);
    await saveLanguagePreference(id);
  };

  const handleCommand = useCallback(async (text, langOverride) => {
    if (busyRef.current || !text) return;
    const lang = langOverride || languageRef.current;
    const server = serverRef.current;
    if (!server) {
      reply(UI_TEXT.disconnected, lang);
      return;
    }
    busyRef.current = true;
    setRecognized(text);
    setActionResult('');
    try {
      const result = await sendVoiceCommand({ ...server, text, language: lang });
      setInterpretation({
        intent: result.intent || 'UNKNOWN',
        confidence: result.confidence,
        source: result.source || 'local',
      });
      if (result.requiresConfirmation && result.actionId) {
        const prompt = (lang === 'ta' && result.messageTa) || result.message;
        setConfirmState({
          actionId: result.actionId,
          intent: result.intent,
          message: result.message,
          messageTa: result.messageTa,
        });
        setMessage(prompt);
        speak(prompt, lang);
        addHistoryEntry({
          recognized: text,
          intent: result.intent,
          result: prompt,
          ok: true,
          language: lang,
          source: result.source,
        }).then(() => setHistoryCount((n) => n + 1));
        return;
      }
      const feedback = (lang === 'ta' && result.messageTa) || result.message || 'Command sent';
      setActionResult(feedback);
      reply(feedback, lang);
      addHistoryEntry({
        recognized: text,
        intent: result.intent || 'UNKNOWN',
        result: feedback,
        ok: result.ok !== false,
        language: lang,
        source: result.source,
      }).then(() => setHistoryCount((n) => n + 1));
    } catch (err) {
      const feedback = localize(
        err.message === 'Command not supported' ? 'Sorry, I cannot do that yet' : (err.message || 'Command failed'),
        lang
      );
      setInterpretation(null);
      setActionResult(feedback);
      reply(feedback, lang);
      addHistoryEntry({
        recognized: text,
        intent: 'UNKNOWN',
        result: feedback,
        ok: false,
        language: lang,
        source: 'error',
      }).then(() => setHistoryCount((n) => n + 1));
    } finally {
      busyRef.current = false;
    }
  }, [reply]);

  const startListening = useCallback(async () => {
    if (listeningRef.current || busyRef.current || confirmState) return;
    if (!serverRef.current) {
      reply(UI_TEXT.disconnected);
      return;
    }
    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permission.granted) {
      reply(localize('Microphone permission denied', languageRef.current));
      return;
    }
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      reply('Speech recognition not available on this phone');
      return;
    }
    setRecognized('');
    setInterpretation(null);
    setActionResult('');
    setMessage(UI_TEXT.listening);
    try {
      ExpoSpeechRecognitionModule.start(getRecognitionOptions(languageRef.current));
    } catch (err) {
      setMessage(`Microphone error: ${err.message || err}`);
    }
  }, [confirmState, reply]);

  const stopListening = useCallback(() => {
    if (!listeningRef.current) return;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Ignore.
      }
    }
  }, []);

  useSpeechRecognitionEvent('start', () => {
    listeningRef.current = true;
    setListening(true);
  });

  useSpeechRecognitionEvent('end', () => {
    listeningRef.current = false;
    setListening(false);
  });

  useSpeechRecognitionEvent('error', (event) => {
    listeningRef.current = false;
    setListening(false);
    const errors = {
      'no-speech': 'No speech heard — try again',
      'not-allowed': 'Microphone permission denied',
      'service-not-allowed': 'Speech service blocked',
      network: 'Speech service network error',
      aborted: '',
    };
    const text = errors[event.error] || `Voice error: ${event.error}`;
    if (text) reply(text);
  });

  useSpeechRecognitionEvent('result', async (event) => {
    const transcript = event.results?.[0]?.transcript?.trim();
    if (!transcript) return;
    setRecognized(transcript);
    if (event.isFinal) handleCommand(transcript, languageRef.current);
  });

  const resolveConfirmation = async (confirm) => {
    if (!confirmState || confirmBusy) return;
    setConfirmBusy(true);
    const lang = languageRef.current;
    try {
      const server = serverRef.current;
      const result = await confirmPendingAction({
        ...server,
        actionId: confirmState.actionId,
        confirm,
      });
      const feedback = (lang === 'ta' && result.messageTa) || result.message || 'Done';
      setActionResult(feedback);
      reply(feedback, lang);
      addHistoryEntry({
        recognized: confirm ? `[confirmed] ${confirmState.intent}` : `[cancelled] ${confirmState.intent}`,
        intent: confirmState.intent,
        result: feedback,
        ok: true,
        language: lang,
        source: 'confirmation',
      }).then(() => setHistoryCount((n) => n + 1));
      setConfirmState(null);
    } catch (err) {
      reply(err.message || 'Confirmation failed', lang);
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  if (historyOpen) {
    return <HistoryScreen onBack={() => setHistoryOpen(false)} />;
  }

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Text style={styles.title}>{UI_TEXT.title}</Text>
      <View style={styles.connectionRow}>
        <View style={[styles.dot, connected ? styles.dotOn : styles.dotOff]} />
        <Text style={styles.status}>{status}</Text>
      </View>

      <View style={styles.topActions}>
        <Pressable onPress={connect} style={styles.smallBtn}>
          <Text style={styles.smallText}>↻ {UI_TEXT.reconnect}</Text>
        </Pressable>
        <Pressable onPress={() => setHistoryOpen(true)} style={styles.smallBtn}>
          <Text style={styles.smallText}>🕘 {UI_TEXT.history} ({historyCount})</Text>
        </Pressable>
      </View>

      <View style={styles.langRow}>
        {LANGUAGES.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => selectLanguage(item.id)}
            style={[styles.langChip, language === item.id && styles.langChipActive]}
          >
            <Text style={[styles.langText, language === item.id && styles.langTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={styles.micWrap}
        onPressIn={startListening}
        onPressOut={stopListening}
        accessibilityLabel="Press and hold to speak"
      >
        <Animated.View style={[styles.micRing, listening && styles.micRingActive, { transform: [{ scale }] }]} />
        <View style={[styles.mic, listening && styles.micActive]}>
          <Text style={styles.micText}>🎙</Text>
        </View>
      </Pressable>
      <Text style={styles.mode}>{listening ? UI_TEXT.listening : UI_TEXT.holdMic}</Text>

      <View style={styles.cards}>
        {recognized ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>{UI_TEXT.recognized}</Text>
            <Text style={styles.cardValue}>“{recognized}”</Text>
          </View>
        ) : null}
        {interpretation ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>{UI_TEXT.interpretation}</Text>
            <Text style={styles.cardValue}>
              {interpretation.intent} · {Math.round((interpretation.confidence || 0) * 100)}% · {interpretation.source}
            </Text>
          </View>
        ) : null}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>{UI_TEXT.result}</Text>
          <Text style={styles.cardValue}>{message}</Text>
          {actionResult && actionResult !== message ? <Text style={styles.subValue}>{actionResult}</Text> : null}
        </View>
      </View>

      <Text style={styles.quickTitle}>{UI_TEXT.quick}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
        {QUICK_COMMANDS.map((item) => (
          <Pressable
            key={item.text}
            style={styles.quickChip}
            onPress={() => handleCommand(item.text, languageRef.current)}
          >
            <Text style={styles.quickText}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(confirmState)}
        intent={confirmState?.intent}
        message={confirmState?.message}
        messageTa={confirmState?.messageTa}
        language={language}
        busy={confirmBusy}
        onConfirm={() => resolveConfirmation(true)}
        onCancel={() => resolveConfirmation(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0f17',
    alignItems: 'center',
    paddingTop: 44,
    paddingBottom: 20,
    paddingHorizontal: 16,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#f5f7fa' },
  connectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 8 },
  dotOn: { backgroundColor: '#22c55e' },
  dotOff: { backgroundColor: '#ef4444' },
  status: { fontSize: 12, color: '#9ca3af' },
  topActions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#151d2b' },
  smallText: { color: '#93c5fd', fontSize: 12 },
  langRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  langChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: '#151d2b' },
  langChipActive: { backgroundColor: '#2563eb' },
  langText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  langTextActive: { color: '#fff' },
  micWrap: { marginTop: 26, width: 152, height: 152, alignItems: 'center', justifyContent: 'center' },
  micRing: { position: 'absolute', width: 144, height: 144, borderRadius: 72, borderWidth: 2, borderColor: '#1e3a8a' },
  micRingActive: { borderColor: '#60a5fa' },
  mic: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micActive: { backgroundColor: '#1d4ed8' },
  micText: { fontSize: 40, color: '#fff' },
  mode: { marginTop: 10, fontSize: 12, fontWeight: '600', color: '#60a5fa' },
  cards: { width: '100%', marginTop: 14, gap: 8 },
  card: {
    backgroundColor: '#131b29',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#223049',
  },
  cardLabel: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.8 },
  cardValue: { fontSize: 14, color: '#f1f5f9', marginTop: 3 },
  subValue: { fontSize: 12, color: '#93c5fd', marginTop: 2 },
  quickTitle: { alignSelf: 'flex-start', marginTop: 16, fontSize: 11, color: '#64748b', fontWeight: '600' },
  quickRow: { width: '100%', gap: 8, marginTop: 8, paddingBottom: 8 },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#151d2b',
    borderWidth: 1,
    borderColor: '#223049',
  },
  quickText: { color: '#e2e8f0', fontSize: 12 },
});
