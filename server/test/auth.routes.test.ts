import assert from 'node:assert/strict';
import { afterAll, afterEach, beforeAll, test, vi } from 'vitest';
import request from 'supertest';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';

const SECRET = 'test-jwt-secret';

beforeAll(connectTestDb);           // start the test database once
afterEach(async () => {             // after every test:
  await clearTestDb();              //   empty the database
  vi.restoreAllMocks();             //   put the real axios.get back
  vi.unstubAllEnvs();               //   undo any env var changes
});
afterAll(closeTestDb);              // shut the test database down

// Makes axios.get pretend Google returned this profile.
function mockGoogle(profile: object) {
  return vi.spyOn(axios, 'get').mockResolvedValue({ data: profile } as any);
}

// Makes a login token for a user id, like the server does.
const tokenFor = (id: unknown) => jwt.sign({ id: String(id) }, SECRET);

test('POST /google creates a new user with a lowercased email and returns a valid token', async () => {
  const googleSpy = mockGoogle({ email: 'Ada@Example.com', name: 'Ada', sub: 'google-1' });

  const res = await request(app).post('/api/auth/google').send({ token: 'google-access-token' });

  assert.equal(res.status, 200);
  // The server asked Google with the token we sent
  assert.equal(googleSpy.mock.calls[0][0], 'https://www.googleapis.com/oauth2/v3/userinfo');
  assert.equal((googleSpy.mock.calls[0][1] as any).headers.Authorization, 'Bearer google-access-token');
  // Exactly one user was saved, with a lowercased email
  const users = await User.find();
  assert.equal(users.length, 1);
  assert.equal(users[0].email, 'ada@example.com');
  assert.equal(users[0].googleId, 'google-1');
  // The returned token is ours and points at that user
  const decoded: any = jwt.verify(res.body.token, SECRET);
  assert.equal(decoded.id, String(users[0]._id));
});

test('POST /google without a token returns 400', async () => {
  const res = await request(app).post('/api/auth/google').send({});
  assert.equal(res.status, 400);
});

test('POST /google logs in an existing user without creating a duplicate', async () => {
  const existing = await User.create({ username: 'Ada', email: 'ada@example.com' });
  mockGoogle({ email: 'ADA@example.com', name: 'Ada', sub: 'google-1' });

  const res = await request(app).post('/api/auth/google').send({ token: 't' });

  assert.equal(res.status, 200);
  assert.equal(await User.countDocuments(), 1);
  assert.equal(res.body.user._id, String(existing._id));
});

test('POST /google returns 500 and creates no user when Google rejects the token', async () => {
  vi.spyOn(axios, 'get').mockRejectedValue(new Error('401 from Google'));

  const res = await request(app).post('/api/auth/google').send({ token: 'bad' });

  assert.equal(res.status, 500);
  assert.equal(await User.countDocuments(), 0);
});

test('POST /google creates no user when JWT_SECRET is missing', async () => {
  vi.stubEnv('JWT_SECRET', '');
  mockGoogle({ email: 'a@b.com', name: 'A', sub: 's' });

  const res = await request(app).post('/api/auth/google').send({ token: 't' });

  assert.equal(res.status, 503);
  assert.equal(await User.countDocuments(), 0);
});

test('POST /google does not leak internal error details', async () => {
  vi.spyOn(axios, 'get').mockRejectedValue(new Error('internal detail'));

  const res = await request(app).post('/api/auth/google').send({ token: 'bad' });

  assert.equal(res.body.error, undefined);
});

test('GET /me without a token returns 401', async () => {
  const res = await request(app).get('/api/auth/me');
  assert.equal(res.status, 401);
});

test('GET /me returns the user without the password field', async () => {
  const user = await User.create({ username: 'Ada', email: 'ada@example.com', password: 'hashed' });

  const res = await request(app).get('/api/auth/me').set('x-auth-token', tokenFor(user._id));

  assert.equal(res.status, 200);
  assert.equal(res.body.email, 'ada@example.com');
  assert.equal('password' in res.body, false);
});

test('GET /me returns 404 when the user no longer exists', async () => {
  const user = await User.create({ username: 'Ada', email: 'ada@example.com' });
  const token = tokenFor(user._id);
  await User.deleteMany({});

  const res = await request(app).get('/api/auth/me').set('x-auth-token', token);

  assert.equal(res.status, 404);
});

test('GET /me downgrades an expired Pro user and saves it', async () => {
  const user = await User.create({ username: 'A', email: 'a@b.com', isPro: true, proExpiry: new Date('2020-01-01') });

  const res = await request(app).get('/api/auth/me').set('x-auth-token', tokenFor(user._id));

  assert.equal(res.body.isPro, false);
  assert.equal((await User.findById(user._id))!.isPro, false);   // really saved in the DB
});

test('GET /me keeps a Pro user whose expiry is in the future', async () => {
  const user = await User.create({ username: 'A', email: 'a@b.com', isPro: true, proExpiry: new Date('2099-01-01') });

  const res = await request(app).get('/api/auth/me').set('x-auth-token', tokenFor(user._id));

  assert.equal(res.body.isPro, true);
});

test('GET /me returns 500 when the database fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});   // keep the output clean
  vi.spyOn(User, 'findById').mockImplementation(() => {
    throw new Error('db down');
  });

  const res = await request(app).get('/api/auth/me').set('x-auth-token', tokenFor('64b7f0c2a1b2c3d4e5f60718'));

  assert.equal(res.status, 500);
  assert.equal(res.text, 'Server Error');
});
