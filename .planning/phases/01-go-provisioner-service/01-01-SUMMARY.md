---
phase: 01-go-provisioner-service
plan: 01
subsystem: api
tags: [go, chi, hcloud-go, http, provisioner, slog]

# Dependency graph
requires:
  - phase: none
    provides: "First plan in first phase -- no prior dependencies"
provides:
  - "Go module at apps/provisioner/ with chi, hcloud-go v2, x/crypto/ssh dependencies"
  - "Provider interface with 6 cloud-agnostic methods (Provision, Delete, GetStatus, PowerOn, PowerOff, Reboot)"
  - "Thread-safe in-memory job store with copy-on-read semantics"
  - "HTTP API skeleton: POST /provision (202), GET /provision/{id}/status (200), DELETE /provision/{id} (202), GET /health (200)"
  - "Bearer token auth middleware for internal service communication"
  - "Graceful shutdown on SIGINT/SIGTERM with 30s timeout"
affects: [01-02-PLAN, 01-03-PLAN, 02-01-PLAN]

# Tech tracking
tech-stack:
  added: [go 1.25, chi v5.2.5, hcloud-go v2.36.0, golang.org/x/crypto/ssh, caarlos0/env v11, stretchr/testify]
  patterns: [provider-interface, async-job-polling, copy-on-read-store, bearer-auth-middleware, graceful-shutdown]

key-files:
  created:
    - apps/provisioner/go.mod
    - apps/provisioner/go.sum
    - apps/provisioner/cmd/provisioner/main.go
    - apps/provisioner/internal/config/config.go
    - apps/provisioner/internal/provider/provider.go
    - apps/provisioner/internal/provisioner/job.go
    - apps/provisioner/internal/provisioner/store.go
    - apps/provisioner/internal/api/router.go
    - apps/provisioner/internal/api/handler.go
    - apps/provisioner/internal/api/middleware.go
    - apps/provisioner/internal/api/response.go
  modified: []

key-decisions:
  - "Provider interface uses string IDs (not int64) to stay cloud-agnostic; Hetzner implementation converts internally"
  - "Health endpoint placed outside auth middleware group so load balancers and monitoring can probe without tokens"
  - "Added StatusDeprovisioning to JobStatus enum beyond the 4 base statuses from research"
  - "Router applies auth at the group level, not globally, to cleanly separate public (health) from private routes"

patterns-established:
  - "Provider interface: all cloud operations go through provider.Provider for testability and future multi-cloud"
  - "Async job pattern: POST returns 202 + job ID, GET /status polls for progress, goroutine does actual work"
  - "Copy-on-read store: Store.Get returns a copy to prevent caller mutations leaking into shared state"
  - "Panic recovery in goroutines: defer/recover at top of every provisioning goroutine (Pitfall 6)"
  - "JSON structured logging via slog with method/path/status/duration per request"

requirements-completed: [PROV-03, PROV-04, PROV-05]

# Metrics
duration: 3min
completed: 2026-02-26
---

# Phase 1 Plan 01: Go Module Scaffolding Summary

**Go provisioner HTTP service with chi router, Provider interface, in-memory job store, and 4 endpoints (provision/status/deprovision/health)**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-26T15:53:36Z
- **Completed:** 2026-02-26T15:56:31Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Bootstrapped Go module with all required dependencies (chi, hcloud-go v2, x/crypto/ssh, env, testify)
- Defined cloud-agnostic Provider interface with 6 methods ready for HetznerProvider implementation in Plan 02
- Built thread-safe in-memory job store with copy-on-read semantics preventing data races
- Implemented full HTTP API skeleton with auth middleware, request logging, and graceful shutdown
- All 4 endpoints verified working via curl integration tests (8/8 tests passed)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Go module, config, Provider interface, and job store** - `ea61b15` (feat)
2. **Task 2: Create HTTP API layer (router, handlers, middleware) and main.go entry point** - `2aaf476` (feat)

## Files Created/Modified
- `apps/provisioner/go.mod` - Go module definition with chi, hcloud-go, x/crypto/ssh, env dependencies
- `apps/provisioner/go.sum` - Dependency checksums
- `apps/provisioner/internal/config/config.go` - Config struct with caarlos0/env tags (Port, HetznerAPIToken, HetznerImage, HetznerLocation, InternalAuthToken, LogLevel)
- `apps/provisioner/internal/provider/provider.go` - Provider interface with ProvisionOpts, ProvisionResult, ServerStatus types
- `apps/provisioner/internal/provisioner/job.go` - Job struct with 5 status constants (pending, running, done, error, deprovisioning)
- `apps/provisioner/internal/provisioner/store.go` - Thread-safe in-memory store with Get (copy-on-read), Set, Delete
- `apps/provisioner/internal/api/response.go` - respondJSON and respondError helpers
- `apps/provisioner/internal/api/middleware.go` - Bearer token auth middleware
- `apps/provisioner/internal/api/handler.go` - Handler struct with Provision, GetStatus, Deprovision, Health methods
- `apps/provisioner/internal/api/router.go` - Chi router with middleware chain and slog request logger
- `apps/provisioner/cmd/provisioner/main.go` - Entry point with config loading, structured logging, graceful shutdown

## Decisions Made
- Provider interface uses string IDs (not int64) to stay cloud-agnostic; Hetzner implementation converts internally
- Health endpoint placed outside auth middleware group for unauthenticated health checks by load balancers
- Added StatusDeprovisioning to JobStatus enum (beyond the 4 base statuses from research) to properly track deprovision lifecycle
- Router applies auth at the chi group level, not globally, to cleanly separate public vs private routes

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Port 7000 was already in use during integration testing; used port 7001 for verification (not a code issue, purely local environment)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Go module compiles and runs, ready for Plan 02 (HetznerProvider implementation)
- Provider interface defined with all 6 methods; Plan 02 implements HetznerProvider against it
- Job store and HTTP handlers ready; Plan 02 wires real provider into handler's goroutines
- Plan 03 will add MockProvider, tests, and Dockerfile

## Self-Check: PASSED

All 11 created files verified on disk. Both task commits (ea61b15, 2aaf476) verified in git log.

---
*Phase: 01-go-provisioner-service*
*Completed: 2026-02-26*
