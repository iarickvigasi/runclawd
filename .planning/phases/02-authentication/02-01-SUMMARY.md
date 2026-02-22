---
phase: 02-authentication
plan: 01
subsystem: auth
tags: [clerk, typescript, monorepo, abstraction-layer]

# Dependency graph
requires:
  - phase: 01-platform-foundation
    provides: Monorepo scaffold with shared package pattern (@shikigami/types, @shikigami/config)
provides:
  - "@shikigami/auth shared package with vendor-agnostic AuthUser/AuthSession types"
  - "Clerk Next.js SDK re-exports at @shikigami/auth/nextjs"
  - "Clerk Fastify SDK re-exports at @shikigami/auth/fastify"
  - "Root tsconfig path aliases for all auth subpath imports"
affects: [02-02-PLAN, 02-03-PLAN, services/api, services/web]

# Tech tracking
tech-stack:
  added: ["@clerk/nextjs ^6.38.0", "@clerk/fastify ^2.6.0", "@clerk/backend ^1.27.0"]
  patterns: ["Vendor abstraction via re-export package", "Subpath exports in package.json"]

key-files:
  created:
    - shared/auth/package.json
    - shared/auth/tsconfig.json
    - shared/auth/src/types.ts
    - shared/auth/src/nextjs.ts
    - shared/auth/src/fastify.ts
    - shared/auth/src/index.ts
    - shared/auth/src/__tests__/types.test.ts
  modified:
    - tsconfig.json

key-decisions:
  - "Peer dependencies marked optional so consumers only need their specific framework"
  - "Barrel export (index.ts) only re-exports vendor-agnostic types, not framework-specific re-exports"

patterns-established:
  - "Auth abstraction: All Clerk imports go through @shikigami/auth, never direct @clerk/* imports"
  - "Subpath exports: Package.json exports field enables @shikigami/auth/nextjs and @shikigami/auth/fastify"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-04]

# Metrics
duration: 3min
completed: 2026-02-22
---

# Phase 2 Plan 1: @shikigami/auth Package Summary

**Vendor-agnostic auth abstraction wrapping Clerk behind @shikigami/auth with subpath exports for Next.js and Fastify SDKs**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-22T11:04:32Z
- **Completed:** 2026-02-22T11:07:15Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Created @shikigami/auth shared package with vendor-agnostic AuthUser and AuthSession interfaces
- Re-exported Clerk Next.js SDK (ClerkProvider, SignIn, SignUp, clerkMiddleware, etc.) from /nextjs subpath
- Re-exported Clerk Fastify SDK (clerkPlugin, getAuth, verifyWebhook) from /fastify subpath
- Registered path aliases in root tsconfig for all three import paths
- Added 8 type-level tests verifying interface contracts and usage patterns

## Task Commits

Each task was committed atomically:

1. **Task 1: Create @shikigami/auth package with vendor-agnostic types and Clerk re-exports** - `a79ff30` (feat)
2. **Task 2: Register @shikigami/auth path alias in root tsconfig and add unit tests** - `5a57667` (test)

## Files Created/Modified
- `shared/auth/package.json` - Package manifest with subpath exports and Clerk dependencies
- `shared/auth/tsconfig.json` - TypeScript config extending root tsconfig
- `shared/auth/src/types.ts` - Vendor-agnostic AuthUser and AuthSession interfaces
- `shared/auth/src/nextjs.ts` - Clerk Next.js SDK re-exports (ClerkProvider, SignIn, SignUp, clerkMiddleware, etc.)
- `shared/auth/src/fastify.ts` - Clerk Fastify SDK re-exports (clerkPlugin, getAuth, verifyWebhook)
- `shared/auth/src/index.ts` - Barrel export of vendor-agnostic types only
- `shared/auth/src/__tests__/types.test.ts` - Type-level tests for AuthUser and AuthSession contracts
- `tsconfig.json` - Added @shikigami/auth path aliases (root, /nextjs, /fastify)

## Decisions Made
- Marked peer dependencies (react, react-dom, next, fastify) as optional so consumers only install what their framework needs
- Barrel export only includes vendor-agnostic types; framework-specific imports require explicit subpath imports

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed import ordering and trailing whitespace in comments**
- **Found during:** Task 1 (package creation)
- **Issue:** Biome import organizer required `@clerk/nextjs` before `@clerk/nextjs/server`; trailing spaces in type comments
- **Fix:** Reordered exports and removed alignment whitespace in comments
- **Files modified:** shared/auth/src/nextjs.ts, shared/auth/src/types.ts
- **Verification:** `bun run lint` passes clean
- **Committed in:** a79ff30 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug - lint formatting)
**Impact on plan:** Trivial formatting fix. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- @shikigami/auth package ready for consumption by services/api (02-02-PLAN) and services/web (02-03-PLAN)
- Clerk SDK dependencies installed and type-safe re-exports available
- Clerk API keys will need to be configured as environment variables when services are set up (handled in later plans)

## Self-Check: PASSED

All 8 created files verified present. Both task commits (a79ff30, 5a57667) verified in git log.

---
*Phase: 02-authentication*
*Completed: 2026-02-22*
