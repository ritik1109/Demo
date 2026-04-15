// assets/config.js
// ─────────────────────────────────────────────────────────────────
//  Change API_BASE to your deployed backend URL before going live
//  Local dev  →  http://localhost:5000
//  Production →  https://your-backend.onrender.com   (or Railway etc.)
// ─────────────────────────────────────────────────────────────────
const CONFIG = {
  API_BASE: 'http://localhost:5000',   // ← change this after deploying backend

  ADMIN_SECRET_KEY: 'fixit2024',       // must match backend .env ADMIN_SECRET_KEY
  OTP_EXPIRY: 120,                     // seconds (must match backend)

  PROVIDER: {
    name  : 'Ramesh Kumar',
    number: '+91 98765 43210',
    area  : 'Authorized Service Partner'
  }
};
