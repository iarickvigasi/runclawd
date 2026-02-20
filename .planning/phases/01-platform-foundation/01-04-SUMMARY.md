---
phase: 01-platform-foundation
plan: 04
subsystem: infra
tags: [hono, openclaw, health-check, openapi, docker, result-pattern, pino]

# Dependency graph
requires:
  - phase: 01-platform-foundation
    provides: "@shikigami/types Result<T> pattern, @shikigami/config typed env reader, monorepo workspace"
provides:
  - GatewayClient interface defining all OpenClaw Gateway interactions
  - OpenClawClient HTTP client for Chat Completions and Tools Invoke APIs
  - Two-layer health monitoring (VPS reachability + Gateway health)
  - Version pinning via OPENCLAW_IMAGE_TAG env var (rejects 'latest')
  - OpenAPI 3.1.0 spec for agent-client endpoints
  - Hono HTTP server with bearer auth, chat routes, health routes
  - Agent-client CLAUDE.md guardrails and comprehensive README
affects: [services-api, 02-user-management, all-future-phases-needing-agent-communication]

# Tech tracking
tech-stack:
  added: [hono, "@hono/zod-openapi", pino, openapi-fetch, "hono/bearer-auth"]
  patterns: [GatewayClient interface abstraction, version-pinned OpenClaw images, two-layer health check, stateless per-request user config, bearer auth middleware]

key-files:
  created:
    - tools/agent-client/package.json
    - tools/agent-client/tsconfig.json
    - tools/agent-client/Dockerfile
    - tools/agent-client/openapi.yaml
    - tools/agent-client/src/index.ts
    - tools/agent-client/src/env.ts
    - tools/agent-client/src/openclaw/interface.ts
    - tools/agent-client/src/openclaw/client.ts
    - tools/agent-client/src/openclaw/health.ts
    - tools/agent-client/src/routes/chat.ts
    - tools/agent-client/src/routes/health.ts
    - tools/agent-client/src/__tests__/client.test.ts
    - tools/agent-client/src/__tests__/health.test.ts
    - tools/agent-client/CLAUDE.md
    - tools/agent-client/README.md
  modified: []

key-decisions:
  - "Removed rootDir from tsconfig to support cross-package path alias resolution (same pattern as 01-01)"
  - "Health probe strategy: try /health endpoint first, fallback to minimal chat completions request as reachability probe"
  - "Connection refused on VPS treated as reachable (network works, port not listening)"
  - "Health route mounted before auth middleware so /health is publicly accessible for load balancers"

patterns-established:
  - "GatewayClient interface: all OpenClaw interactions through typed interface, never direct fetch in route handlers"
  - "Two-layer health: VPS reachability + Gateway health run in parallel via Promise.all"
  - "Stateless per-request config: caller provides gatewayUrl and authToken, no user state stored"
  - "Version pinning: OPENCLAW_IMAGE_TAG validated at startup, rejected if 'latest', exposed in /health response"
  - "Bearer auth middleware: shared secret protects all routes except /health"

requirements-completed: [INFRA-03, INFRA-04]

# Metrics
duration: 8min
completed: 2026-02-20
---

# Phase 1 Plan 4: Agent-Client Summary

**OpenClaw Gateway abstraction layer with GatewayClient interface, version-pinned Docker image tracking, and two-layer VPS+Gateway health monitoring via Hono HTTP microservice**

## Performance

- **Duration:** 8 min
- **Started:** 2026-02-20T18:21:17Z
- **Completed:** 2026-02-20T18:29:18Z
- **Tasks:** 3
- **Files modified:** 15

## Accomplishments
- GatewayClient interface with sendMessage, invokeTool, checkHealth methods -- all returning Result<T>
- OpenClawClient HTTP implementation targeting /v1/chat/completions and /tools/invoke with proper auth headers
- Two-layer health checking: VPS reachability (TCP probe) + Gateway health (HTTP probe with /health fallback)
- Hono server with bearer auth, OpenAPI 3.1.0 spec, and Dockerfile for containerized deployment
- 18 tests passing with mocked fetch, covering success paths, error handling, and auth header forwarding
- Comprehensive CLAUDE.md (68 lines) and README (262 lines) documenting boundaries, API reference, error catalog, and operational notes

