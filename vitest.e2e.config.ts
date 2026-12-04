import { defineConfig } from 'vitest/config';

// End-to-end tests run against a live stack (`docker compose up`), see tests/e2e/README.md.
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.test.ts'],
    testTimeout: 15 * 60_000,
    hookTimeout: 5 * 60_000,
  },
});
