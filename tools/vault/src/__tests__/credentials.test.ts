import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { describe, expect, it, vi } from 'vitest';
import { decrypt, encrypt } from '../crypto/aes-gcm.js';
import { credentialRoutes } from '../routes/credentials.js';

const masterKey = randomBytes(32);

/**
 * Helper: create a test Hono app with mocked db and masterKey in context.
 */
function createTestApp(mockDb: Record<string, unknown>) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    c.set('db' as never, mockDb as never);
    c.set('masterKey' as never, masterKey as never);
    return next();
  });

  app.route('/credentials', credentialRoutes);

  return app;
}

/**
 * Create a mock DB that simulates Drizzle's query builder pattern.
 * Uses direct per-test setup with an in-memory row store.
 */
function createSimpleMockDb(rows: Array<Record<string, unknown>> = []) {
  let storedRows = [...rows];
  let lastInsertedValue: string | null = null;

  return {
    insert: vi.fn().mockImplementation(() => ({
      values: vi.fn().mockImplementation((val: Record<string, unknown>) => {
        lastInsertedValue = val.encryptedValue as string;
        return {
          onConflictDoUpdate: vi.fn().mockImplementation(() => {
            const idx = storedRows.findIndex(
              (r) => r.userId === val.userId && r.name === val.name,
            );
            if (idx >= 0) {
              storedRows[idx] = {
                ...storedRows[idx],
                encryptedValue: lastInsertedValue,
                updatedAt: new Date(),
              };
            } else {
              storedRows.push({
                id: crypto.randomUUID(),
                ...val,
                createdAt: new Date(),
              });
            }
            return Promise.resolve();
          }),
        };
      }),
    })),

    select: vi.fn().mockImplementation((cols?: Record<string, unknown>) => ({
      from: vi.fn().mockImplementation(() => ({
        where: vi.fn().mockImplementation(() => {
          // Build the resolved data based on selected columns
          const resolveData = () => {
            if (cols) {
              return storedRows.map((r) => {
                const out: Record<string, unknown> = {};
                for (const key of Object.keys(cols)) {
                  out[key] = r[key];
                }
                return out;
              });
            }
            return [...storedRows];
          };

          // Return a promise-like object that also has .limit() for chaining.
          // Drizzle queries are awaitable from .where() directly.
          return Object.assign(Promise.resolve(resolveData()), {
            limit: vi
              .fn()
              .mockImplementation(() => Promise.resolve(resolveData())),
          });
        }),
      })),
    })),

    delete: vi.fn().mockImplementation(() => ({
      where: vi.fn().mockImplementation(() => {
        storedRows = [];
        return Promise.resolve();
      }),
    })),

    getLastInsertedValue: () => lastInsertedValue,
    getRows: () => storedRows,
  };
}

describe('Credential routes', () => {
  it('PUT stores encrypted value (inserted value !== plaintext)', async () => {
    const mockDb = createSimpleMockDb();
    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1/api_key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'sk-my-secret-key' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);

    // Verify the stored value is encrypted (not plaintext)
    const insertedValue = mockDb.getLastInsertedValue();
    expect(insertedValue).not.toBeNull();
    expect(insertedValue).not.toBe('sk-my-secret-key');

    // Verify it can be decrypted back
    expect(insertedValue).toBeTruthy();
    const decryptResult = decrypt(insertedValue as string, masterKey);
    expect(decryptResult.ok).toBe(true);
    if (decryptResult.ok) {
      expect(decryptResult.data).toBe('sk-my-secret-key');
    }
  });

  it('GET retrieves and decrypts correctly', async () => {
    // Pre-encrypt a value
    const encResult = encrypt('my-decrypted-secret', masterKey);
    expect(encResult.ok).toBe(true);
    if (!encResult.ok) return;

    const mockDb = createSimpleMockDb([
      {
        id: crypto.randomUUID(),
        userId: 'user-1',
        name: 'token',
        encryptedValue: encResult.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1/token', {
      method: 'GET',
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.value).toBe('my-decrypted-secret');
  });

  it('DELETE removes credential', async () => {
    const mockDb = createSimpleMockDb([
      {
        id: crypto.randomUUID(),
        userId: 'user-1',
        name: 'old_key',
        encryptedValue: 'encrypted',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1/old_key', {
      method: 'DELETE',
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.deleted).toBe(true);
  });

  it('GET list returns names without values', async () => {
    const mockDb = createSimpleMockDb([
      {
        id: crypto.randomUUID(),
        userId: 'user-1',
        name: 'key_a',
        encryptedValue: 'enc-a',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      },
      {
        id: crypto.randomUUID(),
        userId: 'user-1',
        name: 'key_b',
        encryptedValue: 'enc-b',
        createdAt: new Date('2026-01-02'),
        updatedAt: new Date('2026-01-02'),
      },
    ]);

    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1', {
      method: 'GET',
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);

    // Verify no values are returned
    for (const item of body.data) {
      expect(item).toHaveProperty('name');
      expect(item).toHaveProperty('createdAt');
      expect(item).toHaveProperty('updatedAt');
      expect(item).not.toHaveProperty('value');
      expect(item).not.toHaveProperty('encryptedValue');
    }
  });

  it('returns 404 on non-existent credential', async () => {
    const mockDb = createSimpleMockDb([]);

    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1/nonexistent', {
      method: 'GET',
    });

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('CREDENTIAL_NOT_FOUND');
  });

  it('PUT same userId/name updates instead of duplicating (upsert)', async () => {
    const mockDb = createSimpleMockDb();
    const app = createTestApp(mockDb);

    // First PUT
    await app.request('/credentials/user-1/key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'first-value' }),
    });

    // Second PUT with same userId/name
    await app.request('/credentials/user-1/key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'second-value' }),
    });

    // Verify only one row exists (upsert, not duplicate)
    const rows = mockDb.getRows();
    const matching = rows.filter(
      (r: Record<string, unknown>) => r.userId === 'user-1' && r.name === 'key',
    );
    expect(matching.length).toBe(1);

    // Verify the value was updated to the second value
    const lastEncrypted = matching[0].encryptedValue as string;
    const decResult = decrypt(lastEncrypted, masterKey);
    expect(decResult.ok).toBe(true);
    if (decResult.ok) {
      expect(decResult.data).toBe('second-value');
    }
  });

  it('PUT returns 400 when value is missing', async () => {
    const mockDb = createSimpleMockDb();
    const app = createTestApp(mockDb);

    const res = await app.request('/credentials/user-1/key', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('INVALID_REQUEST');
  });
});
