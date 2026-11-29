import assert from 'node:assert/strict';
import { afterAll, afterEach, beforeAll, onTestFinished, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';


// Replace the real OpenAI pitch generator with a fake.
vi.mock('../src/aiEngine.js', () => ({ generateLocalizedPitch: vi.fn() }));

import { generateLocalizedPitch } from '../src/aiEngine.js';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Strategy from '../src/models/Strategy.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';

const generatePitch = vi.mocked(generateLocalizedPitch);
const tokenFor = (id: unknown) => jwt.sign({ id: String(id) }, 'test-jwt-secret');

beforeAll(connectTestDb);
afterEach(async () => {
  await clearTestDb();
  vi.clearAllMocks();
});
afterAll(closeTestDb);

const newUser = (isPro = false) => User.create({ username: 'Ada', email: 'ada@example.com', isPro });

// Sends POST /api/calculate, logged in if a token is given.
function calculate(body: object, token?: string) {
  const req = request(app).post('/api/calculate');
  if (token) req.set('x-auth-token', token);
  return req.send(body);
}

const validBody = { price: 100, country: 'NG', productName: 'Ebook' };

test('a free user gets prices and an upgrade message, not an AI pitch', async () => {
  const user = await newUser(false);

  const res = await calculate(validBody, tokenFor(user._id));

  assert.equal(res.status, 200);
  assert.equal(res.body.suggestedPrice, 30);
  assert.equal(res.body.discountTier, 'HIGH');
  assert.equal(res.body.isPro, false);
  assert.match(res.body.localizedPitch, /Upgrade to Pro/);
  assert.equal(generatePitch.mock.calls.length, 0);   // AI was never called

  // The strategy was saved for this user
  const saved = await Strategy.find();
  assert.equal(saved.length, 1);
  assert.equal(String(saved[0].user), String(user._id));
  assert.equal(saved[0].originalPrice, 100);
  assert.equal(saved[0].suggestedPrice, 30);
  assert.equal(saved[0].country, 'NG');
  assert.equal(saved[0].productName, 'Ebook');
});

test('a Pro user gets an AI pitch built from the calculated prices', async () => {
  generatePitch.mockResolvedValue('Pitch text');
  const user = await newUser(true);

  const res = await calculate(validBody, tokenFor(user._id));

  assert.equal(res.status, 200);
  assert.equal(res.body.localizedPitch, 'Pitch text');
  assert.deepEqual(generatePitch.mock.calls[0], ['Ebook', '₦ 40,170', 30, 'NG']);
  assert.equal((await Strategy.findOne())!.pitch, 'Pitch text');
});

test('rejects a logged-out request', async () => {
  const res = await calculate(validBody);
  assert.equal(res.status, 401);
});

test('returns 404 when the user no longer exists', async () => {
  const user = await newUser();
  const token = tokenFor(user._id);
  await User.deleteMany({});

  const res = await calculate(validBody, token);
  assert.equal(res.status, 404);
});

const badBodies: Array<[string, object]> = [
  ['price sent as text',            { ...validBody, price: '100' }],
  ['price of zero',                 { ...validBody, price: 0 }],
  ['negative price',                { ...validBody, price: -5 }],
  ['price over 100,000,000',        { ...validBody, price: 100000001 }],
  ['missing price',                 { country: 'NG', productName: 'Ebook' }],
  ['three-letter country code',     { ...validBody, country: 'USA' }],
  ['country code with a digit',     { ...validBody, country: '1A' }],
  ['missing country',               { price: 100, productName: 'Ebook' }],
  ['empty product name',            { ...validBody, productName: '' }],
  ['whitespace-only product name',  { ...validBody, productName: '   ' }],
  ['product name over 200 chars',   { ...validBody, productName: 'x'.repeat(201) }],
  ['missing product name',          { price: 100, country: 'NG' }],
];

for (const [name, body] of badBodies) {
  test(`returns 400 for ${name} and saves nothing`, async () => {
    const user = await newUser();
    const res = await calculate(body, tokenFor(user._id));
    assert.equal(res.status, 400);
    assert.equal(await Strategy.countDocuments(), 0);
  });
}

test('accepts a lowercase country code', async () => {
  const user = await newUser();
  const res = await calculate({ ...validBody, country: 'ng' }, tokenFor(user._id));
  assert.equal(res.status, 200);
  assert.equal(res.body.discountTier, 'HIGH');
});

test('returns 500 and saves nothing if pitch generation fails', async () => {
  generatePitch.mockRejectedValue(new Error('AI unavailable'));
  const user = await newUser(true);

  const res = await calculate(validBody, tokenFor(user._id));

  assert.equal(res.status, 500);
  assert.equal(await Strategy.countDocuments(), 0);
});

test('GET /strategies rejects a logged-out request', async () => {
  const res = await request(app).get('/api/strategies');
  assert.equal(res.status, 401);
});

test("GET /strategies returns only the caller's strategies, newest first", async () => {
  const me = await newUser();
  const someoneElse = await User.create({ username: 'B', email: 'b@example.com' });
  const base = { originalPrice: 100, suggestedPrice: 30, country: 'NG', pitch: 'p' };
  await Strategy.create({ ...base, user: me._id, productName: 'Old', createdAt: new Date('2026-01-01') });
  await Strategy.create({ ...base, user: me._id, productName: 'New', createdAt: new Date('2026-02-01') });
  await Strategy.create({ ...base, user: someoneElse._id, productName: 'Theirs', createdAt: new Date('2026-03-01') });

  const res = await request(app).get('/api/strategies').set('x-auth-token', tokenFor(me._id));

  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((s: any) => s.productName), ['New', 'Old']);
});

test('GET /countries returns the country list with names', async () => {
  const res = await request(app).get('/api/countries');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 200);
  const nigeria = res.body.find((c: any) => c.code === 'NG');
  assert.equal(nigeria.name, 'Nigeria');
});

test('GET /strategies returns 500 when the database fails', async () => {
  const findSpy = vi.spyOn(Strategy, 'find').mockImplementation(() => {
    throw new Error('db down');
  });
  onTestFinished(() => findSpy.mockRestore());   // put the real Strategy.find back

  const user = await newUser();
  const res = await request(app).get('/api/strategies').set('x-auth-token', tokenFor(user._id));

  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { message: 'Error' });
});
