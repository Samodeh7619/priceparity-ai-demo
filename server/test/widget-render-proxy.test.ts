import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import request from 'supertest';

// Render's real chain (seen in production logs): visitor, then Cloudflare, then Render's balancer.
// Supertest's own connection plays the part of the local proxy, making three hops in total.
vi.hoisted(() => {
  process.env.TRUST_PROXY_HOPS = '3';
});

import app from '../src/app.js';

const NIGERIA_IP = '105.112.1.1';
const CLOUDFLARE_IP = '172.71.146.176';
const RENDER_BALANCER_IP = '10.31.245.18';

test('finds the real visitor behind Render and Cloudflare', async () => {
  const res = await request(app).get('/api/widget')
    .set('X-Forwarded-For', `${NIGERIA_IP}, ${CLOUDFLARE_IP}, ${RENDER_BALANCER_IP}`);
  assert.match(res.text, /Residents of Nigeria/);
});

test('ignores an address the visitor adds to X-Forwarded-For themselves', async () => {
  const res = await request(app).get('/api/widget')
    .set('X-Forwarded-For', `8.8.8.8, ${NIGERIA_IP}, ${CLOUDFLARE_IP}, ${RENDER_BALANCER_IP}`);
  assert.match(res.text, /Residents of Nigeria/);
});
