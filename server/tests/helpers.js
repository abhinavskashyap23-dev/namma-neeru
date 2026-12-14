import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { seedCaps } from '../src/seedData.js';
import { istDay } from '../src/services/dates.js';

export const app = createApp({ loginLimit: 10000, apiLimit: 100000 });
export const PASSWORD = 'test-password-1';

export function useDatabase() {
  let mongo;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri('test'));
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });
  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
    await seedCaps();
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

let counter = 0;
const unique = () => String(++counter).padStart(4, '0');

export const citizenBody = (extra = {}) => ({
  role: 'citizen',
  name: 'Test Citizen',
  email: `c${unique()}@test.in`,
  phone: '9000000000',
  password: PASSWORD,
  ...extra,
});

export const operatorBody = (business = {}) => ({
  ...citizenBody({ role: 'operator', name: 'Test Operator', email: `o${unique()}@test.in` }),
  business: {
    businessName: 'Test Tankers',
    vehicleNumber: `KA01AB${unique()}`,
    capacity: 6000,
    baseLocality: 'HSR Layout',
    waterSource: 'Borewell',
    permitNumber: 'P-123',
    ...business,
  },
});

/** Registers through the API and returns an agent that keeps the session cookie. */
export async function signUp(body) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(body).expect(201);
  return Object.assign(agent, { account: res.body });
}

export async function staff(role) {
  const email = `${role}${unique()}@test.in`;
  await User.create({
    name: `Test ${role}`,
    email,
    phone: '9000000009',
    role,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
  });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return Object.assign(agent, { account: res.body });
}

export async function verifiedOperator(official, business) {
  const operator = await signUp(operatorBody(business));
  await official.patch(`/api/operators/${operator.account.operator._id}`).send({ status: 'verified' }).expect(200);
  return operator;
}

export const bookingBody = (extra = {}) => ({
  locality: 'Koramangala',
  address: '12, 1st Cross, 5th Block',
  capacity: 6000,
  neededOn: istDay(1),
  ...extra,
});

export async function book(citizen, extra) {
  return (await citizen.post('/api/bookings').send(bookingBody(extra)).expect(201)).body;
}

/** Takes a booking all the way to the door. */
export async function deliver(citizen, operator, quotedAmount = 600) {
  const b = await book(citizen);
  await operator.post(`/api/bookings/${b.id}/accept`).send({ quotedAmount }).expect(200);
  await operator.post(`/api/bookings/${b.id}/dispatch`).expect(200);
  await operator.post(`/api/bookings/${b.id}/deliver`).send({ otp: b.otp }).expect(200);
  return b;
}
