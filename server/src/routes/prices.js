import { Router } from 'express';
import { z } from 'zod';
import { PriceCap } from '../models/PriceCap.js';
import { LOCALITY_NAMES } from '../data/localities.js';
import { CAPACITIES } from '../data/constants.js';
import { allow, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/error.js';
import { checkId, validate } from '../middleware/validate.js';
import { capFor, estimateDistanceKm } from '../services/pricing.js';
import { audit } from '../services/audit.js';

const router = Router();
router.param('id', checkId);

router.get('/', async (req, res) => {
  res.json({
    caps: await PriceCap.find().sort({ capacity: 1, band: 1 }),
    localities: LOCALITY_NAMES,
    capacities: CAPACITIES,
  });
});

const checkQuery = z.object({
  from: z.enum(LOCALITY_NAMES, 'Choose where the tanker fills up'),
  to: z.enum(LOCALITY_NAMES, 'Choose your locality'),
  capacity: z.coerce.number().refine((v) => CAPACITIES.includes(v), 'Choose a tanker capacity'),
});

router.get('/check', validate(checkQuery, 'query'), async (req, res) => {
  const { from, to, capacity } = req.filter;
  const distanceKm = estimateDistanceKm(from, to);
  res.json({ distanceKm, cap: await capFor(capacity, distanceKm) });
});

const capInput = z.object({
  amount: z
    .number('Enter an amount')
    .int('Use whole rupees')
    .min(100, 'A cap must be at least ₹100')
    .max(10000, 'A cap must be at most ₹10,000'),
});

router.put('/:id', requireAuth, allow('official'), validate(capInput), async (req, res) => {
  const { amount } = req.input;
  const before = await PriceCap.findOneAndUpdate({ _id: req.params.id }, { amount });
  if (!before) throw new ApiError(404, 'Price cap not found');
  await audit(
    req.user,
    'price_cap.update',
    `${before.capacity} L, ${before.band} km: ₹${before.amount} to ₹${amount}`,
  );
  res.json(await PriceCap.findById(before._id));
});

export default router;
