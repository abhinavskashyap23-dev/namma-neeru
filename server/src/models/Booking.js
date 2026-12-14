import mongoose from 'mongoose';
import { BOOKING_STATUSES, CAPACITIES } from '../data/constants.js';

const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name });

const schema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    citizen: { ...ref('User'), required: true, index: true },
    operator: { ...ref('Operator'), default: null, index: true },
    locality: { type: String, required: true },
    address: { type: String, required: true },
    capacity: { type: Number, enum: CAPACITIES, required: true },
    // Calendar day in IST (YYYY-MM-DD); a string so it can never shift across time zones.
    neededOn: { type: String, required: true },
    priority: { type: String, enum: ['normal', 'urgent'], default: 'normal' },
    priorityReason: { type: String, default: '' },
    status: { type: String, enum: BOOKING_STATUSES, default: 'requested', index: true },
    // Snapshot taken on acceptance, so later cap changes never alter an agreed deal.
    band: String,
    distanceKm: Number,
    capAmount: Number,
    quotedAmount: Number,
    otp: { type: String, required: true },
    otpAttempts: { type: Number, default: 0 },
    amountPaid: Number,
    rating: Number,
    history: [
      {
        _id: false,
        status: String,
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);
schema.index({ status: 1, capacity: 1, neededOn: 1 });

export const Booking = mongoose.model('Booking', schema);
