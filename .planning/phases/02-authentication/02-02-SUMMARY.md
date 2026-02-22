---
phase: 02-authentication
plan: 02
subsystem: api
tags: [fastify, clerk, drizzle, postgresql, webhooks, jwt]

# Dependency graph
requires:
  - phase: 02-authentication
    plan: 01
    provides: "@shikigami/auth shared package with Clerk Fastify SDK re-exports (clerkPlugin, getAuth, verifyWebhook)"
  - phase: 01-platform-foundation
    provides: "Monorepo scaffold with @shikigami/types (Result pattern, envelope), @shikigami/config (Zod env reader)"
provides:
  - "Fastify API service at services/api with Clerk JWT validation on protected routes"
  - "Users table (Drizzle) with UUID primary key and unique clerkId for vendor-independent identity"
  - "POST /api/webhooks handler for Clerk user.created/updated events with upsert"
  - "GET /api/users/me returning local user with on-demand creation for webhook race condition"
  - "GET /health endpoint for load balancer health checks"
affects: [02-03-PLAN, services/web, tools/provisioner]

# Tech tracking
tech-stack:
  added: ["fastify ^5.2.0", "drizzle-orm ^0.38.0", "postgres ^3.4.0", "svix ^1.60.0", "drizzle-kit ^0.30.0"]
  patterns: ["Fastify plugin scoping for auth boundaries", "Drizzle upsert via onConflictDoUpdate", "On-demand user creation for webhook race condition"]

key-files:
  created:
    - services/api/package.json
    - services/api/tsconfig.json
    - services/api/drizzle.config.ts
    - services/api/src/env.ts
    - services/api/src/index.ts
    - services/api/src/db/schema.ts
    - services/api/src/db/client.ts
    - services/api/src/db/migrate.ts
    - services/api/src/routes/health.ts
    - services/api/src/routes/webhooks.ts
    - services/api/src/routes/users.ts
    - services/api/src/__tests__/webhooks.test.ts
    - services/api/src/__tests__/users.test.ts
  modified: []

key-decisions:
  - "Webhook route registered outside Clerk plugin scope (no JWT on incoming webhooks), uses verifyWebhook for signature verification instead"
  - "Protected routes (users) registered inside scoped clerkPlugin for JWT validation"
  - "On-demand user creation with pending@webhook email handles race condition when JWT request arrives before webhook"

patterns-established:
  - "Fastify scoped plugin: Clerk auth applied only to protected route scope, leaving health and webhooks unprotected"
  - "DB passed via Fastify plugin opts: route plugins receive db instance through options, not decorators"
  - "Webhook upsert pattern: onConflictDoUpdate on clerkId for idempotent user creation"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03]

# Metrics
duration: 5min
completed: 2026-02-22
---

# Phase 2 Plan 2: API Service Summary

**Fastify API service with Clerk webhook user sync, JWT-protected /api/users/me endpoint, and Drizzle users table with UUID primary key**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-22T11:10:13Z
- **Completed:** 2026-02-22T11:15:40Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments
- Created @shikigami/api Fastify service with Zod-validated env config (PORT, DATABASE_URL, Clerk keys)
- Defined users table schema with local UUID primary key and unique clerkId column (vendor-independent identity)
- Implemented POST /api/webhooks with Clerk signature verification and user.created/updated upsert handling
- Implemented GET /api/users/me with Clerk JWT validation (scoped clerkPlugin) and on-demand local user creation
- Added GET /health endpoint without auth for load balancer health checks
- All 7 tests pass: 4 webhook tests (insert, upsert, invalid sig, unknown event) + 3 user tests (auth, unauth, on-demand)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create API service package with Fastify, Drizzle users table, and env config** - `8df15ce` (feat)
2. **Task 2: Create Fastify server with webhook handler, protected user route, and health endpoint** - `6ca422c` (feat)

