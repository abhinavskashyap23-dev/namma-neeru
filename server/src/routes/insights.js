import { Router } from 'express';
import { Booking } from '../models/Booking.js';
import { Complaint } from '../models/Complaint.js';
import { Operator } from '../models/Operator.js';
import { allow, requireAuth } from '../middleware/auth.js';
import { istDay } from '../services/dates.js';

const router = Router();

router.get('/', requireAuth, allow('official', 'admin'), async (req, res) => {
  const [demand, delivered, waiting, openComplaints, pendingOperators, excess] = await Promise.all([
    Booking.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: '$locality', litres: { $sum: '$capacity' }, bookings: { $sum: 1 } } },
      { $sort: { litres: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Booking.aggregate([
      { $match: { status: 'delivered' } },
      {
        $group: {
          _id: null,
          litres: { $sum: '$capacity' },
          count: { $sum: 1 },
          paid: { $sum: { $cond: [{ $gt: ['$amountPaid', null] }, 1, 0] } },
          overCap: { $sum: { $cond: [{ $gt: ['$amountPaid', '$capAmount'] }, 1, 0] } },
        },
      },
    ]),
    Booking.countDocuments({ status: 'requested', neededOn: { $gte: istDay() } }),
    Complaint.countDocuments({ status: { $in: ['open', 'investigating'] } }),
    Operator.countDocuments({ status: 'pending' }),
    Complaint.aggregate([
      { $match: { status: { $ne: 'rejected' } } },
      { $group: { _id: null, total: { $sum: '$excessAmount' } } },
    ]),
  ]);
  const d = delivered[0] ?? { litres: 0, count: 0, paid: 0, overCap: 0 };
  res.json({
    demand: demand.map(({ _id, ...rest }) => ({ locality: _id, ...rest })),
    litresDelivered: d.litres,
    deliveries: d.count,
    paymentsReported: d.paid,
    paymentsOverCap: d.overCap,
    waiting,
    openComplaints,
    pendingOperators,
    excessReported: excess[0]?.total ?? 0,
  });
});

export default router;
