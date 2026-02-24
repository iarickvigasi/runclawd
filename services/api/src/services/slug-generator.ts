import { generateSlug } from 'random-word-slugs';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '../db/schema.js';
import { shikigami } from '../db/schema.js';

const MAX_RETRIES = 10;

/**
 * Generate a unique adjective-noun slug for a Shikigami subdomain.
 * Checks the shikigami table for uniqueness, regenerating on collision.
 * Per user decision: no numbers or suffixes on collision -- regenerate entirely.
 *
 * @throws Error if a unique slug cannot be generated after MAX_RETRIES attempts
 */
export async function generateUniqueSlug(
  db: PostgresJsDatabase<typeof schema>,
): Promise<string> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const slug = generateSlug(2, {
      format: 'kebab',
      partsOfSpeech: ['adjective', 'noun'],
      categories: {
        adjective: ['color', 'appearance', 'personality', 'condition'],
        noun: ['animals', 'food', 'place', 'science'],
      },
    });

    const existing = await db
      .select({ id: shikigami.id })
      .from(shikigami)
      .where(eq(shikigami.subdomain, slug))
      .limit(1);

    if (existing.length === 0) {
      return slug;
    }
  }

  throw new Error(
    `Failed to generate unique slug after ${MAX_RETRIES} retries`,
  );
}
