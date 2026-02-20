# Phase 1: Platform Foundation - Research

**Researched:** 2026-02-20
**Domain:** Cloud infrastructure provisioning, encrypted credential storage, agent gateway abstraction, monorepo tooling
**Confidence:** MEDIUM-HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **Monorepo Layout:** `tools/` + `services/` + `shared/` top-level structure
  - `tools/` -- single-purpose utilities (provisioner, vault, agent-client)
  - `services/` -- deployable processes (api, web)
  - `shared/` -- common types and config
- **Runtime:** TypeScript + Bun throughout
- **Workspaces:** Bun workspaces for cross-package references
- **Testing:** Vitest for testing across all packages
- **Linting/Formatting:** Biome
- **Configuration:** Environment variables only (12-factor), no config files
- **Error Handling:** Typed result pattern `{ ok, data, error }`, no thrown exceptions
- **Logging:** Structured JSON logs across all tools and services
- **Frontend:** Next.js
- **Backend API:** Fastify
- **Database:** PostgreSQL
- **CI/CD:** GitHub Actions
- **Deployment:** Docker everywhere, Docker Compose orchestration
- **Dev mode:** Both Docker Compose and standalone `bun dev` per tool
- **Provisioner scope:** Full lifecycle (create, resize, snapshot, destroy, rebuild); multi-provider from day one (Hetzner primary + DigitalOcean validates abstraction); pre-built snapshot images; fire-and-callback async model; stateless; clean rollback; fixed server spec v1; region as parameter; SSH keys provided by caller; caller decides tags; caller handles concurrency/rate limiting; DNS separate concern; OpenClaw verification is agent-client's job
- **Tool composition:** Internal HTTP APIs per tool; shared OpenAPI specs; generated typed clients; shared secret for internal auth; env-based service discovery; unified response envelope `{ ok, data?, error?: { code, message } }`; hub-and-spoke (only API calls tools); caller handles retries; no API versioning; OpenAPI-first validation; standard `/health` endpoint; each tool manages own lifecycle; separate Dockerfiles
- **Documentation style:** README per package; central `docs/` folder with ADRs; generated docs from OpenAPI; detailed CLAUDE.md per tool; spec-first OpenAPI; runnable example scripts + integration tests; root ASCII architecture diagram

### Claude's Discretion

- ORM choice for PostgreSQL (Drizzle recommended)
- HTTP framework for tools (lighter than Fastify is fine)
- Observability/event emission approach for provisioner
- Exact response envelope field naming
- Logging library choice
- Compression algorithm for snapshots
- Graceful shutdown implementation details

### Deferred Ideas (OUT OF SCOPE)

None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INFRA-01 | Platform auto-provisions a Hetzner VPS with OpenClaw for each new user | Hetzner Cloud REST API (`POST /v1/servers`), cloud-init for OpenClaw install, pre-built snapshot approach, provider abstraction pattern with DigitalOcean validation |
| INFRA-02 | User tokens and API keys stored in encrypted credential vault, never plaintext | Application-level AES-256-GCM encryption with PostgreSQL storage recommended over external vault services; lightweight, no infrastructure overhead |
| INFRA-03 | All OpenClaw interactions wrapped behind abstraction layer with version pinning | OpenClaw Gateway exposes OpenAI-compatible HTTP API (`POST /v1/chat/completions`), Tools Invoke API (`POST /tools/invoke`), and health CLI (`openclaw health --json`); abstraction layer wraps these endpoints with version-pinned Docker images |
| INFRA-04 | Platform monitors VPS health and OpenClaw Gateway status per user | Two-layer health: (1) VPS-level via Hetzner API server status + SSH reachability, (2) OpenClaw Gateway health via HTTP health endpoint or `openclaw health --json` over SSH |
</phase_requirements>

## Summary

Phase 1 builds the foundational infrastructure layer for Shikigami: a Bun/TypeScript monorepo containing three focused tools (`provisioner`, `vault`, `agent-client`) plus shared packages, all communicating via internal HTTP APIs with OpenAPI-first contracts.

The provisioning tool wraps the Hetzner Cloud REST API (and DigitalOcean for abstraction validation) behind a provider interface. Each provider implements a common contract for server lifecycle operations. Servers are created from pre-built snapshots containing Docker and OpenClaw pre-installed, using cloud-init for final configuration. The provisioner is stateless -- it queries the provider API for current state and returns job IDs for async operations.

