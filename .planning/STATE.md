# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A user signs up, names their agent, and within seconds is talking to a sovereign AI that lives on its own server -- one that learns them, connects their tools, and reshapes its own interface to serve them.
**Current focus:** Phase 5 - Composio Tool Integration

## Current Position

Phase: 5 of 8 (Composio Tool Integration)
Plan: 0 of ? in current phase
Status: Phase 4 Complete
Last activity: 2026-02-24 -- Completed 04-02 (Wire BOOTSTRAP.md and USER.md)

Progress: [██████░░░░] 60%

## Performance Metrics

**Velocity:**
- Total plans completed: 11
- Average duration: 6 min
- Total execution time: 1.18 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 3/3 | 27 min | 9 min |
| 2 | 2/2 | 15 min | 8 min |
| 3 | 4/4 | 25 min | 6 min |
| 4 | 2/2 | 5 min | 3 min |

**Recent Trend:**
- Last 5 plans: 03-01 (7 min), 03-03 (7 min), 03-04 (5 min), 04-01 (3 min), 04-02 (2 min)
- Trend: Accelerating; wiring/template plans execute fastest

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
- [02-01]: Slug noun category 'nature' -> 'place' (not valid in random-word-slugs)
- [02-01]: All new env vars optional() to avoid breaking existing dev environments
- [02-01]: Manual SSE via reply.raw.write() instead of @fastify/sse for Fastify 5 compat
- [02-01]: On-demand user creation in onboarding route for Clerk webhook race condition
- [02-02]: @clerk/nextjs added as direct web dependency (useAuth/SignUpButton not re-exported from @shikigami/auth)
- [02-02]: Local ApiResponse type in api-client.ts instead of @shikigami/types workspace dependency
- [02-02]: useRef+useEffect focus pattern over autoFocus attribute (biome a11y compliance)
- [02-02]: Intentional exhaustive-deps skips with biome-ignore for effect stability
- [03-01]: Shrine is fully sovereign -- zero @shikigami/* workspace imports, no central platform dependency
- [03-01]: Pure CSS custom properties (no Tailwind) for Phase 8 agent modification
- [03-01]: Inline SVG icons instead of icon library dependency for minimal bundle
- [03-01]: Standalone monorepo output nests as .next/standalone/shrine/server.js
- [03-01]: disableTransitionOnChange on ThemeProvider to prevent flash during theme switches
- [03-02]: gatewayToken stored in shikigami DB table (not vpsPool) for per-user Shrine auth
- [03-02]: chmodSync called explicitly after writeFileSync for belt-and-suspenders 0600 enforcement on openclaw.env
- [03-02]: resetAllMocks (not clearAllMocks) in tests to properly clear mock implementations
- [03-03]: Custom server.ts for WebSocket proxy (Next.js App Router does not support WebSocket natively)
- [03-03]: GatewayClient reconnects on visibilitychange for tab-switch resilience
- [03-03]: React.memo on Message with custom comparator to prevent re-rendering completed messages during streaming
- [03-03]: Event handler cleanup via refs to prevent stale closures with streaming subscriptions
- [03-03]: Streaming text stored separately from messages array for single-concat append performance
- [03-04]: Tarball pre-build pattern (like daemon) instead of building Shrine on Packer VM
- [03-04]: EnvironmentFile for GATEWAY_TOKEN injection from /etc/shikigami/openclaw.env into systemd service
- [03-04]: After=openclaw.service dependency so OpenClaw gateway is ready before Shrine starts
- [04-01]: BOOTSTRAP.md kept to 358 words (~2074 chars) to minimize per-turn token cost during onboarding
- [04-01]: Resumability check placed at top of BOOTSTRAP.md so agent checks USER.md before re-introducing
- [04-01]: First Meeting section in SOUL.md is a pointer to BOOTSTRAP.md, not a duplicate of onboarding logic
- [04-02]: BOOTSTRAP.md and USER.md writing blocks placed after SOUL.md and before LLM keys in handleConfigure, following exact same pattern
- [04-02]: Both new files set openclawChanged = true to trigger OpenClaw restart, ensuring bootstrap prompt is injected on first user message

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 5]: Composio on-VPS deployment pattern needs validation (docs assume cloud-hosted)
- [Phase 8]: Self-evolving UI sandboxing needs research before implementation

## Session Continuity

Last session: 2026-02-24
Stopped at: Completed 04-02-PLAN.md (Phase 4 complete)
Resume file: .planning/phases/04-conversational-onboarding/04-02-SUMMARY.md
