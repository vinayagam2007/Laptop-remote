require('dotenv').config();
const { ALLOWED_INTENTS, CONFIRMATION_INTENTS, matchLocalIntent } = require('./intentSchema');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const TIMEOUT_MS = 6000;

let clientPromise = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!clientPromise) {
    clientPromise = import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey }));
  }
  return clientPromise;
}

function buildPrompt(text, language) {
  return [
    'You are an intent classifier for a Windows voice assistant. The user spoke on a phone in Tamil, English, or Tanglish (Tamil words written in Latin letters).',
    'Choose exactly ONE intent from this strict allowlist:',
    ALLOWED_INTENTS.join(', ') + ', UNKNOWN',
    'Tanglish examples: "Chrome open pannu" -> OPEN_CHROME; "YouTube open pannu" -> OPEN_YOUTUBE; "Volume increase pannu" -> VOLUME_UP; "Laptop lock pannu" -> LOCK_LAPTOP; "Screenshot edu" -> TAKE_SCREENSHOT; "ஒலி அதிகரி" -> VOLUME_UP.',
    'Never output shell commands, file paths, URLs, or actions outside the allowlist. If the request is unrelated or destructive (close/delete/uninstall), return UNKNOWN.',
    `Recognized language: ${language || 'auto'}. Transcript: ${JSON.stringify(String(text).slice(0, 300))}`,
    'Return JSON only: {"intent": "...", "confidence": 0.0, "requiresConfirmation": false}',
  ].join('\n');
}

function validateGeminiResult(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!ALLOWED_INTENTS.includes(raw.intent)) return null;
  const confidence = Number(raw.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) return null;
  return {
    intent: raw.intent,
    // Confirmation is enforced by our server schema, never trusted from AI.
    requiresConfirmation: CONFIRMATION_INTENTS.includes(raw.intent),
    confidence,
    source: 'gemini',
  };
}

async function classifyWithGemini(text, language) {
  const client = await getClient();
  if (!client) return null;
  const response = await Promise.race([
    client.models.generateContent({
      model: MODEL,
      contents: buildPrompt(text, language),
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            intent: { type: 'STRING', enum: [...ALLOWED_INTENTS, 'UNKNOWN'] },
            confidence: { type: 'NUMBER' },
            requiresConfirmation: { type: 'BOOLEAN' },
          },
          required: ['intent', 'confidence', 'requiresConfirmation'],
        },
      },
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timeout')), TIMEOUT_MS)),
  ]);
  let parsed = response;
  if (typeof response?.text === 'string') {
    const cleaned = response.text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    parsed = JSON.parse(cleaned);
  } else if (typeof response === 'string') {
    parsed = JSON.parse(response);
  }
  return validateGeminiResult(parsed);
}

async function resolveIntent(text, language = 'auto') {
  let gemini = null;
  let reason = null;
  try {
    gemini = await classifyWithGemini(text, language);
    if (!gemini) reason = 'gemini-invalid-or-disabled';
  } catch (err) {
    reason = `gemini-unavailable: ${err.message}`;
  }
  if (gemini && gemini.confidence >= 0.6) return gemini;

  const local = matchLocalIntent(text);
  return {
    ...local,
    source: 'local',
    ...(reason ? { fallbackReason: reason } : {}),
  };
}

module.exports = { resolveIntent, classifyWithGemini, validateGeminiResult };