For credential storage, the research recommends application-level encryption (AES-256-GCM) with PostgreSQL as the storage backend rather than deploying a separate vault service like HashiCorp Vault or Infisical. This keeps the architecture simple for v1 while meeting the "never plaintext" requirement. The encryption module lives in `tools/vault` as a focused service with its own API.

The agent-client tool abstracts all OpenClaw Gateway interactions. OpenClaw exposes an OpenAI-compatible Chat Completions API and a Tools Invoke API, both authenticated via bearer token. The agent-client pins to specific OpenClaw Docker image versions and provides health checking by reaching through to the Gateway's health endpoint.

**Primary recommendation:** Build three thin, focused tools with direct REST API calls to providers (Hetzner/DO) using `openapi-fetch` + generated types, application-level AES-256-GCM encryption in PostgreSQL for the vault, and an agent-client that wraps OpenClaw's HTTP APIs with version-pinned Docker images.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `openapi-fetch` | 7.x | Type-safe HTTP client from OpenAPI specs | 6kb, zero runtime overhead, full type safety from specs |
| `openapi-typescript` | latest | Generate TypeScript types from OpenAPI specs | Compile-time type generation, zero runtime cost |
| `drizzle-orm` | latest | PostgreSQL ORM (SQL-first) | Native Bun support, TypeScript-first, SQL-first approach matches team preference |
| `drizzle-kit` | latest | Schema migrations and introspection | Companion to drizzle-orm for migration management |
| `postgres` (postgres.js) | latest | PostgreSQL driver for Bun | Lightweight, Promise-based, works with Bun natively |
| `hono` | latest | HTTP framework for tools (lighter than Fastify) | Ultrafast, Bun-native, built-in OpenAPI support via `@hono/zod-openapi` |
| `@hono/zod-openapi` | latest | OpenAPI spec generation from Zod schemas | Spec-first: define schemas in Zod, auto-generate OpenAPI spec |
| `zod` | latest | Schema validation and type inference | Runtime validation, TypeScript type inference, OpenAPI integration |
| `pino` | latest | Structured JSON logging | 5x faster than Winston, NDJSON by default, child logger support |
| `vitest` | 3.x | Test framework | Bun-compatible, workspace/projects support, fast |
| `@biomejs/biome` | 2.x | Linter and formatter | 15x faster than ESLint+Prettier, single binary, monorepo config inheritance |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `fastify` | 5.x | HTTP framework for API service | Only for `services/api` -- the main backend gateway |
| `pino-http` | latest | HTTP request logging middleware | Pair with pino for automatic request/response logging |
| `dotenv` | latest | Environment variable loading | Dev-mode .env file loading (12-factor compliance) |
| `node:crypto` | built-in | AES-256-GCM encryption | Credential vault encryption -- no external dependency needed |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hono (for tools) | Fastify everywhere | Fastify is heavier; Hono is 14kb, Bun-native, built for lightweight services |
| Hono (for tools) | Elysia | Elysia is Bun-only (no Node fallback); Hono runs everywhere |
| Application-level encryption | Infisical (self-hosted) | Infisical adds PostgreSQL + Redis infrastructure; overkill for v1 per-user key storage |
| Application-level encryption | HashiCorp Vault / OpenBao | Massive operational overhead for v1; appropriate at scale |
| Direct REST API + openapi-fetch | @nilovonjs/hcloud-js SDK | SDK adds dependency on third-party maintenance; direct API calls with Hetzner's own OpenAPI spec are more reliable |
| Direct REST API + openapi-fetch | Pulumi | Infrastructure-as-code tool, not a runtime library; different abstraction level |
| Drizzle ORM | Prisma | Prisma is heavier, generates its own client, less SQL-first |

**Installation:**
```bash
# Root dependencies
bun add -d vitest @biomejs/biome openapi-typescript typescript

# tools/provisioner
bun add openapi-fetch zod hono @hono/zod-openapi pino

# tools/vault
bun add drizzle-orm postgres zod hono @hono/zod-openapi pino

# tools/agent-client
bun add openapi-fetch zod hono @hono/zod-openapi pino

# shared/types
bun add zod

# services/api
bun add fastify pino drizzle-orm postgres
```

## Architecture Patterns

### Recommended Project Structure

