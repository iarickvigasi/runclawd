# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A user signs up, names their agent, and within seconds is talking to a sovereign AI that lives on its own server -- one that learns them, connects their tools, and reshapes its own interface to serve them.
**Current focus:** Phase 1 - Golden Snapshot and VPS Pool

## Current Position

Phase: 1 of 8 (Golden Snapshot and VPS Pool)
Plan: 2 of 3 in current phase
Status: Executing
Last activity: 2026-02-23 -- Completed 01-02 (WebSocket handler, VPS pool, pool manager)

Progress: [███░░░░░░░] 8%

## Performance Metrics

**Velocity:**
- Total plans completed: 2
- Average duration: 6 min
- Total execution time: 0.2 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 2/3 | 12 min | 6 min |

**Recent Trend:**
- Last 5 plans: 01-01 (5 min), 01-02 (7 min)
- Trend: Consistent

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

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 1]: Highest-complexity phase -- research flagged for Packer + hcloud, cloud-init, OpenClaw hardening, cgroup config
- [Phase 5]: Composio on-VPS deployment pattern needs validation (docs assume cloud-hosted)
- [Phase 8]: Self-evolving UI sandboxing needs research before implementation

## Session Continuity

Last session: 2026-02-23
Stopped at: Completed 01-02-PLAN.md (WebSocket handler, VPS pool, pool manager)
Resume file: .planning/phases/01-golden-snapshot-and-vps-pool/01-02-SUMMARY.md
