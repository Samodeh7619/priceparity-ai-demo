import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Replace the real Lemon Squeezy helper with a fake that records its calls.
vi.mock('../src/lemonsqueezy.js', () => ({ createLemonSqueezyCheckout: vi.fn() }));

import { createLemonSqueezyCheckout } from '../src/lemonsqueezy.js';
import app from '../src/app.js';

const createCheckout = vi.mocked(createLemonSqueezyCheckout);

const USER_ID = '64b7f0c2a1b2c3d4e5f60718';                  // any valid-looking MongoDB id
const TOKEN = jwt.sign({ id: USER_ID }, 'test-jwt-secret');  // logged-in user
const MONTHLY_VARIANT_ID = '2064307';                        // real monthly variant, sent as text

afterEach(() => {
  vi.clearAllMocks();   // forget recorded calls between tests
  vi.unstubAllEnvs();   // undo any env var changes
});

// Sends a checkout request. Pass null as token to send it logged out, and an ip to
// pretend the buyer is there (the way Render's proxy reports it).
function checkout(body: object, token: string | null = TOKEN, ip?: string) {
  const req = request(app).post('/api/checkout');
  if (token) req.set('x-auth-token', token);
  if (ip) req.set('X-Forwarded-For', ip);
  return req.send(body);
}

const validBody = { variantId: MONTHLY_VARIANT_ID, email: 'ada@example.com' };

test('a valid request creates a checkout and returns its URL', async () => {
  createCheckout.mockResolvedValue('https://checkout.example/abc');

  const res = await checkout(validBody);

  assert.equal(res.status, 200);
  assert.equal(res.body.url, 'https://checkout.example/abc');
  // Exactly what was sent to Lemon Squeezy: store, variant, email, user, no discount
  assert.deepEqual(createCheckout.mock.calls[0], ['12345', MONTHLY_VARIANT_ID, 'ada@example.com', USER_ID, '']);
});

test('rejects a logged-out request and creates no checkout', async () => {
  const res = await checkout(validBody, null);
  assert.equal(res.status, 401);
  assert.equal(createCheckout.mock.calls.length, 0);
});

const badBodies: Array<[string, object]> = [
  ['variantId with letters',      { ...validBody, variantId: 'abc' }],
  ['variantId sent as a number',  { ...validBody, variantId: 2064307 }],
  ['missing variantId',           { email: 'ada@example.com', discountTier: 'NONE' }],
  ['email without @',             { ...validBody, email: 'not-an-email' }],
  ['email over 320 characters',   { ...validBody, email: 'a'.repeat(320) + '@x.com' }],
];

for (const [name, body] of badBodies) {
  test(`returns 400 for ${name}`, async () => {
    const res = await checkout(body);
    assert.equal(res.status, 400);
    assert.equal(createCheckout.mock.calls.length, 0);
  });
}

// Real IPs from the geoip database, one per pricing tier.
const NIGERIA_IP = '105.112.1.1';   // HIGH
const BRAZIL_IP = '177.10.10.10';   // MID
const JAPAN_IP = '133.242.1.1';     // LOW
const US_IP = '8.8.8.8';            // NONE

const tierCases: Array<[string, string, string]> = [
  ['Nigeria (HIGH)', NIGERIA_IP, 'TEST-HIGH'],
  ['Brazil (MID)',   BRAZIL_IP,  'TEST-MID'],
  ['Japan (LOW)',    JAPAN_IP,   'TEST-LOW'],
  ['the US (NONE)',  US_IP,      ''],
];

for (const [place, ip, expectedCode] of tierCases) {
  test(`a buyer in ${place} gets the matching discount code`, async () => {
    createCheckout.mockResolvedValue('https://checkout.example/abc');
    await checkout(validBody, TOKEN, ip);
    assert.equal(createCheckout.mock.calls[0][4], expectedCode);   // 5th argument = discount code
  });
}

test('the annual plan never gets a tier discount on top of its own price', async () => {
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  await checkout({ ...validBody, variantId: '2064330' }, TOKEN, NIGERIA_IP);
  assert.equal(createCheckout.mock.calls[0][4], '');
});

test('a tier with no discount code configured gets no discount', async () => {
  vi.stubEnv('LEMON_SQUEEZY_DISCOUNT_HIGH', '');
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  await checkout(validBody, TOKEN, NIGERIA_IP);
  assert.equal(createCheckout.mock.calls[0][4], '');
});

test('returns 500 when Lemon Squeezy fails', async () => {
  createCheckout.mockRejectedValue(new Error('Could not initialize Lemon Squeezy payment'));
  const res = await checkout(validBody);
  assert.equal(res.status, 500);
});

// Supertest calls come from 127.0.0.1, which has no country, so the buyer gets no discount
// whatever tier the request body claims.
test('the server decides the discount tier, not the client', async () => {
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  await checkout({ ...validBody, discountTier: 'HIGH' });
  assert.equal(createCheckout.mock.calls[0][4], '');   // US visitor: no discount code
});

test('rejects a validly signed token that has no user id', async () => {
  const tokenWithoutId = jwt.sign({}, 'test-jwt-secret');

  const res = await checkout(validBody, tokenWithoutId);

  assert.equal(res.status, 401);
  assert.equal(createCheckout.mock.calls.length, 0);   // no checkout was created
});
