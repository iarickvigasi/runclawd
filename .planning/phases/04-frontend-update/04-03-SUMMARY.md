---
phase: 04-frontend-update
plan: 03
subsystem: testing
tags: [vitest, lucide-react, jsdom, email, branding]

# Dependency graph
requires:
  - phase: 04-frontend-update (plans 01-02)
    provides: Updated component and email source code with OpenClaw branding
provides:
  - All Phase 4 test assertions match current source code
  - Fixed lucide-react mock enabling jsdom component tests to run
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - 'lucide-react Proxy mock: forwardRef + has/ownKeys traps for React compatibility'

key-files:
  created: []
  modified:
    - apps/web/tests/components/features/instance/instance-card.test.tsx
    - apps/api/tests/services/email.service.test.ts
    - apps/web/tests/setup.ts

key-decisions:
  - 'lucide-react Proxy mock needs forwardRef components with has/ownKeys traps to prevent infinite React reconciliation loops'

patterns-established:
  - 'Proxy-based module mocks must implement has trap and return proper React types (not bare functions)'

requirements-completed: [FRNT-01, FRNT-02, FRNT-03, FRNT-04]

# Metrics
duration: 43min
completed: 2026-02-27
---

# Phase 4 Plan 3: Gap Closure Summary

**Fixed stale test assertions for OpenClaw branding plus critical lucide-react mock bug that blocked all component tests rendering icons**

## Performance

- **Duration:** 43 min (most time spent diagnosing hanging test infrastructure)
- **Started:** 2026-02-27T09:19:16Z
- **Completed:** 2026-02-27T10:02:58Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- All instance-card test assertions now match current component output (Dashboard button, "bot" wording)
- All email service test assertions now match current OpenClaw branding and dashboard links
- Fixed lucide-react mock that caused all component tests rendering icons to hang indefinitely
- Removed dead xterm mock block from web test setup

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix instance-card test assertions and fixture** - `4b4fc20` (fix)
2. **Task 2: Fix email service test assertions** - `1c9a7bf` (fix)

## Files Created/Modified

- `apps/web/tests/components/features/instance/instance-card.test.tsx` - Updated createInstance fixture (added openclawToken/dashboardUrl), renamed Terminal->Dashboard tests, updated status messages
- `apps/api/tests/services/email.service.test.ts` - Updated all email subject assertions from ClawdBot to OpenClaw, renamed terminal->dashboard test
- `apps/web/tests/setup.ts` - Fixed lucide-react mock (forwardRef + Proxy traps), removed dead xterm mocks, fixed ESLint Function type error

## Decisions Made

- lucide-react Proxy mock replaced with forwardRef-based components plus has/ownKeys traps. The original Proxy returned bare functions for any property access, causing React to enter an infinite loop when inspecting component internals ($$typeof, displayName, etc.). The fix uses React.forwardRef so React recognizes proper component types.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed lucide-react mock causing infinite hang in component tests**

- **Found during:** Task 1 (instance-card test assertions)
- **Issue:** All component tests that rendered lucide-react icons hung indefinitely. The Proxy-based mock returned bare functions for every property access. When React tried to inspect the component (checking $$typeof, displayName, \_payload), each access returned a new function, creating an infinite reconciliation loop.
- **Fix:** Replaced with forwardRef components cached by name, added has/ownKeys Proxy traps, and guard against symbol properties. Also fixed ESLint `Function` type error on line 61 (pre-existing).
- **Files modified:** apps/web/tests/setup.ts
- **Verification:** All 10 instance-card tests pass; all previously-hanging component tests now complete
- **Committed in:** 4b4fc20 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Essential fix -- without it, no component tests rendering lucide icons could run at all. The xterm mock removal from setup.ts was moved from Task 2 into Task 1 since setup.ts was already being modified.

## Issues Encountered

- Dozens of zombie vitest processes from previous sessions were consuming system resources. Killed all before tests could run.
- The lucide-react mock hang was difficult to diagnose because vitest showed no output at all (process stuck in module transformation/render phase). Required systematic bisection with debug test files to isolate the root cause.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Phase 4 tests now pass. CI should be unblocked.
- The lucide-react mock fix also unblocks any future component tests that render icons.

---

_Phase: 04-frontend-update_
_Completed: 2026-02-27_
