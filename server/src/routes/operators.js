import { Router } from 'express';
import { z } from 'zod';
import { Operator } from '../models/Operator.js';
import { allow, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/error.js';
import { checkId, validate } from '../middleware/validate.js';
import { audit } from '../services/audit.js';
import { releaseJobs } from '../services/operators.js';

const router = Router();
router.use(requireAuth, allow('official', 'admin'));
router.param('id', checkId);

const listQuery = z.object({
  status: z.enum(['pending', 'verified', 'rejected', 'suspended']).optional(),
});

router.get('/', validate(listQuery, 'query'), async (req, res) => {
  const items = await Operator.find(req.filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('user', 'name email phone');
  res.json({ items });
});

// New status -> the statuses it can be reached from.
const ALLOWED_FROM = {
  verified: ['pending', 'suspended', 'rejected'],
  rejected: ['pending'],
  suspended: ['verified'],
};

const statusInput = z
  .object({
    status: z.enum(['verified', 'rejected', 'suspended']),
    reason: z.string().trim().max(300).default(''),
  })
  .refine((v) => v.status === 'verified' || v.reason.length >= 5, {
    path: ['reason'],
    error: 'Give a reason',
  });

router.patch('/:id', allow('official'), validate(statusInput), async (req, res) => {
  const { status, reason } = req.input;
  const operator = await Operator.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ALLOWED_FROM[status] } },
    { status, statusReason: reason },
    { returnDocument: 'after' },
  ).populate('user', 'name email phone');
  if (!operator) throw new ApiError(409, 'That change is not possible from the current status');
  if (status === 'suspended') {
    await releaseJobs(operator._id, 'Operator suspended, looking for another tanker');
  }
  await audit(req.user, `operator.${status}`, `${operator.businessName}${reason && `: ${reason}`}`);
  res.json(operator);
});

export default router;
