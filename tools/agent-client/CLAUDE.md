# Agent-Client - Agent Guardrails

## Tool Boundary

Agent-client is the ONLY way platform code talks to OpenClaw Gateways. No other tool or service should make direct Gateway HTTP calls. The API service calls agent-client, which calls the Gateway. This is non-negotiable.

## Version Pinning

- `OPENCLAW_IMAGE_TAG` must always be a specific version tag (e.g., `v2026.2.14`)
- NEVER use `latest` -- startup rejects it with a validation error
- The pinned version is exposed in the `/health` response for observability
- Version changes require a deliberate env var update and redeployment

## Error Handling

- All public functions return `Result<T>` from `@shikigami/types`
- Never throw exceptions for expected errors
- Use `ok(data)` and `err(code, message)` helpers
- HTTP errors from Gateway map to err Results with codes like `GATEWAY_ERROR`, `GATEWAY_UNREACHABLE`, `TIMEOUT`

## Stateless About Users

- Agent-client does NOT store user configurations
- Caller (API service) provides `gatewayUrl` and `authToken` per request
- No database, no user table, no session state
- Each request is independent

## GatewayClient Interface

- All OpenClaw interactions go through the `GatewayClient` interface in `src/openclaw/interface.ts`
- Never use raw `fetch` to Gateway URLs in route handlers
- Route handlers delegate to `OpenClawClient` methods
- The interface defines: `sendMessage`, `invokeTool`, `checkHealth`

## Health Checks

- Two-layer: VPS reachability (TCP probe) + Gateway health (HTTP probe)
- Always run in parallel via `Promise.all` in `checkCombinedHealth`
- Health timeout is configurable via `HEALTH_TIMEOUT_MS` env var
- Connection refused on VPS means VPS is up but port not listening (still reachable)

## What NOT to Change

- `GatewayClient` interface shape -- the API service depends on it
- `ChatMessage` type definition -- used across the platform
- Health response format (`GatewayHealth`, `VpsHealth`) -- API service parses these
- The `{ ok, data?, error? }` response envelope -- platform standard

## Hub-and-Spoke

- Agent-client is called BY the API service
- Agent-client never calls other tools (provisioner, vault)
- Agent-client only talks outward to OpenClaw Gateways on user VPS instances

## Testing

- Mock `global.fetch` with `vi.fn()` -- never call real OpenClaw Gateways or VPS IPs in tests
- Test files live in `src/__tests__/`
- Verify both success and error paths for all client methods
- Test that auth headers are correctly forwarded

## Key Environment Variables

- `OPENCLAW_IMAGE_TAG` -- required, pinned Docker image version
- `INTERNAL_AUTH_SECRET` -- required, shared secret for bearer auth
- `HEALTH_TIMEOUT_MS` -- health probe timeout (default 10000ms)
- `PORT` -- service port (default 4003)
- `LOG_LEVEL` -- pino log level (default 'info')
