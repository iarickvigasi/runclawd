import type { Result } from '@shikigami/types';
import { err, ok } from '@shikigami/types';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { loadVaultEnv } from '../env.js';

/**
 * Run pending Drizzle migrations against the configured database.
 * Returns Result pattern -- never throws for expected errors.
 */
export async function runMigrations(): Promise<Result<void>> {
  let sql: ReturnType<typeof postgres> | undefined;
  try {
    const env = loadVaultEnv();
    sql = postgres(env.DATABASE_URL, { max: 1 });
    const db = drizzle(sql);
    await migrate(db, { migrationsFolder: './drizzle' });
    return ok(undefined);
  } catch (e) {
    return err('MIGRATION_FAILED', (e as Error).message);
  } finally {
    if (sql) {
      await sql.end();
    }
  }
}
