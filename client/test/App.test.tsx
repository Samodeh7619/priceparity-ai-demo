import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Fake the server: every axios call is recorded and answered by the test.
vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
// Google sign-in needs Google's real popup, so the Auth modal's hook is faked too.
vi.mock('@react-oauth/google', () => ({ useGoogleLogin: () => vi.fn() }));
// The real jsPDF builds the guide; only the browser download is replaced, so a test can read the PDF.
const savedPdfs = vi.hoisted(() => [] as Array<{ name: string; content: string }>);
vi.mock('jspdf', async (importOriginal) => {
  const real = await importOriginal<typeof import('jspdf')>();
  class TestPDF extends real.jsPDF {
    constructor(...args: any[]) {
      super(...args);
      (this as any).save = (name: string) => savedPdfs.push({ name, content: this.output() });
    }
  }
  return { ...real, jsPDF: TestPDF };
});

import axios from 'axios';
import App from '../src/App';

const get = vi.mocked(axios.get);
const post = vi.mocked(axios.post);

const API = 'http://localhost:5000/api';
const TOKEN = 'test-token';
const ADA = { username: 'Ada Lovelace', email: 'ada@example.com', isPro: false };
const PRO_ADA = { ...ADA, isPro: true, proExpiry: '2099-01-31T12:00:00.000Z' };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
  savedPdfs.length = 0;
  document.querySelectorAll('script[src*="/api/widget"]').forEach((s) => s.remove());
});

// Answers the GET requests the app makes on load. Pass null for a token the server rejects.
function serverAnswers(user: object | null = ADA, strategies: object[] = []) {
  get.mockImplementation(async (url: string) => {
    if (url === `${API}/countries`) return { data: [{ code: 'NG', name: 'Nigeria' }, { code: 'US', name: 'United States' }] };
    if (url === `${API}/auth/me`) {
      if (!user) throw { response: { status: 401 } };
      return { data: user };
    }
    if (url === `${API}/strategies`) return { data: strategies };
    throw new Error(`unexpected GET ${url}`);
  });
}

// Renders the dashboard as a signed-in user and waits until it has loaded.
async function renderSignedIn(user: object = ADA, strategies: object[] = []) {
  localStorage.setItem('parity_token', TOKEN);
  serverAnswers(user, strategies);
  render(<App />);
  await screen.findByText(/Hi, Ada/i);
}

// ---- Signed out ----

test('signed out: shows the landing page and opens sign-in from the Sign In button', async () => {
  serverAnswers(null);
  render(<App />);

  await userEvent.click(screen.getByRole('button', { name: 'Sign In' }));

  assert.ok(screen.getByText('Join PriceParity'));
  assert.ok(screen.getByRole('button', { name: /Continue with Google/ }));
});

test('signed out: loads the price widget so visitors see their local price', () => {
  serverAnswers(null);
  render(<App />);

  const widget = document.querySelector('script[src*="/api/widget"]');
  assert.equal(widget?.getAttribute('src'), `${API}/widget`);
});

test('the footer links to the privacy policy', () => {
  serverAnswers(null);
  render(<App />);
  assert.equal(screen.getByRole('link', { name: /Privacy/ }).getAttribute('href'), '/privacy.html');
});

// ---- Signed in ----

test('signed in: loads the profile with the saved token and greets the user', async () => {
  await renderSignedIn();
  assert.ok(get.mock.calls.some(([url, config]: any[]) =>
    url === `${API}/auth/me` && config.headers['x-auth-token'] === TOKEN));
  assert.equal(document.querySelector('script[src*="/api/widget"]'), null);   // no widget once signed in
});

test('a rejected (expired) token signs the user out', async () => {
  localStorage.setItem('parity_token', TOKEN);
  serverAnswers(null);   // /auth/me answers 401
  render(<App />);

  await waitFor(() => assert.equal(localStorage.getItem('parity_token'), null));
});

test('Generate Strategy sends the product to the server and shows the local price', async () => {
  await renderSignedIn();
  post.mockResolvedValue({ data: { suggestedPrice: 3.6, localPriceFormatted: '₦ 5,400', countryName: 'Nigeria', localizedPitch: 'Great value', isPro: false } });

  await userEvent.type(screen.getByPlaceholderText('Product Title...'), 'Ebook');
  await userEvent.type(screen.getByPlaceholderText('USD Price'), '12');
  await userEvent.click(screen.getByRole('button', { name: 'Generate Strategy' }));

  assert.deepEqual(post.mock.calls[0], [
    `${API}/calculate`,
    { productName: 'Ebook', price: 12, country: 'NG' },
    { headers: { 'x-auth-token': TOKEN } },
  ]);
  assert.ok(await screen.findByText('₦ 5,400'));
  assert.ok(screen.getByText(/Fair Price for Nigeria/));
});

// ---- Checkout ----

const plans: Array<[string, RegExp, string]> = [
  ['Monthly', /\$12\/mo/, '2064307'],
  ['Annual', /\$99\/yr/, '2064330'],
];

