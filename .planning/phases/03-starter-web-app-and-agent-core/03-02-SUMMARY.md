---
phase: 03-starter-web-app-and-agent-core
plan: 02
subsystem: infra
tags: [openclaw, daemon, soul-md, memory-search, llm-keys, persona, onboarding]

# Dependency graph
requires:
  - phase: 01-golden-snapshot-and-vps-pool
    provides: phone-home daemon with configure command, VPS pool manager
  - phase: 02-naming-ceremony-and-vps-assignment
    provides: onboarding orchestrator, shikigami DB table, connection registry
provides:
  - OpenClaw configuration template generator (openclaw-config.ts)
  - SOUL.md persona template generator (soul-template.ts)
  - Extended daemon configure command (writes openclaw.json, SOUL.md, openclaw.env)
  - ConfigurePayload type with openclawConfig, soulMd, llmKeys fields
  - Onboarding orchestrator sends full OpenClaw config at VPS assignment time
  - gatewayToken column on shikigami table for Shrine -> OpenClaw auth
affects: [03-starter-web-app-and-agent-core, 04-conversational-onboarding]

# Tech tracking
tech-stack:
  added: []
  patterns: [openclaw-config-generation, soul-md-template, llm-key-isolation-secr05, daemon-config-extension]

key-files:
  created:
    - services/api/src/services/openclaw-config.ts
    - services/api/src/services/soul-template.ts
  modified:
    - shared/types/src/daemon-protocol.ts
    - shared/types/src/index.ts
    - tools/phone-home-daemon/src/commands.ts
    - tools/phone-home-daemon/src/__tests__/commands.test.ts
    - services/api/src/services/onboarding-orchestrator.ts
    - services/api/src/env.ts
    - services/api/src/db/schema.ts

key-decisions:
  - "gatewayToken stored in shikigami DB table (not vpsPool) for per-user Shrine auth"
  - "chmodSync called explicitly after writeFileSync for belt-and-suspenders 0600 enforcement on openclaw.env"
  - "beforeEach uses resetAllMocks (not clearAllMocks) to properly clear mock implementations between tests"

patterns-established:
  - "OpenClaw config generation: pure function returning config object, caller stringifies"
  - "LLM key isolation (SECR-05): keys flow env -> orchestrator -> daemon -> /etc/shikigami/openclaw.env, never to workspace or SOUL.md"
  - "Daemon configure command extension: additive optional fields, backwards compatible, restart on OpenClaw changes"

requirements-completed: [CHAT-03, CHAT-04, SECR-05]

# Metrics
duration: 6min
completed: 2026-02-24
---

# Phase 3 Plan 2: OpenClaw Configuration Summary

**OpenClaw config template with memory search/compaction/persona, SOUL.md spirit persona generator, and daemon configure extension for writing openclaw.json/SOUL.md/LLM keys to VPS with systemd restart**

## Performance

- **Duration:** 6 min
- **Started:** 2026-02-24T09:09:43Z
- **Completed:** 2026-02-24T09:15:45Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- OpenClaw configuration generator produces complete openclaw.json with memory search (hybrid vector 0.7 + text 0.3, temporal decay 30-day half-life), compaction (20k token reserve, 4k flush threshold), per-sender sessions (120min idle reset), and agent identity
- SOUL.md template generator creates playful/curious Shikigami spirit persona with name interpolation, self-modification instructions, and explicit no-secrets boundary
- Daemon configure command extended to write openclaw.json, SOUL.md, and openclaw.env (mode 0600) to correct VPS paths with OpenClaw systemd restart
- Onboarding orchestrator sends full OpenClaw config (memory, persona, LLM keys) at VPS assignment time with per-VPS gateway token
- LLM API keys isolated in /etc/shikigami/openclaw.env -- never in SOUL.md, workspace, or agent context (SECR-05)

## Task Commits

Each task was committed atomically:

1. **Task 1: OpenClaw configuration template and SOUL.md generator** - `04f9bed` (feat)
2. **Task 2: Extend daemon configure command and update onboarding orchestrator** - `1586b72` (feat)

## Files Created/Modified
- `services/api/src/services/openclaw-config.ts` - OpenClaw configuration template generator (gateway, agents, memory, sessions, tools, logging)
- `services/api/src/services/soul-template.ts` - SOUL.md persona template generator with Shikigami spirit personality
- `shared/types/src/daemon-protocol.ts` - ConfigurePayload type with openclawConfig, soulMd, llmKeys fields and Zod schema
- `shared/types/src/index.ts` - Export ConfigurePayload type and configurePayloadSchema
- `tools/phone-home-daemon/src/commands.ts` - Extended handleConfigure to write openclaw.json, SOUL.md, openclaw.env and restart OpenClaw
- `tools/phone-home-daemon/src/__tests__/commands.test.ts` - 7 new tests for extended configure command (12 total)
- `services/api/src/services/onboarding-orchestrator.ts` - Step 5 sends full OpenClaw config with gatewayToken
- `services/api/src/env.ts` - Added ANTHROPIC_API_KEY and OPENAI_API_KEY as optional env vars
- `services/api/src/db/schema.ts` - Added gatewayToken column to shikigami table

## Decisions Made
- **gatewayToken in shikigami table:** Stored per-user (not per-VPS) since the Shrine needs it for OpenClaw gateway auth and it's generated at onboarding time alongside the shikigami record
- **chmodSync after writeFileSync:** Belt-and-suspenders approach for openclaw.env permissions -- writeFileSync sets mode 0600 on creation, chmodSync enforces it explicitly
- **resetAllMocks over clearAllMocks:** Fixed test isolation issue where clearAllMocks didn't reset mock implementations, causing cascading failures across tests

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed test mock reset for proper test isolation**
- **Found during:** Task 2 (test execution)
- **Issue:** `vi.clearAllMocks()` in beforeEach did not reset `mockMkdirSync.mockImplementation()` from the "Permission denied" test, causing all subsequent tests to fail
- **Fix:** Changed `vi.clearAllMocks()` to `vi.resetAllMocks()` which resets both calls and implementations
- **Files modified:** tools/phone-home-daemon/src/__tests__/commands.test.ts
- **Verification:** All 12 tests pass
- **Committed in:** 1586b72 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Pre-existing test isolation issue surfaced by new tests. Fix is correct and improves test reliability.

## Issues Encountered
None beyond the test mock reset issue documented above.

## User Setup Required
None - no external service configuration required. ANTHROPIC_API_KEY and OPENAI_API_KEY env vars are optional and only needed when deploying VPSes.

## Next Phase Readiness
- OpenClaw configuration pipeline complete: config generators -> onboarding orchestrator -> daemon -> VPS filesystem
- Ready for Phase 3 Plan 3 (Shrine web app) to connect to the configured OpenClaw gateway
- gatewayToken available in shikigami DB for Shrine to authenticate with OpenClaw

## Self-Check: PASSED

- [x] openclaw-config.ts exists
- [x] soul-template.ts exists
- [x] 03-02-SUMMARY.md exists
- [x] Commit 04f9bed exists (Task 1)
- [x] Commit 1586b72 exists (Task 2)

---
*Phase: 03-starter-web-app-and-agent-core*
*Completed: 2026-02-24*
