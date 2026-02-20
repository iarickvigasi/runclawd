import { and, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { Hono } from 'hono';
import { decrypt, encrypt } from '../crypto/aes-gcm.js';
import { credentials } from '../db/schema.js';

type Env = {
  Variables: {
    db: PostgresJsDatabase;
    masterKey: Buffer;
  };
};

const credentialRoutes = new Hono<Env>();

/**
 * PUT /credentials/:userId/:name
 * Encrypt and store (or update) a credential.
 */
credentialRoutes.put('/:userId/:name', async (c) => {
  const { userId, name } = c.req.param();
  const body = await c.req.json<{ value?: string }>();

  if (!body.value && body.value !== '') {
    return c.json(
      {
        ok: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Missing "value" in request body',
        },
      },
      400,
    );
  }

  const db = c.get('db');
  const masterKey = c.get('masterKey');

  const encryptResult = encrypt(body.value, masterKey);
  if (!encryptResult.ok) {
    return c.json(
      {
        ok: false,
        error: {
          code: encryptResult.error.code,
          message: encryptResult.error.message,
        },
      },
      500,
    );
  }

  // Upsert: insert or update on conflict
  await db
    .insert(credentials)
    .values({
      userId,
      name,
      encryptedValue: encryptResult.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [credentials.userId, credentials.name],
      set: {
        encryptedValue: encryptResult.data,
        updatedAt: new Date(),
      },
    });

  return c.json({ ok: true, data: { stored: true } });
});

/**
 * GET /credentials/:userId/:name
 * Retrieve and decrypt a single credential.
 */
credentialRoutes.get('/:userId/:name', async (c) => {
  const { userId, name } = c.req.param();
  const db = c.get('db');
  const masterKey = c.get('masterKey');

  const rows = await db
    .select()
    .from(credentials)
    .where(and(eq(credentials.userId, userId), eq(credentials.name, name)))
    .limit(1);

  if (rows.length === 0) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'CREDENTIAL_NOT_FOUND',
          message: `Credential "${name}" not found for user "${userId}"`,
        },
      },
      404,
    );
  }

  const decryptResult = decrypt(rows[0].encryptedValue, masterKey);
  if (!decryptResult.ok) {
    return c.json(
      {
        ok: false,
        error: {
          code: decryptResult.error.code,
          message: decryptResult.error.message,
        },
      },
      500,
    );
  }

  return c.json({ ok: true, data: { value: decryptResult.data } });
});

/**
 * DELETE /credentials/:userId/:name
 * Remove a credential from storage.
 */
credentialRoutes.delete('/:userId/:name', async (c) => {
  const { userId, name } = c.req.param();
  const db = c.get('db');

  const rows = await db
    .select({ id: credentials.id })
    .from(credentials)
    .where(and(eq(credentials.userId, userId), eq(credentials.name, name)))
    .limit(1);

  if (rows.length === 0) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'CREDENTIAL_NOT_FOUND',
          message: `Credential "${name}" not found for user "${userId}"`,
        },
      },
      404,
    );
  }

  await db
    .delete(credentials)
    .where(and(eq(credentials.userId, userId), eq(credentials.name, name)));

  return c.json({ ok: true, data: { deleted: true } });
});

/**
 * GET /credentials/:userId
 * List all credential names for a user (metadata only, never values).
 */
credentialRoutes.get('/:userId', async (c) => {
  const userId = c.req.param('userId');
  const db = c.get('db');

  const rows = await db
    .select({
      name: credentials.name,
      createdAt: credentials.createdAt,
      updatedAt: credentials.updatedAt,
    })
    .from(credentials)
    .where(eq(credentials.userId, userId));

  return c.json({ ok: true, data: rows });
});

export { credentialRoutes };
