import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import axios from 'axios';

// lemonsqueezy.ts reads the API key once at load time, so set a fake one first.
vi.hoisted(() => {
  process.env.LEMON_SQUEEZY_API_KEY = 'test-ls-key';
});

import { createLemonSqueezyCheckout, verifyLemonSqueezyCheckout } from '../src/lemonsqueezy.js';

afterEach(() => {
  vi.restoreAllMocks();   // put the real axios and console back
});

// What Lemon Squeezy returns when a checkout is created
const okResponse = { data: { data: { attributes: { url: 'https://checkout.example/abc' } } } };

test('createLemonSqueezyCheckout sends the right request and returns the checkout URL', async () => {
  const post = vi.spyOn(axios, 'post').mockResolvedValue(okResponse as any);

  const url = await createLemonSqueezyCheckout('12345', '2064307', 'ada@example.com', 'user-1', '  low1 ');

  assert.equal(url, 'https://checkout.example/abc');
  const [endpoint, body, config] = post.mock.calls[0] as any[];
  assert.equal(endpoint, 'https://api.lemonsqueezy.com/v1/checkouts');
  assert.equal(body.data.type, 'checkouts');
  // The discount code is trimmed and uppercased; the user id rides along for the webhook
  assert.deepEqual(body.data.attributes.checkout_data, {
    email: 'ada@example.com',
    custom: { user_id: 'user-1' },
    discount_code: 'LOW1',
  });
  assert.deepEqual(body.data.relationships.store.data, { type: 'stores', id: '12345' });
  assert.deepEqual(body.data.relationships.variant.data, { type: 'variants', id: '2064307' });
  assert.equal(config.headers.Authorization, 'Bearer test-ls-key');
  assert.equal(config.headers.Accept, 'application/vnd.api+json');
  assert.equal(config.headers['Content-Type'], 'application/vnd.api+json');
});

for (const code of [undefined, '', '   ']) {
  test(`sends no discount_code for ${JSON.stringify(code)}`, async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue(okResponse as any);

    await createLemonSqueezyCheckout('12345', '2064307', 'ada@example.com', 'user-1', code);

    const body = (post.mock.calls[0] as any[])[1];
    assert.equal('discount_code' in body.data.attributes.checkout_data, false);
  });
}

test('createLemonSqueezyCheckout throws a generic error when Lemon Squeezy fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(axios, 'post').mockRejectedValue(new Error('network down'));

  await assert.rejects(
    createLemonSqueezyCheckout('12345', '2064307', 'ada@example.com', 'user-1'),
    { message: 'Could not initialize Lemon Squeezy payment' },
  );
});

test('verifyLemonSqueezyCheckout fetches the checkout by id', async () => {
  const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: { id: 'chk_1' } } } as any);

  const result = await verifyLemonSqueezyCheckout('chk_1');

  assert.deepEqual(result, { id: 'chk_1' });
  const [endpoint, config] = get.mock.calls[0] as any[];
  assert.equal(endpoint, 'https://api.lemonsqueezy.com/v1/checkouts/chk_1');
  assert.equal(config.headers.Authorization, 'Bearer test-ls-key');
});

test('verifyLemonSqueezyCheckout throws a generic error when the lookup fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(axios, 'get').mockRejectedValue(new Error('404'));

  await assert.rejects(verifyLemonSqueezyCheckout('chk_1'), { message: 'Verification failed' });
});
