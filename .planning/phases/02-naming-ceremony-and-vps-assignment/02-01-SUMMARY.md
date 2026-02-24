---
phase: 02-naming-ceremony-and-vps-assignment
plan: 01
subsystem: api
tags: [fastify, cloudflare, resend, posthog, drizzle, sse, cors, dns]

# Dependency graph
requires:
  - phase: 01-golden-snapshot-and-vps-pool
    provides: VPS pool manager with claimVps(), WebSocket connection registry, daemon protocol types
provides:
  - shikigami and onboardingQueue DB tables
  - Onboarding orchestrator (claim VPS -> slug -> DNS -> config push -> email)
  - POST /api/onboarding/start and GET /api/onboarding/status/:sessionId SSE endpoints
  - Cloudflare DNS A record creation service
  - Resend welcome and queue notification email services
  - Unique adjective-noun slug generator with DB collision checking
  - PostHog server-side analytics client with onboarding funnel events
  - CORS configured for web service origin
affects: [02-02-PLAN (frontend consumes these API endpoints), phase-3 (shikigami table used for VPS config)]

# Tech tracking
tech-stack:
  added: [cloudflare@5.2.0, resend@6.9.2, posthog-node@5.25.0, @fastify/cors@11.2.0, random-word-slugs@0.1.7, posthog-js@1.353.0]
  patterns: [fire-and-forget orchestration with SSE polling, lazy singleton SDK clients, Result pattern for all external calls]

key-files:
  created:
    - services/api/src/services/onboarding-orchestrator.ts
    - services/api/src/routes/onboarding.ts
    - services/api/src/services/dns.ts
    - services/api/src/services/email.ts
    - services/api/src/services/slug-generator.ts
    - services/api/src/analytics/posthog.ts
    - services/api/drizzle/0002_add_shikigami.sql
    - services/api/src/__tests__/slug-generator.test.ts
    - services/api/src/__tests__/onboarding-orchestrator.test.ts
  modified:
    - services/api/src/db/schema.ts
    - services/api/src/env.ts
    - services/api/src/index.ts
    - services/api/package.json
    - services/web/package.json

key-decisions:
  - "Used 'place' instead of 'nature' for slug noun category -- 'nature' is not a valid random-word-slugs category"
  - "All new env vars (CLOUDFLARE_*, RESEND_*, POSTHOG_*, WEB_URL, BASE_DOMAIN) are optional() to avoid breaking existing dev environments"
  - "Manual SSE via reply.raw.write() instead of @fastify/sse for Fastify 5 compatibility"
  - "On-demand user creation in onboarding route to handle Clerk webhook race condition"

patterns-established:
  - "Fire-and-forget orchestration: start returns session ID immediately, client polls via SSE"
  - "Lazy singleton pattern for external SDK clients (Cloudflare, Resend, PostHog)"
  - "Result pattern for all external service calls with config-missing guards"
  - "Manual SSE endpoint with 60-second timeout and queue fallback"

requirements-completed: [ONBD-03, INFRA-04]

# Metrics
duration: 8min
completed: 2026-02-24
---

# Phase 2 Plan 1: Onboarding Backend Pipeline Summary

**Onboarding orchestrator chaining VPS claim, slug generation, Cloudflare DNS, WebSocket config push, and Resend email -- streamed to frontend via SSE with 60s timeout and queue fallback**

## Performance

- **Duration:** 8 min
- **Started:** 2026-02-24T05:28:21Z
- **Completed:** 2026-02-24T05:35:56Z
- **Tasks:** 3
- **Files modified:** 15

## Accomplishments
- End-to-end onboarding pipeline: API receives a name + auth, claims a VPS, generates a slug, creates DNS, pushes config, sends email, streams status via SSE
- Idempotency prevents duplicate VPS claims for the same user (returns existing session on re-request)
- Queue fallback handles empty VPS pool gracefully (queues request, sends notification email, generates slug for later)
- 14 tests covering slug generation (format, collision, max retry) and orchestrator (idempotency, happy path, queue fallback)

## Task Commits

Each task was committed atomically:

1. **Task 1: DB schema extension, new dependencies, and env config** - `32082f7` (feat)
2. **Task 2: Service modules (DNS, email, slug generator, analytics)** - `46cf64c` (feat)
3. **Task 3: Onboarding orchestrator, routes, wiring, and orchestrator tests** - `cf3e630` (feat)

