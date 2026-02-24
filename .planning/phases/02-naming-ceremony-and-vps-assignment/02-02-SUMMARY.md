---
phase: 02-naming-ceremony-and-vps-assignment
plan: 02
subsystem: ui
tags: [nextjs, clerk, sse, posthog, react, css, progressive-reveal]

# Dependency graph
requires:
  - phase: 02-naming-ceremony-and-vps-assignment
    provides: Onboarding API endpoints (POST /api/onboarding/start, GET /api/onboarding/status/:sessionId SSE), shikigami table
provides:
  - Naming ceremony page at /summon with progressive reveal flow
  - Typed API client hook (useApiClient) with Clerk Bearer token injection
  - SSE streaming client (streamSSE) with Authorization header support
  - PostHog analytics provider with graceful no-op
  - Dashboard with Shikigami status card for returning users
  - GET /api/users/me/shikigami endpoint
affects: [phase-3 (dashboard extends with agent features), phase-7 (landing page links to /summon)]

# Tech tracking
tech-stack:
  added: [@clerk/nextjs@6.38.2 (direct dep), next/font/google (Libre_Baskerville + Inter)]
  patterns: [progressive-reveal step machine, useApiClient hook for typed API calls, streamSSE async generator for SSE, biome-ignore for intentional exhaustive-deps skips]

key-files:
  created:
    - services/web/src/lib/api-client.ts
    - services/web/src/lib/sse-client.ts
    - services/web/src/lib/posthog-provider.tsx
    - services/web/src/app/globals.css
    - services/web/src/app/summon/page.tsx
    - services/web/src/app/summon/naming-form.tsx
    - services/web/src/app/summon/auth-step.tsx
    - services/web/src/app/summon/provisioning-loader.tsx
    - services/web/src/app/summon/success-screen.tsx
  modified:
    - services/web/src/middleware.ts
    - services/web/src/app/layout.tsx
    - services/web/src/app/dashboard/page.tsx
    - services/web/package.json
    - services/api/src/routes/users.ts

key-decisions:
  - "Added @clerk/nextjs as direct web dependency for useAuth/SignUpButton (not re-exported from @shikigami/auth/nextjs)"
  - "Defined ApiResponse type locally in api-client.ts instead of adding @shikigami/types workspace dependency to web service"
  - "Used useRef + useEffect for input focus instead of autoFocus attribute (biome a11y rule)"
  - "Used biome-ignore for useExhaustiveDependencies on intentionally limited effect deps"
  - "Used process.env.NEXT_PUBLIC_API_URL ?? '' instead of non-null assertion to satisfy biome lint"

patterns-established:
  - "Progressive reveal: step machine with CSS transition classes (step-enter + step-active)"
  - "useApiClient hook: centralized typed API calls with Clerk token injection"
  - "streamSSE async generator: fetch-based SSE with custom Authorization header"
  - "Ink-on-paper aesthetic: CSS variables for colors, serif/sans font variables, minimal chrome"
  - "Dashboard as client component: useAuth + useApiClient for auth-gated data fetching"

requirements-completed: [ONBD-01, ONBD-02, ONBD-04]

# Metrics
duration: 7min
completed: 2026-02-24
---

# Phase 2 Plan 2: Naming Ceremony Frontend Summary

**Progressive-reveal /summon page with hero naming input, Clerk modal auth, SSE provisioning loader, and returning-user dashboard with Shikigami status card**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-24T05:39:05Z
- **Completed:** 2026-02-24T05:46:31Z
- **Tasks:** 2 auto + 1 checkpoint (human-verify)
- **Files modified:** 16

## Accomplishments
- Complete naming ceremony flow at /summon: name input -> Clerk auth modal -> SSE provisioning loader -> success screen with Visit button
- Shared utility layer: typed API client, SSE stream client, PostHog provider -- reusable across all future frontend work
- Dashboard replaced with Shikigami status card showing name, subdomain, online/offline status, and Visit button
- Ink-on-paper visual aesthetic: Libre Baskerville serif headings, Inter sans body, warm off-white background, clean focused layout
- Mobile-responsive from day one with fluid typography and centered column layout

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared utilities, providers, middleware, and global styles** - `d7c7a6d` (feat)
2. **Task 2: Naming ceremony /summon page with progressive reveal flow** - `01d7390` (feat)
3. **Task 3: Human verification checkpoint** - awaiting human review

