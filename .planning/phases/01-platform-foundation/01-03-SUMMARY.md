---
phase: 01-platform-foundation
plan: 03
subsystem: infra
tags: [aes-256-gcm, encryption, vault, hono, drizzle, postgres, credential-storage]

# Dependency graph
requires:
  - phase: 01-platform-foundation/01
    provides: "Monorepo scaffold, @shikigami/types (Result<T>, ok/err), @shikigami/config (loadEnv)"
provides:
  - "AES-256-GCM encrypt/decrypt module with Result<T> pattern"
  - "Drizzle credentials table schema with unique(userId, name) constraint"
  - "Hono HTTP vault service with CRUD credential routes"
  - "OpenAPI 3.1.0 spec for vault endpoints"
  - "Shared secret auth middleware for internal API protection"
  - "Vault CLAUDE.md agent guardrails and README documentation"
affects: [01-04-agent-client, api-service, any-tool-needing-credentials]

# Tech tracking
tech-stack:
  added: [drizzle-orm, postgres, hono, "@hono/zod-openapi", pino, drizzle-kit]
  patterns: [AES-256-GCM per-credential encryption, Drizzle schema-as-code, Hono route composition with context injection, shared secret Bearer auth, mock DB for testing]

key-files:
  created:
    - tools/vault/package.json
    - tools/vault/tsconfig.json
    - tools/vault/Dockerfile
    - tools/vault/openapi.yaml
    - tools/vault/src/index.ts
    - tools/vault/src/env.ts
    - tools/vault/src/crypto/aes-gcm.ts
    - tools/vault/src/db/schema.ts
    - tools/vault/src/db/migrate.ts
    - tools/vault/src/routes/credentials.ts
    - tools/vault/src/routes/health.ts
    - tools/vault/src/__tests__/crypto.test.ts
    - tools/vault/src/__tests__/credentials.test.ts
    - tools/vault/CLAUDE.md
    - tools/vault/README.md
  modified:
    - tools/agent-client/package.json

key-decisions:
  - "Used Object.assign on Promise for thenable mock pattern -- Drizzle query builders are thenable, mock must simulate both .limit() chaining and direct await"
  - "Fixed agent-client openapi-fetch version (^7.0.0 -> ^0.13.0) to unblock workspace install -- pre-existing issue in sibling package"

patterns-established:
  - "Hono context injection: db and masterKey set via middleware, accessed in route handlers via c.get()"
  - "Drizzle upsert: insert().values().onConflictDoUpdate() for idempotent PUT operations"
  - "Mock Drizzle DB: thenable object with .limit() for testing without PostgreSQL"
  - "Auth middleware: Bearer token validation skipping /health endpoint"

requirements-completed: [INFRA-02]

# Metrics
duration: 9min
completed: 2026-02-20
---

# Phase 1 Plan 3: Vault Tool Summary

**AES-256-GCM encrypted credential vault with Hono HTTP API, Drizzle PostgreSQL schema, CRUD routes, and 13 passing tests**

## Performance

- **Duration:** 9 min
- **Started:** 2026-02-20T18:21:05Z
- **Completed:** 2026-02-20T18:30:11Z
- **Tasks:** 3
- **Files modified:** 16

## Accomplishments
- AES-256-GCM encryption module with Result<T> pattern: encrypt/decrypt never throw, 6 tests prove round-trip, wrong-key rejection, tamper detection
- Drizzle credentials table with unique(userId, name) constraint and upsert support
- Complete Hono HTTP service: PUT (encrypt+store), GET (decrypt+retrieve), DELETE, LIST (names only), /health
- Shared secret Bearer auth middleware on all endpoints except /health
- OpenAPI 3.1.0 spec covering all endpoints with envelope response schemas
- CLAUDE.md agent guardrails (54 lines) and README documentation (259 lines)
- 13 tests total: 6 crypto + 7 credential routes, all with mocked DB (no PostgreSQL required)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create vault package with AES-256-GCM encryption and Drizzle schema** - `9cd2d7b` (feat)
2. **Task 2: Create vault Hono server with credential routes, OpenAPI spec, and tests** - `6b2a048` (feat)
3. **Task 3: Create vault documentation -- CLAUDE.md and README** - `e982b56` (feat)

