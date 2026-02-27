---
phase: 04-frontend-update
plan: 02
subsystem: ui
tags: [react, dashboard, clipboard, lucide-react, nextjs]

# Dependency graph
requires:
  - phase: 04-frontend-update/01
    provides: Terminal subsystem removal (routes, components, hooks)
  - phase: 03-provision-deprovision
    provides: dashboardUrl and openclawToken fields on Instance type
provides:
  - Open Dashboard button (target=_blank) in instance-actions
  - Copy Dashboard URL button with clipboard+toast in instance-actions
  - Dashboard button in instance-card list view
  - Dashboard URL display with copy in instance-details
  - Updated deploy flow redirecting to instance detail (no terminal embed)
  - Plan features updated to 'Web dashboard access'
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - 'Dashboard URL buttons conditional on instance.dashboardUrl presence'
    - 'navigator.clipboard.writeText + useToast for copy-to-clipboard feedback'
    - 'External links via <a target=_blank> not Next.js Link for off-site URLs'

key-files:
  created: []
  modified:
    - apps/web/src/components/features/instance/instance-actions.tsx
    - apps/web/src/components/features/instance/instance-card.tsx
    - apps/web/src/components/features/instance/instance-details.tsx
    - apps/web/src/components/features/deploy/success-actions.tsx
    - apps/web/src/app/dashboard/admin/page.tsx
    - apps/web/src/lib/api/client.ts
    - apps/web/src/components/features/deploy/provision-tips.tsx
    - packages/types/src/index.ts
    - packages/config/src/index.ts
    - packages/config/tests/plans.test.ts
    - apps/web/tests/components/features/instance/instance-actions.test.tsx
    - apps/web/tests/lib/api/client.test.ts

key-decisions:
  - 'Dashboard buttons gated on dashboardUrl presence (not instance status) for flexibility'
  - 'Success-actions links to instance detail page (not external dashboard URL) since dashboardUrl may not be available in success-actions context'

patterns-established:
  - 'Conditional dashboard access: UI only shows dashboard controls when dashboardUrl is non-null'

requirements-completed: [FRNT-02, FRNT-03, FRNT-04]

# Metrics
duration: 14min
completed: 2026-02-27
---

# Phase 4 Plan 2: Dashboard Buttons and Terminal Removal Summary

**Replaced all terminal UI controls with dashboard URL buttons: Open Dashboard (new tab), Copy URL (clipboard+toast), plus config/type/test updates**

## Performance

- **Duration:** 14 min
- **Started:** 2026-02-27T06:22:39Z
- **Completed:** 2026-02-27T06:36:39Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- Instance-actions shows "Open Dashboard" (opens dashboardUrl in new tab) and "Copy Dashboard URL" (clipboard + toast feedback) when dashboardUrl is present
- Instance-card shows "Dashboard" button instead of "Terminal" link
- Instance-details displays dashboard URL as clickable link with inline copy button
- Success-actions after deploy links to instance detail page with "Open Dashboard" title
- Admin page fully cleaned: removed AdminTerminal dynamic import, terminal state, terminal button, and terminal panel
- API client terminal method removed; plan features updated to "Web dashboard access" across all 3 plans
- TerminalSession type and terminal constants removed from shared packages
- Tests updated: dashboard button assertions replace terminal link assertions

## Task Commits

Each task was committed atomically:

1. **Task 1: Replace terminal controls with dashboard buttons** - `61d189b` (feat)
2. **Task 2: Update types, config, and tests** - `4027df9` (feat)

## Files Created/Modified

- `apps/web/src/components/features/instance/instance-actions.tsx` - Open Dashboard + Copy Dashboard URL buttons
- `apps/web/src/components/features/instance/instance-card.tsx` - Dashboard button replaces Terminal
- `apps/web/src/components/features/instance/instance-details.tsx` - Dashboard URL display with copy
- `apps/web/src/components/features/deploy/success-actions.tsx` - Open Dashboard action replaces Open Terminal
- `apps/web/src/app/dashboard/admin/page.tsx` - Removed terminal import, state, button, panel
- `apps/web/src/lib/api/client.ts` - Removed getTerminalStatus method
- `apps/web/src/components/features/deploy/provision-tips.tsx` - Updated security tip text
- `packages/types/src/index.ts` - Removed TerminalSession interface
- `packages/config/src/index.ts` - 'Web dashboard access' features, removed terminal constants
- `packages/config/tests/plans.test.ts` - Removed terminal settings tests
- `apps/web/tests/components/features/instance/instance-actions.test.tsx` - Dashboard button tests
- `apps/web/tests/lib/api/client.test.ts` - Removed terminal method tests

## Decisions Made

- Dashboard buttons gated on `dashboardUrl` presence (not instance status) for flexibility -- if dashboardUrl is set while instance is in any state, buttons appear
- Success-actions links to instance detail page (not external dashboard URL directly) since the success-actions component doesn't have access to dashboardUrl

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed pre-existing lint error in cron schedule regex**

- **Found during:** Task 2 (commit stage)
- **Issue:** `plans.test.ts` line 115 had unnecessary escape characters `\*` and `\/` in regex, causing ESLint `no-useless-escape` error
- **Fix:** Changed `/^[\d\s\*,\-\/]+$/` to `/^[\d\s*,\-/]+$/`
- **Files modified:** `packages/config/tests/plans.test.ts`
- **Verification:** ESLint passes, commit succeeds
- **Committed in:** 4027df9 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Trivial lint fix in staged file. No scope creep.

## Issues Encountered

- Deploy progress page already cleaned of terminal references in 04-01 -- no changes needed (plan steps 5 were already done)
- Landing page components (pricing-section, faq-section, features-section, etc.) still contain terminal-related marketing copy -- these are outside this plan's scope (instance management views only)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All 4 phases complete -- v1.0 milestone frontend update finished
- Landing page terminal references remain as future marketing copy update task

---

_Phase: 04-frontend-update_
_Completed: 2026-02-27_
