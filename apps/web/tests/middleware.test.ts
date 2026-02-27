import { describe, it, expect, vi } from 'vitest';

import { config } from '@/middleware';

describe('Middleware', () => {
  it('exports config with matcher patterns', () => {
    expect(config).toBeDefined();
    expect(config.matcher).toBeInstanceOf(Array);
    expect(config.matcher.length).toBeGreaterThan(0);
  });

  it('matcher includes API routes pattern', () => {
    const hasApiPattern = config.matcher.some(
      (p: string) => p.includes('api') || p.includes('trpc')
    );
    expect(hasApiPattern).toBe(true);
  });

  it('matcher excludes static files', () => {
    const firstPattern = config.matcher[0];
    expect(firstPattern).toContain('_next');
    expect(firstPattern).toContain('css');
    expect(firstPattern).toContain('js');
  });

  it('has at least 2 matcher patterns', () => {
    expect(config.matcher.length).toBeGreaterThanOrEqual(2);
  });
});
