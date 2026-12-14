import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { PriceCap } from '../src/models/PriceCap.js';
import { app, bookingBody, citizenBody, operatorBody, PASSWORD, signUp, staff, useDatabase } from './helpers.js';

useDatabase();

const ID = '000000000000000000000000';

// Every protected endpoint and the only roles that may use it.
const MATRIX = [
  ['post', '/api/bookings', ['citizen']],
  ['post', `/api/bookings/${ID}/cancel`, ['citizen']],
  ['post', `/api/bookings/${ID}/otp`, ['citizen']],
  ['post', `/api/bookings/${ID}/payment`, ['citizen']],
  ['post', `/api/bookings/${ID}/release`, ['operator']],
  ['post', '/api/complaints', ['citizen']],
  ['post', `/api/complaints/${ID}/response`, ['operator']],
  ['patch', `/api/complaints/${ID}`, ['official']],
  ['get', '/api/operators', ['official', 'admin']],
  ['patch', `/api/operators/${ID}`, ['official']],
  ['put', `/api/prices/${ID}`, ['official']],
  ['get', '/api/insights', ['official', 'admin']],
  ['get', '/api/admin/users', ['admin']],
  ['post', '/api/admin/users', ['admin']],
  ['patch', `/api/admin/users/${ID}`, ['admin']],
  ['get', '/api/admin/audit', ['admin']],
];

describe('Role-based access', () => {
  it('R1 lets each role reach only its own endpoints (16 endpoints x 5 visitors)', async () => {
    const agents = {
      anonymous: request(app),
      citizen: await signUp(citizenBody()),
      operator: await signUp(operatorBody()),
      official: await staff('official'),
      admin: await staff('admin'),
    };
    for (const [method, url, allowed] of MATRIX) {
      for (const [role, agent] of Object.entries(agents)) {
        const { status } = await agent[method](url).send({});
        const label = `${role} ${method} ${url} -> ${status}`;
        if (role === 'anonymous') expect(status, label).toBe(401);
        else if (allowed.includes(role)) expect([401, 403], label).not.toContain(status);
        else expect(status, label).toBe(403);
      }
    }
  });
  it("R2 hides one citizen's bookings from another", async () => {
    const [a, b] = [await signUp(citizenBody()), await signUp(citizenBody())];
    const { body } = await a.post('/api/bookings').send(bookingBody()).expect(201);
    await b.get(`/api/bookings/${body.id}`).expect(404);
    await b.post(`/api/bookings/${body.id}/cancel`).expect(409);
    expect((await b.get('/api/bookings').expect(200)).body.total).toBe(0);
  });
  it('R3 keeps unverified operators away from jobs', async () => {
    const operator = await signUp(operatorBody());
    await operator.get('/api/bookings/open').expect(403);
    await operator.post(`/api/bookings/${ID}/accept`).send({ quotedAmount: 500 }).expect(403);
  });
  it('R4 lets an admin create an official who can sign in, and records it', async () => {
    const admin = await staff('admin');
    const fields = citizenBody();
    await admin.post('/api/admin/users').send(fields).expect(400);
    await admin.post('/api/admin/users').send({ ...fields, role: 'official' }).expect(201);
    await request(app).post('/api/auth/login').send({ email: fields.email, password: PASSWORD }).expect(200);
    const { body } = await admin.get('/api/admin/audit').expect(200);
    expect(body.items[0]).toMatchObject({ action: 'user.create', detail: `official: ${fields.email}` });
  });
  it('R5 stops an admin from locking themselves out', async () => {
    const admin = await staff('admin');
    await admin.patch(`/api/admin/users/${admin.account.user.id}`).send({ active: false }).expect(409);
  });
  it('R6 treats search text literally, not as a pattern', async () => {
    const admin = await staff('admin');
    const { body } = await admin.get('/api/admin/users').query({ search: '.*(' }).expect(200);
    expect(body.total).toBe(0);
  });
  it('R7 publishes price caps to everyone and lets officials revise them', async () => {
    const official = await staff('official');
    const cap = await PriceCap.findOne({ capacity: 6000, band: '0-5' });
    await official.put(`/api/prices/${cap._id}`).send({ amount: 5 }).expect(400);
    await official.put(`/api/prices/${cap._id}`).send({ amount: 650 }).expect(200);
    const { body } = await request(app)
      .get('/api/prices/check')
      .query({ from: 'HSR Layout', to: 'Koramangala', capacity: 6000 })
      .expect(200);
    expect(body.cap).toEqual({ band: '0-5', amount: 650 });
  });
});