```
shikigami/
├── CLAUDE.md                          # Root conventions for all agents
├── biome.json                         # Root Biome config (inherited by packages)
├── package.json                       # Bun workspaces root
├── tsconfig.json                      # Root TypeScript config
├── vitest.config.ts                   # Root Vitest with projects: [...]
├── docker-compose.yml                 # Local dev orchestration
├── docs/
│   ├── architecture.md                # ASCII diagram + overview
│   └── adr/                           # Architecture Decision Records
├── infra/
│   ├── cloud-init/                    # Cloud-init templates
│   └── snapshots/                     # Snapshot build scripts
├── tools/
│   ├── provisioner/
│   │   ├── CLAUDE.md                  # Agent guardrails for this tool
│   │   ├── README.md                  # Full docs
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── Dockerfile
│   │   ├── openapi.yaml               # Spec-first API definition
│   │   └── src/
│   │       ├── index.ts               # Hono server entry
│   │       ├── routes/                # Route handlers
│   │       ├── providers/             # Provider abstraction
│   │       │   ├── interface.ts       # Provider contract
│   │       │   ├── hetzner.ts         # Hetzner implementation
│   │       │   └── digitalocean.ts    # DO implementation
│   │       └── __tests__/
│   ├── vault/
│   │   ├── CLAUDE.md
│   │   ├── README.md
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── Dockerfile
│   │   ├── openapi.yaml
│   │   └── src/
│   │       ├── index.ts
│   │       ├── routes/
│   │       ├── crypto/                # Encryption module
│   │       │   └── aes-gcm.ts
│   │       ├── db/                    # Drizzle schema + migrations
│   │       │   ├── schema.ts
│   │       │   └── migrate.ts
│   │       └── __tests__/
│   └── agent-client/
│       ├── CLAUDE.md
│       ├── README.md
│       ├── package.json
│       ├── tsconfig.json
│       ├── Dockerfile
│       ├── openapi.yaml
│       └── src/
│           ├── index.ts
│           ├── routes/
│           ├── openclaw/              # OpenClaw abstraction layer
│           │   ├── interface.ts       # Gateway contract
│           │   ├── client.ts          # HTTP client for Gateway
│           │   └── health.ts          # Health check logic
│           └── __tests__/
├── services/
│   └── api/                           # Not built in Phase 1 (stub only)
│       └── ...
└── shared/
    ├── types/
    │   ├── package.json
    │   ├── src/
    │   │   ├── result.ts              # Result<T> type
    │   │   ├── envelope.ts            # API response envelope
    │   │   └── index.ts
    │   └── tsconfig.json
    └── config/
        ├── package.json
        ├── src/
        │   ├── env.ts                 # Typed env var reader
        │   └── index.ts
        └── tsconfig.json
```

### Pattern 1: Provider Abstraction (Multi-Cloud)

**What:** Interface-based provider pattern where Hetzner and DigitalOcean implement the same contract.
**When to use:** Any cloud provider interaction in the provisioner tool.

```typescript
// tools/provisioner/src/providers/interface.ts
import type { Result } from '@shikigami/types';

export interface ServerSpec {
  name: string;
  region: string;
  sshKeyIds: string[];
  labels: Record<string, string>;
  userData?: string;  // cloud-init script
}

export interface ServerInfo {
  id: string;
  name: string;
  status: 'initializing' | 'running' | 'stopping' | 'off' | 'deleting' | 'rebuilding' | 'unknown';
  ipv4: string;
  ipv6: string;
  region: string;
  createdAt: string;
}

export interface ProvisionJob {
  jobId: string;       // Provider action ID
  serverId: string;
  status: 'running' | 'success' | 'error';
}

export interface SnapshotInfo {
  id: string;
  description: string;
  createdAt: string;
  imageSize: number;
}

export interface CloudProvider {
  name: string;

  createServer(spec: ServerSpec): Promise<Result<ProvisionJob>>;
  deleteServer(serverId: string): Promise<Result<ProvisionJob>>;
  rebuildServer(serverId: string, snapshotId: string): Promise<Result<ProvisionJob>>;
  getServer(serverId: string): Promise<Result<ServerInfo>>;
  listServers(labels?: Record<string, string>): Promise<Result<ServerInfo[]>>;
  getJobStatus(jobId: string): Promise<Result<ProvisionJob>>;

  createSnapshot(serverId: string, description: string): Promise<Result<SnapshotInfo>>;
  deleteSnapshot(snapshotId: string): Promise<Result<void>>;
}
```

