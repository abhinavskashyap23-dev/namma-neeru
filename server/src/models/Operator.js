import mongoose from 'mongoose';
import { CAPACITIES } from '../data/constants.js';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    vehicleNumber: { type: String, required: true, unique: true, uppercase: true },
    capacity: { type: Number, enum: CAPACITIES, required: true },
    baseLocality: { type: String, required: true },
    waterSource: { type: String, required: true },
    permitNumber: { type: String, required: true },
    status: { type: String, enum: ['pending', 'verified', 'rejected', 'suspended'], default: 'pending', index: true },
    statusReason: { type: String, default: '' },
    ratingTotal: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Operator = mongoose.model('Operator', schema);
