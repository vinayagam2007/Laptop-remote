const crypto = require('crypto');
const { CONFIRMATION_INTENTS } = require('./ai/intentSchema');

const pending = new Map();
const TTL_MS = 60 * 1000;

function prune() {
  const now = Date.now();
  for (const [id, item] of pending.entries()) {
    if (item.expiresAt < now) pending.delete(id);
  }
}

function createPendingAction(deviceId, intent) {
  if (!CONFIRMATION_INTENTS.includes(intent)) return null;
  prune();
  const actionId = crypto.randomBytes(16).toString('hex');
  pending.set(actionId, { deviceId, intent, expiresAt: Date.now() + TTL_MS });
  return actionId;
}

function takePendingAction(deviceId, actionId) {
  prune();
  const item = pending.get(actionId);
  if (!item || item.deviceId !== deviceId) return null;
  pending.delete(actionId); // Single-use confirmation.
  return item.intent;
}

module.exports = { createPendingAction, takePendingAction };
