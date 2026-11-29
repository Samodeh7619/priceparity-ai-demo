import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OptimizerPanel } from '../src/components/OptimizerPanel';

const COUNTRIES = [{ code: 'NG', name: 'Nigeria' }, { code: 'US', name: 'United States' }];

function renderPanel(values: { productName?: string; price?: string; loading?: boolean } = {}) {
  const props = {
    productName: '',
    price: '',
    country: 'NG',
    countries: COUNTRIES,
    loading: false,
    ...values,
    onProductNameChange: vi.fn(),
    onPriceChange: vi.fn(),
    onCountryChange: vi.fn(),
    onSubmit: vi.fn((e: React.FormEvent) => e.preventDefault()),
    onChoosePlan: vi.fn(),
  };
  render(<OptimizerPanel {...props} />);
  return props;
}

test('typing in the fields and choosing a country reports each change', async () => {
  const props = renderPanel();

  await userEvent.type(screen.getByPlaceholderText('Product Title...'), 'E');
  await userEvent.type(screen.getByPlaceholderText('USD Price'), '9');
  await userEvent.selectOptions(screen.getByRole('combobox'), 'US');

  assert.deepEqual(props.onProductNameChange.mock.calls[0], ['E']);
  assert.deepEqual(props.onPriceChange.mock.calls[0], ['9']);
  assert.deepEqual(props.onCountryChange.mock.calls[0], ['US']);
});

test('lists every country it is given', () => {
  renderPanel();
  const options = screen.getAllByRole('option').map((o) => [(o as HTMLOptionElement).value, o.textContent]);
  assert.deepEqual(options, [['NG', 'Nigeria'], ['US', 'United States']]);
});

test('Generate Strategy submits a filled-in form', async () => {
  const props = renderPanel({ productName: 'Ebook', price: '12' });
  await userEvent.click(screen.getByRole('button', { name: 'Generate Strategy' }));
  assert.equal(props.onSubmit.mock.calls.length, 1);
});

test('while a strategy is being generated the button says Analysing and is disabled', () => {
  renderPanel({ loading: true });
  const button = screen.getByRole('button', { name: 'Analysing...' });
  assert.equal((button as HTMLButtonElement).disabled, true);
});

test('the Monthly and Annual cards choose their plan', async () => {
  const props = renderPanel();

  await userEvent.click(screen.getByText('$12/mo'));
  await userEvent.click(screen.getByText('$99/yr'));

  assert.deepEqual(props.onChoosePlan.mock.calls, [['monthly'], ['annual']]);
});
