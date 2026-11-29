import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'react-hot-toast';
import { WidgetSnippet } from '../src/components/WidgetSnippet';

const SCRIPT_TAG = '<script src="http://localhost:5000/api/widget"></script>';

afterEach(() => {
  vi.restoreAllMocks();
});

test('shows the price marker for this product and the widget script', () => {
  const { container } = render(<WidgetSnippet price="49" />);
  const code = container.querySelector('#widget-section')!.textContent!;

  assert.ok(code.includes('<span data-pp-price="49"></span>'));
  assert.ok(code.includes(SCRIPT_TAG));
});

test('Copy Logic Code copies the marker and the script, then confirms', async () => {
  const user = userEvent.setup();
  render(<><Toaster /><WidgetSnippet price="49" /></>);
  const writeText = vi.spyOn(navigator.clipboard, 'writeText');

  await user.click(screen.getByRole('button', { name: 'Copy Logic Code' }));

  assert.equal(writeText.mock.calls[0][0], `<span data-pp-price="49"></span>\n${SCRIPT_TAG}`);
  assert.ok(await screen.findByText('Code copied!'));
});

test('has the id that Get Code Widget scrolls to', () => {
  const { container } = render(<WidgetSnippet price="49" />);
  assert.ok(container.querySelector('#widget-section'));
});
