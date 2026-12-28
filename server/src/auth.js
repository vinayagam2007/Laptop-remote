const crypto = require('crypto');
const PairedDevice = require('./models/PairedDevice');

function createDeviceToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function tokenMatches(device, provided) {
  if (typeof provided !== 'string' || provided.length < 16 || provided.length > 128) return false;
  const shared = process.env.DEVICE_TOKEN;
  if (shared && safeEqualHex(hashToken(shared), hashToken(provided))) return true;
  if (!device.tokenHash) return false;
  return safeEqualHex(hashToken(provided), device.tokenHash);
}

// Every /api/* route uses this. Legacy /command stays compatible with older
// deviceId-only pairings, but newly paired devices must send X-Device-Token.
async function authenticateDevice(req, res, next) {
  try {
    const { deviceId: bodyDeviceId } = req.body || {};
    const deviceId = bodyDeviceId || req.get('x-device-id');
    if (typeof deviceId !== 'string' || deviceId.length < 4 || deviceId.length > 100) {
      return res.status(400).json({ ok: false, error: 'Invalid deviceId' });
    }
    const device = await PairedDevice.findOne({ deviceId });
    if (!device) {
      return res.status(401).json({ ok: false, error: 'Device is not paired' });
    }
    const provided = req.get('x-device-token') || (req.body && req.body.token);
    const strict = req.originalUrl.startsWith('/api/') || Boolean(device.tokenHash);
    if (strict && !tokenMatches(device, provided)) {
      return res.status(401).json({ ok: false, error: 'Invalid or missing device token' });
    }
    req.device = device;
    await PairedDevice.updateOne({ _id: device._id }, { $set: { lastSeen: new Date() } });
    return next();
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Authentication failed' });
  }
}

module.exports = { createDeviceToken, hashToken, tokenMatches, authenticateDevice };
