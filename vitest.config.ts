import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'lib/money.ts',
        'lib/eligibility.ts',
        'lib/balances.ts',
        'lib/settlement.ts',
        'lib/analysis.ts',
        'lib/accounts.ts',
        'lib/rate-limit.ts',
      ],
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 80,
        statements: 85,
      },
    },
  },
});
