---
phase: 04-conversational-onboarding
plan: 02
subsystem: api
tags: [daemon, onboarding, bootstrap-md, user-md, configure-command, orchestrator, workspace-files]

# Dependency graph
requires:
  - phase: 04-conversational-onboarding
    plan: 01
    provides: BOOTSTRAP.md template generator (bootstrap-template.ts), USER.md scaffold generator (user-template.ts), ConfigurePayload type with bootstrapMd and userMd fields
  - phase: 03-starter-web-app-and-agent-core
    provides: daemon configure command (commands.ts), onboarding orchestrator (onboarding-orchestrator.ts)
provides:
  - Daemon handleConfigure writes BOOTSTRAP.md and USER.md to VPS workspace when fields present in config
  - Onboarding orchestrator generates and sends bootstrapMd and userMd in every configure payload
  - End-to-end pipeline: template generation -> configure payload -> daemon file write -> OpenClaw restart
affects: [04-conversational-onboarding]

# Tech tracking
tech-stack:
  added: []
  patterns: [daemon-workspace-file-writing, orchestrator-template-wiring]

key-files:
  created: []
  modified:
    - tools/phone-home-daemon/src/commands.ts
    - tools/phone-home-daemon/src/__tests__/commands.test.ts
    - services/api/src/services/onboarding-orchestrator.ts
    - services/api/src/__tests__/onboarding-orchestrator.test.ts

key-decisions:
  - "BOOTSTRAP.md and USER.md writing blocks placed after SOUL.md and before LLM keys in handleConfigure, following exact same pattern"
  - "Both new files set openclawChanged = true to trigger OpenClaw restart, ensuring bootstrap prompt is injected on first user message"

patterns-established:
  - "Workspace file writing pattern: check typeof === string, mkdirSync recursive, writeFileSync, set openclawChanged flag"

requirements-completed: [ONBD-05, ONBD-06]

# Metrics
duration: 2min
completed: 2026-02-24
---

# Phase 4 Plan 2: Wire BOOTSTRAP.md and USER.md Summary

**End-to-end wiring of BOOTSTRAP.md and USER.md through daemon configure command and onboarding orchestrator, completing the onboarding file delivery pipeline**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-24T10:45:10Z
- **Completed:** 2026-02-24T10:47:10Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Daemon handleConfigure writes BOOTSTRAP.md to /home/shikigami/workspace/BOOTSTRAP.md when bootstrapMd field present in config payload
- Daemon handleConfigure writes USER.md to /home/shikigami/workspace/USER.md when userMd field present in config payload
- Both files trigger OpenClaw restart (openclawChanged = true) so the bootstrap prompt is injected into the system prompt on the first user message
- Onboarding orchestrator generates bootstrapMd (with Shikigami name interpolation) and userMd (empty scaffold) in every configure payload
- Full pipeline wired: generateBootstrapMd/generateUserMd -> orchestrator configure payload -> registry.sendCommand -> daemon handleConfigure -> writeFileSync -> OpenClaw restart

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend daemon configure command to write BOOTSTRAP.md and USER.md** - `b050409` (feat)
2. **Task 2: Wire bootstrap and user templates into onboarding orchestrator** - `81449d3` (feat)

## Files Created/Modified
- `tools/phone-home-daemon/src/commands.ts` - Added BOOTSTRAP_MD_FILE and USER_MD_FILE constants, two new writing blocks in handleConfigure
- `tools/phone-home-daemon/src/__tests__/commands.test.ts` - Added 2 tests for BOOTSTRAP.md and USER.md writing paths (14 total passing)
- `services/api/src/services/onboarding-orchestrator.ts` - Imported bootstrap-template and user-template, added bootstrapMd and userMd to configure payload
- `services/api/src/__tests__/onboarding-orchestrator.test.ts` - Added test asserting bootstrapMd contains name and userMd contains scaffold structure (11 total passing)

## Decisions Made
- **File writing placement:** BOOTSTRAP.md and USER.md blocks placed after SOUL.md and before LLM keys in handleConfigure, following the exact same conditional pattern (typeof check, mkdirSync, writeFileSync, log, set flag)
- **OpenClaw restart trigger:** Both new files set openclawChanged = true because OpenClaw needs to restart to pick up the new workspace files for system prompt injection

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 4 (Conversational Onboarding) is complete: templates created (Plan 1) and wired end-to-end (Plan 2)
- When a new user onboards, their VPS will receive BOOTSTRAP.md and USER.md alongside SOUL.md
- OpenClaw restarts after configure, injecting BOOTSTRAP.md into the system prompt for the first conversation
- The agent will guide the user through introduction and discovery per the bootstrap script, then delete BOOTSTRAP.md when done

## Self-Check: PASSED

- [x] commands.ts modified with BOOTSTRAP.md and USER.md writing
- [x] commands.test.ts has 2 new tests (14 total passing)
- [x] onboarding-orchestrator.ts includes bootstrapMd and userMd in payload
- [x] onboarding-orchestrator.test.ts has new assertion test (11 total passing)
- [x] 04-02-SUMMARY.md exists
- [x] Commit b050409 exists (Task 1)
- [x] Commit 81449d3 exists (Task 2)

---
*Phase: 04-conversational-onboarding*
*Completed: 2026-02-24*