### Pattern 2: Typed Result Pattern

**What:** All functions return `Result<T>` instead of throwing exceptions.
**When to use:** Every function in every tool and service.

```typescript
// shared/types/src/result.ts
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

// Usage
export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function err<T>(code: string, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
```

### Pattern 3: API Response Envelope

**What:** Unified response format for all tool HTTP APIs.
**When to use:** Every HTTP response from every tool.

```typescript
// shared/types/src/envelope.ts
export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

// Hono middleware to wrap responses
import { createMiddleware } from 'hono/factory';

export const envelope = () => createMiddleware(async (c, next) => {
  await next();
  // Response already set by handler using c.json()
});
```

### Pattern 4: OpenAPI-First Tool Definition

**What:** Write the OpenAPI spec first, generate types, validate requests against spec.
**When to use:** Every tool's API definition.

```yaml
# tools/provisioner/openapi.yaml
openapi: '3.1.0'
info:
  title: Shikigami Provisioner
  version: '1.0.0'
paths:
  /servers:
    post:
      operationId: createServer
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateServerRequest'
      responses:
        '202':
          description: Server provisioning started
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProvisionJobResponse'
  /servers/{serverId}:
    get:
      operationId: getServer
      parameters:
        - name: serverId
          in: path
          required: true
          schema:
            type: string
      responses:
        '200':
          description: Server info
  /health:
    get:
      operationId: healthCheck
      responses:
        '200':
          description: Service healthy
```

### Pattern 5: Application-Level Encryption (Vault)

**What:** AES-256-GCM encryption for credential storage in PostgreSQL.
**When to use:** All secret storage in the vault tool.

```typescript
// tools/vault/src/crypto/aes-gcm.ts
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import type { Result } from '@shikigami/types';
import { ok, err } from '@shikigami/types';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;     // GCM standard
const TAG_LENGTH = 16;    // 128-bit auth tag

export function encrypt(plaintext: string, key: Buffer): Result<string> {
  try {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    // Format: base64(iv + encrypted + tag)
    const combined = Buffer.concat([iv, encrypted, tag]);
    return ok(combined.toString('base64'));
  } catch (e) {
    return err('ENCRYPT_FAILED', (e as Error).message);
  }
}

export function decrypt(ciphertext: string, key: Buffer): Result<string> {
  try {
    const combined = Buffer.from(ciphertext, 'base64');
    const iv = combined.subarray(0, IV_LENGTH);
    const tag = combined.subarray(combined.length - TAG_LENGTH);
    const encrypted = combined.subarray(IV_LENGTH, combined.length - TAG_LENGTH);
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return ok(decrypted.toString('utf8'));
  } catch (e) {
    return err('DECRYPT_FAILED', (e as Error).message);
  }
}
```

### Pattern 6: Health Check Endpoint

**What:** Standard `/health` endpoint on every tool.
**When to use:** Every tool exposes this.

```typescript
// Common pattern for all tools
import { Hono } from 'hono';

const app = new Hono();

app.get('/health', (c) => {
  return c.json({
    ok: true,
    data: {
      service: 'provisioner',
      version: '1.0.0',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});
```

### Anti-Patterns to Avoid

- **Direct OpenClaw API calls from platform code:** Always go through the agent-client abstraction. Never import OpenClaw HTTP call logic directly into the API service.
- **Plaintext credentials anywhere:** Never store API keys, tokens, or passwords in environment variables of user VPS, database columns, or logs without encryption.
- **Provider-specific code outside provider modules:** All Hetzner/DigitalOcean specifics must stay inside their respective provider implementations.
- **Tools calling tools:** Only the API service orchestrates tool calls. Tools never import or call each other.
- **Throwing exceptions for expected errors:** Use the `Result<T>` pattern. Exceptions are only for truly unexpected runtime failures.
- **Polling without backoff:** Health checks and job status polling must use exponential backoff with jitter.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Encryption primitives | Custom AES wrapper | `node:crypto` (built-in) | Audited, battle-tested, handles IV/tag correctly |
| OpenAPI type generation | Manual type definitions | `openapi-typescript` CLI | Types drift from spec if maintained manually |
| HTTP client for typed APIs | Manual fetch wrappers | `openapi-fetch` | 6kb, type-safe from OpenAPI spec, zero runtime cost |
| Schema validation | Manual if/else checking | Zod schemas | Composable, TypeScript inference, OpenAPI generation |
| JSON logging | `console.log` + JSON.stringify | Pino | Async I/O, child loggers, serializers, redaction |
| Cloud-init templates | Shell script concatenation | cloud-init YAML | Standard format, validated by cloud providers |
| Database migrations | Raw SQL scripts | Drizzle Kit | Tracks state, generates SQL, rollback support |
| Environment variable parsing | `process.env.FOO ?? 'default'` | Typed env reader (Zod-based) | Runtime validation, type safety, fail-fast on missing vars |

