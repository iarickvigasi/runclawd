---
phase: 01-golden-snapshot-and-vps-pool
plan: 02
subsystem: api
tags: [websocket, fastify, drizzle, postgres, pool-manager, provisioner, alerting, cloud-init]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Shared WebSocket protocol types (DaemonMessage, CentralMessage, Zod schemas) in @shikigami/types"
provides:
  - "WebSocket handler at /ws/daemon with token-based daemon authentication"
  - "ConnectionRegistry for tracking live daemon connections in memory"
  - "vps_pool PostgreSQL table with status lifecycle (provisioning -> warming -> available -> assigned)"
  - "PoolManager with target-size replenishment, VPS claiming, and DigitalOcean fallback"
  - "ProvisionerClient HTTP client for hub-and-spoke provisioner calls"
  - "Pool API routes (status, replenish, claim) with internal auth"
  - "Operator alerting stub via configurable webhook URL"
affects: [01-03, 02-01, 03-01]

# Tech tracking
tech-stack:
  added: ["@fastify/websocket@11"]
  patterns: [token-based-ws-auth, connection-registry, pool-replenishment, hub-and-spoke-http-client, cloud-init-userData, operator-webhook-alerting]

key-files:
  created:
    - services/api/src/ws/handler.ts
    - services/api/src/ws/connections.ts
    - services/api/src/ws/protocol.ts
    - services/api/src/ws/alerting.ts
    - services/api/src/pool/manager.ts
    - services/api/src/pool/provisioner-client.ts
    - services/api/src/routes/pool.ts
    - services/api/drizzle/0001_add_vps_pool.sql
    - services/api/src/__tests__/ws-handler.test.ts
    - services/api/src/__tests__/pool-manager.test.ts
  modified:
    - services/api/src/db/schema.ts
    - services/api/src/env.ts
    - services/api/src/index.ts
    - services/api/package.json
    - bun.lock

key-decisions:
  - "Used DaemonSocket interface instead of importing ws types directly -- avoids ws devDependency for type-only usage"
  - "Pool routes use INTERNAL_AUTH_SECRET for service-to-service auth, separate from Clerk JWT scope"
  - "Disconnect timeout set to 60 seconds before marking VPS unhealthy and alerting operator"
  - "Cloud-init userData delivers daemon token as /etc/shikigami/daemon.env for VPS phone-home auth"

patterns-established:
  - "Token-based WebSocket auth: daemon sends register message with token, server validates against vps_pool.daemonToken"
  - "Connection registry pattern: in-memory Map tracking live WebSocket connections with metadata"
  - "Pool replenishment: fire-and-forget checkAndReplenish() triggered after claim or on API startup"
  - "Hub-and-spoke HTTP client: ProvisionerClient wraps provisioner tool API with Result pattern"
  - "Internal route auth: Bearer token hook outside Clerk scope for service-to-service calls"
  - "Webhook-based alerting stub: configurable ALERT_WEBHOOK_URL for operator notifications"

requirements-completed: [INFRA-01, INFRA-02, INFRA-05, SECR-01]

# Metrics
duration: 7min
completed: 2026-02-23
---

# Phase 1 Plan 2: WebSocket Handler, VPS Pool, and Pool Manager Summary

**WebSocket daemon handler with token auth, vps_pool PostgreSQL schema, pool manager with target-size replenishment, and provisioner HTTP client for hub-and-spoke fleet management**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-23T14:17:35Z
- **Completed:** 2026-02-23T14:24:38Z
- **Tasks:** 2
- **Files modified:** 15

## Accomplishments
- WebSocket endpoint at /ws/daemon with token-based authentication validating against vps_pool.daemonToken
- vps_pool PostgreSQL table with full lifecycle enum (provisioning, warming, available, assigned, unhealthy, deleting) and foreign key to users
- Pool manager maintaining configurable target pool size with automatic replenishment via provisioner HTTP client
- VPS claiming with oldest-first selection and DigitalOcean on-demand fallback
- Operator alerting via configurable webhook URL on disconnect timeout (60s)
- Connection registry for live daemon tracking with sendCommand support
- 22 new tests across WebSocket handler and pool manager

