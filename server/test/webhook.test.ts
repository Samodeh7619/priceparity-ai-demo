import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { afterAll, afterEach, beforeAll, test, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';

const WEBHOOK_SECRET = 'test-webhook-secret';   // same as test/setup-env.ts
const DAY = 24 * 60 * 60 * 1000;                // one day in milliseconds

// Real Lemon Squeezy variant IDs for this store
const MONTHLY_VARIANT_ID = 2064307; // "Monthly Subscription" variant of the Monthly product
const ANNUAL_VARIANT_ID = 2064330;  // "Annual Subscription" variant of the Yearly product

beforeAll(connectTestDb);
afterEach(async () => {
  await clearTestDb();
  vi.unstubAllEnvs();
});
afterAll(closeTestDb);

// Signs a body the way Lemon Squeezy does.
const sign = (raw: string, secret = WEBHOOK_SECRET) =>
  crypto.createHmac('sha256', secret).update(raw).digest('hex');

// Sends a webhook. Pass a signature, or leave it out to send none.
function sendWebhook(payload: object, signature?: string) {
  const raw = JSON.stringify(payload);
  const req = request(app).post('/api/webhook/lemonsqueezy').set('Content-Type', 'application/json');
  if (signature !== undefined) req.set('X-Signature', signature);
  return req.send(raw);
}

// Builds a Lemon Squeezy "order_created" message for a user.
function orderEvent(
  userId: unknown,
  opts: { eventId?: string; variantId?: number; eventName?: string } = {},
) {
const eventName = opts.eventName ?? 'order_created';
// Real Lemon Squeezy shape: orders nest the variant in first_order_item.
const attributes = { first_order_item: { variant_id: opts.variantId ?? MONTHLY_VARIANT_ID } };

  return {
    meta: { event_name: eventName, custom_data: { user_id: String(userId) } },
    data: { id: opts.eventId ?? 'evt-1', attributes },
  };

}

const newUser = () => User.create({ username: 'Ada', email: 'ada@example.com' });

test('a signed order_created upgrades the user to Pro for 30 days', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id, { eventId: 'evt-42' });

  const before = Date.now();
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  const after = Date.now();

  assert.equal(res.status, 200);
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, true);
  assert.equal(saved.lastPaymentReference, 'evt-42');
  // Expiry is 30 days from "now". We allow the few ms the request took.
  const expiry = saved.proExpiry!.getTime();
  assert.ok(expiry >= before + 30 * DAY - 1000 && expiry <= after + 30 * DAY + 1000);
});

test('rejects a webhook with no signature and leaves the user unchanged', async () => {
  const user = await newUser();
  const res = await sendWebhook(orderEvent(user._id));
  assert.equal(res.status, 401);
  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('rejects a webhook signed with the wrong secret', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id);
  const res = await sendWebhook(payload, sign(JSON.stringify(payload), 'attacker-secret'));
  assert.equal(res.status, 401);
});

test('rejects a webhook whose body was changed after signing', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id);
  const signature = sign(JSON.stringify(payload));
  payload.data.id = 'evt-tampered';                      // change the body after signing
  const res = await sendWebhook(payload, signature);
  assert.equal(res.status, 401);
});

test('rejects a signature of the wrong length', async () => {
  const user = await newUser();
  const res = await sendWebhook(orderEvent(user._id), 'abc');
  assert.equal(res.status, 401);
});

test('returns 503 when the webhook secret is not configured', async () => {
  vi.stubEnv('LEMON_SQUEEZY_WEBHOOK_SECRET', '');
  const payload = orderEvent('any');
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 503);
});

test('returns 400 when meta is missing', async () => {
  const payload = { data: { id: 'evt-1', attributes: {} } };
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 400);
});

test('returns 400 when the user id is missing', async () => {
  const payload: any = orderEvent('x');
  delete payload.meta.custom_data;
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 400);
});

test('returns 400 when the event id is missing and does not upgrade', async () => {
  const user = await newUser();
  const payload: any = orderEvent(user._id);
  delete payload.data.id;
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 400);
  assert.equal((await User.findById(user._id))!.isPro, false);
});


test('returns 400 for a user id that is not a valid id', async () => {
  const payload = orderEvent('not-an-id');
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 400);
});

