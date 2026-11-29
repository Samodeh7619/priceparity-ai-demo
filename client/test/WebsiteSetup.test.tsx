import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'react-hot-toast';

vi.mock('../src/subscriberGuide', () => ({ downloadSubscriberGuide: vi.fn() }));

import { downloadSubscriberGuide } from '../src/subscriberGuide';
import { WebsiteSetup } from '../src/components/WebsiteSetup';

const SCRIPT_TAG = '<script src="http://localhost:5000/api/widget"></script>';

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(downloadSubscriberGuide).mockClear();
});

const renderSetup = () => render(<><Toaster /><WebsiteSetup /></>);

test('shows the price marker and the exact script tag to install', () => {
  renderSetup();
  assert.ok(screen.getByText('<span data-pp-price="100"></span>'));
  assert.ok(screen.getByText(SCRIPT_TAG));
});

test('Copy Demo Widget Script copies the script tag and confirms it', async () => {
  const user = userEvent.setup();
  renderSetup();
  const writeText = vi.spyOn(navigator.clipboard, 'writeText');

  await user.click(screen.getByRole('button', { name: 'Copy Demo Widget Script' }));

  assert.equal(writeText.mock.calls[0][0], SCRIPT_TAG);
  assert.ok(await screen.findByText('Script copied to clipboard!'));
});

test('Download WordPress Plugin links to the latest public plugin release', () => {
  renderSetup();
  assert.equal(
    screen.getByRole('link', { name: 'Download WordPress Plugin' }).getAttribute('href'),
    'https://example.com/priceparity-ai.zip',
  );
});

test('Download Subscriber Guide PDF builds the guide', async () => {
  renderSetup();
  await userEvent.click(screen.getByRole('button', { name: /Download Subscriber Guide PDF/ }));
  assert.equal(vi.mocked(downloadSubscriberGuide).mock.calls.length, 1);
});
