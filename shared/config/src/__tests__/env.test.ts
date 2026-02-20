import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createEnvSchema, loadEnv } from '../env.js';

describe('typed env reader', () => {
  it('parses valid env vars and returns typed object', () => {
    const schema = createEnvSchema(
      z.object({
        PORT: z.coerce.number(),
        HOST: z.string(),
      }),
    );

    const result = loadEnv(schema, { PORT: '3000', HOST: 'localhost' });

    expect(result).toEqual({ PORT: 3000, HOST: 'localhost' });
  });

  it('throws with descriptive error on missing required vars', () => {
    const schema = createEnvSchema(
      z.object({
        DATABASE_URL: z.string(),
        API_KEY: z.string(),
      }),
    );

    expect(() => loadEnv(schema, {})).toThrow(
      'Environment variable validation failed',
    );
    expect(() => loadEnv(schema, {})).toThrow('DATABASE_URL');
    expect(() => loadEnv(schema, {})).toThrow('API_KEY');
  });

  it('applies default values when env var is absent', () => {
    const schema = createEnvSchema(
      z.object({
        PORT: z.coerce.number().default(3000),
        LOG_LEVEL: z.string().default('info'),
      }),
    );

    const result = loadEnv(schema, {});

    expect(result).toEqual({ PORT: 3000, LOG_LEVEL: 'info' });
  });

  it('coerces string values to proper types', () => {
    const schema = createEnvSchema(
      z.object({
        PORT: z.coerce.number(),
        DEBUG: z.coerce.boolean(),
      }),
    );

    const result = loadEnv(schema, { PORT: '8080', DEBUG: 'true' });

    expect(result.PORT).toBe(8080);
    expect(typeof result.PORT).toBe('number');
    expect(result.DEBUG).toBe(true);
    expect(typeof result.DEBUG).toBe('boolean');
  });

  it('allows partial env with only some required vars missing', () => {
    const schema = createEnvSchema(
      z.object({
        HOST: z.string(),
        PORT: z.coerce.number().default(3000),
        DATABASE_URL: z.string(),
      }),
    );

    // HOST is provided, DATABASE_URL is missing, PORT has default
    expect(() => loadEnv(schema, { HOST: 'localhost' })).toThrow(
      'DATABASE_URL',
    );
  });
});