## Files Created/Modified
- `services/api/src/services/onboarding-orchestrator.ts` - Core orchestration pipeline (claim -> slug -> DNS -> config -> email)
- `services/api/src/routes/onboarding.ts` - POST /api/onboarding/start + GET /api/onboarding/status/:sessionId SSE
- `services/api/src/services/dns.ts` - Cloudflare DNS A record creation via official SDK
- `services/api/src/services/email.ts` - Resend welcome + queue notification emails
- `services/api/src/services/slug-generator.ts` - Unique adjective-noun slug with DB collision checking
- `services/api/src/analytics/posthog.ts` - PostHog server-side client + onboarding funnel events
- `services/api/src/db/schema.ts` - Added shikigami and onboardingQueue tables
- `services/api/drizzle/0002_add_shikigami.sql` - Migration SQL for new tables
- `services/api/src/env.ts` - Added CLOUDFLARE_*, BASE_DOMAIN, RESEND_*, POSTHOG_*, WEB_URL
- `services/api/src/index.ts` - Wired CORS, orchestrator, and onboarding routes
- `services/api/src/__tests__/slug-generator.test.ts` - 4 tests for slug generation
- `services/api/src/__tests__/onboarding-orchestrator.test.ts` - 10 tests for orchestrator

## Decisions Made
- **Slug noun category 'nature' -> 'place'**: The `random-word-slugs` library does not have a 'nature' noun category. Used 'place' instead (includes locations like forests, oceans, etc. -- still evocative).
- **Optional env vars**: All new env vars are `z.string().optional()` so existing dev environments continue to boot. Services that need them throw clear errors at call time if missing.
- **Manual SSE over @fastify/sse**: Used `reply.raw.write()` directly for SSE to avoid potential Fastify 5 compatibility issues with the SSE plugin. Simple and reliable.
- **On-demand user creation in onboarding route**: Same pattern as `/api/users/me` -- handles the Clerk webhook race condition where the frontend calls the API before the `user.created` webhook arrives.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed invalid slug noun category**
- **Found during:** Task 2 (slug generator)
- **Issue:** Plan specified `noun: ['animals', 'food', 'nature', 'science']` but 'nature' is not a valid category in random-word-slugs
- **Fix:** Changed to `noun: ['animals', 'food', 'place', 'science']`
- **Files modified:** services/api/src/services/slug-generator.ts, services/api/src/__tests__/slug-generator.test.ts
- **Verification:** TypeScript compiles, tests pass
- **Committed in:** `46cf64c` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minimal -- category substitution maintains the spirit of evocative subdomain slugs. No scope creep.

## Issues Encountered
None beyond the slug category fix above.

## User Setup Required

The plan specifies external services that require manual configuration before the onboarding flow can work end-to-end:

**Cloudflare (DNS record creation):**
- `CLOUDFLARE_API_TOKEN` - Cloudflare Dashboard -> My Profile -> API Tokens -> Create Token (Zone:DNS:Edit permission)
- `CLOUDFLARE_ZONE_ID` - Cloudflare Dashboard -> select domain -> Overview -> Zone ID (right sidebar)

**Resend (transactional email):**
- `RESEND_API_KEY` - Resend Dashboard -> API Keys -> Create API Key

**PostHog (server-side analytics, optional):**
- `POSTHOG_API_KEY` - PostHog -> Project Settings -> Project API Key

**General:**
- `BASE_DOMAIN` - The domain for subdomains (e.g., "shikigami.dev")
- `WEB_URL` - The web service URL for CORS (e.g., "http://localhost:3000")

All are optional at boot time -- services will fail at call time with clear error messages if missing.

## Next Phase Readiness
- Backend pipeline is complete and ready for the frontend (Plan 02-02) to consume
- `POST /api/onboarding/start` accepts `{ name: string }` with Clerk auth
- `GET /api/onboarding/status/:sessionId` streams SSE with `{ status, slug, subdomain, error }`
- CORS is configured for cross-origin requests from the web service

---
*Phase: 02-naming-ceremony-and-vps-assignment*
*Completed: 2026-02-24*
