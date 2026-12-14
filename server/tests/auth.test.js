import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { app, citizenBody, operatorBody, PASSWORD, signUp, staff, useDatabase } from './helpers.js';

useDatabase();

const register = (body) => request(app).post('/api/auth/register').send(body);
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

describe('Accounts and sessions', () => {
  it('A1 registers a citizen with an HttpOnly, SameSite cookie and no password in the reply', async () => {
    const res = await register(citizenBody()).expect(201);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    expect(res.headers['set-cookie'][0]).toMatch(/SameSite=Strict/);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });
  it('A2 stores passwords as bcrypt hashes', async () => {
    const body = citizenBody();
    await signUp(body);
    const user = await User.findOne({ email: body.email }).select('+passwordHash');
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });
  it('A3 refuses self-registration as official or admin', async () => {
    for (const role of ['official', 'admin']) await register(citizenBody({ role })).expect(400);
  });
  it('A4 refuses duplicate emails, ignoring case', async () => {
    const body = citizenBody();
    await signUp(body);
    const res = await register({ ...body, email: body.email.toUpperCase() }).expect(409);
    expect(res.body.fields.email).toBeTruthy();
  });
  it('A5 refuses weak passwords and bad phone numbers', async () => {
    await register(citizenBody({ password: 'short1' })).expect(400);
    await register(citizenBody({ password: 'onlyletters' })).expect(400);
    await register(citizenBody({ phone: '12345' })).expect(400);
  });
  it('A6 leaves no account behind when the vehicle number is already taken', async () => {
    const first = operatorBody();
    await signUp(first);
    const second = operatorBody({ vehicleNumber: first.business.vehicleNumber });
    await register(second).expect(409);
    expect(await User.exists({ email: second.email })).toBeNull();
  });
  it('A7 gives the same error for a wrong password and an unknown email', async () => {
    const body = citizenBody();
    await signUp(body);
    const wrong = await login(body.email, 'wrong-password-1').expect(401);
    const unknown = await login('nobody@test.in', PASSWORD).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });
  it('A8 blocks NoSQL operator injection at sign-in', async () => {
    await signUp(citizenBody());
    await login({ $ne: null }, { $ne: null }).expect(400);
  });
  it('A9 rejects missing and forged session tokens', async () => {
    await request(app).get('/api/auth/me').expect(401);
    const forged = `${btoa('{"alg":"none","typ":"JWT"}')}.${btoa('{"sub":"000000000000000000000000","v":0}')}.`;
    await request(app).get('/api/auth/me').set('Cookie', `neeru_session=${forged}`).expect(401);
  });
  it('A10 signs out other devices when the password changes', async () => {
    const body = citizenBody();
    const here = await signUp(body);
    const there = request.agent(app);
    await there.post('/api/auth/login').send({ email: body.email, password: PASSWORD }).expect(200);
    await here.post('/api/auth/password').send({ current: 'wrong', next: 'brand-new-pass-2' }).expect(400);
    await here.post('/api/auth/password').send({ current: PASSWORD, next: 'brand-new-pass-2' }).expect(204);
    await here.get('/api/auth/me').expect(200);
    await there.get('/api/auth/me').expect(401);
  });
  it('A11 ends a session at once when an admin deactivates the account', async () => {
    const citizen = await signUp(citizenBody());
    const admin = await staff('admin');
    await admin.patch(`/api/admin/users/${citizen.account.user.id}`).send({ active: false }).expect(200);
    await citizen.get('/api/auth/me').expect(401);
  });
  it('A12 limits repeated sign-in attempts', async () => {
    const strict = createApp({ loginLimit: 3 });
    const attempt = () =>
      request(strict).post('/api/auth/login').send({ email: 'x@test.in', password: 'nope-nope-1' });
    for (let i = 0; i < 3; i++) await attempt().expect(401);
    await attempt().expect(429);
  });
  it('A13 answers malformed JSON and unknown routes cleanly', async () => {
    const bad = request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    await bad.expect(400);
    await request(app).get('/api/nope').expect(404);
  });
});
