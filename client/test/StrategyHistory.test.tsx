import assert from 'node:assert/strict';
import { test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StrategyHistory } from '../src/components/StrategyHistory';
import type { Strategy } from '../src/types';

const strategy = (n: number): Strategy => ({
  _id: `s${n}`, productName: `Product ${n}`, originalPrice: 12, suggestedPrice: n,
  country: 'NG', pitch: `Pitch ${n}`, createdAt: '2026-10-01T00:00:00.000Z',
});

test('shows nothing when there are no strategies', () => {
  const { container } = render(<StrategyHistory strategies={[]} />);
  assert.equal(container.innerHTML, '');
});

test('shows each strategy with its product, price, country and pitch', () => {
  render(<StrategyHistory strategies={[strategy(1)]} />);

  assert.ok(screen.getByText('Recent Optimizations'));
  assert.ok(screen.getByText('Product 1'));
  assert.ok(screen.getByText('$1'));
  assert.ok(screen.getByText('NG'));
  assert.ok(screen.getByText('"Pitch 1"'));
});

test('shows only the six most recent strategies', () => {
  render(<StrategyHistory strategies={[1, 2, 3, 4, 5, 6, 7, 8].map(strategy)} />);

  assert.ok(screen.getByText('Product 6'));
  assert.equal(screen.queryByText('Product 7'), null);
  assert.equal(screen.getAllByText(/^Product \d$/).length, 6);
});
