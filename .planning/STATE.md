# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A user signs up, names their agent, and within seconds is talking to a sovereign AI that lives on its own server -- one that learns them, connects their tools, and reshapes its own interface to serve them.
**Current focus:** Phase 2 - Naming Ceremony and VPS Assignment

## Current Position

Phase: 2 of 8 (Naming Ceremony and VPS Assignment)
Plan: 1 of 2 in current phase
Status: Ready
Last activity: 2026-02-23 -- Completed 01-03 (Packer golden snapshot) and Phase 1

Progress: [██░░░░░░░░] 18%

## Performance Metrics

**Velocity:**
- Total plans completed: 3
- Average duration: 9 min
- Total execution time: 0.4 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 3/3 | 27 min | 9 min |

**Recent Trend:**
- Last 5 plans: 01-01 (5 min), 01-02 (7 min), 01-03 (15 min)
- Trend: 01-03 longer due to human verification checkpoint and live Hetzner build

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: Security woven into relevant phases (not standalone security phase)
- [Roadmap]: ONBD-07/ONBD-08 placed in Composio/Telegram phases (not onboarding phase) so the offer coincides with the capability
- [Roadmap]: Landing page (Phase 7) can be parallelized with Phases 4-6 since it has no VPS dependency
- [Roadmap]: Phase 1 is the heaviest phase (8 requirements) -- golden snapshot integrates 6+ technologies
- [01-01]: Used ws library over native WebSocket for ping/pong control on VPS daemon
- [01-01]: Daemon uses dotenv+zod directly instead of @shikigami/config (NodeNext module resolution)
- [01-01]: Ask endpoint binds to 127.0.0.1 only for security
- [01-01]: Daemon tsconfig targets ES2022/NodeNext (Node.js on VPS, not Bun)
- [01-02]: DaemonSocket interface instead of ws types import for framework-agnostic connection registry
- [01-02]: Pool routes use INTERNAL_AUTH_SECRET for service-to-service auth (outside Clerk scope)
- [01-02]: 60s disconnect timeout before marking VPS unhealthy and alerting operator
- [01-02]: Cloud-init userData writes daemon token to /etc/shikigami/daemon.env
- [01-03]: Daemon bundled as single JS file (186KB, zero deps) via esbuild instead of dist/ copy
- [01-03]: OpenClaw installed via npm global install (install.sh not available)
- [01-03]: SSH port 22 opened + daemon update_ssh_keys command for operational access
- [01-03]: No LLM config baked into snapshot -- all config pushed at assignment time
- [01-03]: Hetzner cx22 used (cx23 from research was deprecated)

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 5]: Composio on-VPS deployment pattern needs validation (docs assume cloud-hosted)
- [Phase 8]: Self-evolving UI sandboxing needs research before implementation

## Session Continuity

Last session: 2026-02-23
Stopped at: Completed 01-03-PLAN.md (Packer golden snapshot) -- Phase 1 complete
Resume file: .planning/phases/01-golden-snapshot-and-vps-pool/01-03-SUMMARY.md
