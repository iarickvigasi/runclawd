# Vault Tool - Agent Guardrails

## Tool Boundary

The vault handles **credential encryption and storage ONLY**. It does not:
- Provision infrastructure or manage servers
- Communicate with other tools or agents
- Handle user authentication or session management
- Manage DNS, networking, or deployment

The vault is called BY the API service (hub-and-spoke). It never calls other tools.

## Security Rules

**NEVER log plaintext credential values** -- not in info, debug, error, or trace logs. Encrypted values may be logged at debug level for troubleshooting, but plaintext must never appear in any log output.

**NEVER return encrypted values in list endpoints** -- the `GET /credentials/:userId` endpoint returns names and metadata only (name, createdAt, updatedAt). Neither encrypted nor decrypted values appear in list responses.

**NEVER hardcode the master key** -- the `VAULT_MASTER_KEY` environment variable is validated at startup and must be 64 hex characters (32 bytes). Generate with `openssl rand -hex 32`.

## Patterns

- All public functions return `Result<T>` from `@shikigami/types` -- never throw exceptions for expected errors
- HTTP responses use the unified envelope: `{ ok, data?, error? }`
- Use `ok(data)` and `err(code, message)` helpers from `@shikigami/types`

## Crypto

- **AES-256-GCM** via `node:crypto` built-in -- do NOT switch to external crypto libraries
- 12-byte random IV per encryption, 16-byte auth tag
- Format: `base64(iv + ciphertext + authTag)`
- The `encrypt` and `decrypt` functions in `src/crypto/aes-gcm.ts` are the only encryption interface

## Database

- **Drizzle ORM** with `postgres.js` driver
- Schema defined in `src/db/schema.ts` -- schema changes require a migration via `drizzle-kit`
- Credentials table has a unique constraint on `(userId, name)` -- one credential per user per name
- Use upsert (insert on conflict update) for PUT operations

## What NOT to Change

- `encrypt`/`decrypt` function signatures in `src/crypto/aes-gcm.ts`
- Credentials table unique constraint on `(userId, name)`
- Envelope response format `{ ok, data?, error? }`
- Auth middleware requiring shared secret Bearer token
- Health endpoint path `/health` (no auth required)

## Testing

- Mock Drizzle DB operations -- never require a running PostgreSQL for unit tests
- Test encryption round-trip, wrong-key rejection, and tamper detection
- Test that stored values are encrypted (not plaintext)
- Test that list endpoints never include values
