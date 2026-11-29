import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'react-hot-toast';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));

// Keep the options Auth gives Google, so a test can play Google's part.
type GoogleOptions = { onSuccess: (response: { access_token: string }) => Promise<void> };
const google = vi.hoisted(() => ({ options: null as unknown, openPopup: vi.fn() }));
vi.mock('@react-oauth/google', () => ({
  useGoogleLogin: (options: unknown) => {
    google.options = options;
    return google.openPopup;
  },
}));

import axios from 'axios';
import { Auth } from '../src/components/Auth';

const post = vi.mocked(axios.post);
const signInWithGoogle = (accessToken: string) =>
  (google.options as GoogleOptions).onSuccess({ access_token: accessToken });

afterEach(() => {
  vi.clearAllMocks();
});

function renderAuth(isOpen = true) {
  const onLogin = vi.fn();
  const onClose = vi.fn();
  render(<><Toaster /><Auth isOpen={isOpen} onClose={onClose} onLogin={onLogin} /></>);
  return { onLogin, onClose };
}

test('renders nothing when closed', () => {
  renderAuth(false);
  assert.equal(screen.queryByText('Join PriceParity'), null);
});

test('Continue with Google opens the Google sign-in popup', async () => {
  renderAuth();
  await userEvent.click(screen.getByRole('button', { name: /Continue with Google/ }));
  assert.equal(google.openPopup.mock.calls.length, 1);
});

test('after Google sign-in, sends the Google token to the server and logs the user in', async () => {
  const { onLogin } = renderAuth();
  post.mockResolvedValue({ data: { token: 'our-jwt', user: { email: 'ada@example.com' } } });

  await signInWithGoogle('google-access-token');

  assert.deepEqual(post.mock.calls[0], [
    'http://localhost:5000/api/auth/google',
    { token: 'google-access-token' },
  ]);
  assert.deepEqual(onLogin.mock.calls[0], ['our-jwt', { email: 'ada@example.com' }]);
});

test('if the server rejects the sign-in, shows an error and does not log in', async () => {
  const { onLogin } = renderAuth();
  post.mockRejectedValue(new Error('401'));

  await signInWithGoogle('google-access-token');

  assert.ok(await screen.findByText('Google Authentication failed'));
  assert.equal(onLogin.mock.calls.length, 0);
});

test('the close button calls onClose', async () => {
  const { onClose } = renderAuth();
  await userEvent.click(screen.getAllByRole('button')[0]);
  assert.equal(onClose.mock.calls.length, 1);
});
