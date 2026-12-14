import mongoose from 'mongoose';
import { COMPLAINT_STATUSES, COMPLAINT_TYPES } from '../data/constants.js';

const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required: true });

const schema = new mongoose.Schema(
  {
    booking: { ...ref('Booking'), unique: true },
    citizen: { ...ref('User'), index: true },
    operator: { ...ref('Operator'), index: true },
    type: { type: String, enum: COMPLAINT_TYPES, required: true },
    description: { type: String, required: true },
    excessAmount: { type: Number, default: 0 },
    status: { type: String, enum: COMPLAINT_STATUSES, default: 'open', index: true },
    operatorResponse: { type: String, default: '' },
    resolution: { type: String, default: '' },
    penalty: { type: Number, default: 0 },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Complaint = mongoose.model('Complaint', schema);
