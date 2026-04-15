// server.js
require('dotenv').config();
const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');

const bookingRoutes = require('./routes/bookings');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── CORS ─────────────────────────────────────────────────────────
app.use(cors({
  origin: [
    process.env.FRONTEND_URL,
    'http://localhost:3000',
    'http://127.0.0.1:5500'   // VS Code Live Server
  ],
  methods: ['GET', 'POST', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ── Body parser ───────────────────────────────────────────────────
app.use(express.json());

// ── Rate limiting (protect OTP endpoint) ─────────────────────────
const otpLimiter = rateLimit({
  windowMs : 10 * 60 * 1000,  // 10 minutes
  max      : 5,                // max 5 OTP requests per IP per 10 min
  message  : { success: false, message: 'Too many OTP requests. Please wait 10 minutes.' }
});
app.use('/api/otp/send', otpLimiter);

// ── Routes ────────────────────────────────────────────────────────
app.use('/api', bookingRoutes);

// ── Health check ─────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: 'FixIt API is running ✅', version: '1.0.0' });
});

// ── 404 handler ──────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ── Global error handler ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// ── MongoDB connection ────────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });
