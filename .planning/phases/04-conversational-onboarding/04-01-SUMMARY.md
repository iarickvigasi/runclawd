---
phase: 04-conversational-onboarding
plan: 01
subsystem: api
tags: [openclaw, bootstrap-md, user-md, soul-md, onboarding, templates, prompt-engineering]

# Dependency graph
requires:
  - phase: 03-starter-web-app-and-agent-core
    provides: SOUL.md template generator (soul-template.ts), ConfigurePayload type, daemon configure command
provides:
  - BOOTSTRAP.md template generator (bootstrap-template.ts) with name interpolation and onboarding script
  - USER.md scaffold generator (user-template.ts) for agent-populated user profile
  - Extended SOUL.md with "First Meeting" onboarding awareness section
  - ConfigurePayload type with bootstrapMd and userMd optional string fields
  - configurePayloadSchema Zod validator with bootstrapMd and userMd
affects: [04-conversational-onboarding]

# Tech tracking
tech-stack:
  added: []
  patterns: [bootstrap-md-template-generation, user-md-scaffold, layered-identity-files, prompt-driven-onboarding]

key-files:
  created:
    - services/api/src/services/bootstrap-template.ts
    - services/api/src/services/user-template.ts
    - services/api/src/__tests__/bootstrap-template.test.ts
  modified:
    - services/api/src/services/soul-template.ts
    - shared/types/src/daemon-protocol.ts

key-decisions:
  - "BOOTSTRAP.md kept to 358 words (~2074 chars) to minimize per-turn token cost during onboarding"
  - "Resumability check placed at top of BOOTSTRAP.md so agent checks USER.md before re-introducing"
  - "First Meeting section in SOUL.md is a pointer to BOOTSTRAP.md, not a duplicate of onboarding logic"

patterns-established:
  - "Bootstrap template pattern: pure function returning markdown string with name interpolation, concise instructions under 600 words"
  - "Layered identity files: SOUL.md (persistent personality) + BOOTSTRAP.md (first-run behavior) + USER.md (learned context)"

requirements-completed: [ONBD-05, ONBD-06]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 4 Plan 1: Onboarding Templates Summary

**BOOTSTRAP.md, USER.md, and SOUL.md onboarding-aware templates for prompt-driven first conversation with name interpolation, adaptive discovery topics, and resumability**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T10:39:36Z
- **Completed:** 2026-02-24T10:42:33Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- BOOTSTRAP.md template generator produces a concise onboarding script (358 words) with Shikigami name interpolation, introduction phase, must-ask/optional discovery topics, conversation style rules, wrap-up with recap and first task suggestion, resumability via USER.md check, and BOOTSTRAP.md deletion instruction
- USER.md scaffold generator produces an empty profile template with Basics (Name, Profession), Tools & Workflows, Preferences, and Notes sections with explanatory HTML comments
- SOUL.md extended with "First Meeting" section that points to BOOTSTRAP.md without duplicating onboarding instructions
- ConfigurePayload interface and Zod schema extended with bootstrapMd and userMd optional string fields for daemon configure command
- 12 tests covering name interpolation, deletion/write instructions, required topics, resumability, token budget, conversation rules, different names, and USER.md scaffold structure

## Task Commits

Each task was committed atomically:

1. **Task 1: Create BOOTSTRAP.md and USER.md template generators** - `660954d` (feat)
2. **Task 2: Extend SOUL.md and ConfigurePayload type for onboarding** - `5419a0f` (feat)

## Files Created/Modified
- `services/api/src/services/bootstrap-template.ts` - BOOTSTRAP.md onboarding script generator with BootstrapTemplateParams interface
- `services/api/src/services/user-template.ts` - USER.md empty scaffold generator for agent population during onboarding
- `services/api/src/__tests__/bootstrap-template.test.ts` - 12 tests for bootstrap and user template generators
- `services/api/src/services/soul-template.ts` - Added "First Meeting" section referencing BOOTSTRAP.md
- `shared/types/src/daemon-protocol.ts` - Added bootstrapMd and userMd fields to ConfigurePayload interface and configurePayloadSchema

## Decisions Made
- **BOOTSTRAP.md word budget:** Kept to 358 words (well under the 600-word / 800-token budget from research) to minimize per-turn token cost during the ~15-message onboarding conversation
- **Resumability placement:** Put the "check USER.md first" instruction at the top of BOOTSTRAP.md (before introduction) so the agent sees it before taking any action, preventing re-introduction on session resume
- **SOUL.md extension approach:** Added a minimal "First Meeting" pointer section rather than embedding any onboarding logic, maintaining clean separation between persistent personality (SOUL.md) and first-run behavior (BOOTSTRAP.md)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Template generators ready for Plan 2 to integrate into the onboarding orchestrator's configure payload
- ConfigurePayload type already accepts bootstrapMd and userMd, so the daemon configure command can receive them once the orchestrator sends them
- All 12 existing daemon tests pass unchanged (backward compatible)

## Self-Check: PASSED

- [x] bootstrap-template.ts exists
- [x] user-template.ts exists
- [x] bootstrap-template.test.ts exists
- [x] 04-01-SUMMARY.md exists
- [x] Commit 660954d exists (Task 1)
- [x] Commit 5419a0f exists (Task 2)

---
*Phase: 04-conversational-onboarding*
*Completed: 2026-02-24*
