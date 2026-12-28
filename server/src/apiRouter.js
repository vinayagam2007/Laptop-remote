const express = require('express');
const { authenticateDevice } = require('./auth');
const { resolveIntent } = require('./ai/geminiService');
const { INTENT_LIST } = require('./ai/intentSchema');
const { executeIntent } = require('./actions/windowsActions');
const { createPendingAction, takePendingAction } = require('./confirmations');
const CommandHistory = require('./models/CommandHistory');

const router = express.Router();
router.use(authenticateDevice);

function recordHistory(device, entry) {
  CommandHistory.create({ deviceId: device.deviceId, ...entry }).catch((err) =>
    console.error('History save failed:', err.message)
  );
}

function confirmationPrompt(intent) {
  return intent === 'SHUTDOWN_LAPTOP'
    ? { message: 'Are you sure you want to shut down your laptop?', messageTa: 'உங்கள் லேப்டாப்பை அணைக்க விரும்புகிறீர்களா?' }
    : { message: 'Are you sure you want to restart your laptop?', messageTa: 'உங்கள் லேப்டாப்பை மறுதொடக்கம் செய்ய விரும்புகிறீர்களா?' };
}

router.post('/command', (req, res) => {
  const { command, language } = req.body || {};
  if (typeof command !== 'string' || !command.trim() || command.length > 300) {
    return res.status(400).json({ ok: false, error: 'Invalid command text' });
  }

  const lang = ['auto', 'en', 'ta'].includes(language) ? language : 'auto';
  return resolveIntent(command, lang).then((match) => {
    const base = {
      intent: match.intent,
      source: match.source,
      confidence: match.confidence,
      language: lang,
      recognized: command.trim(),
    };
    if (match.intent === 'UNKNOWN') {
      recordHistory(req.device, { ...base, ok: false });
      return res.status(400).json({
        ok: false,
        error: 'Command not supported',
        ...base,
        message: 'Sorry, I cannot do that yet',
        messageTa: 'அதை இன்னும் செய்ய முடியாது',
      });
    }

    if (match.requiresConfirmation) {
      const actionId = createPendingAction(req.device.deviceId, match.intent);
      recordHistory(req.device, { ...base, requiresConfirmation: true });
      return res.json({
        ok: true,
        ...base,
        action: match.intent.toLowerCase(),
        requiresConfirmation: true,
        actionId,
        ...confirmationPrompt(match.intent),
      });
    }

    try {
      const result = executeIntent(match.intent);
      recordHistory(req.device, { ...base, ok: result.ok });
      return res.json({
        ok: result.ok,
        ...base,
        action: match.intent.toLowerCase(),
        requiresConfirmation: false,
        message: result.message,
        messageTa: result.messageTa,
        ...(result.data ? { data: result.data } : {}),
      });
    } catch (err) {
      recordHistory(req.device, { ...base, ok: false });
      return res.status(500).json({ ok: false, error: 'Action failed', ...base, message: err.message });
    }
  });
});

router.post('/confirm-action', (req, res) => {
  const { actionId, confirm } = req.body || {};
  if (typeof actionId !== 'string' || typeof confirm !== 'boolean') {
    return res.status(400).json({ ok: false, error: 'Invalid confirmation request' });
  }
  const intent = takePendingAction(req.device.deviceId, actionId);
  if (!intent) {
    return res.status(400).json({ ok: false, error: 'Confirmation expired or already used' });
  }
  if (!confirm) {
    return res.json({
      ok: true,
      confirmed: false,
      intent,
      message: 'Action cancelled',
      messageTa: 'செயல் ரத்து செய்யப்பட்டது',
    });
  }
  try {
    const result = executeIntent(intent);
    recordHistory(req.device, { transcript: `[confirmed] ${intent}`, intent, source: 'confirmation', ok: result.ok });
    return res.json({
      ok: result.ok,
      confirmed: true,
      intent,
      message: result.message,
      messageTa: result.messageTa,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Action failed', message: err.message });
  }
});

function readStatus(req, res) {
  try {
    const result = executeIntent('CHECK_LAPTOP_STATUS');
    return res.json({ ok: result.ok, message: result.message, messageTa: result.messageTa, data: result.data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}

function readBattery(req, res) {
  try {
    const result = executeIntent('CHECK_BATTERY');
    return res.json({ ok: result.ok, message: result.message, messageTa: result.messageTa, data: result.data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}

router.get('/status', readStatus);
router.post('/status', readStatus);
router.get('/battery', readBattery);
router.post('/battery', readBattery);

router.get('/history', async (req, res) => {
  try {
    const items = await CommandHistory.find({ deviceId: req.device.deviceId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ ok: true, items });
  } catch {
    res.status(500).json({ ok: false, error: 'Could not load history' });
  }
});

module.exports = { router, INTENT_LIST };
