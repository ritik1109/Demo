const mongoose = require('mongoose');

const OTPSchema = new mongoose.Schema({
  mobile  : { type: String, required: true },
  otp     : { type: String, required: true },
  expiresAt: { type: Date,  required: true }
}, {
  timestamps: true
});

// Auto-delete expired OTP documents from MongoDB
OTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('OTP', OTPSchema);
