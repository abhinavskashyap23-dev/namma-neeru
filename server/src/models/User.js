import mongoose from 'mongoose';
import { ROLES } from '../data/constants.js';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, index: true },
    active: { type: Boolean, default: true },
    // Bumped on password change, sign-out-everywhere and deactivation, so old tokens stop working.
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

schema.methods.toPublic = function () {
  const { _id, name, email, phone, role, active, createdAt } = this;
  return { id: _id.toString(), name, email, phone, role, active, createdAt };
};

export const User = mongoose.model('User', schema);
