# Provisioner Tool - Agent Guardrails

## Boundary

The provisioner manages **compute lifecycle ONLY**:
- Create, delete, rebuild, get, list servers
- Create and delete snapshots
- Track async provisioning jobs

The provisioner does **NOT** handle:
- DNS configuration (separate concern)
- OpenClaw verification (agent-client's job)
- Credential storage (vault's job)
- User management or authentication (API service's job)
- Concurrency control or rate limiting (caller's responsibility)

## Architecture

- **Stateless**: No local state, no database. Queries provider API for current status.
- **Hub-and-spoke**: Provisioner is called BY the API service. It never calls other tools.
- **Provider abstraction**: All cloud provider interaction goes through the `CloudProvider` interface.

## Patterns

### Result Pattern
All public functions return `Result<T>` from `@shikigami/types`. Never throw exceptions for expected errors. Only truly unexpected runtime failures should throw.

```typescript
// Correct
async createServer(spec: ServerSpec): Promise<Result<ProvisionJob>>

// Wrong - never do this
async createServer(spec: ServerSpec): Promise<ProvisionJob> // throws on error
```

### Provider Abstraction
ALL provider interaction goes through the `CloudProvider` interface in `src/providers/interface.ts`. Route handlers import the interface, never the concrete implementations.

```typescript
// Correct - in route handlers
import type { CloudProvider } from '../providers/interface.js';
const provider = c.get('provider');

// Wrong - never import concrete providers in routes
import { HetznerProvider } from '../providers/hetzner.js'; // NO
```

### Response Envelope
All HTTP responses use the unified envelope from `@shikigami/types`:
```typescript
{ ok: true, data: T }
{ ok: false, error: { code: string, message: string } }
```

## What NOT to Change

- **CloudProvider interface shape** (`src/providers/interface.ts`): Other tools depend on this contract. Changing method signatures is a breaking change.
- **ServerInfo status enum values**: `'initializing' | 'running' | 'stopping' | 'off' | 'deleting' | 'rebuilding' | 'unknown'` -- these are used by callers to determine server state.
- **ProvisionJob status enum values**: `'running' | 'success' | 'error'` -- callers depend on these for job tracking.
- **Response envelope format**: All tools share the same `{ ok, data, error }` shape.

## Testing

- **Mock fetch**: All tests mock `globalThis.fetch`. Never call real provider APIs in tests.
- **Test both providers**: Every interface method should be tested for both HetznerProvider and DigitalOceanProvider.
- **Test error paths**: Verify that API errors and network failures return `err()` Result, never throw.
- **Test status mapping**: Provider-specific status strings must map correctly to the generic enum.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| PORT | No | 4001 | HTTP server port |
| HETZNER_API_TOKEN | Yes | - | Hetzner Cloud API token (Read & Write) |
| DIGITALOCEAN_API_TOKEN | No | - | Required only if DEFAULT_PROVIDER=digitalocean |
| DEFAULT_PROVIDER | No | hetzner | Which cloud provider to use |
| LOG_LEVEL | No | info | Pino log level |
| AUTH_SECRET | Yes | - | Shared secret for bearer token auth |

## File Layout

```
src/
  index.ts           # Hono server entry, middleware, startup
  env.ts             # Zod-validated environment config
  providers/
    interface.ts     # CloudProvider contract (DO NOT CHANGE SHAPE)
    hetzner.ts       # Hetzner Cloud API implementation
    digitalocean.ts  # DigitalOcean API implementation
  routes/
    health.ts        # GET /health endpoint
    servers.ts       # All server/job/snapshot route handlers
  __tests__/
    providers.test.ts # Provider unit tests with mocked fetch
```
