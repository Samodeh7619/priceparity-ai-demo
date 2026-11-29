import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

vi.mock('../src/lemonsqueezy.js', () => ({ createLemonSqueezyCheckout: vi.fn() }));

import { createLemonSqueezyCheckout } from '../src/lemonsqueezy.js';
import app from '../src/app.js';

const createCheckout = vi.mocked(createLemonSqueezyCheckout);
const TOKEN = jwt.sign({ id: '64b7f0c2a1b2c3d4e5f60718' }, 'test-jwt-secret');

// geoip-lite knows this cloud-hosting address but has no country for it (country is ""),
// which is common for VPN and data-centre IPs.
const NO_COUNTRY_IP = '34.92.164.1';

afterEach(() => {
  vi.clearAllMocks();
});

test('widget: a visitor from an IP with no known country gets the full price', async () => {
  const res = await request(app).get('/api/widget').set('X-Forwarded-For', NO_COUNTRY_IP);
  assert.equal(res.status, 200);
  assert.match(res.text, /p \* 1 \* 1\)/);   // no discount, no currency conversion
});

test('checkout: a buyer from an IP with no known country can buy, with no discount', async () => {
  createCheckout.mockResolvedValue('https://checkout.example/abc');

  const res = await request(app).post('/api/checkout')
    .set('x-auth-token', TOKEN).set('X-Forwarded-For', NO_COUNTRY_IP)
    .send({ variantId: '2064307', email: 'ada@example.com' });

  assert.equal(res.status, 200);
  assert.equal(createCheckout.mock.calls[0][4], '');
});
