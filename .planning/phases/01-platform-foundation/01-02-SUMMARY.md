---
phase: 01-platform-foundation
plan: 02
subsystem: infra
tags: [hono, hetzner, digitalocean, openapi, provisioner, cloud-provider, result-pattern]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Bun workspace monorepo, @shikigami/types (Result<T>), @shikigami/config (typed env reader)"
provides:
  - "@shikigami/provisioner package with CloudProvider interface and full server lifecycle"
  - "HetznerProvider mapping to Hetzner Cloud REST API"
  - "DigitalOceanProvider mapping to DigitalOcean REST API (Droplets)"
  - "Hono HTTP server with auth middleware, health endpoint, and OpenAPI spec"
  - "Provider abstraction pattern validated with two implementations"
affects: [01-04-agent-client, api-service, future-provisioning-features]

# Tech tracking
tech-stack:
  added: [hono@4.12.0, "@hono/zod-openapi@0.18.4", pino@9.14.0, openapi-fetch@0.13.8]
  patterns: [CloudProvider interface abstraction, provider-via-context injection, bearer token auth middleware, fire-and-callback async model]

key-files:
  created:
    - tools/provisioner/package.json
    - tools/provisioner/tsconfig.json
    - tools/provisioner/Dockerfile
    - tools/provisioner/openapi.yaml
    - tools/provisioner/src/index.ts
    - tools/provisioner/src/env.ts
    - tools/provisioner/src/providers/interface.ts
    - tools/provisioner/src/providers/hetzner.ts
    - tools/provisioner/src/providers/digitalocean.ts
    - tools/provisioner/src/routes/health.ts
    - tools/provisioner/src/routes/servers.ts
    - tools/provisioner/src/__tests__/providers.test.ts
    - tools/provisioner/CLAUDE.md
    - tools/provisioner/README.md
  modified: []

key-decisions:
  - "Removed rootDir from provisioner tsconfig -- path aliases resolve outside package root, causing TS6059 errors with rootDir set"
  - "Used direct fetch instead of openapi-fetch typed client for providers -- Hetzner and DO OpenAPI type generation deferred to avoid spec management overhead in v1"
  - "Added AUTH_SECRET env var for internal bearer token auth -- plan mentioned shared secret but did not specify the env var name"

patterns-established:
  - "CloudProvider interface: all cloud provider interaction goes through a shared contract, never import concrete implementations in routes"
  - "Provider-via-context: inject CloudProvider instance into Hono context via middleware, routes access via c.get('provider')"
  - "Bearer token auth middleware: check Authorization header against AUTH_SECRET env var on all routes except /health"
  - "Fire-and-callback: create/delete return 202 with ProvisionJob, callers poll GET /jobs/:id for status"
  - "Status enum mapping: each provider maps its specific status strings to a generic enum (initializing, running, stopping, off, deleting, rebuilding, unknown)"

requirements-completed: [INFRA-01]

# Metrics
duration: 8min
completed: 2026-02-20
---

# Phase 1 Plan 2: Provisioner Tool Summary

**Stateless Hono microservice with multi-provider CloudProvider abstraction (Hetzner + DigitalOcean), full server lifecycle routes, OpenAPI spec, bearer auth, and 19 passing tests**

## Performance

- **Duration:** 8 min
- **Started:** 2026-02-20T18:21:10Z
- **Completed:** 2026-02-20T18:30:06Z
- **Tasks:** 3
- **Files modified:** 14

## Accomplishments
- CloudProvider interface defines full lifecycle: create, delete, rebuild, get, list, job status, snapshot CRUD -- all returning Result<T>
- HetznerProvider maps to Hetzner Cloud REST API (POST /servers, DELETE /servers, actions, images)
- DigitalOceanProvider maps to DO API (POST /droplets, DELETE /droplets, actions, snapshots)
- Hono HTTP server with bearer token auth, health endpoint, and all 9 OpenAPI-specified routes
- 19 unit tests covering both providers with mocked fetch, zero real API calls
- CLAUDE.md (95 lines) documents boundaries, patterns, and what not to change
- README.md (340 lines) with architecture decisions, full API reference, error catalog, and operational notes

## Task Commits

Each task was committed atomically:

1. **Task 1: Create provisioner package with provider abstraction interface and implementations** - `2b1ebd7` (feat)
2. **Task 2: Create provisioner Hono server with routes, OpenAPI spec, health endpoint, and tests** - `83cfd86` (feat)
3. **Task 3: Create provisioner tool documentation** - `6f7a5ee` (feat)

