import assert from 'node:assert/strict';
import { afterAll, beforeAll, test } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectTestDb, closeTestDb } from './helpers/db.js';

beforeAll(connectTestDb);
afterAll(closeTestDb);

test('reports ok when the database is connected', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', database: 'connected' });
});

test('reports degraded when the database is disconnected', async () => {
  await mongoose.disconnect();
  const res = await request(app).get('/health');
  assert.equal(res.status, 503);
  assert.deepEqual(res.body, { status: 'degraded', database: 'disconnected' });
});