test('ignores unrelated events', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id, { eventName: 'customer_updated' });
  const res = await sendWebhook(payload, sign(JSON.stringify(payload)));
  assert.equal(res.status, 200);
  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('the same event sent twice is applied only once', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id, { eventId: 'evt-7' });
  const signature = sign(JSON.stringify(payload));

  await sendWebhook(payload, signature);
  const firstExpiry = (await User.findById(user._id))!.proExpiry!.getTime();
  const res = await sendWebhook(payload, signature);

  assert.equal(res.status, 200);
  assert.equal(res.text, 'Already processed');
  assert.equal((await User.findById(user._id))!.proExpiry!.getTime(), firstExpiry);
});

test('an annual plan purchase gives a year of Pro', async () => {
  const user = await newUser();
  const payload = orderEvent(user._id, { variantId: ANNUAL_VARIANT_ID });
  const before = Date.now();
  await sendWebhook(payload, sign(JSON.stringify(payload)));
  const expiry = (await User.findById(user._id))!.proExpiry!.getTime();
  assert.ok(expiry >= before + 364 * DAY, 'annual plan got less than a year');
});


// ---- Subscription lifecycle: renewals, cancellation, expiry ----

const GRACE = 2 * DAY;   // matches RENEWAL_GRACE_MS in app.ts

// Builds a Lemon Squeezy subscription event. data.id is the subscription id, which is the
// same on every event for that subscription; updated_at is what tells the events apart.
function subscriptionEvent(
  userId: unknown,
  opts: { eventName?: string; status?: string; renewsAt?: string | null; endsAt?: string | null; updatedAt?: string; variantId?: number } = {},
) {
  return {
    meta: { event_name: opts.eventName ?? 'subscription_created', custom_data: { user_id: String(userId) } },
    data: {
      id: 'sub-1',
      attributes: {
        status: opts.status ?? 'active',
        variant_id: opts.variantId ?? MONTHLY_VARIANT_ID,
        renews_at: opts.renewsAt === undefined ? '2099-01-01T00:00:00.000Z' : opts.renewsAt,
        ends_at: opts.endsAt ?? null,
        updated_at: opts.updatedAt ?? '2026-10-01T00:00:00.000Z',
      },
    },
  };
}

const sendSigned = (payload: object) => sendWebhook(payload, sign(JSON.stringify(payload)));

test('subscription_created gives Pro until the renewal date plus grace', async () => {
  const user = await newUser();

  const res = await sendSigned(subscriptionEvent(user._id, { renewsAt: '2099-01-01T00:00:00.000Z' }));

  assert.equal(res.status, 200);
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, true);
  assert.equal(saved.proExpiry!.getTime(), new Date('2099-01-01T00:00:00.000Z').getTime() + GRACE);
  assert.equal(saved.subscriptionId, 'sub-1');
});

test('a renewal (subscription_updated) extends Pro to the new renewal date', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id, { renewsAt: '2098-01-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z' }));

  const res = await sendSigned(subscriptionEvent(user._id, {
    eventName: 'subscription_updated', renewsAt: '2098-02-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
  }));

  assert.equal(res.status, 200);
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, true);
  assert.equal(saved.proExpiry!.getTime(), new Date('2098-02-01T00:00:00.000Z').getTime() + GRACE);
});

test('a cancelled subscription keeps Pro until the paid period ends', async () => {
  const user = await newUser();

  await sendSigned(subscriptionEvent(user._id, {
    eventName: 'subscription_cancelled', status: 'cancelled', endsAt: '2099-06-01T00:00:00.000Z',
  }));

  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, true);
  assert.equal(saved.proExpiry!.getTime(), new Date('2099-06-01T00:00:00.000Z').getTime());
});

test('subscription_expired removes Pro', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id, { updatedAt: '2026-10-01T00:00:00.000Z' }));

  await sendSigned(subscriptionEvent(user._id, {
    eventName: 'subscription_expired', status: 'expired', updatedAt: '2026-12-01T00:00:00.000Z',
  }));

  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('an older subscription event arriving late does not overwrite a newer one', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id, {
    eventName: 'subscription_updated', renewsAt: '2098-02-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
  }));

  const res = await sendSigned(subscriptionEvent(user._id, {
    renewsAt: '2098-01-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z',
  }));

  assert.equal(res.text, 'Already processed');
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.proExpiry!.getTime(), new Date('2098-02-01T00:00:00.000Z').getTime() + GRACE);
});

