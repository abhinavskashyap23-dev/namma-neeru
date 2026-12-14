import { Router } from 'express';
import { z } from 'zod';
import { Booking } from '../models/Booking.js';
import { Complaint } from '../models/Complaint.js';
import { Operator } from '../models/Operator.js';
import { COMPLAINT_STATUSES, COMPLAINT_TYPES } from '../data/constants.js';
import { allow, loadOperator, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/error.js';
import { checkId, pageQuery, text, validate } from '../middleware/validate.js';
import { audit } from '../services/audit.js';
import { releaseJobs } from '../services/operators.js';

const PAGE_SIZE = 20;
const router = Router();
router.use(requireAuth);
router.param('id', checkId);

const BOOKING = { path: 'booking', select: 'code locality capacity quotedAmount capAmount amountPaid status' };
const CITIZEN = { path: 'citizen', select: 'name' };
const OPERATOR = { path: 'operator', select: 'businessName vehicleNumber status' };

const listQuery = z.object({ ...pageQuery, status: z.enum(COMPLAINT_STATUSES).optional() });

router.get('/', validate(listQuery, 'query'), async (req, res) => {
  const { page, status } = req.filter;
  const { role } = req.user;
  const where = status ? { status } : {};
  if (role === 'citizen') where.citizen = req.user._id;
  if (role === 'operator') {
    const operator = await Operator.findOne({ user: req.user._id });
    where.operator = operator?._id ?? req.user._id;
  }
  // Operators see the case, but not who raised it or who is handling it.
  const isOperator = role === 'operator';
  const [items, total] = await Promise.all([
    Complaint.find(where)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select(isOperator ? '-citizen -handledBy' : '-handledBy')
      .populate(isOperator ? [BOOKING, OPERATOR] : [BOOKING, CITIZEN, OPERATOR]),
    Complaint.countDocuments(where),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
});

const complaintInput = z.object({
  bookingId: z.string('Choose a booking').regex(/^[a-f\d]{24}$/i, 'Choose a booking'),
  type: z.enum(COMPLAINT_TYPES, 'Choose what went wrong'),
  description: text('Description', 15, 1000),
});

router.post('/', allow('citizen'), validate(complaintInput), async (req, res) => {
  const { bookingId, type, description } = req.input;
  const booking = await Booking.findOne({ _id: bookingId, citizen: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (!booking.operator) throw new ApiError(409, 'No operator has accepted this booking yet');
  if (await Complaint.exists({ booking: booking._id })) {
    throw new ApiError(409, 'A complaint already exists for this booking');
  }
  const complaint = await Complaint.create({
    booking: booking._id,
    citizen: req.user._id,
    operator: booking.operator,
    type,
    description,
    excessAmount: Math.max(0, (booking.amountPaid ?? 0) - booking.quotedAmount),
  });
  res.status(201).json(await complaint.populate([BOOKING, CITIZEN, OPERATOR]));
});

router.post(
  '/:id/response',
  allow('operator'),
  loadOperator,
  validate(z.object({ response: text('Response', 10, 1000) })),
  async (req, res) => {
    const complaint = await Complaint.findOneAndUpdate(
      {
        _id: req.params.id,
        operator: req.operator._id,
        status: { $in: ['open', 'investigating'] },
        operatorResponse: '',
      },
      { operatorResponse: req.input.response },
      { returnDocument: 'after' },
    );
    if (!complaint) throw new ApiError(409, 'You can respond once, while the case is open');
    res.json({ id: complaint._id, operatorResponse: complaint.operatorResponse });
  },
);

const decision = z
  .object({
    status: z.enum(['investigating', 'resolved', 'rejected']),
    resolution: z.string().trim().max(1000).default(''),
    penalty: z.number('Enter an amount').int('Use whole rupees').min(0).max(100000).default(0),
    suspendOperator: z.boolean().default(false),
  })
  .refine((d) => d.status === 'investigating' || d.resolution.length >= 10, {
    path: ['resolution'],
    error: 'Explain the decision in at least 10 characters',
  })
  .refine((d) => d.status === 'resolved' || (d.penalty === 0 && !d.suspendOperator), {
    path: ['penalty'],
    error: 'Penalties apply only when a complaint is upheld',
  });

router.patch('/:id', allow('official'), validate(decision), async (req, res) => {
  const { status, resolution, penalty, suspendOperator } = req.input;
  const from = status === 'investigating' ? ['open'] : ['open', 'investigating'];
  const complaint = await Complaint.findOneAndUpdate(
    { _id: req.params.id, status: { $in: from } },
    { status, resolution, penalty, handledBy: req.user._id },
    { returnDocument: 'after' },
  ).populate([BOOKING, CITIZEN, OPERATOR]);
  if (!complaint) throw new ApiError(409, 'This complaint has already been decided');
  const { booking, operator } = complaint;

  // An upheld no-show closes a delivery that never arrived.
  if (status === 'resolved' && complaint.type === 'no_show') {
    await Booking.updateOne(
      { _id: booking._id, status: { $in: ['accepted', 'on_the_way'] } },
      {
        $set: { status: 'cancelled' },
        $push: { history: { status: 'cancelled', note: 'No-show upheld by official', at: new Date() } },
      },
    );
  }
  if (suspendOperator) {
    await Operator.updateOne(
      { _id: operator._id },
      { status: 'suspended', statusReason: `Complaint ${booking.code}: ${resolution}` },
    );
    await releaseJobs(operator._id, 'Operator suspended, looking for another tanker');
    operator.status = 'suspended';
  }
  const extras = [penalty && `penalty ₹${penalty}`, suspendOperator && 'operator suspended'].filter(Boolean);
  await audit(
    req.user,
    `complaint.${status}`,
    `${booking.code}, ${operator.businessName}${extras.length ? ` (${extras.join(', ')})` : ''}`,
  );
  res.json(complaint);
});

export default router;
