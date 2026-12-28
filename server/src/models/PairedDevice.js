const mongoose = require('mongoose');

const pairedDeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true, index: true },
    deviceName: { type: String, default: 'Mobile' },
    tokenHash: { type: String, default: null },
    lastSeen: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

module.exports = mongoose.model('PairedDevice', pairedDeviceSchema);
