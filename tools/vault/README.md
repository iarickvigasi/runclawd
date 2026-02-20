# @shikigami/vault

Encrypted credential storage for the Shikigami platform. All user tokens, API keys, and secrets are encrypted at rest using AES-256-GCM before storage in PostgreSQL.

## Purpose

The vault provides a single, auditable interface for all credential operations. Other tools and services never handle raw secrets directly -- they call the vault API to store and retrieve credentials. This ensures:

- Credentials are encrypted at rest with authenticated encryption (AES-256-GCM)
- Plaintext values never appear in database columns, logs, or list responses
- All credential access goes through a single service with shared secret authentication

## Architecture Decisions

### Why AES-256-GCM (Authenticated Encryption)

AES-256-GCM provides both confidentiality and integrity. The authentication tag detects any tampering with the ciphertext. Alternative modes like AES-CBC provide only confidentiality and require a separate HMAC for integrity checking.

### Why Per-Credential Encryption (Not Full-DB Encryption)

Full-disk or full-database encryption (TDE) protects data at rest on disk but not from application-level access. Per-credential encryption means even database administrators or backup viewers see only encrypted values. Each credential is independently encrypted with a random IV.

### Why Drizzle ORM

Drizzle is SQL-first with native Bun support, TypeScript-first with schema-as-code, and lightweight compared to Prisma. It provides type-safe queries without a generated client.

### Why Application-Level Encryption Over External Vault

HashiCorp Vault and Infisical add significant infrastructure overhead. For v1, application-level encryption with a single master key meets the "never plaintext" requirement with zero additional infrastructure.

## API Reference

All endpoints (except `/health`) require a Bearer token matching `INTERNAL_AUTH_SECRET`.

### PUT /credentials/:userId/:name

Store or update an encrypted credential.

**Request:**
```json
{
  "value": "sk-ant-1234567890abcdef"
}
```

**Response (200):**
```json
{
  "ok": true,
  "data": { "stored": true }
}
```

The value is encrypted with AES-256-GCM before storage. If a credential with the same userId and name already exists, it is updated (upsert).

### GET /credentials/:userId/:name

Retrieve and decrypt a credential.

**Response (200):**
```json
{
  "ok": true,
  "data": { "value": "sk-ant-1234567890abcdef" }
}
```

**Response (404):**
```json
{
  "ok": false,
  "error": {
    "code": "CREDENTIAL_NOT_FOUND",
    "message": "Credential \"api_key\" not found for user \"user-1\""
  }
}
```

### DELETE /credentials/:userId/:name

Delete a credential from storage.

**Response (200):**
```json
{
  "ok": true,
  "data": { "deleted": true }
}
```

**Response (404):**
```json
{
  "ok": false,
  "error": {
    "code": "CREDENTIAL_NOT_FOUND",
    "message": "Credential \"api_key\" not found for user \"user-1\""
  }
}
```

### GET /credentials/:userId

List all credential names for a user. Returns metadata only -- never includes credential values (encrypted or decrypted).

**Response (200):**
```json
{
  "ok": true,
  "data": [
    {
      "name": "anthropic_api_key",
      "createdAt": "2026-02-20T18:00:00.000Z",
      "updatedAt": "2026-02-20T18:00:00.000Z"
    },
    {
      "name": "hetzner_token",
      "createdAt": "2026-02-20T18:05:00.000Z",
      "updatedAt": "2026-02-20T18:05:00.000Z"
    }
  ]
}
```

### GET /health

Health check endpoint. No authentication required.

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "service": "vault",
    "version": "1.0.0",
    "uptime": 3600.5,
    "timestamp": "2026-02-20T19:00:00.000Z"
  }
}
```

## Error Catalog

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `CREDENTIAL_NOT_FOUND` | 404 | No credential with the given userId and name exists |
| `ENCRYPTION_FAILED` | 500 | AES-256-GCM encryption failed (invalid key or internal error) |
| `DECRYPTION_FAILED` | 500 | AES-256-GCM decryption failed (wrong key, tampered data, or corrupt ciphertext) |
| `INVALID_MASTER_KEY` | 500 | Master key is not 64 hex characters (startup validation) |
| `INVALID_REQUEST` | 400 | Missing or invalid request body (e.g., missing "value" field) |
| `AUTH_FAILED` | 401 | Missing, invalid, or incorrect Bearer token |
| `MIGRATION_FAILED` | 500 | Database migration failed (connection error or schema conflict) |

## Examples

### Store a credential

```bash
curl -X PUT http://localhost:4002/credentials/user-1/anthropic_api_key \
  -H "Authorization: Bearer $INTERNAL_AUTH_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"value": "sk-ant-1234567890abcdef"}'
```

### Retrieve a credential

```bash
curl http://localhost:4002/credentials/user-1/anthropic_api_key \
  -H "Authorization: Bearer $INTERNAL_AUTH_SECRET"
```

### List credentials for a user

```bash
curl http://localhost:4002/credentials/user-1 \
  -H "Authorization: Bearer $INTERNAL_AUTH_SECRET"
```

### Delete a credential

```bash
curl -X DELETE http://localhost:4002/credentials/user-1/anthropic_api_key \
  -H "Authorization: Bearer $INTERNAL_AUTH_SECRET"
```

### Check service health

```bash
curl http://localhost:4002/health
```

## Operational Notes

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | -- | PostgreSQL connection string (e.g., `postgres://user:pass@localhost:5432/shikigami`) |
| `VAULT_MASTER_KEY` | Yes | -- | 32-byte hex-encoded AES-256 key (64 hex characters) |
| `INTERNAL_AUTH_SECRET` | Yes | -- | Shared secret for Bearer token authentication |
| `PORT` | No | 4002 | HTTP server port |
| `LOG_LEVEL` | No | info | Pino log level (trace, debug, info, warn, error, fatal) |

### Generate a Master Key

```bash
openssl rand -hex 32
```

This produces 64 hex characters representing 32 random bytes, suitable for AES-256.

### Run Locally

```bash
# Set required environment variables
export DATABASE_URL="postgres://user:pass@localhost:5432/shikigami"
export VAULT_MASTER_KEY="$(openssl rand -hex 32)"
export INTERNAL_AUTH_SECRET="dev-secret"

# Start the vault service
bun run dev
```

### Run Migrations

```bash
# Generate migration SQL from schema changes
bun run db:generate

# Push schema directly to database (development)
bun run db:push

# Run migrations (production)
bun run db:migrate
```

### Run Tests

```bash
# From workspace root
bun run test tools/vault

# Crypto tests only
bun run test tools/vault -- --run crypto

# All vault tests
bun run test tools/vault -- --run
```

### Docker

```bash
docker build -f tools/vault/Dockerfile -t shikigami-vault .
docker run -p 4002:4002 \
  -e DATABASE_URL="postgres://..." \
  -e VAULT_MASTER_KEY="$(openssl rand -hex 32)" \
  -e INTERNAL_AUTH_SECRET="secret" \
  shikigami-vault
```