## Files Created/Modified
- `tools/vault/package.json` - Package config with drizzle-orm, hono, postgres, pino dependencies
- `tools/vault/tsconfig.json` - TypeScript config extending root
- `tools/vault/src/env.ts` - Zod-validated env config (PORT, DATABASE_URL, VAULT_MASTER_KEY, LOG_LEVEL, INTERNAL_AUTH_SECRET)
- `tools/vault/src/crypto/aes-gcm.ts` - AES-256-GCM encrypt/decrypt with Result<T> pattern
- `tools/vault/src/db/schema.ts` - Drizzle credentials table with unique(userId, name)
- `tools/vault/src/db/migrate.ts` - Migration runner using postgres.js driver
- `tools/vault/src/index.ts` - Hono server entry with auth middleware, context injection, route mounting
- `tools/vault/src/routes/health.ts` - Health endpoint returning service metadata
- `tools/vault/src/routes/credentials.ts` - CRUD routes: PUT (upsert), GET (decrypt), DELETE, LIST (names only)
- `tools/vault/openapi.yaml` - OpenAPI 3.1.0 spec for all vault endpoints
- `tools/vault/Dockerfile` - Docker image based on oven/bun:1.3.9
- `tools/vault/src/__tests__/crypto.test.ts` - 6 encryption tests
- `tools/vault/src/__tests__/credentials.test.ts` - 7 credential route tests with mocked DB
- `tools/vault/CLAUDE.md` - Agent guardrails: security rules, patterns, what not to change
- `tools/vault/README.md` - Full documentation: purpose, architecture, API reference, error catalog, examples, ops notes
- `tools/agent-client/package.json` - Fixed openapi-fetch version (^7.0.0 -> ^0.13.0)

## Decisions Made
- **Thenable mock pattern for Drizzle queries:** Used `Object.assign(Promise.resolve(...), { limit: fn })` to simulate Drizzle's query builder which is both awaitable and chainable.
- **Fixed agent-client openapi-fetch version:** Pre-existing issue with `^7.0.0` (package is at `0.17.0` on npm) blocked workspace install. Changed to `^0.13.0` matching the provisioner.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed agent-client openapi-fetch version**
- **Found during:** Task 1 (bun install)
- **Issue:** `tools/agent-client/package.json` had `openapi-fetch: ^7.0.0` but the package latest is `0.17.0` -- no `7.x` exists
- **Fix:** Changed to `^0.13.0` to match the provisioner package
- **Files modified:** tools/agent-client/package.json
- **Verification:** `bun install` succeeds
- **Committed in:** `9cd2d7b` (Task 1 commit)

**2. [Rule 1 - Bug] Fixed mock DB thenable pattern for list endpoint**
- **Found during:** Task 2 (credential tests)
- **Issue:** Mock DB's `.where()` returned `{ limit: fn }` but Drizzle's actual query builder is thenable. The list route awaits `.where()` directly without calling `.limit()`, getting the mock object instead of data.
- **Fix:** Changed mock to use `Object.assign(Promise.resolve(data), { limit: fn })` so `.where()` result is both awaitable and chainable
- **Files modified:** tools/vault/src/__tests__/credentials.test.ts
- **Verification:** All 13 tests pass including list endpoint test
- **Committed in:** `e982b56` (Task 3 commit, bundled with lint fixes)

**3. [Rule 1 - Bug] Fixed lint issues in credentials test**
- **Found during:** Task 3 (lint verification)
- **Issue:** Unused imports (beforeEach, credentials), unused function (createMockDb), non-null assertion, unused biome-ignore suppression, formatting
- **Fix:** Removed unused code, replaced non-null assertion with type assertion, removed unnecessary biome-ignore, fixed formatting
- **Files modified:** tools/vault/src/__tests__/credentials.test.ts
- **Verification:** `bun run lint` passes clean
- **Committed in:** `e982b56` (Task 3 commit)

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 blocking)
**Impact on plan:** All fixes necessary for correct operation and clean lint. No scope creep.

## Issues Encountered
- Pre-existing TypeScript error in `tools/provisioner/src/index.ts` (Hono context type mismatch) prevents root `bun run typecheck` from passing cleanly. This is from plan 01-02, not caused by vault changes. Vault-specific files have no type errors.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Vault tool is complete and ready for integration with the API service
- All credential operations (store, retrieve, delete, list) are tested with mocked DB
- OpenAPI spec available for typed client generation
- Master key validation ensures secure startup
- Documentation provides clear operational guidance for deployment

## Self-Check: PASSED

- All 16 created/modified files verified present on disk
- All 3 task commits verified in git log (9cd2d7b, 6b2a048, e982b56)
- 13/13 tests passing, lint clean

---
*Phase: 01-platform-foundation*
*Completed: 2026-02-20*
