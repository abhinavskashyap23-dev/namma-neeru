import { describe, expect, it } from 'vitest';
import { book, citizenBody, deliver, signUp, staff, useDatabase, verifiedOperator } from './helpers.js';

useDatabase();

async function setup() {
  const official = await staff('official');
  return { official, citizen: await signUp(citizenBody()), operator: await verifiedOperator(official) };
}
const complain = (citizen, bookingId, type = 'poor_quality') =>
  citizen.post('/api/complaints').send({ bookingId, type, description: 'The water was muddy and smelled bad' });

describe('Complaints and enforcement', () => {
  it('C1 opens an overcharging case automatically with the exact excess', async () => {
    const { official, citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    await citizen.post(`/api/bookings/${b.id}/payment`).send({ amountPaid: 1000, rating: 1 }).expect(200);
    const { body } = await official.get('/api/complaints').expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ type: 'overcharging', status: 'open', excessAmount: 400 });
  });
  it('C2 adds the excess to a complaint that already exists', async () => {
    const { official, citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    await complain(citizen, b.id).expect(201);
    await citizen.post(`/api/bookings/${b.id}/payment`).send({ amountPaid: 700, rating: 1 }).expect(200);
    const { body } = await official.get('/api/complaints').expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ type: 'poor_quality', excessAmount: 100 });
  });
  it('C3 accepts one complaint per booking, only for your own accepted bookings', async () => {
    const { citizen, operator } = await setup();
    const waiting = await book(citizen);
    await complain(citizen, waiting.id).expect(409);
    const b = await deliver(citizen, operator);
    await complain(await signUp(citizenBody()), b.id).expect(404);
    await complain(citizen, b.id).expect(201);
    await complain(citizen, b.id).expect(409);
  });
  it('C4 lets the operator respond once without seeing who complained', async () => {
    const { citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    const { body } = await complain(citizen, b.id).expect(201);
    const list = await operator.get('/api/complaints').expect(200);
    expect(list.body.items[0]).not.toHaveProperty('citizen');
    const respond = () =>
      operator.post(`/api/complaints/${body._id}/response`).send({ response: 'The tank was cleaned that day' });
    await respond().expect(200);
    await respond().expect(409);
  });
  it('C5 needs an explanation, and allows penalties only on upheld cases', async () => {
    const { official, citizen, operator } = await setup();
    const b = await deliver(citizen, operator);
    const { body } = await complain(citizen, b.id).expect(201);
    const decide = (decision) => official.patch(`/api/complaints/${body._id}`).send(decision);
    await decide({ status: 'resolved' }).expect(400);
    await decide({ status: 'rejected', resolution: 'No evidence found', penalty: 500 }).expect(400);
    await decide({ status: 'investigating' }).expect(200);
    await decide({ status: 'resolved', resolution: 'Sample failed the test', penalty: 5000 }).expect(200);
    await decide({ status: 'rejected', resolution: 'Changed my mind here' }).expect(409);
  });
  it('C6 suspending an operator blocks new work and frees their jobs for others', async () => {
    const { official, citizen, operator } = await setup();
    const done = await deliver(citizen, operator);
    const pending = await book(citizen);
    await operator.post(`/api/bookings/${pending.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    const { body } = await complain(citizen, done.id).expect(201);
    await official
      .patch(`/api/complaints/${body._id}`)
      .send({ status: 'resolved', resolution: 'Repeated dirty water', penalty: 5000, suspendOperator: true })
      .expect(200);
    await operator.get('/api/bookings/open').expect(403);
    const after = await citizen.get(`/api/bookings/${pending.id}`).expect(200);
    expect(after.body.status).toBe('requested');
    const rival = await verifiedOperator(official);
    await rival.post(`/api/bookings/${pending.id}/accept`).send({ quotedAmount: 600 }).expect(200);
  });
  it('C7 closes a booking when a no-show is upheld', async () => {
    const { official, citizen, operator } = await setup();
    const b = await book(citizen);
    await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount: 600 }).expect(200);
    await operator.post(`/api/bookings/${b.id}/dispatch`).expect(200);
    const { body } = await complain(citizen, b.id, 'no_show').expect(201);
    await official
      .patch(`/api/complaints/${body._id}`)
      .send({ status: 'resolved', resolution: 'Operator confirmed no visit' })
      .expect(200);
    expect((await citizen.get(`/api/bookings/${b.id}`)).body.status).toBe('cancelled');
  });
  it('C8 only allows sensible operator status changes, with reasons', async () => {
    const { official, operator } = await setup();
    const url = `/api/operators/${operator.account.operator._id}`;
    await official.patch(url).send({ status: 'rejected', reason: 'Wrong papers' }).expect(409);
    await official.patch(url).send({ status: 'suspended' }).expect(400);
    await official.patch(url).send({ status: 'suspended', reason: 'Permit expired' }).expect(200);
    await official.patch(url).send({ status: 'verified' }).expect(200);
  });
  it('C9 reports correct dashboard totals', async () => {
    const { official, citizen, operator } = await setup();
    const a = await deliver(citizen, operator);
    const b = await deliver(citizen, operator, 500);
    await book(citizen, { locality: 'Hebbal', capacity: 12000 });
    await citizen.post(`/api/bookings/${a.id}/payment`).send({ amountPaid: 900, rating: 1 }).expect(200);
    await citizen.post(`/api/bookings/${b.id}/payment`).send({ amountPaid: 550, rating: 3 }).expect(200);
    const { body } = await official.get('/api/insights').expect(200);
    expect(body).toMatchObject({
      litresDelivered: 12000,
      deliveries: 2,
      paymentsReported: 2,
      paymentsOverCap: 1, // 550 broke the agreed price but not the legal cap
      waiting: 1,
      openComplaints: 2,
      excessReported: 350,
    });
    expect(body.demand).toHaveLength(2);
  });
});
