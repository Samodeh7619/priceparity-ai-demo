import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';

// Animations add nothing to these tests, and cancelling one on unmount raises an error.
MotionGlobalConfig.skipAnimations = true;

// The chat widget inserts its script before the page's first <script>, like a real page has.
document.head.appendChild(document.createElement('script'));

afterEach(() => {
  cleanup();             // unmount what the test rendered
  localStorage.clear();
});