**Key insight:** This phase has many "glue" components (HTTP clients, encryption, config parsing) where hand-rolling introduces subtle bugs. The typed result pattern combined with validated schemas catches errors at boundaries, not deep in business logic.

## Common Pitfalls

### Pitfall 1: Hetzner API Rate Limiting

**What goes wrong:** Burst-creating servers for multiple users hits Hetzner's rate limits, causing cascading failures.
**Why it happens:** Hetzner enforces per-project rate limits on API calls. The provisioner is stateless and doesn't track in-flight requests.
**How to avoid:** The CONTEXT.md explicitly states "caller handles concurrency and rate limiting" -- the API service must queue provisioning requests and respect provider rate limits. The provisioner should return clear `429`-equivalent errors when the provider rate-limits.
**Warning signs:** Intermittent `429` responses from Hetzner API during load testing.

### Pitfall 2: Cloud-Init Timeout and Silent Failures

**What goes wrong:** Server appears "running" in Hetzner status but cloud-init hasn't finished (OpenClaw not installed yet).
**Why it happens:** Hetzner reports server status as `running` as soon as the VM boots, before cloud-init completes. Cloud-init can take 3-5 minutes.
**How to avoid:** Use pre-built snapshots with everything pre-installed rather than relying on cloud-init for heavy setup. Reserve cloud-init only for lightweight per-user configuration (injecting tokens, setting hostnames). The agent-client verifies OpenClaw is actually reachable before reporting success.
**Warning signs:** Servers report healthy but agent-client can't reach OpenClaw Gateway.

### Pitfall 3: Encryption Key Management

**What goes wrong:** The master encryption key for the vault gets lost, or all credentials become unrecoverable.
**Why it happens:** Application-level encryption requires the application to manage the master key. If the key is only in an environment variable and the server is rebuilt, all encrypted data is lost.
**How to avoid:** Store the master encryption key in a separate, secure location (e.g., a different environment variable source, cloud KMS, or a sealed key file). Document the key backup procedure. Consider key rotation strategy from day one.
**Warning signs:** No documented key backup procedure; key only exists in one `.env` file.

### Pitfall 4: OpenClaw Version Drift

**What goes wrong:** OpenClaw updates break the abstraction layer because the API changed.
**Why it happens:** OpenClaw is fast-moving (196k+ GitHub stars, 600+ contributors). APIs can change between releases.
**How to avoid:** Pin to specific OpenClaw Docker image tags (e.g., `coollabsio/openclaw:v2026.2.14` not `:latest`). The agent-client abstraction layer handles version-specific quirks. Test against the pinned version in CI. Upgrade deliberately.
**Warning signs:** Using `:latest` tag in production; no integration tests against specific OpenClaw version.

### Pitfall 5: SSH Key Injection Race Condition

**What goes wrong:** Server is created but SSH keys aren't properly injected, locking out management access.
**Why it happens:** SSH key IDs must be valid and registered with the provider before server creation. Using invalid IDs silently fails on some providers.
**How to avoid:** Validate SSH key existence with the provider API before creating the server. The provisioner should verify keys are registered, not just pass through IDs. On failure, ensure clean rollback (destroy the orphaned server).
**Warning signs:** Servers created but inaccessible via SSH; no pre-creation validation of SSH key IDs.

### Pitfall 6: Bun + Vitest Runner Confusion

**What goes wrong:** Running `bun test` invokes Bun's built-in test runner instead of Vitest.
**Why it happens:** Bun has its own test runner that activates with `bun test`.
**How to avoid:** Always use `bun run test` (which reads the `test` script from package.json) instead of `bun test`. Set `"test": "vitest"` in package.json scripts.
**Warning signs:** Tests pass locally but behave differently, or Vitest-specific features don't work.

