import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Booking } from '../models/Booking.js';
import { Complaint } from '../models/Complaint.js';
import { Operator } from '../models/Operator.js';
import { LOCALITY_NAMES } from '../data/localities.js';
import {
  ACTIVE_STATUSES,
  BOOKING_STATUSES,
  CAPACITIES,
  MAX_ACTIVE_BOOKINGS,
  MAX_ACTIVE_JOBS,
  MAX_OTP_ATTEMPTS,
} from '../data/constants.js';
import { allow, loadOperator, requireAuth, requireVerified } from '../middleware/auth.js';
import { ApiError } from '../middleware/error.js';
import { checkId, pageQuery, text, validate } from '../middleware/validate.js';
import { capFor, estimateDistanceKm } from '../services/pricing.js';
import { istDay } from '../services/dates.js';

const PAGE_SIZE = 20;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alike characters

const router = Router();
router.use(requireAuth);
router.param('id', checkId);

const newCode = () =>
  `NN-${Array.from({ length: 6 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('')}`;
const newOtp = () => String(crypto.randomInt(10000)).padStart(4, '0');
const step = (status, note = '') => ({ status, note, at: new Date() });

const POPULATE = [
  { path: 'citizen', select: 'name phone' },
  {
    path: 'operator',
    select: 'businessName vehicleNumber ratingTotal ratingCount user',
    populate: { path: 'user', select: 'phone' },
  },
];

/** Shapes a booking for the viewer: each role sees only what it needs. */
function present(b, role) {
  const inProgress = ['accepted', 'on_the_way'].includes(b.status);
  const out = {
    id: b._id,
    code: b.code,
    locality: b.locality,
    capacity: b.capacity,
    neededOn: b.neededOn,
    expired: b.status === 'requested' && b.neededOn < istDay(),
    priority: b.priority,
    priorityReason: b.priorityReason,
    status: b.status,
    band: b.band,
    distanceKm: b.distanceKm,
    capAmount: b.capAmount,
    quotedAmount: b.quotedAmount,
    amountPaid: b.amountPaid,
    rating: b.rating,
    history: b.history,
    createdAt: b.createdAt,
  };
  if (b.operator) {
    const { businessName, vehicleNumber, ratingTotal, ratingCount, user } = b.operator;
    out.operator = {
      businessName,
      vehicleNumber,
      rating: ratingCount ? Math.round((ratingTotal / ratingCount) * 10) / 10 : null,
      ratingCount,
      phone: inProgress && role === 'citizen' ? user?.phone : undefined,
    };
  }
  if (role === 'citizen') {
    out.address = b.address;
    if (ACTIVE_STATUSES.includes(b.status)) out.otp = b.otp;
    out.otpLocked = b.otpAttempts >= MAX_OTP_ATTEMPTS;
  }
  if (role === 'operator' && inProgress) {
    out.address = b.address;
    out.citizen = { name: b.citizen.name, phone: b.citizen.phone };
    out.otpLocked = b.otpAttempts >= MAX_OTP_ATTEMPTS;
  }
  if (role === 'official' || role === 'admin') out.citizen = { name: b.citizen.name };
  return out;
}

async function reply(res, id, role, status = 200) {
  const booking = await Booking.findById(id).populate(POPULATE);
  res.status(status).json(present(booking, role));
}

/** Which bookings this user may see at all. */
async function scope(req) {
  if (req.user.role === 'citizen') return { citizen: req.user._id };
  if (req.user.role === 'operator') {
    const operator = await Operator.findOne({ user: req.user._id });
    return { operator: operator?._id ?? req.user._id };
  }
  return {};
}

const listQuery = z.object({ ...pageQuery, status: z.enum(BOOKING_STATUSES).optional() });

