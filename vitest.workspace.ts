import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  {
    extends: './vitest.config.ts',
    test: {
      name: 'api',
      root: './apps/api',
      environment: 'node',
    },
  },
  {
    extends: './vitest.config.ts',
    test: {
      name: 'web',
      root: './apps/web',
      environment: 'jsdom',
    },
  },
  {
    extends: './vitest.config.ts',
    test: {
      name: 'types',
      root: './packages/types',
      environment: 'node',
    },
  },
  {
    extends: './vitest.config.ts',
    test: {
      name: 'config',
      root: './packages/config',
      environment: 'node',
    },
  },
  {
    extends: './vitest.config.ts',
    test: {
      name: 'db',
      root: './packages/db',
      environment: 'node',
    },
  },
]);
