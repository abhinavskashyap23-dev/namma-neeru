import { describe, expect, it } from 'vitest';
import { PriceCap } from '../src/models/PriceCap.js';
import { istDay } from '../src/services/dates.js';
import { book, bookingBody, citizenBody, deliver, signUp, staff, useDatabase, verifiedOperator } from './helpers.js';

useDatabase();

async function setup(business) {
  const official = await staff('official');
  return { official, citizen: await signUp(citizenBody()), operator: await verifiedOperator(official, business) };
}

describe('Booking a tanker', () => {
  it('B1 validates dates, sizes, localities and urgent reasons', async () => {
    const citizen = await signUp(citizenBody());
    const bad = [
      { neededOn: istDay(-1) },
      { neededOn: istDay(15) },
      { neededOn: '2026-02-31' },
      { capacity: 7000 },
      { locality: 'Mysuru' },
      { address: 'short' },
      { priority: 'urgent' },
    ];
    for (const extra of bad) await citizen.post('/api/bookings').send(bookingBody(extra)).expect(400);
    await citizen.post('/api/bookings').send(bookingBody({ neededOn: istDay() })).expect(201);
  });
  it('B2 allows three active bookings at most', async () => {
    const citizen = await signUp(citizenBody());
    for (let i = 0; i < 3; i++) await book(citizen);
    await citizen.post('/api/bookings').send(bookingBody()).expect(409);
  });
  it('B3 shows operators only jobs they can serve, urgent first', async () => {
    const { citizen, operator } = await setup();
    const normal = await book(citizen);
    const urgent = await book(citizen, { priority: 'urgent', priorityReason: 'Hospital ward' });
    const other = await signUp(citizenBody());
    await book(other, { capacity: 12000 });
    await book(other, { locality: 'Yelahanka' });
    const { body } = await operator.get('/api/bookings/open').expect(200);
    expect(body.items.map((j) => j.id)).toEqual([urgent.id, normal.id]);
    expect(body.items[0].capAmount).toBe(600);
  });
  it('B4 hides the address, customer and code until the job is accepted', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen);
    const { body } = await operator.get('/api/bookings/open').expect(200);
    for (const key of ['address', 'citizen', 'otp']) expect(body.items[0]).not.toHaveProperty(key);
    await operator.get(`/api/bookings/${b.id}`).expect(404);
    const accepted = await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    expect(accepted.body.address).toBe(b.address);
    expect(accepted.body).not.toHaveProperty('otp');
  });
});

describe('Price cap enforcement', () => {
  it('B5 rejects a quote above the cap and accepts one at the cap', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen);
    const accept = (quotedAmount) => operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount });
    expect((await accept(601).expect(400)).body.error).toContain('₹600');
    await accept(600).expect(200);
  });
  it('B6 applies the higher cap between 5 and 10 km', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen, { locality: 'Sarjapur Road' });
    const res = await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 750 }).expect(200);
    expect(res.body).toMatchObject({ band: '5-10', capAmount: 750 });
  });
  it('B7 refuses jobs beyond 10 km or for another tanker size', async () => {
    const { citizen, operator } = await setup();
    const far = await book(citizen, { locality: 'Yelahanka' });
    const big = await book(citizen, { capacity: 12000 });
    for (const b of [far, big]) {
      await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 500 }).expect(409);
    }
  });
  it('B8 keeps the agreed price when the cap changes later', async () => {
    const { official, citizen, operator } = await setup();
    const b = await book(citizen);
    await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    const cap = await PriceCap.findOne({ capacity: 6000, band: '0-5' });
    await official.put(`/api/prices/${cap._id}`).send({ amount: 500 }).expect(200);
    const { body } = await citizen.get(`/api/bookings/${b.id}`).expect(200);
    expect(body).toMatchObject({ capAmount: 600, quotedAmount: 600 });
  });
});

describe('Delivery', () => {
  it('B9 gives a job to exactly one operator when several accept together', async () => {
    const { official, citizen, operator } = await setup();
    const rivals = [operator, await verifiedOperator(official), await verifiedOperator(official)];
    const b = await book(citizen);
    const results = await Promise.all(
      rivals.map((r) => r.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  });
  it('B10 follows requested, accepted, on the way, delivered with no shortcuts', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen);
    await operator.post(`/api/bookings/${b.id}/dispatch`).expect(409);
    await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 550 }).expect(200);
    await operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: b.otp }).expect(409);
    await operator.post(`/api/bookings/${b.id}/dispatch`).expect(200);
    await citizen.post(`/api/bookings/${b.id}/cancel`).expect(409);
    await operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: b.otp }).expect(200);
    const { body } = await citizen.get(`/api/bookings/${b.id}`).expect(200);
    expect(body.history.map((h) => h.status)).toEqual(['requested', 'accepted', 'on_the_way', 'delivered']);
  });
  it('B11 locks the delivery code after five wrong tries, even sent in parallel', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen);
    await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    await operator.post(`/api/bookings/${b.id}/dispatch`).expect(200);
    const wrong = b.otp === '0000' ? '1111' : '0000';
    const tries = await Promise.all(
      Array.from({ length: 8 }, () => operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: wrong })),
    );
    expect(tries.filter((r) => r.status === 400)).toHaveLength(5);
    expect(tries.filter((r) => r.status === 429)).toHaveLength(3);
    await operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: b.otp }).expect(429);
    const fresh = await citizen.post(`/api/bookings/${b.id}/otp`).expect(200);
    await operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: fresh.body.otp }).expect(200);
  });
  it('B12 returns a released job to the pool without the old price', async () => {
    const { citizen, operator } = await setup();
    const b = await book(citizen);
    await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    await operator.post(`/api/bookings/${b.id}/release`).send({ reason: 'Tanker broke down' }).expect(204);
    const { body } = await citizen.get(`/api/bookings/${b.id}`).expect(200);
    expect(body.status).toBe('requested');
    expect(body).not.toHaveProperty('operator');
    expect(body).not.toHaveProperty('quotedAmount');
  });
  it('B13 hides customer contact details again after delivery', async () => {
    const { citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    const { body } = await operator.get(`/api/bookings/${b.id}`).expect(200);
    expect(body).not.toHaveProperty('citizen');
    expect(body).not.toHaveProperty('address');
  });
  it('B14 records payment and rating once', async () => {
    const { citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    await citizen.post(`/api/bookings/${b.id}/payment`).send({ amountPaid: 600, rating: 4 }).expect(200);
    await citizen.post(`/api/bookings/${b.id}/payment`).send({ amountPaid: 600, rating: 1 }).expect(409);
    const { body } = await citizen.get(`/api/bookings/${b.id}`).expect(200);
    expect(body.operator).toMatchObject({ rating: 4, ratingCount: 1 });
    expect(body.complaint).toBeNull();
  });
});
