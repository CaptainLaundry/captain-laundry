import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['suds-empire/test/**/*.test.ts', 'suds-flip/test/**/*.test.ts', 'percy-schmoe/test/**/*.test.ts'],
  },
});
