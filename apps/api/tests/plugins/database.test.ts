import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

// Mock @clawdbot/db
const mockDb = { query: vi.fn() };
vi.mock('@clawdbot/db', () => ({
  createDatabase: vi.fn(() => mockDb),
}));

import { databasePlugin } from '../../src/plugins/database.js';
import { createDatabase } from '@clawdbot/db';

describe('Database Plugin', () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = Fastify({ logger: false });
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  it('decorates app with db', async () => {
    await app.register(databasePlugin);
    await app.ready();

    expect(app.db).toBeDefined();
    expect(app.db).toBe(mockDb);
  });

  it('calls createDatabase with DATABASE_URL', async () => {
    await app.register(databasePlugin);
    await app.ready();

    expect(createDatabase).toHaveBeenCalledWith(process.env.DATABASE_URL);
  });

  it('throws when DATABASE_URL is missing', async () => {
    const original = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    await expect(async () => {
      await app.register(databasePlugin);
      await app.ready();
    }).rejects.toThrow('DATABASE_URL environment variable is required');

    process.env.DATABASE_URL = original;
  });
});
