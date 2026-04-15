// routes/bookings.js
const express   = require('express');
const router    = express.Router();
const Booking   = require('../models/Booking');
const OTPModel  = require('../models/OTP');
const adminAuth = require('../middleware/adminAuth');

// ── Helper: send SMS via Fast2SMS ─────────────────────────────────
async function sendSMS(mobile, otp) {
  if (process.env.SMS_ENABLED !== 'true') {
    console.log(`[DEMO OTP] Mobile: ${mobile}  OTP: ${otp}`);
    return;
  }
  const message = `Your FixIt Services OTP is ${otp}. Valid for 2 minutes. Do not share.`;
  const url = `https://www.fast2sms.com/dev/bulkV2?authorization=${process.env.FAST2SMS_API_KEY}&route=q&message=${encodeURIComponent(message)}&language=english&flash=0&numbers=${mobile}`;
  const res  = await fetch(url);
  const data = await res.json();
  if (!data.return) throw new Error(data.message || 'SMS send failed');
}

// ══════════════════════════════════════════════
//  OTP ROUTES
// ══════════════════════════════════════════════

// POST /api/otp/send
// Body: { mobile: "9876543210" }
router.post('/otp/send', async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!/^\d{10}$/.test(mobile))
      return res.status(400).json({ success: false, message: 'Invalid mobile number' });

    const otp       = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000); // 2 minutes

    // Upsert: replace any existing OTP for this mobile
    await OTPModel.findOneAndUpdate(
      { mobile },
      { otp, expiresAt },
      { upsert: true, new: true }
    );

    await sendSMS(mobile, otp);

    res.json({ success: true, message: 'OTP sent successfully' });
  } catch (err) {
    console.error('OTP send error:', err);
    res.status(500).json({ success: false, message: 'Failed to send OTP' });
  }
});

// POST /api/otp/verify
// Body: { mobile: "9876543210", otp: "123456" }
router.post('/otp/verify', async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    const record = await OTPModel.findOne({ mobile });

    if (!record)
      return res.status(400).json({ success: false, message: 'OTP not found. Please request a new one.' });

    if (new Date() > record.expiresAt)
      return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });

    if (record.otp !== otp)
      return res.status(400).json({ success: false, message: 'Incorrect OTP. Please try again.' });

    // Delete used OTP
    await OTPModel.deleteOne({ mobile });

    res.json({ success: true, message: 'Mobile verified successfully' });
  } catch (err) {
    console.error('OTP verify error:', err);
    res.status(500).json({ success: false, message: 'Verification failed' });
  }
});

// ══════════════════════════════════════════════
//  BOOKING ROUTES (User)
// ══════════════════════════════════════════════

// POST /api/bookings
// Creates a new booking with status = Pending
router.post('/bookings', async (req, res) => {
  try {
    const { user, service, slot } = req.body;

    // Basic validation
    if (!user?.name || !user?.mobile || !user?.city || !user?.pin || !user?.addr)
      return res.status(400).json({ success: false, message: 'All user fields are required' });
    if (!service?.id || !service?.name)
      return res.status(400).json({ success: false, message: 'Service details required' });
    if (!slot?.date || !slot?.time)
      return res.status(400).json({ success: false, message: 'Slot date and time required' });

    const booking = await Booking.create({ user, service, slot, status: 'Pending' });

    res.status(201).json({
      success : true,
      message : 'Booking request submitted successfully',
      bookingId: booking._id
    });
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(500).json({ success: false, message: 'Failed to create booking' });
  }
});

// ══════════════════════════════════════════════
//  CUSTOMER ROUTES  (by mobile number)
// ══════════════════════════════════════════════

// GET /api/customer/bookings?mobile=9876543210
// Returns all bookings for a mobile number
router.get('/customer/bookings', async (req, res) => {
  try {
    const { mobile } = req.query;
    if (!/^\d{10}$/.test(mobile))
      return res.status(400).json({ success: false, message: 'Invalid mobile number' });

    const bookings = await Booking.find({ 'user.mobile': mobile }).sort({ createdAt: -1 });
    res.json({ success: true, bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch bookings' });
  }
});

// PATCH /api/customer/bookings/:id/cancel
// Customer can only cancel Pending bookings
router.patch('/customer/bookings/:id/cancel', async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return res.status(400).json({ success: false, message: 'Mobile number required' });

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    // Security: only owner can cancel
    if (booking.user.mobile !== mobile)
      return res.status(403).json({ success: false, message: 'Unauthorized' });

    // Can only cancel Pending bookings
    if (booking.status !== 'Pending')
      return res.status(400).json({ success: false, message: `Cannot cancel a ${booking.status} booking` });

    await Booking.findByIdAndUpdate(req.params.id, {
      status: 'Rejected', rejectedAt: new Date(), rejectReason: 'Cancelled by customer'
    });
    res.json({ success: true, message: 'Booking cancelled successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to cancel booking' });
  }
});

// ══════════════════════════════════════════════
//  ADMIN ROUTES  (protected)
// ══════════════════════════════════════════════

// GET /api/admin/bookings?status=Pending
router.get('/admin/bookings', adminAuth, async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const bookings = await Booking.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch bookings' });
  }
});

// GET /api/admin/stats
router.get('/admin/stats', adminAuth, async (req, res) => {
  try {
    const [total, pending, confirmed, rejected] = await Promise.all([
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'Pending' }),
      Booking.countDocuments({ status: 'Confirmed' }),
      Booking.countDocuments({ status: 'Rejected' })
    ]);

    // Today's bookings (by createdAt date)
    const todayStart = new Date(); todayStart.setHours(0,0,0,0);
    const todayEnd   = new Date(); todayEnd.setHours(23,59,59,999);
    const today = await Booking.countDocuments({
      createdAt: { $gte: todayStart, $lte: todayEnd }
    });

    res.json({ success: true, stats: { total, pending, confirmed, rejected, today } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
});

// PATCH /api/admin/bookings/:id/approve
router.patch('/admin/bookings/:id/approve', adminAuth, async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: 'Confirmed', approvedAt: new Date() },
      { new: true }
    );
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, message: 'Booking approved', booking });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to approve booking' });
  }
});

// PATCH /api/admin/bookings/:id/reject
router.patch('/admin/bookings/:id/reject', adminAuth, async (req, res) => {
  try {
    const { reason } = req.body;
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: 'Rejected', rejectedAt: new Date(), rejectReason: reason || '' },
      { new: true }
    );
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, message: 'Booking rejected', booking });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to reject booking' });
  }
});

// GET /api/admin/bookings/export  → returns CSV data
router.get('/admin/bookings/export', adminAuth, async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    const header = ['Booking ID','Name','Mobile','City','Pin','Address','Service','Date','Time','Status','Created At'];
    const rows   = bookings.map(b => [
      b._id, b.user.name, b.user.mobile, b.user.city, b.user.pin,
      b.user.addr, b.service.name, b.slot.date, b.slot.time,
      b.status, b.createdAt.toISOString()
    ]);
    const csv = [header, ...rows].map(r => r.map(c => `"${c||''}"`).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=fixit_bookings.csv');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ success: false, message: 'Export failed' });
  }
});

module.exports = router;
