import { defineConfig } from 'vitest/config';

// End-to-end tests run against a live stack (`docker compose up`), see README.md.
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.test.ts'],
    testTimeout:
      Math.max(35, Number(process.env.E2E_PRODUCTS ?? 5) * Number(process.env.E2E_VARIANTS ?? 4) * 3 + 5) *
      60_000,
    hookTimeout: 5 * 60_000,
  },
});
