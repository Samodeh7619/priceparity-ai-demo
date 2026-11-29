import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Toaster } from 'react-hot-toast';

// Fake the server.
vi.mock('axios', () => ({ default: { post: vi.fn() } }));

import axios from 'axios';
import { startCheckout } from '../src/checkout';

const post = vi.mocked(axios.post);
const CHECKOUT = 'http://localhost:5000/api/checkout';

afterEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
});

// Renders the toast area so a test can read the messages startCheckout shows.
const showToasts = () => render(<Toaster />);

test('a signed-out visitor is asked to sign in and no checkout is requested', async () => {
  showToasts();
  const onSignInNeeded = vi.fn();

  await startCheckout('monthly', null, undefined, onSignInNeeded);

  assert.equal(onSignInNeeded.mock.calls.length, 1);
  assert.equal(post.mock.calls.length, 0);
  assert.ok(await screen.findByText('Please sign in to upgrade.'));
});

test('a user without an email is asked to sign in too', async () => {
  const onSignInNeeded = vi.fn();
  await startCheckout('monthly', 'token', undefined, onSignInNeeded);
  assert.equal(onSignInNeeded.mock.calls.length, 1);
  assert.equal(post.mock.calls.length, 0);
});

const plans: Array<['monthly' | 'annual', string]> = [['monthly', '2064307'], ['annual', '2064330']];

for (const [plan, variantId] of plans) {
  test(`${plan}: sends only the plan's variant and the email, then goes to the checkout`, async () => {
    post.mockResolvedValue({ data: { url: `https://checkout.example/${plan}` } });

    await startCheckout(plan, 'token-1', 'ada@example.com', vi.fn());

    assert.deepEqual(post.mock.calls[0], [
      CHECKOUT,
      { variantId, email: 'ada@example.com' },
      { headers: { 'x-auth-token': 'token-1' } },
    ]);
    await waitFor(() => assert.equal(window.location.href, `https://checkout.example/${plan}`));
  });
}

test('a failed request shows an error and stays on the page', async () => {
  showToasts();
  const before = window.location.href;
  post.mockRejectedValue(new Error('500'));

  await startCheckout('monthly', 'token-1', 'ada@example.com', vi.fn());

  assert.ok(await screen.findByText('Could not start checkout. Please try again.'));
  assert.equal(window.location.href, before);
});
