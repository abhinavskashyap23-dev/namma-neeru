import { Booking } from '../models/Booking.js';

/** Puts a suspended operator's undelivered jobs back in the pool so citizens are not stranded. */
export async function releaseJobs(operatorId, note) {
  const result = await Booking.updateMany(
    { operator: operatorId, status: { $in: ['accepted', 'on_the_way'] } },
    {
      $set: { status: 'requested', operator: null, otpAttempts: 0 },
      $unset: { band: 1, distanceKm: 1, capAmount: 1, quotedAmount: 1 },
      $push: { history: { status: 'requested', note, at: new Date() } },
    },
  );
  return result.modifiedCount;
}
