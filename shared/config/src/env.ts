import type { ZodObject, ZodRawShape, z } from 'zod';

/**
 * Create a typed environment variable loader from a Zod schema.
 *
 * Validates process.env against the schema and returns a fully typed
 * configuration object. Fails fast with a clear error listing all
 * missing or invalid variables.
 *
 * @example
 * ```ts
 * import { z } from 'zod';
 * import { createEnvSchema, loadEnv } from '@shikigami/config';
 *
 * const schema = createEnvSchema(z.object({
 *   PORT: z.coerce.number().default(3000),
 *   DATABASE_URL: z.string(),
 * }));
 *
 * const env = loadEnv(schema); // throws if DATABASE_URL missing
 * // env.PORT is number, env.DATABASE_URL is string
 * ```
 */
export function createEnvSchema<T extends ZodRawShape>(
  schema: ZodObject<T>,
): ZodObject<T> {
  return schema;
}

/**
 * Load and validate environment variables against a Zod schema.
 *
 * Reads from process.env, validates against the provided schema,
 * and returns a fully typed configuration object.
 *
 * Throws a descriptive error listing all invalid/missing variables
 * if validation fails (fail-fast, 12-factor style).
 */
export function loadEnv<T extends ZodRawShape>(
  schema: ZodObject<T>,
  env: Record<string, string | undefined> = process.env as Record<
    string,
    string | undefined
  >,
): z.infer<ZodObject<T>> {
  const result = schema.safeParse(env);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => {
        const path = issue.path.join('.');
        return `  - ${path}: ${issue.message}`;
      })
      .join('\n');

    throw new Error(`Environment variable validation failed:\n${issues}`);
  }

  return result.data;
}
