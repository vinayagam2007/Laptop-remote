require('dotenv').config();
const express = require('express');
const os = require('os');
const { connectDb } = require('./db');
const PairedDevice = require('./models/PairedDevice');
const { parseCommand } = require('./commands');
const { createDeviceToken, hashToken, authenticateDevice } = require('./auth');
const { router: apiRouter } = require('./apiRouter');

const PORT = Number(process.env.PORT) || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/laptop_voice_control';
const SERVER_NAME = os.hostname();
const SERVICE_ID = 'laptop-voice-control';
const STARTED_AT = Date.now();

const app = express();
app.use(express.json({ limit: '4kb' }));
app.use('/api', apiRouter);

// Used by the phone to auto-discover this laptop on the same network.
app.get('/discover', (_req, res) => {
  res.json({ service: SERVICE_ID, name: SERVER_NAME, port: PORT });
});

// Connection health check for the phone's Connected / Disconnected status.
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: SERVICE_ID,
    name: SERVER_NAME,
    port: PORT,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    time: new Date().toISOString(),
  });
});

// Register the phone in MongoDB and issue a device token (never a PIN).
app.post('/pair', async (req, res) => {
  const { deviceId, deviceName } = req.body || {};
  if (typeof deviceId !== 'string' || deviceId.length < 4 || deviceId.length > 100) {
    return res.status(400).json({ ok: false, error: 'Invalid deviceId' });
  }

  const token = createDeviceToken();
  await PairedDevice.findOneAndUpdate(
    { deviceId },
    {
      $set: {
        deviceName: String(deviceName || 'Mobile').slice(0, 100),
        tokenHash: hashToken(token),
        lastSeen: new Date(),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  res.json({ ok: true, deviceId, token, serverName: SERVER_NAME });
});

// Legacy-compatible endpoint (kept intact). New pairings require X-Device-Token.
app.post('/command', authenticateDevice, (req, res) => {
  const { command, deviceId } = req.body || {};
  if (typeof command !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing command' });
  }

  const parsed = parseCommand(command, deviceId);
  if (!parsed) {
    return res.status(400).json({ ok: false, error: 'Command not supported' });
  }

  parsed.run();
  const message = typeof parsed.message === 'function' ? parsed.message() : parsed.message;
  res.json({
    ok: true,
    action: parsed.action,
    message,
    messageTa: parsed.messageTa || '',
    intent: parsed.intent,
    requiresConfirmation: Boolean(parsed.requiresConfirmation),
    ...(parsed.actionId ? { actionId: parsed.actionId } : {}),
  });
});

let httpServer = null;

async function start() {
  await connectDb(MONGO_URI);
  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`${SERVICE_ID} listening on 0.0.0.0:${PORT} (${SERVER_NAME})`);
  });
  return httpServer;
}

async function stop() {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
    httpServer = null;
  }
}

if (require.main === module) start();

module.exports = { app, start, stop, PORT, SERVER_NAME, SERVICE_ID };