for (const [plan, label, variantId] of plans) {
  test(`${plan} plan: asks the server for a checkout and goes to it`, async () => {
    await renderSignedIn();
    post.mockResolvedValue({ data: { url: `https://checkout.example/${variantId}` } });

    await userEvent.click(screen.getByText(label));

    // Only the plan and email are sent; the server picks the discount, never the browser.
    assert.deepEqual(post.mock.calls[0], [
      `${API}/checkout`,
      { variantId, email: ADA.email },
      { headers: { 'x-auth-token': TOKEN } },
    ]);
    await waitFor(() => assert.equal(window.location.href, `https://checkout.example/${variantId}`));
  });
}

test('a failed checkout shows an error and stays on the page', async () => {
  await renderSignedIn();
  const before = window.location.href;
  post.mockRejectedValue(new Error('500'));

  await userEvent.click(screen.getByText(/\$12\/mo/));

  assert.ok(await screen.findByText('Could not start checkout. Please try again.'));
  assert.equal(window.location.href, before);
});

test('a failed Generate Strategy shows an error', async () => {
  await renderSignedIn();
  post.mockRejectedValue(new Error('500'));

  await userEvent.type(screen.getByPlaceholderText('Product Title...'), 'Ebook');
  await userEvent.type(screen.getByPlaceholderText('USD Price'), '12');
  await userEvent.click(screen.getByRole('button', { name: 'Generate Strategy' }));

  assert.ok(await screen.findByText('Generation failed'));
});

test('Upgrade Pro offers both plans, and Annual starts the annual checkout', async () => {
  await renderSignedIn();
  post.mockResolvedValue({ data: { url: 'https://checkout.example/annual' } });

  await userEvent.click(screen.getByRole('button', { name: 'Upgrade Pro' }));
  await userEvent.click(await screen.findByRole('button', { name: /Annual \(Best Value\)/ }));

  assert.deepEqual(post.mock.calls[0][1], { variantId: '2064330', email: ADA.email });
});

// ---- Pro users ----

test('a Pro user sees their expiry date and the website setup instead of Upgrade', async () => {
  await renderSignedIn(PRO_ADA);

  assert.ok(screen.getByText(/Active until/));
  assert.equal(screen.queryByRole('button', { name: 'Upgrade Pro' }), null);
  assert.ok(screen.getByText('Website Pricing Setup'));
});

test('Copy Demo Widget Script copies the widget script tag', async () => {
  const user = userEvent.setup();
  await renderSignedIn(PRO_ADA);
  const writeText = vi.spyOn(navigator.clipboard, 'writeText');

  await user.click(screen.getByRole('button', { name: 'Copy Demo Widget Script' }));

  assert.equal(writeText.mock.calls[0][0], `<script src="${API}/widget"></script>`);
  assert.ok(await screen.findByText('Script copied to clipboard!'));
});

test('Download Subscriber Guide PDF saves a guide that contains the widget script', async () => {
  await renderSignedIn(PRO_ADA);

  await userEvent.click(screen.getByRole('button', { name: /Download Subscriber Guide PDF/ }));

  assert.equal(savedPdfs.length, 1);
  assert.equal(savedPdfs[0].name, 'priceparity-subscriber-guide.pdf');
  assert.ok(savedPdfs[0].content.includes('/api/widget'), 'the guide should include the script tag');
});

test('shows the recent strategies the user generated', async () => {
  await renderSignedIn(ADA, [
    { _id: 's1', productName: 'Ebook', suggestedPrice: 3.6, country: 'NG', pitch: 'Great value in Lagos' },
  ]);

  assert.ok(await screen.findByText('Recent Optimizations'));
  assert.ok(screen.getByText('Ebook'));
  assert.ok(screen.getByText(/Great value in Lagos/));
});

test('returning from checkout re-checks Pro status and confirms the upgrade', async () => {
  window.history.replaceState({}, '', '/?success=true');
  await renderSignedIn(PRO_ADA);

  assert.ok(await screen.findByText('Subscription Active! Welcome to Pro.'));
  assert.equal(window.location.search, '');   // the success flag is removed from the address
});

// ---- Sign-out and help ----

test('Logout signs the user out', async () => {
  await renderSignedIn();
  await userEvent.click(screen.getByRole('button', { name: 'Logout' }));
  assert.equal(localStorage.getItem('parity_token'), null);
});

test('signs the user out after 5 minutes without activity', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await renderSignedIn();

  vi.advanceTimersByTime(5 * 60 * 1000);

  assert.equal(localStorage.getItem('parity_token'), null);
});

test('Help Center opens customer support with the support email', async () => {
  serverAnswers(null);
  render(<App />);

  await userEvent.click(screen.getByRole('button', { name: /Help Center/ }));

  assert.ok(screen.getByText('Customer Support'));
  assert.ok(screen.getAllByText('support@example.com').length > 0);
});

test('demo support explains that external chat is disabled', async () => {
  await renderSignedIn();

  await userEvent.click(screen.getAllByRole('button', { name: /Help Center/ })[0]);
  await userEvent.click(screen.getByRole('button', { name: /Demo Support/ }));

  assert.ok(await screen.findByText('Live chat is disabled in this demo.'));
});