router.get('/', validate(listQuery, 'query'), async (req, res) => {
  const { page, status } = req.filter;
  const where = { ...(await scope(req)), ...(status && { status }) };
  const [items, total] = await Promise.all([
    Booking.find(where)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate(POPULATE),
    Booking.countDocuments(where),
  ]);
  res.json({
    items: items.map((b) => present(b, req.user.role)),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
});

const bookingInput = z
  .object({
    locality: z.enum(LOCALITY_NAMES, 'Choose your locality'),
    address: text('Address', 10, 250),
    capacity: z.number('Choose a tanker size').refine((v) => CAPACITIES.includes(v), 'Choose a tanker size'),
    neededOn: z.iso.date('Choose a date'),
    priority: z.enum(['normal', 'urgent']).default('normal'),
    priorityReason: z.string().trim().max(200).default(''),
  })
  .refine((b) => b.neededOn >= istDay(), { path: ['neededOn'], error: 'The date cannot be in the past' })
  .refine((b) => b.neededOn <= istDay(14), {
    path: ['neededOn'],
    error: 'You can book up to 14 days ahead',
  })
  .refine((b) => b.priority === 'normal' || b.priorityReason.length >= 5, {
    path: ['priorityReason'],
    error: 'Say why this is urgent',
  });

router.post('/', allow('citizen'), validate(bookingInput), async (req, res) => {
  const activeCount = await Booking.countDocuments({
    citizen: req.user._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (activeCount >= MAX_ACTIVE_BOOKINGS) {
    throw new ApiError(409, `You can have ${MAX_ACTIVE_BOOKINGS} active bookings at a time`);
  }
  const booking = await Booking.create({
    ...req.input,
    priorityReason: req.input.priority === 'urgent' ? req.input.priorityReason : '',
    code: newCode(),
    otp: newOtp(),
    citizen: req.user._id,
    history: [step('requested')],
  });
  await reply(res, booking._id, 'citizen', 201);
});

// Open requests an operator can actually serve: right tanker size, within 10 km.
// No name, phone or street address is shared until the job is accepted.
router.get('/open', allow('operator'), loadOperator, requireVerified, async (req, res) => {
  const open = await Booking.find({
    status: 'requested',
    capacity: req.operator.capacity,
    neededOn: { $gte: istDay() },
  }).sort({ priority: -1, neededOn: 1, createdAt: 1 }); // descending puts "urgent" before "normal"
  const jobs = [];
  for (const b of open) {
    const distanceKm = estimateDistanceKm(req.operator.baseLocality, b.locality);
    const cap = await capFor(b.capacity, distanceKm);
    if (cap) {
      jobs.push({ ...present(b, 'operator'), history: [], distanceKm, band: cap.band, capAmount: cap.amount });
    }
  }
  res.json({ items: jobs });
});

router.get('/:id', async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, ...(await scope(req)) }).populate(POPULATE);
  if (!booking) throw new ApiError(404, 'Booking not found');
  const complaint = await Complaint.findOne({ booking: booking._id }).select(
    'type status resolution excessAmount',
  );
  res.json({ ...present(booking, req.user.role), complaint });
});

/**
 * Every status change goes through one atomic update that checks the current
 * status, so two people acting at once cannot both succeed.
 */
async function transition(filter, update, message) {
  const booking = await Booking.findOneAndUpdate(filter, update, { returnDocument: 'after' });
  if (!booking) throw new ApiError(409, message);
  return booking;
}

// --- Citizen actions ---

router.post('/:id/cancel', allow('citizen'), async (req, res) => {
  const b = await transition(
    { _id: req.params.id, citizen: req.user._id, status: { $in: ['requested', 'accepted'] } },
    { $set: { status: 'cancelled' }, $push: { history: step('cancelled', 'Cancelled by citizen') } },
    'This booking can no longer be cancelled',
  );
  await reply(res, b._id, 'citizen');
});

router.post('/:id/otp', allow('citizen'), async (req, res) => {
  const b = await transition(
    { _id: req.params.id, citizen: req.user._id, status: { $in: ACTIVE_STATUSES } },
    { $set: { otp: newOtp(), otpAttempts: 0 } },
    'This booking is already closed',
  );
  await reply(res, b._id, 'citizen');
});

const paymentInput = z.object({
  amountPaid: z
    .number('Enter the amount you paid')
    .int('Use whole rupees')
    .min(0, 'Enter the amount you paid')
    .max(50000, 'Enter an amount up to ₹50,000'),
  rating: z.number('Choose a rating').int().min(1).max(5),
});

router.post('/:id/payment', allow('citizen'), validate(paymentInput), async (req, res) => {
  const { amountPaid, rating } = req.input;
  const b = await transition(
    { _id: req.params.id, citizen: req.user._id, status: 'delivered', amountPaid: { $exists: false } },
    { $set: { amountPaid, rating } },
    'Payment can be confirmed once, after delivery',
  );
  await Operator.updateOne({ _id: b.operator }, { $inc: { ratingTotal: rating, ratingCount: 1 } });

  // Paying more than the agreed price opens an overcharging case automatically.
  const excess = amountPaid - b.quotedAmount;
  if (excess > 0) {
    await Complaint.updateOne(
      { booking: b._id },
      {
        $set: { excessAmount: excess },
        $setOnInsert: {
          citizen: b.citizen,
          operator: b.operator,
          type: 'overcharging',
          description: `Raised automatically: paid ₹${amountPaid} against an agreed price of ₹${b.quotedAmount} (price cap ₹${b.capAmount}).`,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
  await reply(res, b._id, 'citizen');
});

// --- Operator actions ---

const quoteInput = z.object({
  quotedAmount: z.number('Enter your price').int('Use whole rupees').min(1, 'Enter your price'),
});

router.post(
  '/:id/accept',
  allow('operator'),
  loadOperator,
  requireVerified,
  validate(quoteInput),
  async (req, res) => {
    const { operator } = req;
    const { quotedAmount } = req.input;
    const booking = await Booking.findById(req.params.id);
    if (!booking) throw new ApiError(404, 'Booking not found');
    if (booking.capacity !== operator.capacity) {
      throw new ApiError(409, `This job needs a ${booking.capacity} L tanker`);
    }
    if (booking.neededOn < istDay()) throw new ApiError(409, 'The requested date has passed');
    const distanceKm = estimateDistanceKm(operator.baseLocality, booking.locality);
    const cap = await capFor(booking.capacity, distanceKm);
    if (!cap) throw new ApiError(409, 'This job is more than 10 km from your filling point');
    if (quotedAmount > cap.amount) {
      throw new ApiError(400, `The price cap for this job is ₹${cap.amount}`, {
        quotedAmount: `Cannot be more than ₹${cap.amount}`,
      });
    }
    const jobs = await Booking.countDocuments({
      operator: operator._id,
      status: { $in: ['accepted', 'on_the_way'] },
    });
    if (jobs >= MAX_ACTIVE_JOBS) {
      throw new ApiError(409, `Finish a current job first (limit ${MAX_ACTIVE_JOBS})`);
    }
    const b = await transition(
      { _id: booking._id, status: 'requested' },
      {
        $set: {
          status: 'accepted',
          operator: operator._id,
          band: cap.band,
          capAmount: cap.amount,
          distanceKm,
          quotedAmount,
        },
        $push: { history: step('accepted', `${operator.businessName} at ₹${quotedAmount}`) },
      },
      'This job is no longer available',
    );
    await reply(res, b._id, 'operator');
  },
);

router.post(
  '/:id/release',
  allow('operator'),
  loadOperator,
  validate(z.object({ reason: text('Reason', 5, 200) })),
  async (req, res) => {
    await transition(
      { _id: req.params.id, operator: req.operator._id, status: 'accepted' },
      {
        $set: { status: 'requested', operator: null },
        $unset: { band: 1, distanceKm: 1, capAmount: 1, quotedAmount: 1 },
        $push: {
          history: step('requested', `${req.operator.businessName} gave up the job: ${req.input.reason}`),
        },
      },
      'Only accepted jobs that have not left yet can be released',
    );
    res.status(204).end();
  },
);

router.post('/:id/dispatch', allow('operator'), loadOperator, requireVerified, async (req, res) => {
  const b = await transition(
    { _id: req.params.id, operator: req.operator._id, status: 'accepted' },
    { $set: { status: 'on_the_way' }, $push: { history: step('on_the_way') } },
    'Only accepted jobs can be started',
  );
  await reply(res, b._id, 'operator');
});

const otpInput = z.object({
  otp: z.string('Enter the 4-digit code').regex(/^\d{4}$/, 'Enter the 4-digit code'),
});

router.post(
  '/:id/deliver',
  allow('operator'),
  loadOperator,
  requireVerified,
  validate(otpInput),
  async (req, res) => {
    const mine = { _id: req.params.id, operator: req.operator._id, status: 'on_the_way' };
    // Count the attempt first, so parallel guesses cannot get past the limit.
    const attempt = await Booking.findOneAndUpdate(
      { ...mine, otpAttempts: { $lt: MAX_OTP_ATTEMPTS } },
      { $inc: { otpAttempts: 1 } },
      { returnDocument: 'after' },
    );
    if (!attempt) {
      throw (await Booking.exists(mine))
        ? new ApiError(429, 'Too many wrong codes. Ask the customer to generate a new one.')
        : new ApiError(409, 'This job is not on the way');
    }
    if (attempt.otp !== req.input.otp) {
      const left = MAX_OTP_ATTEMPTS - attempt.otpAttempts;
      throw new ApiError(400, `That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.`, {
        otp: 'Wrong code',
      });
    }
    const b = await transition(
      { ...mine, otp: req.input.otp },
      { $set: { status: 'delivered' }, $push: { history: step('delivered', 'Code confirmed at the door') } },
      'This job is not on the way',
    );
    await reply(res, b._id, 'operator');
  },
);

export default router;
