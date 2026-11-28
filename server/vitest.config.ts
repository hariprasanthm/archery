import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/tests/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 300_000, // first run downloads a mongod binary
    pool: 'forks',
    env: { NODE_ENV: 'test', QUIZ_MIN_MS_PER_QUESTION: '0', SYNC_ENABLED: 'false', AI_PROVIDER: 'local' },
  },
});
