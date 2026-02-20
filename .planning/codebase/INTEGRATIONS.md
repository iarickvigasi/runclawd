# External Integrations

**Analysis Date:** 2026-02-20

## APIs & External Services

**Cloud Providers (provisioner tool):**

- **Hetzner Cloud** - Primary cloud provider for VPS provisioning
  - REST API: `https://api.hetzner.cloud/v1`
  - Auth: `HETZNER_API_TOKEN` (Bearer token)
  - Implementation: `tools/provisioner/src/providers/hetzner.ts`
  - Default server type: `cx23`, default image: `ubuntu-24.04`
  - Operations: create/delete/rebuild servers, create/delete snapshots, poll async actions

- **DigitalOcean** - Secondary/optional cloud provider
  - REST API: `https://api.digitalocean.com/v2`
  - Auth: `DIGITALOCEAN_API_TOKEN` (Bearer token, optional)
  - Implementation: `tools/provisioner/src/providers/digitalocean.ts`
  - Default server size: `s-2vcpu-4gb`, default image: `ubuntu-24-04-x64`
  - Operations: create/delete/rebuild droplets, create/delete snapshots, poll actions
  - Activated via: `DEFAULT_PROVIDER=digitalocean` env var

Both providers implement the `CloudProvider` interface at `tools/provisioner/src/providers/interface.ts`. Only one provider is active at runtime (controlled by `DEFAULT_PROVIDER`).

**OpenClaw Gateway (agent-client tool):**

- **OpenClaw** - Self-hosted AI agent runtime deployed on user VPS instances
  - No fixed external URL — each user has their own Gateway on their VPS
  - Gateway URL provided per-request by the API service
  - Auth: per-user Bearer token, provided by API service per-request
  - Implementation: `tools/agent-client/src/openclaw/client.ts`
  - Interface contract: `tools/agent-client/src/openclaw/interface.ts`
  - Endpoints called:
    - `POST {gatewayUrl}/v1/chat/completions` — OpenAI-compatible chat
    - `POST {gatewayUrl}/tools/invoke` — tool invocation
    - `GET {gatewayUrl}/health` — health probe (with fallback to chat completions)
  - Version pinning: `OPENCLAW_IMAGE_TAG` must be a specific tag (e.g., `v2026.2.14`), never `latest`
  - Agent-client is stateless — no user config stored, all gateway details passed per-request

## Data Storage

**Databases:**

- **PostgreSQL** - Used exclusively by the vault tool for encrypted credential storage
  - Connection env var: `DATABASE_URL` (full connection string)
  - Driver: `postgres.js` (`postgres` npm package, v3.4.x)
  - ORM: Drizzle ORM (`drizzle-orm/postgres-js`)
  - Schema location: `tools/vault/src/db/schema.ts`
  - Migrations: Drizzle Kit, migration folder: `tools/vault/drizzle/`
  - Migration runner: `tools/vault/src/db/migrate.ts`
  - Table: `credentials` — columns: `id` (uuid), `userId` (text), `name` (text), `encryptedValue` (text), `createdAt`, `updatedAt`
  - Unique constraint: `(userId, name)` — one credential per user per name
  - Upsert on conflict for PUT operations

**File Storage:**
- None — no file storage integration

**Caching:**
- None — no caching layer

## Authentication & Identity

**Internal Service Auth (all tools):**
- Shared secret Bearer token for internal service-to-service calls
- Each tool validates `Authorization: Bearer <secret>` on every request except `/health`
- Env vars: `INTERNAL_AUTH_SECRET` (vault, agent-client), `AUTH_SECRET` (provisioner)
- Implemented via custom middleware in vault/provisioner; `hono/bearer-auth` middleware in agent-client (`tools/agent-client/src/index.ts`)
- The `/health` endpoint on all tools is exempt from auth (used by load balancers/Docker healthchecks)

**User Auth:**
- Not implemented at tool level — tools are internal services
- API service (not yet built) handles user-facing auth

**OpenClaw Gateway Auth:**
- Per-user Bearer tokens provided by the API service to agent-client
- Agent-client forwards these tokens to the user's OpenClaw Gateway
- Agent-client does not validate or store these tokens

## Encryption

**At-rest credential encryption (vault):**
- AES-256-GCM via Node.js built-in `node:crypto`
- Master key: `VAULT_MASTER_KEY` (64 hex chars = 32 bytes, validated at startup)
- 12-byte random IV per encryption, 16-byte auth tag
- Storage format: `base64(iv + ciphertext + authTag)`
- Implementation: `tools/vault/src/crypto/aes-gcm.ts`
- No external crypto libraries used

## Monitoring & Observability

**Error Tracking:**
- None — no external error tracking service integrated

**Logs:**
- Pino structured JSON logging in all tools
- Log level configurable via `LOG_LEVEL` env var (default: `info`)
- Logger names: `'vault'`, `'provisioner'`, `'agent-client'`
- Never use `console.log` in production code

**Health Endpoints:**
- Every tool exposes `GET /health` (no auth required)
- Returns: `{ ok: true, data: { service, version, uptime, timestamp } }`
- Docker healthchecks use `curl -f http://localhost:<port>/health`

## CI/CD & Deployment

**Hosting:**
- Docker containers per tool
- Each tool has its own Dockerfile: `tools/agent-client/Dockerfile`, `tools/provisioner/Dockerfile`, `tools/vault/Dockerfile`
- Base image pinned: `oven/bun:1.3.9`

**CI Pipeline:**
- None detected — no CI config files present

**Container Ports:**
- provisioner: 4001
- vault: 4002
- agent-client: 4003

## Webhooks & Callbacks

**Incoming:**
- None — no incoming webhook endpoints

**Outgoing:**
- None — all integrations are request/response, no outgoing webhooks

## Environment Configuration

**Required env vars by tool:**

`tools/provisioner/src/env.ts`:
- `HETZNER_API_TOKEN` — required, Hetzner Cloud API token
- `AUTH_SECRET` — required, shared secret for internal Bearer auth
- `DIGITALOCEAN_API_TOKEN` — optional, required only if `DEFAULT_PROVIDER=digitalocean`
- `DEFAULT_PROVIDER` — optional, `hetzner` (default) or `digitalocean`
- `PORT` — optional, default 4001
- `LOG_LEVEL` — optional, default `info`

`tools/vault/src/env.ts`:
- `DATABASE_URL` — required, PostgreSQL connection string
- `VAULT_MASTER_KEY` — required, 64 hex chars (generate: `openssl rand -hex 32`)
- `INTERNAL_AUTH_SECRET` — required, shared secret for internal Bearer auth
- `PORT` — optional, default 4002
- `LOG_LEVEL` — optional, default `info`

`tools/agent-client/src/env.ts`:
- `OPENCLAW_IMAGE_TAG` — required, pinned Docker image version (e.g., `v2026.2.14`), never `latest`
- `INTERNAL_AUTH_SECRET` — required, shared secret for internal Bearer auth
- `HEALTH_TIMEOUT_MS` — optional, default 10000ms
- `PORT` — optional, default 4003
- `LOG_LEVEL` — optional, default `info`

**Secrets location:**
- `.env` file expected at runtime (noted in project conventions), contents never committed
- All secrets validated by Zod schemas at startup — missing secrets cause immediate failure with descriptive error

---

*Integration audit: 2026-02-20*
