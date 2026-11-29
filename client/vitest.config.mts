import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        // Never download external scripts or leave the page during tests.
        settings: {
          disableJavaScriptFileLoading: true,
          disableCSSFileLoading: true,
          handleDisabledFileLoadingAsSuccess: true,
          navigation: { disableMainFrameNavigation: true },
        },
      },
    },
    include: ['test/**/*.test.tsx'],
    setupFiles: ['test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      // CI fails if coverage drops below these (set just under the levels measured in October 2026).
      thresholds: { statements: 80, branches: 74, functions: 71, lines: 82 },
    },
  },
});
