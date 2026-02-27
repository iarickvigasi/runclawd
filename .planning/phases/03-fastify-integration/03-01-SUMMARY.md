---
phase: 03-fastify-integration
plan: 01
subsystem: api
tags: [drizzle, fastify, provisioner, http-client, database]

# Dependency graph
requires:
  - phase: 02-openclaw-vm-configuration
    provides: Go provisioner HTTP API with provision/status/deprovision/health endpoints
provides:
  - openclaw_token and dashboard_url columns on instances table
  - Instance type with openclawToken and dashboardUrl fields
  - ProvisioningStep with configuring_openclaw step
  - ProvisionerService HTTP client for Go provisioner sidecar
  - Fastify services plugin wired with provisioner
affects: [03-fastify-integration plan 02, provision jobs, deprovision jobs]

# Tech tracking
tech-stack:
  added: []
  patterns: [sidecar HTTP client with Bearer auth following HetznerService pattern]

key-files:
  created:
    - apps/api/src/services/provisioner.service.ts
    - packages/db/drizzle/0002_openclaw_columns.sql
  modified:
    - packages/db/src/schema/index.ts
    - packages/types/src/index.ts
    - apps/api/src/plugins/services.ts
    - apps/api/tests/helpers/fixtures.ts
    - .env.example

key-decisions:
  - 'ProvisionerService uses native fetch (Node 20 built-in) matching HetznerService pattern'
  - 'Go provisioner error format is flat {error: string} not nested like Hetzner API'
  - 'Manual drizzle migration + snapshots due to interactive drizzle-kit generate prompt'

patterns-established:
  - 'Sidecar service client pattern: private request<T> method with Bearer auth, ServiceUnavailableError on failure'

requirements-completed: [INTG-04, INTG-05, INTG-06]

# Metrics
duration: 4min
completed: 2026-02-26
---

# Phase 3 Plan 01: Data Layer and ProvisionerService Summary

**DB columns (openclaw_token/dashboard_url), updated Instance type with configuring_openclaw step, and ProvisionerService HTTP client wired into Fastify services plugin**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-26T19:32:39Z
- **Completed:** 2026-02-26T19:36:51Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Added openclaw_token and dashboard_url columns to instances DB schema with migration
- Extended Instance interface and ProvisioningStep type for OpenClaw integration
- Created ProvisionerService HTTP client wrapping Go provisioner sidecar API
- Wired ProvisionerService into Fastify services plugin with env var configuration

## Task Commits

Each task was committed atomically:

1. **Task 1: Add DB columns, types, and ProvisioningStep update** - `7d9bd8c` (feat)
2. **Task 2: Create ProvisionerService and wire into Fastify services plugin** - `57fc287` (feat)

## Files Created/Modified

- `packages/db/src/schema/index.ts` - Added openclawToken and dashboardUrl columns to instances table
- `packages/types/src/index.ts` - Added openclawToken, dashboardUrl fields to Instance; configuring_openclaw to ProvisioningStep
- `apps/api/tests/helpers/fixtures.ts` - Updated createMockInstance with new nullable fields
- `packages/db/drizzle/0002_openclaw_columns.sql` - Migration adding two columns
- `packages/db/drizzle/meta/0001_snapshot.json` - Fixed missing snapshot for prior migration
- `packages/db/drizzle/meta/0002_snapshot.json` - Snapshot reflecting new columns
- `packages/db/drizzle/meta/_journal.json` - Updated journal with migrations 0001 and 0002
- `apps/api/src/services/provisioner.service.ts` - HTTP client for Go provisioner (provision/getStatus/deprovision/health)
- `apps/api/src/plugins/services.ts` - Added ProvisionerService to Services interface and instantiation
- `.env.example` - Added PROVISIONER_URL and PROVISIONER_AUTH_TOKEN

## Decisions Made

- Used native fetch (Node 20 built-in) for ProvisionerService, no new dependencies
- Go provisioner error format is flat `{error: "message"}` (not nested like Hetzner), adapted error parsing accordingly
- Manually created drizzle migration SQL and meta snapshots because drizzle-kit generate requires interactive input (rename vs create prompt due to missing 0001 snapshot)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed missing drizzle meta snapshots**

- **Found during:** Task 1 (DB migration generation)
- **Issue:** drizzle-kit generate failed with interactive prompt because 0001_snapshot.json was missing from meta, causing it to detect tailscale_ip -> ssh_private_key as potential rename
- **Fix:** Manually created 0001_snapshot.json and 0002_snapshot.json, updated \_journal.json, and wrote migration SQL directly
- **Files modified:** packages/db/drizzle/meta/\_journal.json, packages/db/drizzle/meta/0001_snapshot.json, packages/db/drizzle/meta/0002_snapshot.json, packages/db/drizzle/0002_openclaw_columns.sql
- **Verification:** npx tsc --noEmit -p packages/db/tsconfig.json passes, migration file exists
- **Committed in:** 7d9bd8c (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Auto-fix necessary to unblock migration generation in non-interactive environment. No scope creep.

## Issues Encountered

- pnpm install required before running drizzle-kit (node_modules missing in worktree)
- Workspace packages needed building before API typecheck could pass (pre-existing, not caused by changes)

## User Setup Required

None - no external service configuration required. PROVISIONER_URL and PROVISIONER_AUTH_TOKEN documented in .env.example for when Go provisioner is deployed.

## Next Phase Readiness

- Data layer and service client ready for Plan 02 to rewire provision/deprovision jobs
- ProvisionerService methods match Go provisioner HTTP API contract exactly
- Test fixtures updated to prevent TypeScript errors in existing tests

## Self-Check: PASSED

- FOUND: apps/api/src/services/provisioner.service.ts
- FOUND: packages/db/drizzle/0002_openclaw_columns.sql
- FOUND: .planning/phases/03-fastify-integration/03-01-SUMMARY.md
- FOUND: commit 7d9bd8c
- FOUND: commit 57fc287

---

_Phase: 03-fastify-integration_
_Completed: 2026-02-26_
