---
phase: 01-go-provisioner-service
plan: 03
subsystem: testing, infra
tags: [go, testing, testify, httptest, mock, docker, alpine]

# Dependency graph
requires:
  - phase: 01-go-provisioner-service
    provides: "Provider interface, Provisioner orchestrator, Store, Handler, Router from plans 01+02"
provides:
  - "MockProvider for testing without Hetzner API"
  - "Provisioner unit tests (success, failure+cleanup, deprovision, concurrency)"
  - "HTTP handler integration tests (all endpoints, auth enforcement)"
  - "Production Dockerfile (multi-stage, alpine)"
affects: [02-node-api-bridge, deployment]

# Tech tracking
tech-stack:
  added: []
  patterns: [mock-provider-injection, httptest-recorder, table-driven-tests, atomic-counters-for-thread-safety]

key-files:
  created:
    - apps/provisioner/internal/provider/mock_provider.go
    - apps/provisioner/internal/provisioner/provisioner_test.go
    - apps/provisioner/internal/api/handler_test.go
    - apps/provisioner/Dockerfile
  modified: []

key-decisions:
  - "Atomic counters (sync/atomic) for MockProvider call tracking instead of mutex -- simpler and race-free"
  - "io.Discard logger in handler tests to suppress log noise and avoid nil writer panics"

patterns-established:
  - "MockProvider injection: tests create MockProvider -> Store -> Provisioner -> Handler -> Router stack"
  - "Poll-based async test assertions: pollJob helper with configurable timeout and condition function"
  - "Table-driven tests for validation error cases in HTTP handlers"

requirements-completed: [PROV-02, PROV-03, PROV-04]

# Metrics
duration: 2min
completed: 2026-02-26
---

# Phase 01 Plan 03: Tests and Dockerfile Summary

**MockProvider with atomic call tracking, 14 unit+integration tests covering full provisioning lifecycle, and multi-stage Alpine Dockerfile**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-26T16:05:47Z
- **Completed:** 2026-02-26T16:08:21Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- MockProvider with configurable success/failure, atomic call counters, and compile-time interface check
- 5 provisioner unit tests: success lifecycle, failure+cleanup, deprovision success, deprovision not-found, concurrent provisions (3 parallel with -race)
- 9 HTTP handler tests: health, provision (success/no-auth/bad-auth/invalid-body), get-status (found/not-found), deprovision (success/not-found)
- Multi-stage Dockerfile: golang:1.24-alpine build -> alpine:3.21 runtime with static binary

## Task Commits

Each task was committed atomically:

1. **Task 1: Create MockProvider and provisioner unit tests** - `b410d1c` (test)
2. **Task 2: Create HTTP handler tests and Dockerfile** - `7bdf190` (feat)

## Files Created/Modified
- `apps/provisioner/internal/provider/mock_provider.go` - Configurable mock implementation of Provider interface with atomic call tracking
- `apps/provisioner/internal/provisioner/provisioner_test.go` - 5 unit tests for provisioner orchestration lifecycle
- `apps/provisioner/internal/api/handler_test.go` - 9 HTTP handler integration tests with auth enforcement
- `apps/provisioner/Dockerfile` - Multi-stage Docker build (golang:1.24-alpine -> alpine:3.21)

## Decisions Made
- Used `sync/atomic.Int64` for MockProvider call counters instead of mutex -- simpler API and inherently race-free
- Used `io.Discard` as logger writer in handler tests -- avoids nil pointer dereference that `slog.NewTextHandler(nil, nil)` causes

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed nil writer panic in slog.NewTextHandler**
- **Found during:** Task 2 (HTTP handler tests)
- **Issue:** `slog.NewTextHandler(nil, nil)` panics on first log write because nil is not a valid `io.Writer`
- **Fix:** Changed to `slog.NewTextHandler(io.Discard, nil)` which properly discards output
- **Files modified:** `apps/provisioner/internal/api/handler_test.go`
- **Verification:** All 9 handler tests pass without panics
- **Committed in:** 7bdf190 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minor test setup fix. No scope creep.

## Issues Encountered
None beyond the auto-fixed slog nil writer issue.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Go provisioner service is complete: Provider interface, HetznerProvider, Provisioner orchestrator, HTTP API, tests, Dockerfile
- Ready for Phase 02: Node.js API bridge integration
- Docker image can be built and deployed as a sidecar container

## Self-Check: PASSED

- All 4 created files exist on disk
- Both task commits verified in git log (b410d1c, 7bdf190)
- provisioner_test.go: 162 lines (min 80)
- handler_test.go: 225 lines (min 80)
- Dockerfile contains "FROM golang"
- Full test suite passes with -race flag (14 tests, 0 failures)

---
*Phase: 01-go-provisioner-service*
*Completed: 2026-02-26*