## Task Commits

Each task was committed atomically:

1. **Task 1: Create agent-client package with OpenClaw abstraction layer and health checking** - `34ce58e` (feat)
2. **Task 2: Create agent-client Hono server with routes, OpenAPI spec, and Dockerfile** - `6b2a048` (feat)
3. **Task 3: Create agent-client tool documentation -- CLAUDE.md and README** - `c198bac` (feat)

## Files Created/Modified
- `tools/agent-client/package.json` - Package config with workspace dependencies
- `tools/agent-client/tsconfig.json` - TypeScript config extending root (no rootDir for cross-package imports)
- `tools/agent-client/Dockerfile` - Container build from oven/bun:1.3.9
- `tools/agent-client/openapi.yaml` - OpenAPI 3.1.0 spec for all 4 endpoints
- `tools/agent-client/src/index.ts` - Hono server with auth middleware, graceful shutdown
- `tools/agent-client/src/env.ts` - Zod-validated env config (PORT, OPENCLAW_IMAGE_TAG, HEALTH_TIMEOUT_MS, LOG_LEVEL, INTERNAL_AUTH_SECRET)
- `tools/agent-client/src/openclaw/interface.ts` - GatewayClient interface, ChatMessage, GatewayHealth, VpsHealth types
- `tools/agent-client/src/openclaw/client.ts` - OpenClawClient implementing GatewayClient with HTTP calls
- `tools/agent-client/src/openclaw/health.ts` - checkGatewayHealth, checkVpsHealth, checkCombinedHealth functions
- `tools/agent-client/src/routes/chat.ts` - POST /chat, POST /tools/invoke, GET /agents/:userId/health
- `tools/agent-client/src/routes/health.ts` - GET /health with openclawImageTag in response
- `tools/agent-client/src/__tests__/client.test.ts` - 11 tests for OpenClawClient methods
- `tools/agent-client/src/__tests__/health.test.ts` - 7 tests for health check functions
- `tools/agent-client/CLAUDE.md` - Agent guardrails (68 lines)
- `tools/agent-client/README.md` - Full documentation (262 lines)

## Decisions Made
- **Removed rootDir from tsconfig:** Cross-package imports via path aliases require source files outside the package's rootDir. Same pattern established in 01-01.
- **Health probe fallback strategy:** Try /health endpoint first (per Research Open Question 1), fallback to minimal chat completions request. This handles both documented and undocumented health endpoints.
- **Connection refused = reachable:** When VPS probe gets ECONNREFUSED, the VPS is network-reachable but has no HTTP server on port 80. Reported as `status: running, reachable: true`.
- **Health route before auth middleware:** The /health endpoint is mounted before bearer auth so load balancers and orchestrators can probe without credentials.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed rootDir from tsconfig.json**
- **Found during:** Task 1 (TypeScript type check)
- **Issue:** rootDir: "src" caused TS6059 errors for @shikigami/types and @shikigami/config imports resolved via path aliases outside the package root
- **Fix:** Removed rootDir from tools/agent-client/tsconfig.json
- **Files modified:** tools/agent-client/tsconfig.json
- **Verification:** `bunx tsc --noEmit -p tools/agent-client/tsconfig.json` passes cleanly
- **Committed in:** `34ce58e` (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Standard tsconfig adjustment for cross-package path aliases, same pattern as prior plans. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviation above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Agent-client is complete and ready to be called by the API service
- GatewayClient interface is the contract for all OpenClaw interactions
- Health monitoring covers both VPS and Gateway layers
- All 4 plans in Phase 1 (Platform Foundation) are now complete
- Ready to proceed to Phase 2 (User Management)

## Self-Check: PASSED

- All 15 created files verified present on disk
- All 3 commits verified in git log (34ce58e, 6b2a048, c198bac)
- 18/18 tests passing, typecheck clean, lint clean

---
*Phase: 01-platform-foundation*
*Completed: 2026-02-20*
