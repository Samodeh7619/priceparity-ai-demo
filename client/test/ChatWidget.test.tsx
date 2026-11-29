import assert from 'node:assert/strict';
import { test } from 'vitest';
import { render } from '@testing-library/react';
import { ChatWidget } from '../src/components/ChatWidget';

test('does not load a third-party chat service', () => {
  render(<ChatWidget />);
  assert.equal(document.querySelector('script[src*="tawk"]'), null);
});
