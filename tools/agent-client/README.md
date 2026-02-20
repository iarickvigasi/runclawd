# Agent-Client

OpenClaw Gateway abstraction layer with version pinning and two-layer health monitoring.

## Purpose

The agent-client is the sole interface between the Shikigami platform and OpenClaw Gateways running on user VPS instances. It serves two critical requirements:

- **INFRA-03:** All OpenClaw interactions go through an abstraction layer with version pinning
- **INFRA-04:** Platform monitors VPS health and OpenClaw Gateway status per user

No other service or tool should make direct HTTP calls to OpenClaw Gateways. The agent-client centralizes this communication, providing:

- Typed client abstraction over Gateway APIs
- Pinned OpenClaw Docker image version tracking
- Combined VPS + Gateway health monitoring
- Consistent error handling via Result pattern

## Architecture Decisions

### Why an abstraction layer?

OpenClaw's API surface (Chat Completions, Tools Invoke, health) could change between releases. By routing all Gateway communication through agent-client, we decouple the platform from Gateway API specifics. If OpenClaw changes an endpoint, we update one service -- not every caller.

### Why version pinning?

OpenClaw evolves rapidly. Using `:latest` in production risks breaking changes without warning. The `OPENCLAW_IMAGE_TAG` environment variable (e.g., `v2026.2.14`) ensures reproducible deployments. The service rejects `latest` at startup and exposes the pinned version in health responses for observability.

### Why two-layer health?

A user's VPS can be running while the OpenClaw Gateway on it is down (crashed process, resource exhaustion, misconfiguration). Conversely, a VPS could be unreachable entirely (network issue, provider outage). Two-layer health distinguishes these failure modes, enabling targeted remediation.

### Why stateless?

Agent-client has no database and stores no user configuration. The calling API service looks up each user's `gatewayUrl` and `authToken` and provides them per request. This keeps agent-client simple, horizontally scalable, and free of state management concerns.

## API Reference

### POST /chat

Send messages to a user's OpenClaw agent via the Gateway Chat Completions API.

**Request:**
```json
{
  "gatewayUrl": "http://10.0.0.1:18789",
  "authToken": "user-gateway-token",
  "messages": [
    { "role": "user", "content": "Hello, what can you help me with?" }
  ]
}
```

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "id": "chatcmpl-abc123",
    "choices": [
      {
        "message": {
          "role": "assistant",
          "content": "I can help you with many things..."
        }
      }
    ],
    "model": "openclaw",
    "usage": {
      "prompt_tokens": 12,
      "completion_tokens": 25,
      "total_tokens": 37
    }
  }
}
```

**Errors:** 400 (invalid request), 502 (gateway unreachable/error)

### POST /tools/invoke

Invoke a tool on a user's OpenClaw agent via the Gateway Tools Invoke API.

**Request:**
```json
{
  "gatewayUrl": "http://10.0.0.1:18789",
  "authToken": "user-gateway-token",
  "toolName": "web_search",
  "parameters": { "query": "weather in Tokyo" }
}
```

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "toolName": "web_search",
    "result": { "results": ["..."] }
  }
}
```

**Errors:** 400 (invalid request), 502 (gateway unreachable/error)

### GET /agents/:userId/health

Check combined health of a user's VPS and OpenClaw Gateway. Runs both checks in parallel.

**Query Parameters:**
- `gatewayUrl` (required) -- URL of the user's OpenClaw Gateway
- `authToken` (required) -- Auth token for the user's Gateway
- `ipv4` (required) -- IPv4 address of the user's VPS

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "vps": {
      "status": "running",
      "ipv4": "10.0.0.1",
      "reachable": true
    },
    "gateway": {
      "reachable": true,
      "gatewayVersion": "v2026.2.14",
      "uptime": 86400
    }
  }
}
```

### GET /health

Agent-client's own service health check. No authentication required.

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "service": "agent-client",
    "version": "1.0.0",
    "openclawImageTag": "v2026.2.14",
    "uptime": 3600.5,
    "timestamp": "2026-02-20T12:00:00.000Z"
  }
}
```

## Error Catalog

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `INVALID_REQUEST` | 400 | Missing required fields or empty messages array |
| `AUTH_FAILED` | 401 | Invalid or missing internal auth token |
| `GATEWAY_ERROR` | 502 | OpenClaw Gateway returned a non-2xx HTTP status |
| `GATEWAY_UNREACHABLE` | 502 | Could not connect to the OpenClaw Gateway |
| `TIMEOUT` | 502 | Request to Gateway exceeded timeout |
| `VPS_UNREACHABLE` | 502 | Could not reach the user's VPS at the given IP |
| `VPS_HEALTH_CHECK_FAILED` | 502 | VPS health check returned an error |
| `GATEWAY_HEALTH_CHECK_FAILED` | 502 | Gateway health check returned an error |
| `COMBINED_HEALTH_CHECK_FAILED` | 502 | Combined health check failed unexpectedly |

## Examples

### Send a chat message

```bash
curl -X POST http://localhost:4003/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-internal-secret" \
  -d '{
    "gatewayUrl": "http://10.0.0.1:18789",
    "authToken": "user-gateway-token",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

### Invoke a tool

```bash
curl -X POST http://localhost:4003/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-internal-secret" \
  -d '{
    "gatewayUrl": "http://10.0.0.1:18789",
    "authToken": "user-gateway-token",
    "toolName": "file_read",
    "parameters": {"path": "/home/user/notes.md"}
  }'
```

### Check user agent health

```bash
curl "http://localhost:4003/agents/user-123/health?gatewayUrl=http://10.0.0.1:18789&authToken=user-token&ipv4=10.0.0.1" \
  -H "Authorization: Bearer your-internal-secret"
```

### Check service health

```bash
curl http://localhost:4003/health
```

## Operational Notes

### Required Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OPENCLAW_IMAGE_TAG` | Yes | -- | Pinned OpenClaw Docker image version (e.g., `v2026.2.14`). Must not be `latest`. |
| `INTERNAL_AUTH_SECRET` | Yes | -- | Shared secret for internal service-to-service bearer auth |
| `PORT` | No | 4003 | HTTP server port |
| `HEALTH_TIMEOUT_MS` | No | 10000 | Timeout in ms for health probe requests |
| `LOG_LEVEL` | No | info | Pino log level (trace, debug, info, warn, error, fatal) |

### Running Locally

```bash
# Set required env vars
export OPENCLAW_IMAGE_TAG=v2026.2.14
export INTERNAL_AUTH_SECRET=dev-secret

# Run with hot-reload
bun run dev
```

### Running in Docker

```bash
docker build -f tools/agent-client/Dockerfile -t shikigami-agent-client .

docker run -p 4003:4003 \
  -e OPENCLAW_IMAGE_TAG=v2026.2.14 \
  -e INTERNAL_AUTH_SECRET=your-secret \
  shikigami-agent-client
```

### Health Check

The `/health` endpoint returns the pinned OpenClaw version in its response. Use this to verify which OpenClaw version the agent-client is configured to track:

```bash
curl -s http://localhost:4003/health | jq '.data.openclawImageTag'
# "v2026.2.14"
```

### Running Tests

```bash
# From monorepo root
bun run test tools/agent-client

# From agent-client directory
bun run test
```

Tests mock `global.fetch` and never make real HTTP calls to OpenClaw Gateways or VPS instances.
