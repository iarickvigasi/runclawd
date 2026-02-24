import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock random-word-slugs module
vi.mock('random-word-slugs', () => ({
  generateSlug: vi.fn(),
}));

// Mock drizzle-orm eq function
vi.mock('drizzle-orm', () => ({
  eq: vi.fn((_col, val) => ({ column: 'subdomain', value: val })),
}));

import { generateSlug } from 'random-word-slugs';
import { generateUniqueSlug } from '../services/slug-generator.js';

const mockedGenerateSlug = vi.mocked(generateSlug);

/**
 * Create a mock DB that simulates the Drizzle query chain.
 * existingSubdomains: slugs that already exist in the DB.
 */
function createMockDb(existingSubdomains: string[] = []) {
  const mockLimit = vi.fn().mockImplementation(function (this: { _where: unknown }) {
    // Check what slug was passed to where()
    const whereCondition = this._where as { column: string; value: string } | undefined;
    if (whereCondition && existingSubdomains.includes(whereCondition.value)) {
      return Promise.resolve([{ id: 'existing-id' }]);
    }
    return Promise.resolve([]);
  });

  const mockWhere = vi.fn().mockImplementation((condition: unknown) => {
    const ctx = { _where: condition };
    return { limit: mockLimit.bind(ctx) };
  });

  const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
  const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });

  return {
    select: mockSelect,
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  } as unknown as Parameters<typeof generateUniqueSlug>[0];
}

describe('generateUniqueSlug', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a kebab-case slug matching adjective-noun pattern', async () => {
    mockedGenerateSlug.mockReturnValue('amber-fox');
    const db = createMockDb();

    const slug = await generateUniqueSlug(db);

    expect(slug).toBe('amber-fox');
    expect(slug).toMatch(/^[a-z]+-[a-z]+$/);
    expect(mockedGenerateSlug).toHaveBeenCalledOnce();
    expect(mockedGenerateSlug).toHaveBeenCalledWith(2, {
      format: 'kebab',
      partsOfSpeech: ['adjective', 'noun'],
      categories: {
        adjective: ['color', 'appearance', 'personality', 'condition'],
        noun: ['animals', 'food', 'place', 'science'],
      },
    });
  });

  it('retries on collision and returns a unique slug', async () => {
    // First call returns a slug that already exists, second call returns unique
    mockedGenerateSlug
      .mockReturnValueOnce('amber-fox')
      .mockReturnValueOnce('swift-moon');

    const db = createMockDb(['amber-fox']);

    const slug = await generateUniqueSlug(db);

    expect(slug).toBe('swift-moon');
    expect(mockedGenerateSlug).toHaveBeenCalledTimes(2);
  });

  it('throws after max retries when all slugs collide', async () => {
    // Always return the same colliding slug
    mockedGenerateSlug.mockReturnValue('taken-slug');
    const db = createMockDb(['taken-slug']);

    await expect(generateUniqueSlug(db)).rejects.toThrow(
      'Failed to generate unique slug after 10 retries',
    );

    expect(mockedGenerateSlug).toHaveBeenCalledTimes(10);
  });

  it('returns first slug when no collisions exist', async () => {
    mockedGenerateSlug.mockReturnValue('gentle-river');
    const db = createMockDb();

    const slug = await generateUniqueSlug(db);

    expect(slug).toBe('gentle-river');
    expect(mockedGenerateSlug).toHaveBeenCalledOnce();
  });
});