## Files Created/Modified
- `tools/provisioner/package.json` - Package config with workspace dependencies
- `tools/provisioner/tsconfig.json` - TypeScript config extending root
- `tools/provisioner/Dockerfile` - Docker build from oven/bun:1.3.9
- `tools/provisioner/openapi.yaml` - OpenAPI 3.1.0 spec for all 9 endpoints
- `tools/provisioner/src/index.ts` - Hono server entry with auth middleware and graceful shutdown
- `tools/provisioner/src/env.ts` - Zod-validated environment config
- `tools/provisioner/src/providers/interface.ts` - CloudProvider contract with ServerSpec, ServerInfo, ProvisionJob, SnapshotInfo
- `tools/provisioner/src/providers/hetzner.ts` - Hetzner Cloud REST API implementation
- `tools/provisioner/src/providers/digitalocean.ts` - DigitalOcean REST API implementation
- `tools/provisioner/src/routes/health.ts` - GET /health returning service metadata
- `tools/provisioner/src/routes/servers.ts` - All server, job, and snapshot route handlers
- `tools/provisioner/src/__tests__/providers.test.ts` - 19 tests for both providers
- `tools/provisioner/CLAUDE.md` - Agent guardrails (boundaries, patterns, what not to change)
- `tools/provisioner/README.md` - Full documentation with API reference, error catalog, examples

## Decisions Made
- **Removed rootDir from tsconfig**: Workspace path aliases (`@shikigami/types`, `@shikigami/config`) resolve to files outside the provisioner's `src/` directory. Setting `rootDir: "src"` caused TS6059 errors. Removing it allows TypeScript to follow path aliases while still only including `src/` via the `include` field.
- **Used direct fetch instead of openapi-fetch typed client for providers**: The plan mentioned openapi-fetch, but generating typed clients requires the Hetzner and DigitalOcean OpenAPI specs. For v1, direct fetch with local response type definitions is simpler and avoids spec management overhead. openapi-fetch is installed as a dependency for future use.
- **Added AUTH_SECRET env var**: The plan specified "shared secret auth middleware" but didn't name the env var. Added `AUTH_SECRET` as a required env var for consistency with the 12-factor approach.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed rootDir from provisioner tsconfig**
- **Found during:** Task 1 (TypeScript compilation verification)
- **Issue:** Path aliases for `@shikigami/types` and `@shikigami/config` resolve outside `tools/provisioner/src/`, causing TS6059 "not under rootDir" errors
- **Fix:** Removed `rootDir` from `tools/provisioner/tsconfig.json`; the `include: ["src"]` field still restricts compilation scope
- **Files modified:** tools/provisioner/tsconfig.json
- **Verification:** `bunx tsc --noEmit -p tools/provisioner/tsconfig.json` passes cleanly
- **Committed in:** `2b1ebd7` (Task 1 commit)

**2. [Rule 1 - Bug] Fixed Hono context variable typing in index.ts**
- **Found during:** Task 2 (TypeScript compilation after adding routes)
- **Issue:** `c.set('provider', ...)` failed with "Argument of type 'provider' is not assignable to parameter of type 'never'" because the Hono app lacked Variables generic type
- **Fix:** Added `Hono<{ Variables: { provider: CloudProvider } }>` generic to app instantiation
- **Files modified:** tools/provisioner/src/index.ts
- **Verification:** TypeScript compiles cleanly with all routes and middleware
- **Committed in:** `83cfd86` (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes necessary for TypeScript correctness. No scope creep.

## Issues Encountered
- **openapi-fetch version mismatch**: Research doc referenced openapi-fetch 7.x but latest available is 0.13.x. Updated package.json to use `^0.13.0`. No impact on implementation since providers use direct fetch.

## User Setup Required
None for development. Production deployment requires:
- `HETZNER_API_TOKEN` from Hetzner Cloud Console (Security > API Tokens > Generate, Read & Write)
- `DIGITALOCEAN_API_TOKEN` from DigitalOcean Console (API > Tokens > Generate, Read & Write) -- only if using DO provider
- `AUTH_SECRET` for internal service authentication

## Next Phase Readiness
- Provisioner tool is complete and verified with 19 passing tests
- CloudProvider interface is stable and ready for consumption by the API service
- Ready for tools/vault (01-03) and tools/agent-client (01-04) in this phase
- Provisioner will be called by the API service (hub-and-spoke) in later phases

## Self-Check: PASSED

- All 14 created files verified present on disk
- All 3 commits verified in git log (2b1ebd7, 83cfd86, 6f7a5ee)
- 19/19 tests passing, TypeScript compiles cleanly, lint clean on provisioner files

---
*Phase: 01-platform-foundation*
*Completed: 2026-02-20*
