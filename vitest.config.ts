import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['worker/src/**/*.test.ts', 'shared/**/*.test.ts', 'web/src/**/*.test.ts'],
  },
});
