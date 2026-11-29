import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'react-hot-toast';
import { SupportModal } from '../src/components/SupportModal';

function renderModal(isOpen = true) {
  const onClose = vi.fn();
  const onEmailClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
  render(<><Toaster /><SupportModal isOpen={isOpen} onClose={onClose} onEmailClick={onEmailClick} /></>);
  return { onClose, onEmailClick };
}

test('renders nothing when closed', () => {
  renderModal(false);
  assert.equal(screen.queryByText('Customer Support'), null);
});

test('Email Support links to the support address and reports the click', async () => {
  const { onEmailClick } = renderModal();
  const link = screen.getByRole('link', { name: /Email Support/ });

  assert.equal(link.getAttribute('href'), 'mailto:support@example.com');
  await userEvent.click(link);
  assert.equal(onEmailClick.mock.calls.length, 1);
});

test('Demo Support explains that external chat is disabled', async () => {
  const { onClose } = renderModal();
  await userEvent.click(screen.getByRole('button', { name: /Demo Support/ }));
  assert.ok(await screen.findByText('Live chat is disabled in this demo.'));
  assert.equal(onClose.mock.calls.length, 0);
});

test('the close button closes the modal', async () => {
  const { onClose } = renderModal();
  await userEvent.click(screen.getByRole('button', { name: '✕' }));
  assert.equal(onClose.mock.calls.length, 1);
});