## Code Examples

### Hetzner Server Creation (Direct REST API)

```typescript
// tools/provisioner/src/providers/hetzner.ts
// Using openapi-fetch with Hetzner's OpenAPI spec types

import createClient from 'openapi-fetch';
import type { paths } from './generated/hetzner-cloud'; // Generated from Hetzner OpenAPI spec

const hetzner = createClient<paths>({
  baseUrl: 'https://api.hetzner.cloud/v1',
  headers: {
    Authorization: `Bearer ${process.env.HETZNER_API_TOKEN}`,
  },
});

// Create a server
const { data, error } = await hetzner.POST('/servers', {
  body: {
    name: `shikigami-user-${userId}`,
    server_type: 'cx22',           // 2 vCPU, 4GB RAM, EUR 3.79/mo
    image: 'snapshot-12345',        // Pre-built image with Docker + OpenClaw
    location: 'fsn1',              // Falkenstein, Germany
    ssh_keys: [sshKeyId],
    labels: { managed_by: 'shikigami', user_id: userId },
    user_data: cloudInitScript,    // Lightweight per-user config only
    start_after_create: true,
  },
});
```

### DigitalOcean Droplet Creation (Provider Abstraction Validation)

```typescript
// tools/provisioner/src/providers/digitalocean.ts
import createClient from 'openapi-fetch';
import type { paths } from './generated/digitalocean';

const digitalocean = createClient<paths>({
  baseUrl: 'https://api.digitalocean.com/v2',
  headers: {
    Authorization: `Bearer ${process.env.DIGITALOCEAN_API_TOKEN}`,
  },
});

const { data, error } = await digitalocean.POST('/droplets', {
  body: {
    name: `shikigami-user-${userId}`,
    region: 'ams3',
    size: 's-2vcpu-4gb',
    image: snapshotId,
    ssh_keys: [sshKeyId],
    tags: ['shikigami', `user:${userId}`],
    user_data: cloudInitScript,
  },
});
```

### OpenClaw Chat Completions via Agent Client

```typescript
// tools/agent-client/src/openclaw/client.ts
import type { Result } from '@shikigami/types';
import { ok, err } from '@shikigami/types';

export interface OpenClawClientConfig {
  gatewayUrl: string;    // e.g., http://<vps-ip>:18789
  authToken: string;     // Gateway auth token
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function sendMessage(
  config: OpenClawClientConfig,
  messages: ChatMessage[],
): Promise<Result<string>> {
  try {
    const response = await fetch(`${config.gatewayUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.authToken}`,
      },
      body: JSON.stringify({
        model: 'openclaw',
        messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      return err('OPENCLAW_API_ERROR', `Gateway returned ${response.status}`);
    }

    const body = await response.json();
    return ok(body.choices[0].message.content);
  } catch (e) {
    return err('OPENCLAW_UNREACHABLE', (e as Error).message);
  }
}
```

### OpenClaw Health Check via Agent Client

