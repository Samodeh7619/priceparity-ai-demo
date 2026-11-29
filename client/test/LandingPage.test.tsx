import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LandingPage } from '../src/components/LandingPage';

function renderPage() {
  const props = {
    onSignIn: vi.fn(),
    onOpenHelp: vi.fn(),
    onEmailClick: vi.fn((e: React.MouseEvent) => e.preventDefault()),
  };
  const view = render(<LandingPage {...props}><p>shared overlay</p></LandingPage>);
  return { ...props, container: view.container };
}

test('Sign In and both Get Started buttons ask the visitor to sign in', async () => {
  const { onSignIn } = renderPage();

  await userEvent.click(screen.getByRole('button', { name: 'Sign In' }));
  for (const button of screen.getAllByRole('button', { name: /Get Started Free/ })) {
    await userEvent.click(button);
  }

  assert.equal(screen.getAllByRole('button', { name: /Get Started Free/ }).length, 2);
  assert.equal(onSignIn.mock.calls.length, 3);
});

test('Help Center opens help, and Contact reports the email click', async () => {
  const { onOpenHelp, onEmailClick } = renderPage();

  await userEvent.click(screen.getByRole('button', { name: /Help Center/ }));
  await userEvent.click(screen.getByRole('link', { name: /Contact/ }));

  assert.equal(onOpenHelp.mock.calls.length, 1);
  assert.equal(onEmailClick.mock.calls.length, 1);
});

test('has the price marker the widget fills in with the local price of the $12 plan', () => {
  const { container } = renderPage();
  assert.ok(container.querySelector('[data-pp-price="12"]'));
});

test('links to the privacy policy', () => {
  renderPage();
  assert.equal(screen.getByRole('link', { name: /Privacy/ }).getAttribute('href'), '/privacy.html');
});

test('shows the shared overlays it is given', () => {
  renderPage();
  assert.ok(screen.getByText('shared overlay'));
});
