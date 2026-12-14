import mongoose from 'mongoose';
import { BANDS, CAPACITIES } from '../data/constants.js';

const schema = new mongoose.Schema(
  {
    capacity: { type: Number, enum: CAPACITIES, required: true },
    band: { type: String, enum: BANDS, required: true },
    amount: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);
schema.index({ capacity: 1, band: 1 }, { unique: true });

export const PriceCap = mongoose.model('PriceCap', schema);
