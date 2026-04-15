const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  user: {
    name   : { type: String, required: true, trim: true },
    mobile : { type: String, required: true, match: /^\d{10}$/ },
    city   : { type: String, required: true, trim: true },
    pin    : { type: String, required: true, match: /^\d{6}$/ },
    addr   : { type: String, required: true, trim: true }
  },
  service: {
    id   : { type: Number, required: true },
    name : { type: String, required: true },
    icon : { type: String }
  },
  slot: {
    date : { type: String, required: true },
    time : { type: String, required: true }
  },
  status: {
    type    : String,
    enum    : ['Pending', 'Confirmed', 'Rejected'],
    default : 'Pending'
  },
  approvedAt  : { type: Date },
  rejectedAt  : { type: Date },
  rejectReason: { type: String, default: '' }
}, {
  timestamps: true   // adds createdAt, updatedAt automatically
});

module.exports = mongoose.model('Booking', BookingSchema);
