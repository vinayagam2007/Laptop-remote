const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDb } = require('../src/db');
const { start, stop, PORT } = require('../src/index');

test.after(async () => {
  await stop();
  await mongoose.disconnect();
});

const BASE = `http://127.0.0.1:${PORT}`;
let started = false;

async function ensureServer() {
  if (!started) {
    await connectDb(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/laptop_voice_control');
    await start();
    started = true;
  }
}

async function post(path, body, token) {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Device-Token': token } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('API auth, health, safe commands and confirmation workflow', async (t) => {
  await ensureServer();
  const deviceId = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const health = await fetch(`${BASE}/health`).then((r) => r.json());
  assert.equal(health.ok, true);

  const pair = await post('/pair', { deviceId, deviceName: 'TestPhone' });
  assert.equal(pair.status, 200);
  assert.equal(pair.data.token.length, 64);

  const unauth = await post('/api/command', { deviceId, command: 'Check battery' });
  assert.equal(unauth.status, 401);

  const unknown = await post('/api/command', { deviceId, command: 'tell me a joke' }, pair.data.token);
  assert.equal(unknown.status, 400);
  assert.equal(unknown.data.intent, 'UNKNOWN');

  const time = await post('/api/command', { deviceId, command: 'what time is it' }, pair.data.token);
  assert.equal(time.status, 200);
  assert.equal(time.data.intent, 'WHAT_TIME');
  assert.equal(time.data.source, 'local');

  const shutdown = await post('/api/command', { deviceId, command: 'Shutdown laptop' }, pair.data.token);
  assert.equal(shutdown.status, 200);
  assert.equal(shutdown.data.intent, 'SHUTDOWN_LAPTOP');
  assert.equal(shutdown.data.requiresConfirmation, true);
  assert.equal(shutdown.data.actionId.length, 32);
  assert.match(shutdown.data.message, /Are you sure/);

  // Cancel -> no shutdown; single-use actionId cannot be reused.
  const cancel = await post('/api/confirm-action', { deviceId, actionId: shutdown.data.actionId, confirm: false }, pair.data.token);
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.confirmed, false);
  const reuse = await post('/api/confirm-action', { deviceId, actionId: shutdown.data.actionId, confirm: true }, pair.data.token);
  assert.equal(reuse.status, 400);

  const status = await fetch(`${BASE}/api/status`, { headers: { 'x-device-id': deviceId, 'X-Device-Token': pair.data.token } }).then((r) => r.json());
  assert.equal(status.ok, true);
  assert.ok(status.data.computer);

  const history = await fetch(`${BASE}/api/history`, { headers: { 'x-device-id': deviceId, 'X-Device-Token': pair.data.token } }).then((r) => r.json());
  assert.equal(history.ok, true);
  assert.ok(history.items.length >= 2);
  assert.equal(JSON.stringify(history).includes(pair.data.token), false);

  const legacy = await post('/command', { deviceId, command: 'Open Chrome' }, pair.data.token);
  assert.equal(legacy.status, 200);
  assert.equal(legacy.data.action, 'open_chrome');

  t.diagnostic('All API checks passed');
});
