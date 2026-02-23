---
phase: 01-golden-snapshot-and-vps-pool
plan: 01
subsystem: infra
tags: [websocket, daemon, systemd, telemetry, zod, pino, ws]

# Dependency graph
requires: []
provides:
  - "Phone-home daemon package (tools/phone-home-daemon) with WebSocket client, telemetry, command handler"
  - "Shared WebSocket protocol types (DaemonMessage, CentralMessage, Zod schemas) in @shikigami/types"
  - "Caddy ask endpoint for on-demand TLS domain validation"
  - "systemd unit file with cgroup limits (MemoryMax=128M, CPUQuota=10%)"
affects: [01-02, 01-03, 02-01]

# Tech tracking
tech-stack:
  added: [ws@8, pino@9, dotenv@16]
  patterns: [discriminated-union-protocol, exponential-backoff-reconnection, result-pattern-parsing]

key-files:
  created:
    - shared/types/src/daemon-protocol.ts
    - tools/phone-home-daemon/package.json
    - tools/phone-home-daemon/tsconfig.json
    - tools/phone-home-daemon/vitest.config.ts
    - tools/phone-home-daemon/src/env.ts
    - tools/phone-home-daemon/src/protocol.ts
    - tools/phone-home-daemon/src/connection.ts
    - tools/phone-home-daemon/src/telemetry.ts
    - tools/phone-home-daemon/src/commands.ts
    - tools/phone-home-daemon/src/ask-endpoint.ts
    - tools/phone-home-daemon/src/index.ts
    - tools/phone-home-daemon/shikigami-daemon.service
    - tools/phone-home-daemon/src/__tests__/protocol.test.ts
    - tools/phone-home-daemon/src/__tests__/telemetry.test.ts
    - tools/phone-home-daemon/src/__tests__/commands.test.ts
  modified:
    - shared/types/src/index.ts
    - bun.lock

key-decisions:
  - "Used ws library over Node.js 22 native WebSocket for ping/pong control"
  - "Daemon uses dotenv+zod directly instead of @shikigami/config (different module resolution for Node.js target)"
  - "Ask endpoint binds to 127.0.0.1 only (not 0.0.0.0) for security"
  - "Daemon tsconfig targets ES2022 with NodeNext module resolution (runs on Node.js, not Bun)"

patterns-established:
  - "Discriminated union protocol: DaemonMessage/CentralMessage with Zod schemas for runtime validation"
  - "Exponential backoff reconnection: 1s initial, 60s max, random jitter, never gives up"
  - "Ping/pong heartbeat: ws.ping() every interval with 10s pong timeout to detect dead connections"
  - "Ask endpoint pattern: localhost-only HTTP for Caddy on-demand TLS validation"

requirements-completed: [INFRA-05, INFRA-06, SECR-01]

# Metrics
duration: 5min
completed: 2026-02-23
---

# Phase 1 Plan 1: Phone-Home Daemon Summary

**WebSocket phone-home daemon with exponential backoff reconnection, system telemetry, command handler, and Caddy ask endpoint for on-demand TLS validation**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-23T14:09:16Z
- **Completed:** 2026-02-23T14:14:17Z
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments
- Shared WebSocket protocol types (DaemonMessage, CentralMessage) with Zod schemas exported from @shikigami/types
- Complete phone-home daemon package with persistent WebSocket connection, exponential backoff (1s-60s with jitter), and ping/pong heartbeat
- System telemetry collection (CPU, memory, disk, uptime) and systemd service status monitoring
- Command handler supporting configure (writes domain to /etc/shikigami/domain), health_check, update, and shutdown
- Caddy ask endpoint on localhost:18790 for on-demand TLS domain validation
- Production-ready systemd unit file with MemoryMax=128M, CPUQuota=10%, StartLimitIntervalSec=0

## Task Commits

Each task was committed atomically:

1. **Task 1: Shared WebSocket protocol types and phone-home daemon scaffold** - `75039bb` (feat)
2. **Task 2: Phone-home daemon core -- connection, telemetry, commands, and ask endpoint** - `6b19fd8` (feat)

## Files Created/Modified
- `shared/types/src/daemon-protocol.ts` - Shared DaemonMessage/CentralMessage types with Zod schemas
- `shared/types/src/index.ts` - Re-exports daemon protocol types
- `tools/phone-home-daemon/package.json` - Package config with ws, pino, zod, dotenv deps
- `tools/phone-home-daemon/tsconfig.json` - TypeScript config targeting ES2022/NodeNext
- `tools/phone-home-daemon/vitest.config.ts` - Test configuration for workspace project
- `tools/phone-home-daemon/src/env.ts` - Environment validation with dotenv + Zod
- `tools/phone-home-daemon/src/protocol.ts` - Message parse/serialize helpers using Result pattern
- `tools/phone-home-daemon/src/connection.ts` - WebSocket client with reconnection, heartbeat, event emitter
- `tools/phone-home-daemon/src/telemetry.ts` - System metrics collection and service status monitoring
- `tools/phone-home-daemon/src/commands.ts` - Command handler for configure, health_check, update, shutdown
- `tools/phone-home-daemon/src/ask-endpoint.ts` - HTTP endpoint for Caddy on-demand TLS domain validation
- `tools/phone-home-daemon/src/index.ts` - Main entry wiring connection, telemetry, commands, and shutdown
- `tools/phone-home-daemon/shikigami-daemon.service` - systemd unit with cgroup limits and no burst limit
- `tools/phone-home-daemon/src/__tests__/protocol.test.ts` - 16 tests for message parsing/serialization
- `tools/phone-home-daemon/src/__tests__/telemetry.test.ts` - 7 tests for metrics and service status
- `tools/phone-home-daemon/src/__tests__/commands.test.ts` - 6 tests for command handling

## Decisions Made
- Used `ws` library over Node.js 22 native WebSocket -- ws provides explicit ping/pong control needed for heartbeat dead-connection detection
- Daemon uses dotenv+zod directly instead of `@shikigami/config` -- daemon runs on Node.js with NodeNext module resolution, different from Bun's Bundler resolution
- Ask endpoint binds to `127.0.0.1` only -- Caddy connects locally, no reason to expose on network
- TypeScript targets ES2022 with NodeNext module resolution -- this is a Node.js package deployed on VPSes, not a Bun package

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phone-home daemon is ready to be built with `tsc` and copied into the golden snapshot (Plan 01-03)
- Shared protocol types are exported from @shikigami/types, ready for API WebSocket handler (Plan 01-02)
- The daemon authenticates via Bearer token in WebSocket headers -- API needs to validate this (Plan 01-02)

## Self-Check: PASSED

All 17 files verified present. Both commit hashes (75039bb, 6b19fd8) confirmed in git log.

---
*Phase: 01-golden-snapshot-and-vps-pool*
*Completed: 2026-02-23*
