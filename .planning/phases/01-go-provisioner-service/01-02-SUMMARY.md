---
phase: 01-go-provisioner-service
plan: 02
subsystem: infra
tags: [go, hcloud-go, hetzner, ssh, ed25519, provisioner, compensating-transactions]

# Dependency graph
requires:
  - phase: 01-go-provisioner-service/01
    provides: "Go module scaffolding, Provider interface, job store, HTTP API skeleton"
provides:
  - "HetznerProvider implementing all 6 Provider interface methods via hcloud-go v2"
  - "SSH key pair generation (ed25519 OpenSSH format) in provider package"
  - "Provisioner orchestrator with async goroutine lifecycle, step tracking, and cleanup"
  - "Compensating transactions: partial resource cleanup on provisioning failure"
  - "main.go wired with HetznerProvider -> Provisioner -> Handler"
affects: [01-03-PLAN, 02-01-PLAN, 03-01-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [compensating-transactions, async-provisioner-orchestration, provider-boundary-id-conversion]

key-files:
  created:
    - apps/provisioner/internal/provider/sshkeygen.go
    - apps/provisioner/internal/provider/hetzner/hetzner.go
    - apps/provisioner/internal/provider/hetzner/hetzner_test.go
    - apps/provisioner/internal/provisioner/provisioner.go
  modified:
    - apps/provisioner/internal/api/handler.go
    - apps/provisioner/cmd/provisioner/main.go
    - apps/provisioner/go.mod
    - apps/provisioner/go.sum

key-decisions:
  - "Labels built via buildLabels() helper ensuring all 3 resource types (SSH key, server, volume) get consistent managed-by and instance-id tags"
  - "Provisioner owns job lifecycle -- Handler delegates to Provisioner instead of direct store manipulation"
  - "10-minute provisioning timeout and 5-minute deprovisioning timeout via context.WithTimeout on background contexts"
  - "SSH key generation placed in provider package (not hetzner subpackage) since it is cloud-agnostic"

patterns-established:
  - "Compensating transactions: on provisioning failure, cleanup partial resources via provider.Delete with error isolation"
  - "Provisioner orchestrator: StartProvision creates pending job and launches goroutine; runProvision does the work"
  - "ID boundary conversion: Provider interface uses strings; HetznerProvider converts to/from int64 internally"
  - "Job progress updates: updateJob helper sets status/step/percent/message at each provisioning stage"

requirements-completed: [PROV-01, PROV-06, PROV-07]

# Metrics
duration: 3min
completed: 2026-02-26
---

# Phase 1 Plan 02: Hetzner Provider & Provisioning Orchestrator Summary

**HetznerProvider with SSH key + server + volume creation, label tagging, compensating transaction cleanup, and async provisioner orchestration with step-by-step progress tracking**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-26T15:59:29Z
- **Completed:** 2026-02-26T16:03:16Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Implemented HetznerProvider with all 6 Provider interface methods (Provision, Delete, GetStatus, PowerOn, PowerOff, Reboot) using hcloud-go v2
- Built ed25519 SSH key pair generation in OpenSSH format using x/crypto/ssh
- Created Provisioner orchestrator with async goroutine lifecycle, panic recovery, and compensating transactions for partial resource cleanup
- All Hetzner resources tagged with managed-by=clawdbot and instance-id labels via buildLabels() helper
- Wired HetznerProvider -> Provisioner -> Handler in main.go; verified error handling path with fake API token

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement SSH key generation and HetznerProvider** - `ac92c13` (feat)
2. **Task 2: Implement provisioning orchestrator with compensating transactions and wire into main.go** - `5890a0c` (feat)

## Files Created/Modified
- `apps/provisioner/internal/provider/sshkeygen.go` - ed25519 SSH key pair generation (GenerateSSHKeyPair, SSHKeyPair)
- `apps/provisioner/internal/provider/hetzner/hetzner.go` - HetznerProvider implementing Provider interface (Provision, Delete, GetStatus, PowerOn/Off, Reboot)
- `apps/provisioner/internal/provider/hetzner/hetzner_test.go` - Unit tests for buildLabels, key generation, interface compliance, provider construction (5 tests)
- `apps/provisioner/internal/provisioner/provisioner.go` - Provisioner orchestrator with StartProvision, StartDeprovision, cleanup, progress tracking
- `apps/provisioner/internal/api/handler.go` - Refactored to delegate to Provisioner instead of direct store manipulation
- `apps/provisioner/cmd/provisioner/main.go` - Wired HetznerProvider -> Provisioner -> Handler
- `apps/provisioner/go.mod` - Updated with testify sub-dependency checksums
- `apps/provisioner/go.sum` - Updated dependency checksums

## Decisions Made
- Labels built via `buildLabels()` helper ensuring all 3 resource types get consistent managed-by and instance-id tags (PROV-06)
- Provisioner owns job lifecycle -- Handler no longer directly manipulates store for provisioning/deprovisioning
- 10-minute provisioning timeout and 5-minute deprovisioning timeout via context.WithTimeout on background contexts
- SSH key generation placed in `provider` package (not `hetzner` subpackage) since ed25519 key generation is cloud-agnostic

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed missing testify sub-dependency checksums in go.sum**
- **Found during:** Task 1 (test execution)
- **Issue:** `go test` failed with missing go.sum entries for testify's transitive dependencies (davecgh/go-spew, pmezard/go-difflib)
- **Fix:** Ran `go get github.com/stretchr/testify/assert@v1.11.1` and `go mod tidy` to populate checksums
- **Files modified:** go.mod, go.sum
- **Verification:** `go test ./...` passes
- **Committed in:** ac92c13 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Routine dependency resolution. No scope creep.

## Issues Encountered
None beyond the auto-fixed go.sum issue above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- HetznerProvider implements all Provider methods, ready for integration testing in Plan 03
- Provisioner orchestrator tracks job lifecycle from pending through running to done/error
- Compensating transactions clean up partial resources on failure (PROV-07)
- Plan 03 will add MockProvider for unit tests, Dockerfile, and full integration test suite

## Self-Check: PASSED

All 4 created files verified on disk. Both task commits (ac92c13, 5890a0c) verified in git log. All 8 files accounted for.

---
*Phase: 01-go-provisioner-service*
*Completed: 2026-02-26*
