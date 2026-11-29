import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import request from 'supertest';

vi.hoisted(() => {
  process.env.TRUST_PROXY_HOPS = '3';
});

import app from '../src/app.js';

const NIGERIA_IP = '105.112.1.1';
const US_IP = '8.8.8.8';
const CLOUDFLARE_IP = '172.71.146.176';
const RENDER_BALANCER_IP = '10.31.245.18';

// Requests the widget script, pretending to come from `ip` if given.
function getWidget(query = '', ip?: string) {
  const req = request(app).get('/api/widget' + query);
  if (ip) req.set('X-Forwarded-For', ip);
  return req;
}

test('serves JavaScript that any website can load', async () => {
  const res = await getWidget();
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /application\/javascript/);
  assert.equal(res.headers['access-control-allow-origin'], '*');
});

test('a Nigerian visitor gets the HIGH discount in naira', async () => {
  const res = await getWidget('?price=10', NIGERIA_IP);
  assert.match(res.text, /p \* 0\.3 \* 1339\)/);     // 70% off, then to naira
  assert.match(res.text, /"₦ "/);
  assert.match(res.text, /Residents of Nigeria/);
  assert.match(res.text, /price=10&/);               // the price is carried through
});

test('a US visitor gets no discount', async () => {
  const res = await getWidget('', US_IP);
  assert.match(res.text, /p \* 1 \* 1\)/);
  assert.match(res.text, /Residents of United States/);
});

test('an unknown location falls back to US pricing and the default price', async () => {
  const res = await getWidget();                     // 127.0.0.1 has no country
  assert.match(res.text, /p \* 1 \* 1\)/);
  assert.match(res.text, /price=12&/);               // default price is 12
});

test('rejects a negative price', async () => {
  const res = await getWidget('?price=-5');
  assert.equal(res.status, 400);
});

test('rejects a price over 100,000,000', async () => {
  const res = await getWidget('?price=100000001');
  assert.equal(res.status, 400);
});

test('test_country is refused when the override is disabled', async () => {
  const res = await getWidget('?test_country=NG');
  assert.equal(res.status, 400);
});

test('rejects a price that is not a number', async () => {
  const res = await getWidget('?price=abc');
  assert.equal(res.status, 400);
});

// Here the visitor claims a Nigerian IP and the proxy appended the real US IP.
test('ignores a spoofed X-Forwarded-For address', async () => {
  const res = await getWidget('', `${NIGERIA_IP}, ${US_IP}, ${CLOUDFLARE_IP}, ${RENDER_BALANCER_IP}`);
  assert.match(res.text, /p \* 1 \* 1\)/);           // should price for the real US visitor
  assert.match(res.text, /Residents of United States/);
});

test('rejects a price of zero instead of defaulting to 12', async () => {
  const res = await getWidget('?price=0');
  assert.equal(res.status, 400);
});
