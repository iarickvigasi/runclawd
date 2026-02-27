---
phase: 04-frontend-update
plan: 01
subsystem: api, ui
tags: [terminal, websocket, ssh2, xterm, cleanup]

# Dependency graph
requires:
  - phase: 03-fastify-integration
    provides: Go provisioner integration (provision/deprovision jobs)
provides:
  - Terminal-free backend (no ssh2/websocket dependencies)
  - Terminal-free frontend (no xterm.js components or terminal page)
  - Clean deploy flow redirecting to dashboard instead of terminal
affects: [04-02-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [deploy-progress redirects to dashboard on completion]

key-files:
  created: []
  modified:
    - apps/api/src/app.ts
    - apps/api/src/plugins/services.ts
    - apps/api/src/routes/instances.ts
    - apps/api/src/routes/admin.ts
    - apps/api/src/jobs/deprovision.job.ts
    - apps/web/src/app/deploy/progress/page.tsx

key-decisions:
  - 'Deploy progress page redirects to /dashboard instead of showing terminal after provisioning completes'

patterns-established:
  - 'No terminal subsystem: users access OpenClaw via dashboardUrl (external web UI), not embedded terminal'

requirements-completed: [FRNT-01]

# Metrics
duration: 7min
completed: 2026-02-27
---

# Phase 4 Plan 1: Terminal Subsystem Removal Summary

**Complete removal of ssh2/websocket terminal bridge backend and xterm.js frontend -- 12 files deleted, 5 dependencies removed, zero terminal code remains**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-27T06:12:40Z
- **Completed:** 2026-02-27T06:19:44Z
- **Tasks:** 2
- **Files modified:** 25

## Accomplishments

- Deleted 12 terminal files (routes, service, components, page, tests)
- Removed 5 npm dependencies: ssh2, @types/ssh2, @fastify/websocket, ws, @types/ws from API; @xterm/xterm, @xterm/addon-fit, @xterm/addon-web-links from web
- Cleaned all terminal references from routes (instances, admin), jobs (deprovision), plugins (services), and 5 test files
- Updated deploy progress page to redirect to dashboard instead of showing terminal

## Task Commits

Each task was committed atomically:

1. **Task 1: Delete terminal files and remove terminal dependencies** - `acda00b` (feat)
2. **Task 2: Remove terminal references from routes, jobs, and tests** - `751065e` (feat)

## Files Created/Modified

- `apps/api/src/app.ts` - Removed websocket plugin and terminal route registration
- `apps/api/src/plugins/services.ts` - Removed TerminalService from Services interface and instantiation
- `apps/api/src/routes/instances.ts` - Removed closeAllConnectionsForInstance calls from stop/restart
- `apps/api/src/routes/admin.ts` - Removed terminal calls from stop/reboot + deleted WebSocket terminal route
- `apps/api/src/jobs/deprovision.job.ts` - Removed terminal connection close from deprovision worker
- `apps/api/tests/app.test.ts` - Removed terminal mock from services
- `apps/api/tests/plugins/services.test.ts` - Removed TerminalService mock and assertions
- `apps/api/tests/helpers/app.ts` - Removed createMockTerminalService function and usage
- `apps/api/tests/routes/instances.test.ts` - Removed terminal mock from services
- `apps/api/tests/jobs/deprovision.job.test.ts` - Removed terminal mock and test
- `apps/web/src/app/deploy/progress/page.tsx` - Redirect to dashboard instead of terminal
- 12 files deleted (terminal route, service, components, page, tests)
- `apps/api/package.json` - Removed ssh2, @fastify/websocket, ws dependencies
- `apps/web/package.json` - Removed @xterm/\* dependencies

## Decisions Made

- Deploy progress page redirects to /dashboard after provisioning instead of opening terminal (terminal no longer exists; users access OpenClaw via its web dashboard URL)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed deploy progress page broken import after terminal wrapper deletion**

- **Found during:** Task 1 (Delete terminal files)
- **Issue:** deploy-terminal-wrapper.tsx was imported by deploy/progress/page.tsx; deleting it would break the build
- **Fix:** Removed import, changed phase type from 'terminal' to 'done', redirect to /dashboard after celebration, updated all comments and user-facing text
- **Files modified:** apps/web/src/app/deploy/progress/page.tsx
- **Verification:** File compiles, no broken imports
- **Committed in:** acda00b (Task 1 commit)

**2. [Rule 3 - Blocking] Added missing ProvisionerService mock in services.test.ts**

- **Found during:** Task 2 (Remove terminal references from tests)
- **Issue:** services.test.ts was missing ProvisionerService mock (added in Phase 3 but never tested); removing TerminalService mock surfaced the gap
- **Fix:** Added vi.mock for provisioner.service.js, added provisioner assertion, updated test description
- **Files modified:** apps/api/tests/plugins/services.test.ts
- **Verification:** services.test.ts passes all 3 tests
- **Committed in:** 751065e (Task 2 commit)

**3. [Rule 3 - Blocking] Added missing getMonitorQueue mock in instances.test.ts**

- **Found during:** Task 2 (Remove terminal references from tests)
- **Issue:** Pre-existing: instances.test.ts only mocked getProvisionQueue, not getMonitorQueue. Stop/restart tests were failing (pre-existing failure confirmed on parent commit)
- **Fix:** Added getMonitorQueue to the vi.mock for jobs/index.js
- **Files modified:** apps/api/tests/routes/instances.test.ts
- **Verification:** All 23 instance route tests pass
- **Committed in:** 751065e (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (3 blocking)
**Impact on plan:** All auto-fixes necessary for build/test correctness. No scope creep.

## Issues Encountered

None -- all issues were addressed via deviation rules.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Terminal subsystem fully removed, ready for frontend dashboard updates (04-02)
- Pre-existing test failures in email, stripe, and cloud-init tests remain (unrelated branding changes from OpenClaw rebranding)

---

_Phase: 04-frontend-update_
_Completed: 2026-02-27_
