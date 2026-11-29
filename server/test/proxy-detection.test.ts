import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Fake both outside services: proxycheck.io and Lemon Squeezy.
vi.mock('../src/proxyCheck.js', () => ({ isAnonymousIp: vi.fn() }));
vi.mock('../src/lemonsqueezy.js', () => ({ createLemonSqueezyCheckout: vi.fn() }));

import { isAnonymousIp } from '../src/proxyCheck.js';
import { createLemonSqueezyCheckout } from '../src/lemonsqueezy.js';
import app from '../src/app.js';

const behindVpn = vi.mocked(isAnonymousIp);
const createCheckout = vi.mocked(createLemonSqueezyCheckout);

const NIGERIA_IP = '105.112.1.1';   // HIGH discount
const US_IP = '8.8.8.8';            // no discount
const TOKEN = jwt.sign({ id: '64b7f0c2a1b2c3d4e5f60718' }, 'test-jwt-secret');

afterEach(() => {
  vi.clearAllMocks();
});

const widget = (ip: string, query = '') => request(app).get(`/api/widget${query}`).set('X-Forwarded-For', ip);

const checkout = (ip: string, variantId = '2064307') =>
  request(app).post('/api/checkout').set('x-auth-token', TOKEN).set('X-Forwarded-For', ip)
    .send({ variantId, email: 'ada@example.com' });

// ---- Widget ----

test('widget: a visitor in Nigeria without a VPN sees the Nigeria price', async () => {
  behindVpn.mockResolvedValue(false);
  const res = await widget(NIGERIA_IP);
  assert.match(res.text, /Residents of Nigeria/);
  assert.equal(behindVpn.mock.calls[0][0], NIGERIA_IP);
});

test('widget: a Nigerian IP behind a VPN sees the full price, not the Nigeria price', async () => {
  behindVpn.mockResolvedValue(true);
  const res = await widget(NIGERIA_IP);
  assert.equal(res.status, 200);
  assert.doesNotMatch(res.text, /Nigeria/);
  assert.match(res.text, /p \* 1 \* 1\)/);   // no discount, no currency conversion
});

test('widget: a visitor who would pay full price anyway is not looked up', async () => {
  await widget(US_IP);
  assert.equal(behindVpn.mock.calls.length, 0);
});

test('widget: test_country previews skip the lookup', async () => {
  await widget(NIGERIA_IP, '?test_country=NG');
  assert.equal(behindVpn.mock.calls.length, 0);
});

// ---- Checkout ----

test('checkout: a buyer in Nigeria without a VPN gets the HIGH discount code', async () => {
  behindVpn.mockResolvedValue(false);
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  await checkout(NIGERIA_IP);
  assert.equal(createCheckout.mock.calls[0][4], 'TEST-HIGH');
});

test('checkout: a Nigerian IP behind a VPN gets no discount code but can still buy', async () => {
  behindVpn.mockResolvedValue(true);
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  const res = await checkout(NIGERIA_IP);
  assert.equal(res.status, 200);
  assert.equal(res.body.url, 'https://checkout.example/abc');
  assert.equal(createCheckout.mock.calls[0][4], '');
});

test('checkout: buyers who get no discount anyway are not looked up', async () => {
  createCheckout.mockResolvedValue('https://checkout.example/abc');
  await checkout(US_IP);
  await checkout(NIGERIA_IP, '2064330');   // annual plan never gets a tier code
  assert.equal(behindVpn.mock.calls.length, 0);
});
