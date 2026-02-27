import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { describe, it, expect, vi } from 'vitest';

import { createDatabase, createDatabaseClient } from '../src/index.js';

vi.mock('postgres', () => ({
  default: vi.fn(() => 'mock_sql_client'),
}));

vi.mock('drizzle-orm/postgres-js', () => ({
  drizzle: vi.fn(() => ({ query: 'mock_db' })),
}));

describe('createDatabase', () => {
  it('calls postgres with connection string', () => {
    createDatabase('postgresql://localhost:6432/test');
    expect(postgres).toHaveBeenCalledWith('postgresql://localhost:6432/test');
  });

  it('calls drizzle with the postgres client', () => {
    createDatabase('postgresql://localhost:6432/test');
    expect(drizzle).toHaveBeenCalledWith('mock_sql_client', expect.objectContaining({ schema: expect.any(Object) }));
  });

  it('returns the drizzle instance', () => {
    const db = createDatabase('postgresql://localhost:6432/test');
    expect(db).toBeDefined();
  });
});

describe('createDatabaseClient', () => {
  it('calls postgres with connection string', () => {
    createDatabaseClient('postgresql://localhost:6432/test');
    expect(postgres).toHaveBeenCalledWith('postgresql://localhost:6432/test');
  });
});
