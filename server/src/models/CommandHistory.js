const mongoose = require('mongoose');

// No tokens, API keys, or secrets are ever stored in command history.
const commandHistorySchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, index: true },
    transcript: { type: String, default: '' },
    intent: { type: String, required: true },
    source: { type: String, default: 'local' },
    language: { type: String, default: 'auto' },
    ok: { type: Boolean, default: true },
    requiresConfirmation: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('CommandHistory', commandHistorySchema);
