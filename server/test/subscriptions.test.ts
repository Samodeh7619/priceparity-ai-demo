import assert from 'node:assert/strict';
import { afterAll, afterEach, beforeAll, test, vi } from 'vitest';
import User from '../src/models/User.js';
import {
  RENEWAL_GRACE_MS, accessForSubscription, applyOrder, applyRefund, applySubscriptionEvent, orderExpiry,
} from '../src/services/subscriptions.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';

beforeAll(connectTestDb);
afterEach(async () => {
  await clearTestDb();
  vi.unstubAllEnvs();
});
afterAll(closeTestDb);

const DAY = 24 * 60 * 60 * 1000;
const newUser = () => User.create({ username: 'Ada', email: 'ada@example.com' });

// ---- accessForSubscription (no database) ----

test('the renewal grace period is two days', () => {
  assert.equal(RENEWAL_GRACE_MS, 2 * DAY);
});

test('an active subscription gives Pro until the renewal date plus grace', () => {
  const access = accessForSubscription('subscription_updated', { status: 'active', renews_at: '2099-01-01T00:00:00.000Z' });
  assert.deepEqual(access, { isPro: true, proExpiry: new Date(Date.parse('2099-01-01T00:00:00.000Z') + 2 * DAY) });
});

test('a cancelled subscription keeps Pro until the paid period ends, with no grace', () => {
  const access = accessForSubscription('subscription_cancelled', {
    status: 'cancelled', ends_at: '2099-06-01T00:00:00.000Z', renews_at: '2099-07-01T00:00:00.000Z',
  });
  assert.deepEqual(access, { isPro: true, proExpiry: new Date('2099-06-01T00:00:00.000Z') });
});

for (const status of ['expired', 'unpaid', 'paused']) {
  test(`a subscription with status "${status}" removes Pro`, () => {
    assert.deepEqual(accessForSubscription('subscription_updated', { status, renews_at: '2099-01-01T00:00:00.000Z' }), { isPro: false });
  });
}

test('subscription_expired removes Pro whatever the status says', () => {
  assert.deepEqual(accessForSubscription('subscription_expired', { status: 'active' }), { isPro: false });
});

test('an active subscription with no dates gives Pro without an end date', () => {
  assert.deepEqual(accessForSubscription('subscription_created', { status: 'active' }), { isPro: true });
});

// ---- orderExpiry (no database) ----

const NOW = new Date('2026-10-15T12:00:00.000Z');

test('the annual variant gives a year', () => {
  vi.stubEnv('LEMON_SQUEEZY_ANNUAL_VARIANT_ID', '2064330');
  assert.equal(orderExpiry('2064330', NOW).toISOString(), '2027-10-15T12:00:00.000Z');
});

test('any other variant gives 30 days', () => {
  vi.stubEnv('LEMON_SQUEEZY_ANNUAL_VARIANT_ID', '2064330');
  assert.equal(orderExpiry('2064307', NOW).toISOString(), '2026-11-14T12:00:00.000Z');
});

test('without an annual variant configured, every order gives 30 days', () => {
  vi.stubEnv('LEMON_SQUEEZY_ANNUAL_VARIANT_ID', '');
  assert.equal(orderExpiry('', NOW).toISOString(), '2026-11-14T12:00:00.000Z');
});

test('does not change the date it is given', () => {
  const now = new Date(NOW);
  orderExpiry('2064307', now);
  assert.equal(now.toISOString(), NOW.toISOString());
});

// ---- Database updates ----

test('applySubscriptionEvent ignores an event without a valid updated_at', async () => {
  const user = await newUser();
  const result = await applySubscriptionEvent(String(user._id), 'subscription_created', {
    id: 'sub-1', attributes: { status: 'active', updated_at: 'not a date' },
  });
  assert.equal(result, null);
  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('applySubscriptionEvent records the subscription and when it was last updated', async () => {
  const user = await newUser();
  await applySubscriptionEvent(String(user._id), 'subscription_created', {
    id: 777, attributes: { status: 'active', updated_at: '2026-10-01T00:00:00.000Z' },
  });
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, true);
  assert.equal(saved.subscriptionId, '777');
  assert.equal(saved.subscriptionUpdatedAt!.toISOString(), '2026-10-01T00:00:00.000Z');
});

test('applyRefund does nothing for a refund with no order or subscription id', async () => {
  const user = await newUser();
  await User.updateOne({ _id: user._id }, { isPro: true, lastPaymentReference: '' });

  assert.equal(await applyRefund('order_refunded', { attributes: {} }), null);
  assert.equal(await applyRefund('subscription_payment_refunded', { id: 'inv-1', attributes: {} }), null);
  assert.equal((await User.findById(user._id))!.isPro, true);
});

test('applyOrder gives Pro once per order id', async () => {
  const user = await newUser();
  const expiry = new Date('2099-01-01T00:00:00.000Z');

  const first = await applyOrder(String(user._id), 'order-1', expiry);
  const second = await applyOrder(String(user._id), 'order-1', new Date('2099-06-01T00:00:00.000Z'));

  assert.ok(first, 'the first delivery should apply');
  assert.equal(second, null);
  assert.equal((await User.findById(user._id))!.proExpiry!.toISOString(), expiry.toISOString());
});
