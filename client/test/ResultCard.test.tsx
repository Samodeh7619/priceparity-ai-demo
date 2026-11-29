import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResultCard } from '../src/components/ResultCard';
import type { PricingResult } from '../src/types';

const RESULT: PricingResult = {
  suggestedPrice: 3.6, discountPercentage: 70, multiplier: 0.3, productName: 'Ebook',
  localizedPitch: 'Great value in Lagos', localPriceFormatted: '₦ 5,400', countryName: 'Nigeria',
};

function renderCard(values: { result?: PricingResult | null; isPro?: boolean } = {}) {
  const props = { result: RESULT, country: 'NG', isPro: false, ...values, onUnlock: vi.fn(), onGetWidget: vi.fn() };
  render(<ResultCard {...props} />);
  return props;
}

test('before a strategy is generated it shows a prompt', () => {
  renderCard({ result: null });
  assert.ok(screen.getByText('Enter details to see localized strategy.'));
});

test('shows the local price and the country it is for', () => {
  renderCard();
  assert.ok(screen.getByText('₦ 5,400'));
  assert.ok(screen.getByText('Fair Price for Nigeria'));
});

test('falls back to the dollar price and the country code when the server sends no local ones', () => {
  renderCard({ result: { ...RESULT, localPriceFormatted: undefined, countryName: undefined } });
  assert.ok(screen.getByText('$3.6'));
  assert.ok(screen.getByText('Fair Price for NG'));
});

test('for a non-Pro user the pitch is blurred and Unlock Pro Features starts an upgrade', async () => {
  const props = renderCard({ isPro: false });

  const pitch = screen.getByText(/Great value in Lagos/).parentElement!;
  assert.match(pitch.className, /blur-2xl/);
  await userEvent.click(screen.getByRole('button', { name: 'Unlock Pro Features' }));
  assert.equal(props.onUnlock.mock.calls.length, 1);
});

test('a Pro user sees the pitch clearly and no Unlock button', () => {
  renderCard({ isPro: true });

  const pitch = screen.getByText(/Great value in Lagos/).parentElement!;
  assert.doesNotMatch(pitch.className, /blur/);
  assert.ok(screen.queryByRole('button', { name: 'Unlock Pro Features' }) === null, 'no Unlock button');
});

test('Get Code Widget asks for the widget', async () => {
  const props = renderCard();
  await userEvent.click(screen.getByRole('button', { name: 'Get Code Widget' }));
  assert.equal(props.onGetWidget.mock.calls.length, 1);
});