## Files Created/Modified
- `services/web/src/lib/api-client.ts` - Typed API client hook with Clerk Bearer token injection
- `services/web/src/lib/sse-client.ts` - SSE streaming via fetch with Authorization header
- `services/web/src/lib/posthog-provider.tsx` - PostHog analytics provider (graceful no-op without key)
- `services/web/src/app/globals.css` - Ink-on-paper base styles, animation utilities, CSS variables
- `services/web/src/app/summon/page.tsx` - Naming ceremony page with step machine
- `services/web/src/app/summon/naming-form.tsx` - Hero-sized name input with placeholder and glow animation
- `services/web/src/app/summon/auth-step.tsx` - Clerk SignUpButton modal trigger
- `services/web/src/app/summon/provisioning-loader.tsx` - SSE-driven loading UI with retry
- `services/web/src/app/summon/success-screen.tsx` - Name display + Visit button with DNS delay
- `services/web/src/middleware.ts` - Added /summon to public routes
- `services/web/src/app/layout.tsx` - Added PostHogProvider, Google Fonts, globals.css import
- `services/web/src/app/dashboard/page.tsx` - Replaced placeholder with Shikigami status card
- `services/web/package.json` - Added @clerk/nextjs direct dependency
- `services/api/src/routes/users.ts` - Added GET /api/users/me/shikigami endpoint

## Decisions Made
- **@clerk/nextjs as direct dep**: The `@shikigami/auth/nextjs` re-export does not include `useAuth` or `SignUpButton`. Added `@clerk/nextjs` directly to web service rather than expanding the auth wrapper.
- **Local ApiResponse type**: Defined the response envelope type locally in `api-client.ts` rather than adding `@shikigami/types` as a workspace dependency to the web service. Keeps the dependency graph simple.
- **useRef focus over autoFocus**: Used `useEffect` + `inputRef.current?.focus()` instead of the `autoFocus` HTML attribute to satisfy Biome's accessibility lint rule while preserving the autofocus behavior.
- **Intentional exhaustive-deps skips**: Effects in page.tsx, dashboard, and provisioning-loader intentionally omit callback/apiFetch deps to prevent infinite re-renders. Documented with biome-ignore comments.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added @clerk/nextjs as direct web dependency**
- **Found during:** Task 1
- **Issue:** TypeScript could not resolve `@clerk/nextjs` module -- it's only a transitive dependency via `@shikigami/auth`, not directly importable by the web service
- **Fix:** Ran `bun add @clerk/nextjs` in services/web
- **Files modified:** services/web/package.json, bun.lock
- **Verification:** `bun run typecheck` passes
- **Committed in:** `d7c7a6d` (Task 1 commit)

**2. [Rule 3 - Blocking] Added explicit return type to useApiClient**
- **Found during:** Task 1
- **Issue:** TypeScript error TS2742 -- inferred return type references non-portable @clerk/types path
- **Fix:** Added explicit return type annotation to `useApiClient()` function
- **Files modified:** services/web/src/lib/api-client.ts
- **Verification:** `bun run typecheck` passes
- **Committed in:** `d7c7a6d` (Task 1 commit)

**3. [Rule 1 - Bug] Fixed non-null assertions and autoFocus lint violations**
- **Found during:** Task 2
- **Issue:** Biome lint flagged `process.env.NEXT_PUBLIC_API_URL!` and `autoFocus` attribute
- **Fix:** Replaced `!` with `?? ''` fallback; replaced autoFocus with useRef+useEffect focus pattern
- **Files modified:** api-client.ts, provisioning-loader.tsx, naming-form.tsx
- **Verification:** `npx biome check` passes on all task files
- **Committed in:** `01d7390` (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (1 bug, 2 blocking)
**Impact on plan:** All auto-fixes necessary for TypeScript compilation and lint compliance. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviations above.

## User Setup Required
No new external service configuration required for this plan. The web service needs `NEXT_PUBLIC_API_URL` environment variable to communicate with the API (e.g., `NEXT_PUBLIC_API_URL=http://localhost:3001`). PostHog keys (`NEXT_PUBLIC_POSTHOG_KEY`) are optional.

## Next Phase Readiness
- Frontend naming ceremony flow is complete and connected to the backend API endpoints from Plan 02-01
- End-to-end flow requires both services running: `services/web` (Next.js) and `services/api` (Fastify)
- Awaiting human verification (Task 3 checkpoint) to confirm visual design and interaction flow
- Phase 2 is ready for completion once visual verification passes

## Self-Check: PASSED

All 13 created/modified files verified present. Both task commits (d7c7a6d, 01d7390) verified in git log.

---
*Phase: 02-naming-ceremony-and-vps-assignment*
*Completed: 2026-02-24*
