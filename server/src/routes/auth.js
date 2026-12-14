import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Operator } from '../models/Operator.js';
import { CAPACITIES } from '../data/constants.js';
import { LOCALITY_NAMES } from '../data/localities.js';
import { ApiError } from '../middleware/error.js';
import { text, validate } from '../middleware/validate.js';
import { endSession, requireAuth, startSession } from '../middleware/auth.js';

export const HASH_ROUNDS = 12;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', HASH_ROUNDS);

const password = z
  .string({ error: 'Password is required' })
  .min(10, 'Password must be at least 10 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Password is too long')
  .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), 'Password needs at least one letter and one number');

export const account = {
  name: text('Name', 2, 80),
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .max(120)
    .pipe(z.email('Enter a valid email address')),
  phone: z
    .string({ error: 'Phone is required' })
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
  password,
};

const business = z.object({
  businessName: text('Business name', 3, 100),
  vehicleNumber: z
    .string({ error: 'Vehicle number is required' })
    .transform((v) => v.replace(/[\s-]/g, '').toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/, 'Enter a vehicle number like KA01AB1234')),
  capacity: z.coerce.number().refine((v) => CAPACITIES.includes(v), 'Choose a tanker capacity'),
  baseLocality: z.enum(LOCALITY_NAMES, 'Choose where the tanker fills up'),
  waterSource: text('Water source', 3, 120),
  permitNumber: text('Permit number', 3, 40),
});

// Only these two roles can self-register. Officials and admins are created by an admin.
const registration = z.discriminatedUnion(
  'role',
  [
    z.object({ role: z.literal('citizen'), ...account }),
    z.object({ role: z.literal('operator'), ...account, business }),
  ],
  'Choose an account type',
);

const router = Router();

async function sessionBody(user) {
  const body = { user: user.toPublic() };
  if (user.role === 'operator') body.operator = await Operator.findOne({ user: user._id });
  return body;
}

router.post('/register', validate(registration), async (req, res) => {
  const { password: plain, business: profile, ...fields } = req.input;
  const user = await User.create({ ...fields, passwordHash: await bcrypt.hash(plain, HASH_ROUNDS) });
  if (profile) {
    try {
      await Operator.create({ ...profile, user: user._id });
    } catch (err) {
      await user.deleteOne(); // no half-created operator accounts
      throw err;
    }
  }
  startSession(res, user);
  res.status(201).json(await sessionBody(user));
});

const credentials = z.object({
  email: z.string('Email is required').trim().toLowerCase().max(120),
  password: z.string('Password is required').max(200),
});

router.post('/login', validate(credentials), async (req, res) => {
  const user = await User.findOne({ email: req.input.email }).select('+passwordHash');
  const matches = await bcrypt.compare(req.input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new ApiError(401, 'Email or password is incorrect');
  if (!user.active) throw new ApiError(403, 'This account has been deactivated');
  startSession(res, user);
  res.json(await sessionBody(user));
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => res.json(await sessionBody(req.user)));

router.post(
  '/password',
  requireAuth,
  validate(z.object({ current: z.string('Current password is required').max(200), next: password })),
  async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await bcrypt.compare(req.input.current, user.passwordHash))) {
      throw new ApiError(400, 'Current password is incorrect', { current: 'Incorrect password' });
    }
    user.passwordHash = await bcrypt.hash(req.input.next, HASH_ROUNDS);
    user.tokenVersion += 1; // signs out every other device
    await user.save();
    startSession(res, user);
    res.status(204).end();
  },
);

export default router;
