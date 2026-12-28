const test = require('node:test');
const assert = require('node:assert/strict');
const { validateGeminiResult, resolveIntent } = require('../src/ai/geminiService');

test('Gemini output must be in the strict allowlist', () => {
  assert.equal(validateGeminiResult({ intent: 'OPEN_CHROME', confidence: 0.98, requiresConfirmation: false }).intent, 'OPEN_CHROME');
  assert.equal(validateGeminiResult({ intent: 'RUN_SHELL', confidence: 0.99, requiresConfirmation: false }), null);
  assert.equal(validateGeminiResult({ intent: 'shutdown /s /t 0', confidence: 1, requiresConfirmation: false }), null);
  assert.equal(validateGeminiResult({ intent: 'OPEN_CHROME', confidence: 2, requiresConfirmation: false }), null);
  assert.equal(validateGeminiResult(null), null);
});

test('confirmation is enforced by server schema, never by AI', () => {
  const result = validateGeminiResult({ intent: 'SHUTDOWN_LAPTOP', confidence: 0.99, requiresConfirmation: false });
  assert.equal(result.requiresConfirmation, true);
  const restart = validateGeminiResult({ intent: 'RESTART_LAPTOP', confidence: 0.9, requiresConfirmation: false });
  assert.equal(restart.requiresConfirmation, true);
});

test('resolveIntent falls back to local matching when Gemini is unavailable', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await resolveIntent('Screenshot edu', 'auto');
    assert.equal(result.intent, 'TAKE_SCREENSHOT');
    assert.equal(result.source, 'local');
    const unknown = await resolveIntent('tell me a joke', 'auto');
    assert.equal(unknown.intent, 'UNKNOWN');
  } finally {
    if (previous) process.env.GEMINI_API_KEY = previous;
  }
});
