import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'phone-home-daemon',
    include: ['src/__tests__/**/*.test.ts'],
  },
});
