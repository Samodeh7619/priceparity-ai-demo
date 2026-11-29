import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast, { Toaster } from 'react-hot-toast';
import { showPlanPicker } from '../src/components/PlanPicker';

afterEach(() => {
  act(() => toast.remove());
});

function openPicker() {
  const onChoose = vi.fn();
  render(<Toaster />);
  act(() => showPlanPicker(onChoose));
  return onChoose;
}

test('offers both plans', async () => {
  openPicker();
  assert.ok(await screen.findByText('Choose Your Plan'));
  assert.ok(screen.getByRole('button', { name: /Monthly/ }));
  assert.ok(screen.getByRole('button', { name: /Annual \(Best Value\)/ }));
});

for (const [label, plan] of [[/Monthly/, 'monthly'], [/Annual \(Best Value\)/, 'annual']] as const) {
  test(`choosing ${plan} closes the pop-up and picks that plan`, async () => {
    const onChoose = openPicker();

    await userEvent.click(await screen.findByRole('button', { name: label }));

    assert.deepEqual(onChoose.mock.calls, [[plan]]);
    await waitFor(() => assert.ok(screen.queryByText('Choose Your Plan') === null, 'the pop-up should close'), { timeout: 3000 });
  });
}