test('the same subscription event delivered twice changes nothing the second time', async () => {
  const user = await newUser();
  const payload = subscriptionEvent(user._id);
  await sendSigned(payload);
  const firstExpiry = (await User.findById(user._id))!.proExpiry!.getTime();

  const res = await sendSigned(payload);

  assert.equal(res.status, 200);
  assert.equal(res.text, 'Already processed');
  assert.equal((await User.findById(user._id))!.proExpiry!.getTime(), firstExpiry);
});

test('an annual subscription gives Pro until its yearly renewal date', async () => {
  const user = await newUser();
  const before = Date.now();
  const inOneYear = new Date(before + 365 * DAY).toISOString();

  await sendSigned(subscriptionEvent(user._id, { variantId: ANNUAL_VARIANT_ID, renewsAt: inOneYear }));

  const expiry = (await User.findById(user._id))!.proExpiry!.getTime();
  assert.ok(expiry >= before + 364 * DAY, 'annual subscription got less than a year');
});

test('returns 400 for a subscription event without a user id', async () => {
  const payload: any = subscriptionEvent('x');
  delete payload.meta.custom_data;
  const res = await sendSigned(payload);
  assert.equal(res.status, 400);
});


// ---- Refunds ----

// Builds a Lemon Squeezy refund event. order_refunded sends the order (data.id = order id);
// subscription_payment_refunded sends the invoice, which names its subscription.
function refundEvent(
  eventName: 'order_refunded' | 'subscription_payment_refunded',
  opts: { orderId?: string; subscriptionId?: string; refunded?: boolean } = {},
) {
  const refunded = opts.refunded ?? true;
  const attributes = eventName === 'order_refunded'
    ? { status: refunded ? 'refunded' : 'partial_refund', refunded }
    : { status: refunded ? 'refunded' : 'partial_refund', refunded, subscription_id: opts.subscriptionId ?? 'sub-1' };
  return {
    meta: { event_name: eventName },
    data: { id: opts.orderId ?? 'inv-1', attributes },
  };
}

test('a full refund of the order that gave Pro removes Pro straight away', async () => {
  const user = await newUser();
  await sendSigned(orderEvent(user._id, { eventId: 'order-9' }));

  const res = await sendSigned(refundEvent('order_refunded', { orderId: 'order-9' }));

  assert.equal(res.status, 200);
  const saved = (await User.findById(user._id))!;
  assert.equal(saved.isPro, false);
  assert.ok(saved.proExpiry!.getTime() <= Date.now());
});

test('a full refund of a subscription payment removes Pro', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id));   // subscription 'sub-1'

  const res = await sendSigned(refundEvent('subscription_payment_refunded'));

  assert.equal(res.status, 200);
  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('a partial refund keeps Pro', async () => {
  const user = await newUser();
  await sendSigned(orderEvent(user._id, { eventId: 'order-9' }));

  const res = await sendSigned(refundEvent('order_refunded', { orderId: 'order-9', refunded: false }));

  assert.equal(res.status, 200);
  assert.equal((await User.findById(user._id))!.isPro, true);
});

test('a refund for an unknown purchase changes nobody', async () => {
  const user = await newUser();
  await sendSigned(orderEvent(user._id, { eventId: 'order-9' }));

  const res = await sendSigned(refundEvent('order_refunded', { orderId: 'someone-elses-order' }));

  assert.equal(res.text, 'No matching purchase');
  assert.equal((await User.findById(user._id))!.isPro, true);
});

test('cancelling a refunded subscription afterwards does not give Pro back', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id, { updatedAt: '2026-10-01T00:00:00.000Z' }));
  await sendSigned(refundEvent('subscription_payment_refunded'));

  // Lemon Squeezy then cancels the subscription, with access "until" the period end.
  await sendSigned(subscriptionEvent(user._id, {
    eventName: 'subscription_cancelled', status: 'cancelled', endsAt: '2099-06-01T00:00:00.000Z',
    updatedAt: '2026-10-02T00:00:00.000Z',
  }));

  assert.equal((await User.findById(user._id))!.isPro, false);
});

test('a new subscription after a refund gives Pro again', async () => {
  const user = await newUser();
  await sendSigned(subscriptionEvent(user._id, { updatedAt: '2026-10-01T00:00:00.000Z' }));
  await sendSigned(refundEvent('subscription_payment_refunded'));

  const fresh: any = subscriptionEvent(user._id, { updatedAt: '2026-11-01T00:00:00.000Z' });
  fresh.data.id = 'sub-2';
  await sendSigned(fresh);

  assert.equal((await User.findById(user._id))!.isPro, true);
});
