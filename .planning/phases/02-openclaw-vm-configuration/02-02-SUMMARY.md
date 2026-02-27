---
phase: 02-openclaw-vm-configuration
plan: 02
subsystem: infra
tags: [ssh, openclaw, provisioner, systemd, health-check, go]

# Dependency graph
requires:
  - phase: 02-openclaw-vm-configuration
    plan: 01
    provides: "Cloud-init template, SSH client, OpenClaw config/token/systemd packages"
  - phase: 01-go-provisioner-service
    provides: "Provisioner with provider interface, job lifecycle, and SSH key generation"
provides:
  - "ConfigureVM orchestrator that SSHes into VM, waits for cloud-init, writes config/env, installs systemd service, and verifies health"
  - "Extended runProvision with 5-step flow: ssh_key(10%), resources(30%), cloud_init(50%), health(90%), complete(100%)"
  - "External HTTP health check for OpenClaw gateway on port 18789"
  - "Job struct with Token and DashboardURL fields populated on completion"
  - "ConfigureFunc and VerifyHealthFunc testability hooks on Provisioner"
affects: [03-api-integration]

# Tech tracking
tech-stack:
  added: []
  patterns: [configureFunc-testability-hook, external-health-probe, multi-step-provisioning]

key-files:
  created:
    - apps/provisioner/internal/openclaw/configure.go
    - apps/provisioner/internal/openclaw/configure_test.go
  modified:
    - apps/provisioner/internal/provisioner/provisioner.go
    - apps/provisioner/internal/provisioner/provisioner_test.go
    - apps/provisioner/internal/provisioner/job.go
    - apps/provisioner/internal/config/config.go

key-decisions:
  - "ConfigureFunc/VerifyHealthFunc testability hooks on Provisioner struct for mocking SSH and HTTP in tests"
  - "Resource IDs stored on job before failJob so cleanup can delete partial resources after configure/health failures"
  - "Cloud-init user-data auto-generated when caller passes empty string (backward compatible)"

patterns-established:
  - "Function-type hooks for testability: SetConfigureFunc/SetVerifyHealthFunc pattern"
  - "External health probe: HTTP GET retry loop with configurable attempts"

requirements-completed: [OCFG-02, OCFG-06]

# Metrics
duration: 5min
completed: 2026-02-26
---

# Phase 2 Plan 2: Provisioner Integration Summary

**ConfigureVM orchestrator wired into runProvision with SSH cloud-init wait, config/env/systemd installation, internal+external health checks, and 14 passing tests**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-26T16:58:30Z
- **Completed:** 2026-02-26T17:03:30Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- ConfigureVM orchestrates full post-boot configuration: SSH connect with retry, cloud-init wait, config write, .env write, systemd install, internal health check
- runProvision extended with 5-step flow with progress reporting at 10%, 30%, 50%, 90%, 100%
- External HTTP health check verifies OpenClaw gateway reachable on port 18789 from outside VM
- Job struct stores Token and DashboardURL on successful completion
- Provisioning timeout increased to 15 minutes to accommodate cloud-init package installation
- 14 tests covering OpenClaw config schema strictness, token generation, systemd unit, provisioner flow steps, and failure cleanup

## Task Commits

Each task was committed atomically:

1. **Task 1: Create ConfigureVM orchestrator and extend provisioner with post-boot SSH configuration flow** - `29ffaf1` (feat)
2. **Task 2: Add unit tests for ConfigureVM and update provisioner tests for new flow** - `236f170` (test)

## Files Created/Modified
- `apps/provisioner/internal/openclaw/configure.go` - ConfigureVM orchestration: SSH connect, cloud-init wait, config write, .env write, systemd install, health check
- `apps/provisioner/internal/openclaw/configure_test.go` - 6 tests: token generation, config JSON schema, dashboard URL, systemd unit, install commands
- `apps/provisioner/internal/provisioner/provisioner.go` - Extended runProvision with 5 steps, ConfigureVM call, external health check, configureFunc/verifyHealthFunc hooks
- `apps/provisioner/internal/provisioner/provisioner_test.go` - 4 new tests: token/URL on completion, step progression, configure failure, health check failure
- `apps/provisioner/internal/provisioner/job.go` - Added Token and DashboardURL fields
- `apps/provisioner/internal/config/config.go` - Added AnthropicAPIKey field

## Decisions Made
- Added ConfigureFunc/VerifyHealthFunc as function-type fields on Provisioner for testability (same pattern as Provider interface)
- Resource IDs are stored on job before calling failJob so cleanup can properly delete partial resources after configure/health failures
- Cloud-init user-data auto-generated when caller passes empty string, preserving backward compatibility with tests and callers

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing tests to work with new provisioner flow**
- **Found during:** Task 1
- **Issue:** Existing tests (TestProvisionSuccess, TestProvisionConcurrent) timed out because runProvision now calls ConfigureVM which tries to SSH to mock IP 1.2.3.4
- **Fix:** Updated newTestProvisioner to inject mock configureFunc and verifyHealthFunc by default
- **Files modified:** apps/provisioner/internal/provisioner/provisioner_test.go
- **Verification:** All 5 existing tests continue to pass with mock functions
- **Committed in:** 29ffaf1 (part of Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary for correctness -- existing tests must work with the extended flow. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 2 complete: provisioner creates VM, waits for cloud-init, configures OpenClaw via SSH, and verifies gateway health
- Phase 3 (API integration) can wire the Fastify backend to the provisioner's HTTP API
- Job struct provides Token and DashboardURL for Phase 3 to return to the frontend
- All 25 tests across all provisioner packages pass

## Self-Check: PASSED

All 6 files verified on disk. Both task commits (29ffaf1, 236f170) verified in git log.

---
*Phase: 02-openclaw-vm-configuration*
*Completed: 2026-02-26*
