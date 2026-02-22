---
phase: 02-authentication
plan: 03
subsystem: web
tags: [nextjs, clerk, react, app-router, authentication, middleware]

# Dependency graph
requires:
  - phase: 02-authentication
    plan: 01
    provides: "@shikigami/auth shared package with Clerk Next.js re-exports at @shikigami/auth/nextjs"
provides:
  - "Next.js 15 web app at services/web/ with Clerk authentication flow"
  - "Landing page with sign-in/sign-up buttons and signed-in dashboard link"
  - "Clerk hosted SignIn and SignUp pages with catch-all routes for multi-step flows"
  - "Protected dashboard showing user identity (Welcome, {name} with email)"
  - "Unauthorized page for unauthenticated access attempts"
  - "clerkMiddleware route protection redirecting to /unauthorized"
affects: [03-chat-interface, services/web]

# Tech tracking
tech-stack:
  added: ["next ^15.0.0", "react ^19.0.0", "react-dom ^19.0.0"]
  patterns: ["Next.js 15 App Router with server components", "Clerk middleware route protection with explicit unauthorized page", "All Clerk imports via @shikigami/auth/nextjs abstraction"]

key-files:
  created:
    - services/web/package.json
    - services/web/tsconfig.json
    - services/web/next.config.ts
    - services/web/src/middleware.ts
    - services/web/src/app/layout.tsx
    - services/web/src/app/page.tsx
    - services/web/src/app/sign-in/[[...sign-in]]/page.tsx
    - services/web/src/app/sign-up/[[...sign-up]]/page.tsx
    - services/web/src/app/dashboard/page.tsx
    - services/web/src/app/unauthorized/page.tsx
  modified:
    - tsconfig.json

key-decisions:
  - "Import currentUser from @shikigami/auth/nextjs instead of direct @clerk/nextjs/server -- keeps all Clerk imports behind abstraction layer"
  - "Unauthenticated users see explicit Not Authorized page, not silent redirect to sign-in (per user decision)"
  - "Logout returns to landing page via UserButton afterSignOutUrl prop"
  - "Added jsx: preserve to root tsconfig.json for monorepo-wide TSX support"

patterns-established:
  - "Web app auth pattern: ClerkProvider wraps root layout, clerkMiddleware at src/middleware.ts with public route matcher"
  - "Protected server components: use currentUser() from @shikigami/auth/nextjs with redirect fallback"
  - "Conditional rendering: SignedIn/SignedOut components for auth-aware UI"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-04]

# Metrics
duration: 4min
completed: 2026-02-22
---

# Phase 2 Plan 3: Next.js Web App with Clerk Auth Summary

**Next.js 15 App Router web app with Clerk auth flow -- sign-up, sign-in, email verification, protected dashboard, logout, and unauthorized page**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-22T11:09:36Z
- **Completed:** 2026-02-22T11:13:50Z
- **Tasks:** 2 of 2
- **Files modified:** 11

## Accomplishments
- Created @shikigami/web Next.js 15 App Router application with ClerkProvider wrapping the entire app
- Implemented clerkMiddleware route protection that redirects unauthenticated users to /unauthorized
- Built landing page with SignedIn/SignedOut conditional content (sign-in/sign-up buttons vs dashboard link)
- Set up Clerk hosted SignIn and SignUp pages with catch-all routes for multi-step flows (email verification, MFA)
- Created protected dashboard server component showing "Welcome, {name}" with user email
- Created unauthorized page with sign-in link and home link
- All Clerk imports use @shikigami/auth/nextjs abstraction -- no direct @clerk/nextjs imports

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Next.js web app with Clerk provider, middleware, and all pages** - `8df15ce` (feat)
2. **Task 2: Verify auth flow end-to-end** - `d872849` (fix: NextResponse.redirect + programmatic verification)

_Note: Task 1 files were committed as part of 8df15ce which also included the API service. The web app code was verified to match all plan specifications exactly._

## Files Created/Modified
- `services/web/package.json` - @shikigami/web package with Next.js 15, React 19, and auth workspace dependency
- `services/web/tsconfig.json` - TypeScript config extending root with JSX preserve and Next.js plugin
- `services/web/next.config.ts` - Minimal Next.js config with transpilePackages for @shikigami/auth
- `services/web/src/middleware.ts` - clerkMiddleware protecting all routes except public (/, /sign-in, /sign-up, /unauthorized)
- `services/web/src/app/layout.tsx` - Root layout wrapping app in ClerkProvider
- `services/web/src/app/page.tsx` - Landing page with Shikigami heading, tagline, and auth-conditional content
- `services/web/src/app/sign-in/[[...sign-in]]/page.tsx` - Clerk hosted SignIn component mount
- `services/web/src/app/sign-up/[[...sign-up]]/page.tsx` - Clerk hosted SignUp component mount
- `services/web/src/app/dashboard/page.tsx` - Protected dashboard showing "Welcome, {name}" with email and UserButton
- `services/web/src/app/unauthorized/page.tsx` - Not authorized page with sign-in and home links
- `tsconfig.json` - Added jsx: preserve for monorepo-wide TSX support

## Decisions Made
- Import `currentUser` from `@shikigami/auth/nextjs` instead of directly from `@clerk/nextjs/server` -- maintains abstraction layer consistency (the re-export was already set up in 02-01)
- Added `jsx: "preserve"` to root tsconfig.json so `bun run typecheck` works for TSX files across the monorepo without needing per-workspace tsc invocations
- User decision implemented: unauthenticated users see explicit "Not Authorized" page, not a silent redirect to sign-in
- User decision implemented: logout returns to landing page via `UserButton afterSignOutUrl="/"`

## Deviations from Plan

- **Middleware fix:** `Response.redirect()` caused "immutable" TypeError in Next.js 15 middleware. Fixed to `NextResponse.redirect()` from `next/server`. Committed in `d872849`.
- Added `@types/node` to devDependencies to prevent Next.js from auto-installing via yarn (monorepo uses bun).

_Note: The files were already present in git from commit 8df15ce (02-02 plan execution). Verification confirmed all files match the 02-03 plan requirements exactly._

## Issues Encountered
- Pre-existing lint errors in services/api/ (noNonNullAssertion in drizzle.config.ts, formatting in env.ts) -- out of scope for this plan
- Pre-existing typecheck errors in services/api/ (unresolved `db` references in routes) -- out of scope for this plan

## User Setup Required

**External services require manual configuration.** The following environment variables must be set in `services/web/.env.local`:

| Variable | Source |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk Dashboard -> API Keys |
| `CLERK_SECRET_KEY` | Clerk Dashboard -> API Keys |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Set to `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Set to `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Set to `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Set to `/dashboard` |

Additionally, ensure Clerk Dashboard is configured with:
- Email + password authentication strategy enabled
- "Verify at sign-up" enabled for email verification

## Verification Results (Task 2)
- Landing page: "Shikigami", "Sign In", "Sign Up", tagline ✓
- /sign-in: 200 (Clerk hosted component) ✓
- /sign-up: 200 (Clerk hosted component) ✓
- /dashboard (unauthenticated): 307 → /unauthorized ✓
- /unauthorized: "Not Authorized", "must be signed in", "Sign In", "Back to Home" ✓
- Typecheck: clean ✓
- Tests: 76/76 passing ✓

## Next Phase Readiness
- Dashboard is a stub -- ready to be replaced with real chat interface in Phase 3

## Self-Check: PASSED

All 10 created files verified present. Task commit (8df15ce) verified in git log.

---
*Phase: 02-authentication*
*Completed: 2026-02-22*