## Files Created/Modified
- `services/api/package.json` - Package manifest with Fastify, Drizzle, and workspace dependencies
- `services/api/tsconfig.json` - TypeScript config extending root
- `services/api/drizzle.config.ts` - Drizzle Kit configuration for schema generation
- `services/api/src/env.ts` - Zod-validated env config (PORT, DATABASE_URL, Clerk keys, INTERNAL_AUTH_SECRET)
- `services/api/src/db/schema.ts` - Users table with UUID id, unique clerkId, email, name, timestamps
- `services/api/src/db/client.ts` - Database client factory using postgres.js and Drizzle ORM
- `services/api/src/db/migrate.ts` - Migration runner following vault pattern with Result return type
- `services/api/src/index.ts` - Fastify entry point with scoped Clerk plugin and route registration
- `services/api/src/routes/health.ts` - GET /health with successResponse envelope (no auth)
- `services/api/src/routes/webhooks.ts` - POST /api/webhooks with verifyWebhook and user upsert
- `services/api/src/routes/users.ts` - GET /api/users/me with getAuth and on-demand user creation
- `services/api/src/__tests__/webhooks.test.ts` - 4 tests for webhook handler
- `services/api/src/__tests__/users.test.ts` - 3 tests for user route

## Decisions Made
- Webhook route registered outside Clerk plugin scope since Clerk sends webhooks without session tokens; uses verifyWebhook() for signature verification
- Protected user routes registered inside a scoped clerkPlugin registration using Fastify plugin encapsulation
- On-demand user creation inserts a minimal record with 'pending@webhook' email when webhook hasn't arrived yet; the webhook will upsert with full data
- Database instance passed via Fastify plugin options pattern rather than decorators for type safety

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed implicit any on webhook event variable**
- **Found during:** Task 2
- **Issue:** Biome noImplicitAnyLet flagged untyped `let evt` in webhook handler
- **Fix:** Added explicit type annotation `Awaited<ReturnType<typeof verifyWebhook>>`
- **Files modified:** services/api/src/routes/webhooks.ts
- **Verification:** `bun run lint` passes clean
- **Committed in:** 6ca422c (Task 2 commit)

**2. [Rule 1 - Bug] Fixed import ordering and formatting**
- **Found during:** Task 2
- **Issue:** Biome import organizer required reordering; formatter required line break changes
- **Fix:** Ran `bun run lint:fix` to auto-correct
- **Files modified:** services/api/src/routes/health.ts, webhooks.ts, users.ts, __tests__/webhooks.test.ts
- **Verification:** `bun run lint` passes clean
- **Committed in:** 6ca422c (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs - lint/formatting)
**Impact on plan:** Trivial formatting and type annotation fixes. No scope creep.

## Issues Encountered
None

## User Setup Required

External services require manual configuration before the API can run. Environment variables needed:
- `DATABASE_URL` - PostgreSQL connection string
- `CLERK_PUBLISHABLE_KEY` - From Clerk Dashboard API Keys
- `CLERK_SECRET_KEY` - From Clerk Dashboard API Keys
- `CLERK_WEBHOOK_SIGNING_SECRET` - From Clerk Dashboard Webhooks endpoint
- `INTERNAL_AUTH_SECRET` - Shared secret for future tool-to-tool auth

Clerk Dashboard configuration:
- Enable Email + Password authentication strategy
- Enable email verification at sign-up
- Create webhook endpoint pointing to API /api/webhooks

## Next Phase Readiness
- API service ready for integration with services/web (02-03-PLAN)
- Users table schema ready for Drizzle migration when PostgreSQL is available
- Clerk webhook handler ready to receive user.created events once Clerk Dashboard is configured
- All imports use @shikigami/auth/fastify abstraction (never direct @clerk/fastify)

## Self-Check: PASSED

All 13 created files verified present. Both task commits (8df15ce, 6ca422c) verified in git log.

---
*Phase: 02-authentication*
*Completed: 2026-02-22*
