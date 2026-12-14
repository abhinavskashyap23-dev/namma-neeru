import bcrypt from 'bcryptjs';
import { AuditLog } from './models/AuditLog.js';
import { Booking } from './models/Booking.js';
import { Complaint } from './models/Complaint.js';
import { Operator } from './models/Operator.js';
import { PriceCap } from './models/PriceCap.js';
import { User } from './models/User.js';
import { DEFAULT_CAPS } from './data/constants.js';
import { bandFor, estimateDistanceKm } from './services/pricing.js';
import { istDay } from './services/dates.js';

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

export async function seedCaps() {
  for (const cap of DEFAULT_CAPS) {
    await PriceCap.updateOne(
      { capacity: cap.capacity, band: cap.band },
      { $setOnInsert: { amount: cap.amount } },
      { upsert: true },
    );
  }
}

/** Fills an empty database with fictional demo accounts and activity. */
export async function seedDemo(password) {
  if (await User.exists({})) return false;
  const passwordHash = await bcrypt.hash(password, 12);

  const person = (name, email, phone, role) => ({ name, email, phone, role, passwordHash });
  const [citizen, citizen2, op1, op2, op3, op4, official, admin] = await User.create(
    [
      person('Asha Demo', 'citizen@demo.neeru.in', '9000000001', 'citizen'),
      person('Ravi Demo', 'citizen2@demo.neeru.in', '9000000002', 'citizen'),
      person('Manju Demo', 'operator@demo.neeru.in', '9000000003', 'operator'),
      person('Salma Demo', 'operator2@demo.neeru.in', '9000000004', 'operator'),
      person('Kiran Demo', 'operator3@demo.neeru.in', '9000000005', 'operator'),
      person('Deepa Demo', 'operator4@demo.neeru.in', '9000000006', 'operator'),
      person('Officer Demo', 'official@demo.neeru.in', '9000000007', 'official'),
      person('Admin Demo', 'admin@demo.neeru.in', '9000000008', 'admin'),
    ],
    { ordered: true },
  );

  const tanker = (user, businessName, vehicleNumber, capacity, baseLocality, status) => ({
    user: user._id,
    businessName,
    vehicleNumber,
    capacity,
    baseLocality,
    status,
    waterSource: 'Licensed borewell (sample)',
    permitNumber: `SAMPLE-${vehicleNumber.slice(-4)}`,
  });
  const [t1, t2, t3] = await Operator.create(
    [
      tanker(op1, 'Sample Tankers HSR', 'KA01ZZ0001', 6000, 'HSR Layout', 'verified'),
      tanker(op2, 'Sample Tankers Whitefield', 'KA53ZZ0002', 12000, 'Whitefield', 'verified'),
      tanker(op3, 'Sample Tankers Hebbal', 'KA50ZZ0003', 8000, 'Hebbal', 'verified'),
      tanker(op4, 'Sample Tankers Kengeri', 'KA41ZZ0004', 6000, 'Kengeri', 'pending'),
    ],
    { ordered: true },
  );

  let n = 0;
  const booking = (by, locality, capacity, extra = {}) => {
    n += 1;
    return {
      code: `NN-DEMO${String(n).padStart(2, '0')}`,
      citizen: by._id,
      locality,
      address: `${n}, Sample Cross Road, ${locality}`,
      capacity,
      neededOn: istDay(1),
      otp: String(1000 + n * 37),
      history: [{ status: 'requested', at: new Date() }],
      ...extra,
    };
  };
  const done = (by, locality, t, ago, paidOver, rating) => {
    const distanceKm = estimateDistanceKm(t.baseLocality, locality);
    const band = bandFor(distanceKm);
    const cap = DEFAULT_CAPS.find((c) => c.capacity === t.capacity && c.band === band).amount;
    return booking(by, locality, t.capacity, {
      neededOn: istDay(-ago),
      status: 'delivered',
      operator: t._id,
      distanceKm,
      band,
      capAmount: cap,
      quotedAmount: cap,
      amountPaid: cap + paidOver,
      rating,
      createdAt: daysAgo(ago + 1),
      history: [
        { status: 'requested', at: daysAgo(ago + 1) },
        { status: 'accepted', note: `${t.businessName} at ₹${cap}`, at: daysAgo(ago + 0.8) },
        { status: 'on_the_way', at: daysAgo(ago + 0.1) },
        { status: 'delivered', note: 'Code confirmed at the door', at: daysAgo(ago) },
      ],
    });
  };
  const bookings = await Booking.create(
    [
      done(citizen, 'Bellandur', t1, 9, 0, 5),
      done(citizen, 'Koramangala', t1, 6, 0, 4),
      done(citizen2, 'BTM Layout', t1, 5, 400, 2),
      done(citizen2, 'Varthur', t2, 5, 0, 5),
      done(citizen2, 'Mahadevapura', t2, 3, 0, 4),
      done(citizen, 'Marathahalli', t2, 2, 900, 1),
      done(citizen2, 'Malleshwaram', t3, 4, 0, 4),
      booking(citizen2, 'HSR Layout', 6000, {
        priority: 'urgent',
        priorityReason: 'Old-age home, sump is empty',
      }),
      booking(citizen2, 'Sarjapur Road', 6000),
      booking(citizen2, 'KR Puram', 12000, { neededOn: istDay(2) }),
    ],
    { ordered: true },
  );
  for (const t of [t1, t2, t3]) {
    const rated = bookings.filter((b) => b.rating && t._id.equals(b.operator));
    t.ratingCount = rated.length;
    t.ratingTotal = rated.reduce((sum, b) => sum + b.rating, 0);
    await t.save();
  }
  const overcharge = (b) => ({
    booking: b._id,
    citizen: b.citizen,
    operator: b.operator,
    type: 'overcharging',
    excessAmount: b.amountPaid - b.quotedAmount,
    description: `Raised automatically: paid ₹${b.amountPaid} against an agreed price of ₹${b.quotedAmount} (price cap ₹${b.capAmount}).`,
  });
  await Complaint.create([overcharge(bookings[2]), overcharge(bookings[5])]);
  await AuditLog.create({ actor: admin._id, action: 'user.create', detail: `official: ${official.email}` });
  return true;
}
