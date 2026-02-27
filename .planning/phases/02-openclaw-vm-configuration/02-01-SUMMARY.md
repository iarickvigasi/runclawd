---
phase: 02-openclaw-vm-configuration
plan: 01
subsystem: infra
tags: [cloud-init, ssh, openclaw, systemd, go, crypto]

# Dependency graph
requires:
  - phase: 01-go-provisioner-service
    provides: "Go provisioner with provider interface, SSH key generation, and job lifecycle"
provides:
  - "Cloud-init user-data template for Node.js 22 + OpenClaw bootstrap"
  - "SSH client with Dial/DialWithRetry, Exec, WriteFile, WaitCloudInit"
  - "OpenClaw config generator with strict-schema JSON and gateway.bind=lan"
  - "Cryptographic 256-bit token generator via crypto/rand"
  - "System-level systemd unit template and install commands"
  - "DashboardURL helper for OpenClaw web UI access"
affects: [02-openclaw-vm-configuration, 03-api-integration]

# Tech tracking
tech-stack:
  added: []
  patterns: [cloud-init-for-packages-ssh-for-secrets, exec-per-session-ssh, heredoc-file-write, exponential-backoff-retry]

key-files:
  created:
    - apps/provisioner/internal/cloudinit/cloudinit.go
    - apps/provisioner/internal/openclaw/config.go
    - apps/provisioner/internal/openclaw/token.go
    - apps/provisioner/internal/openclaw/systemd.go
    - apps/provisioner/internal/sshclient/client.go
  modified: []

key-decisions:
  - "Raw string literal for cloud-init (no text/template needed since no per-instance variables)"
  - "System-level systemd unit in /etc/systemd/system/ (not user-level) for root on always-on VMs"
  - "Heredoc-based file writing via SSH to avoid shell escaping issues with JSON content"
  - "Goroutine+channel pattern for WaitCloudInit to support context cancellation"

patterns-established:
  - "Cloud-init for base packages, SSH for per-instance secrets: never put tokens in user-data"
  - "Exec-per-session SSH: each command gets its own session for clean exit codes"
  - "DialWithRetry with exponential backoff: 1s, 2s, 4s, 8s, 16s..."

requirements-completed: [OCFG-01, OCFG-03, OCFG-04, OCFG-05]

# Metrics
duration: 2min
completed: 2026-02-26
---

# Phase 2 Plan 1: Foundation Packages Summary

**Cloud-init template, SSH client, and OpenClaw config/token/systemd packages -- three standalone internal packages for VM post-boot configuration**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-26T16:53:51Z
- **Completed:** 2026-02-26T16:55:35Z
- **Tasks:** 2
- **Files created:** 5

## Accomplishments
- Cloud-init user-data template installs Node.js 22 and OpenClaw at boot with zero secrets in metadata
- SSH client wraps x/crypto/ssh with retry, exec, file write, and cloud-init wait with context cancellation
- OpenClaw config generator produces strict-schema JSON with gateway.bind="lan" (maps to 0.0.0.0)
- Token generator produces 256-bit hex tokens via crypto/rand
- System-level systemd unit template with install commands for always-on root VMs

## Task Commits

Each task was committed atomically:

1. **Task 1: Create cloud-init template and OpenClaw config/token/systemd packages** - `2fb5d3d` (feat)
2. **Task 2: Create SSH client package with command execution, file writing, and cloud-init wait** - `69dff13` (feat)

## Files Created/Modified
- `apps/provisioner/internal/cloudinit/cloudinit.go` - Cloud-init user-data generation (GenerateUserData)
- `apps/provisioner/internal/openclaw/config.go` - OpenClaw JSON config generation (GenerateConfig, DashboardURL)
- `apps/provisioner/internal/openclaw/token.go` - Cryptographic token generation (GenerateToken)
- `apps/provisioner/internal/openclaw/systemd.go` - Systemd unit template and install commands (SystemdUnit, InstallCommands)
- `apps/provisioner/internal/sshclient/client.go` - SSH client with Dial, DialWithRetry, Exec, WriteFile, WaitCloudInit

## Decisions Made
- Used raw string literal for cloud-init instead of text/template since there are no per-instance variables (secrets go via SSH)
- System-level systemd unit in /etc/systemd/system/ rather than user-level service to avoid loginctl enable-linger for root
- Heredoc-based file writing over SSH to avoid shell escaping issues with JSON content
- Goroutine + channel pattern for WaitCloudInit to respect context cancellation while blocking on cloud-init status

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All three internal packages (cloudinit, sshclient, openclaw) are compiled and vet-clean
- Plan 02 can wire these packages into the existing provisioner's runProvision() flow
- SSH client is ready for post-boot configuration sequence: connect -> wait cloud-init -> write config -> install systemd -> verify health

## Self-Check: PASSED

All 5 created files verified on disk. Both task commits (2fb5d3d, 69dff13) verified in git log.

---
*Phase: 02-openclaw-vm-configuration*
*Completed: 2026-02-26*
