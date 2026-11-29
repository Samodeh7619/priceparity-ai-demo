import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import request from 'supertest';

// Must run before the app loads, because the app reads this setting once at startup.
vi.hoisted(() => {
  process.env.ALLOW_TEST_COUNTRY = 'true';
});

import app from '../src/app.js';

test('test_country overrides the visitor location when enabled', async () => {
  const res = await request(app).get('/api/widget?test_country=ng');
  assert.equal(res.status, 200);
  assert.match(res.text, /p \* 0\.3 \* 1339\)/);     // Nigeria, even from 127.0.0.1
});

test('an unlisted test_country gets no discount', async () => {
  const res = await request(app).get('/api/widget?test_country=XX');
  assert.equal(res.status, 200);
  assert.match(res.text, /p \* 1 \* 1\)/);
});

test('a malformed test_country returns an empty 500', async () => {
  const res = await request(app).get('/api/widget?test_country=ZZZZ');
  assert.equal(res.status, 500);
  assert.equal(res.text, '');
});