## Task Commits

Each task was committed atomically:

1. **Task 1: VPS pool database schema, WebSocket handler, connection registry, and operator alerting stub** - `9091060` (feat)
2. **Task 2: Pool manager service and provisioner HTTP client** - `cdce62d` (feat)

## Files Created/Modified
- `services/api/src/db/schema.ts` - Added vpsStatusEnum and vpsPool table alongside existing users table
- `services/api/src/ws/handler.ts` - Fastify WebSocket route at /ws/daemon with register, heartbeat, status, command_result handling
- `services/api/src/ws/connections.ts` - ConnectionRegistry class with DaemonSocket interface for tracking live connections
- `services/api/src/ws/protocol.ts` - parseDaemonMessage and serializeCentralMessage using Zod validation
- `services/api/src/ws/alerting.ts` - alertOperator webhook stub for disconnect notifications
- `services/api/src/pool/manager.ts` - PoolManager with checkAndReplenish, claimVps, getPoolStatus, removeUnhealthy
- `services/api/src/pool/provisioner-client.ts` - ProvisionerClient HTTP wrapper with Result pattern
- `services/api/src/routes/pool.ts` - Pool API routes (status, replenish, claim) with internal Bearer auth
- `services/api/drizzle/0001_add_vps_pool.sql` - Migration SQL for vps_pool table and vps_status enum
- `services/api/src/env.ts` - Added PROVISIONER_URL, PROVISIONER_AUTH_SECRET, POOL_* and ALERT_WEBHOOK_URL env vars
- `services/api/src/index.ts` - Wired wsRoutes, poolRoutes, PoolManager, ProvisionerClient, and startup replenishment
- `services/api/package.json` - Added @fastify/websocket dependency
- `services/api/src/__tests__/ws-handler.test.ts` - 15 tests for protocol parsing, connection registry, and alerting
- `services/api/src/__tests__/pool-manager.test.ts` - 7 tests for replenishment, claiming, and status

## Decisions Made
- Used a `DaemonSocket` interface instead of importing `ws` types directly -- avoids adding ws as a devDependency when @fastify/websocket already bundles it, and keeps the connection registry framework-agnostic
- Pool routes use `INTERNAL_AUTH_SECRET` Bearer token for service-to-service auth, registered outside the Clerk-protected scope
- Disconnect timeout is 60 seconds before marking VPS unhealthy and firing the operator alert webhook
- Cloud-init userData writes daemon token to `/etc/shikigami/daemon.env` on first boot, matching the phone-home daemon's expected env file location

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Resolved missing ws type declarations**
- **Found during:** Task 1 (ConnectionRegistry implementation)
- **Issue:** `import type { WebSocket } from 'ws'` failed because ws types aren't hoisted from @fastify/websocket's internal dependency
- **Fix:** Created a minimal `DaemonSocket` interface with `send`, `close`, and `on` methods instead of importing from ws directly
- **Files modified:** services/api/src/ws/connections.ts
- **Verification:** `bun run typecheck` passes cleanly
- **Committed in:** 9091060 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Minimal -- replaced concrete import with interface, which is actually better practice for testability.

## Issues Encountered

None beyond the auto-fixed deviation above.

## User Setup Required

None - no external service configuration required. All new env vars have sensible defaults or are optional for development.

## Next Phase Readiness
- WebSocket handler ready to accept connections from phone-home daemons built in Plan 01-01
- Pool manager ready to provision VPSes once golden snapshot is created (Plan 01-03)
- vps_pool migration SQL ready to apply when database is provisioned
- Pool routes ready for integration testing with provisioner tool

## Self-Check: PASSED

All 14 files verified present. Both commit hashes (9091060, cdce62d) confirmed in git log.

---
*Phase: 01-golden-snapshot-and-vps-pool*
*Completed: 2026-02-23*