```typescript
// tools/agent-client/src/openclaw/health.ts
import type { Result } from '@shikigami/types';
import { ok, err } from '@shikigami/types';

export interface GatewayHealth {
  reachable: boolean;
  gatewayVersion?: string;
  uptime?: number;
  channels?: string[];
}

export async function checkGatewayHealth(
  gatewayUrl: string,
  authToken: string,
  timeoutMs: number = 10_000,
): Promise<Result<GatewayHealth>> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(`${gatewayUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        model: 'openclaw',
        messages: [{ role: 'user', content: '/status' }],
        stream: false,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.ok) {
      return ok({ reachable: true });
    }

    if (response.status === 401) {
      return ok({ reachable: true }); // Gateway alive but auth issue
    }

    return ok({ reachable: false });
  } catch (e) {
    return ok({ reachable: false });
  }
}
```

### Drizzle Schema for Vault

```typescript
// tools/vault/src/db/schema.ts
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const credentials = pgTable('credentials', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull(),
  name: text('name').notNull(),            // e.g., 'anthropic_api_key', 'hetzner_token'
  encryptedValue: text('encrypted_value').notNull(), // AES-256-GCM encrypted, base64
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Composite unique: one credential name per user
// CREATE UNIQUE INDEX ON credentials (user_id, name);
```

### Bun Workspace Configuration

```jsonc
// package.json (root)
{
  "name": "shikigami",
  "private": true,
  "workspaces": [
    "tools/*",
    "services/*",
    "shared/*"
  ],
  "scripts": {
    "test": "vitest",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "format": "biome format --write .",
    "typecheck": "tsc --noEmit"
  }
}
```

```jsonc
// tools/provisioner/package.json
{
  "name": "@shikigami/provisioner",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun run --watch src/index.ts",
    "test": "vitest",
    "generate:types": "openapi-typescript ./openapi.yaml -o ./src/generated/types.d.ts"
  },
  "dependencies": {
    "@shikigami/types": "workspace:*",
    "@shikigami/config": "workspace:*",
    "openapi-fetch": "^7.0.0",
    "hono": "latest",
    "@hono/zod-openapi": "latest",
    "zod": "latest",
    "pino": "latest"
  }
}
```

### Vitest Root Configuration

```typescript
// vitest.config.ts (root)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'tools/*',
      'services/*',
      'shared/*',
    ],
  },
});
```

### Biome Root Configuration

```jsonc
// biome.json (root)
{
  "$schema": "https://biomejs.dev/schemas/2.0/schema.json",
  "organizeImports": {
    "enabled": true
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "always"
    }
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| ESLint + Prettier | Biome 2.x | June 2025 | 15x faster, single config, type-aware linting without tsc |
| Vitest workspace files | Vitest `projects` config | Vitest 3.2 (2025) | Workspace feature deprecated; use `projects: []` in root config |
| Serial columns in PostgreSQL | Identity columns | PostgreSQL 10+ / Drizzle 2024 | Drizzle now recommends identity columns over serial |
| OpenClaw `npm install -g` | Docker deployment | 2025-2026 | Docker is recommended for production; npm for dev/local |
| HashiCorp Vault (MPL) | OpenBao (fork) or Infisical | 2024 | Vault moved to BSL; OpenBao is the open-source fork |
| winston logger | pino | Ongoing | Pino is 5x faster, NDJSON by default, better for structured logging |

**Deprecated/outdated:**
- **hcloud-js (npm):** Last published 4 years ago -- do not use. Prefer direct REST API with `openapi-fetch`.
- **Vitest `workspace` config:** Deprecated since 3.2 in favor of `projects` in root config.
- **Serial columns in Drizzle:** Use identity columns per PostgreSQL best practices.

## Open Questions

1. **OpenClaw Gateway HTTP Health Endpoint**
   - What we know: OpenClaw has `openclaw health --json` CLI and `/status` in-chat command. Docker health check runs `node dist/index.js health --token "$TOKEN"`.
   - What's unclear: Whether there is a dedicated HTTP GET `/health` endpoint on the Gateway (vs. only the CLI/WebSocket approach). The `/v1/chat/completions` endpoint can be used as a reachability probe, but a lightweight health endpoint would be preferable.
   - Recommendation: During implementation, test the Gateway for undocumented HTTP health endpoints. Fallback: send a minimal Chat Completions request as a health probe, or SSH into the VPS and run `openclaw health --json`.

2. **Hetzner Pre-Built Snapshot Strategy**
   - What we know: Hetzner supports snapshots and creating servers from snapshot images. Cloud-init can do post-boot configuration.
   - What's unclear: Best workflow for building and maintaining the base snapshot (manual build vs. automated pipeline). Snapshot storage costs. Cross-region snapshot availability.
   - Recommendation: Start with a manually-built snapshot, document the process. Automate in CI later. Snapshots are available in all locations within the same project.

3. **Master Encryption Key Storage for Vault**
   - What we know: Application-level encryption needs a master key. The key must survive server rebuilds.
   - What's unclear: Whether to use a cloud KMS (adds provider dependency), a separate secrets store, or rely on environment variable injection from CI/deployment.
   - Recommendation: For v1, store the master key as an environment variable injected during deployment (Docker secret or CI/CD secret). Document the key backup procedure. Plan for cloud KMS migration if the platform scales.

4. **OpenClaw Docker Image Versioning Scheme**
   - What we know: `coollabsio/openclaw:<version>` and `:latest`. Versions like `v2026.2.14` exist.
   - What's unclear: Whether version tags follow semver, date-based versioning, or another scheme. Whether breaking changes are indicated in the version number.
   - Recommendation: Pin to a tested version tag. Subscribe to OpenClaw release notes. Test upgrades in staging before rolling to production images.

## Sources

### Primary (HIGH confidence)
- [OpenClaw Official Docs](https://docs.openclaw.ai/) -- Gateway configuration, Docker deployment, authentication, health checks, API endpoints
- [OpenClaw Configuration Reference](https://docs.openclaw.ai/gateway/configuration-reference.md) -- Complete field-by-field config reference
- [OpenClaw Docker Docs](https://docs.openclaw.ai/install/docker.md) -- Container setup, volumes, security hardening
- [OpenClaw OpenAI HTTP API](https://docs.openclaw.ai/gateway/openai-http-api.md) -- Chat Completions endpoint, auth, streaming
- [OpenClaw Tools Invoke API](https://docs.openclaw.ai/gateway/tools-invoke-http-api.md) -- POST /tools/invoke endpoint
- [Hetzner Cloud API Overview](https://docs.hetzner.cloud/) -- REST API, bearer token auth
- [Hetzner Cloud Python Docs (ServersClient)](https://hcloud-python.readthedocs.io/en/latest/api.clients.servers.html) -- Server CRUD operations, parameters, status values
- [Bun Workspaces Docs](https://bun.com/docs/pm/workspaces) -- Workspace config, cross-package references, dependency hoisting
- [openapi-fetch Docs](https://openapi-ts.dev/openapi-fetch/) -- Type-safe fetch client, installation, usage
- [openapi-typescript Docs](https://openapi-ts.dev/) -- Type generation from OpenAPI specs
- [Drizzle ORM + Bun](https://bun.com/docs/guides/ecosystem/drizzle) -- Official Bun guide for Drizzle setup
- [Drizzle ORM PostgreSQL](https://orm.drizzle.team/docs/get-started/postgresql-new) -- Schema definition, migrations
- [Vitest Projects Config](https://vitest.dev/guide/projects) -- Workspace replacement with projects array
- [Biome 2.x](https://biomejs.dev/) -- Linter+formatter, monorepo config inheritance
- [Hono Framework](https://hono.dev/) -- Lightweight HTTP framework, OpenAPI integration

### Secondary (MEDIUM confidence)
- [Hetzner Cloud OpenAPI Spec (unofficial)](https://github.com/MaximilianKoestler/hcloud-openapi) -- OpenAPI spec for code generation; v0.28.0, November 2025, 356 commits
- [Hetzner Cloud-Init Examples](https://github.com/tech-otaku/hetzner-cloud-init) -- cloud-init configuration for Hetzner VPS
- [coollabsio/openclaw Docker Images](https://github.com/coollabsio/openclaw) -- Automated OpenClaw Docker images with version tags
- [Pino Logger](https://github.com/pinojs/pino) -- Structured JSON logging, Bun compatibility
- [Hono OpenAPI Example](https://hono.dev/examples/hono-openapi) -- Zod-OpenAPI integration patterns
- [Infisical Docs](https://infisical.com/docs/documentation/guides/node) -- Self-hosted secrets management (evaluated, not recommended for v1)
- [Node.js AES-256-GCM Examples](https://gist.github.com/rjz/15baffeab434b8125ca4d783f4116d81) -- Verified encryption patterns

### Tertiary (LOW confidence)
- [@nilovonjs/hcloud-js](https://hcloud-js.nilovon.com/) -- Modern Hetzner TypeScript SDK; appears well-built but third-party maintained, not verified for production reliability
- [DigitalOcean DoTs SDK](https://www.digitalocean.com/blog/dots-sdk-development-automating-typescript-client-generation) -- DigitalOcean TypeScript SDK; newer, less ecosystem validation

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** -- All libraries verified through official docs, well-established ecosystem choices
- Architecture: **HIGH** -- Patterns directly derived from user's locked decisions in CONTEXT.md, verified against library capabilities
- Pitfalls: **MEDIUM-HIGH** -- Most pitfalls from verified documentation; rate limiting and cloud-init behavior confirmed by official docs; encryption key management is standard security guidance
- OpenClaw specifics: **MEDIUM** -- Official docs are comprehensive but OpenClaw is evolving rapidly; HTTP health endpoint existence needs implementation-time validation

**Research date:** 2026-02-20
**Valid until:** 2026-03-20 (30 days -- stack is stable, OpenClaw may release updates)
