import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { ROLES } from '../data/constants.js';
import { allow, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/error.js';
import { checkId, pageQuery, validate } from '../middleware/validate.js';
import { audit } from '../services/audit.js';
import { account, HASH_ROUNDS } from './auth.js';

const PAGE_SIZE = 20;
const router = Router();
router.use(requireAuth, allow('admin'));
router.param('id', checkId);

const userQuery = z.object({
  ...pageQuery,
  role: z.enum(ROLES).optional(),
  search: z.string().trim().max(80).optional(),
});

router.get('/users', validate(userQuery, 'query'), async (req, res) => {
  const { page, role, search } = req.filter;
  const where = role ? { role } : {};
  if (search) {
    const literal = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    where.$or = [{ name: literal }, { email: literal }];
  }
  const [items, total] = await Promise.all([
    User.find(where)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE),
    User.countDocuments(where),
  ]);
  res.json({
    items: items.map((u) => u.toPublic()),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
});

const staffInput = z.object({ ...account, role: z.enum(['official', 'admin'], 'Choose a role') });

router.post('/users', validate(staffInput), async (req, res) => {
  const { password, ...fields } = req.input;
  const user = await User.create({ ...fields, passwordHash: await bcrypt.hash(password, HASH_ROUNDS) });
  await audit(req.user, 'user.create', `${user.role}: ${user.email}`);
  res.status(201).json(user.toPublic());
});

router.patch('/users/:id', validate(z.object({ active: z.boolean() })), async (req, res) => {
  if (req.user._id.equals(req.params.id)) throw new ApiError(409, 'You cannot deactivate yourself');
  const { active } = req.input;
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { active }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!user) throw new ApiError(404, 'User not found');
  await audit(req.user, active ? 'user.activate' : 'user.deactivate', user.email);
  res.json(user.toPublic());
});

router.get('/audit', validate(z.object(pageQuery), 'query'), async (req, res) => {
  const { page } = req.filter;
  const [items, total] = await Promise.all([
    AuditLog.find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('actor', 'name role'),
    AuditLog.countDocuments(),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
});

export default router;
