# @shikigami/provisioner

Stateless VPS lifecycle management across cloud providers.

## Purpose

The provisioner is a Hono HTTP microservice that manages virtual private server (VPS) lifecycle operations -- create, delete, rebuild, snapshot, and list -- across multiple cloud providers through a provider abstraction interface.

It serves as the compute building block for Shikigami: when a new user signs up, the API service calls the provisioner to spin up a Hetzner VPS with OpenClaw pre-installed.

## Architecture Decisions

### Multi-provider from Day One

The provisioner implements both Hetzner (primary) and DigitalOcean (secondary) providers behind a shared `CloudProvider` interface. This validates that the abstraction works and prevents Hetzner-specific assumptions from leaking into the platform.

Switching providers is a configuration change (`DEFAULT_PROVIDER` env var), not a code change.

### Stateless Design

The provisioner holds no local state and has no database. It queries the cloud provider API for current server status on every request. This means:

- No state synchronization issues
- No stale data
- Safe to restart or scale horizontally
- Provider API is the single source of truth

### Fire-and-Callback Async Model

Server creation and deletion are asynchronous operations. The provisioner returns a `ProvisionJob` with a `jobId` immediately (HTTP 202). Callers poll `GET /jobs/:jobId` to track progress.

### Fixed Server Spec (v1)

All servers are created with the same spec:
- **Hetzner**: `cx22` (2 vCPU, 4GB RAM)
- **DigitalOcean**: `s-2vcpu-4gb`

This simplifies v1. Server sizing will be parameterized in a future version.

## API Reference

All endpoints except `/health` require `Authorization: Bearer <AUTH_SECRET>` header.

All responses use the envelope format:
```json
{ "ok": true, "data": { ... } }
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }
```

### POST /servers

Create a new server. Returns 202 with a provisioning job.

**Request:**
```json
{
  "name": "shikigami-user-abc123",
  "region": "fsn1",
  "sshKeyIds": ["12345"],
  "labels": { "managed_by": "shikigami", "user_id": "abc123" },
  "userData": "#!/bin/bash\necho 'Hello from cloud-init'",
  "snapshotId": "67890"
}
```

**Response (202):**
```json
{
  "ok": true,
  "data": {
    "jobId": "100",
    "serverId": "42",
    "status": "running"
  }
}
```

### GET /servers

List servers with optional label filtering.

**Query parameters:**
- `label` -- Comma-separated `key=value` pairs (e.g., `managed_by=shikigami,user_id=abc123`)

**Response (200):**
```json
{
  "ok": true,
  "data": [
    {
      "id": "42",
      "name": "shikigami-user-abc123",
      "status": "running",
      "ipv4": "1.2.3.4",
      "ipv6": "2001:db8::1",
      "region": "fsn1",
      "createdAt": "2026-01-01T00:00:00+00:00"
    }
  ]
}
```

### GET /servers/:serverId

Get current information about a specific server.

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "id": "42",
    "name": "shikigami-user-abc123",
    "status": "running",
    "ipv4": "1.2.3.4",
    "ipv6": "2001:db8::1",
    "region": "fsn1",
    "createdAt": "2026-01-01T00:00:00+00:00"
  }
}
```

### DELETE /servers/:serverId

Delete a server. Returns 202 with a deletion job.

**Response (202):**
```json
{
  "ok": true,
  "data": {
    "jobId": "200",
    "serverId": "42",
    "status": "running"
  }
}
```

### POST /servers/:serverId/rebuild

Rebuild a server from a snapshot image.

**Request:**
```json
{
  "snapshotId": "67890"
}
```

**Response (202):**
```json
{
  "ok": true,
  "data": {
    "jobId": "300",
    "serverId": "42",
    "status": "running"
  }
}
```

### GET /jobs/:jobId

Get the status of an async provisioning job.

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "jobId": "100",
    "serverId": "42",
    "status": "success"
  }
}
```

Job status values: `running`, `success`, `error`

### POST /servers/:serverId/snapshots

Create a snapshot of a server.

**Request:**
```json
{
  "description": "Pre-deploy snapshot 2026-01-15"
}
```

**Response (202):**
```json
{
  "ok": true,
  "data": {
    "id": "500",
    "description": "Pre-deploy snapshot 2026-01-15",
    "createdAt": "2026-01-15T12:00:00Z",
    "imageSize": 10.5
  }
}
```

### DELETE /snapshots/:snapshotId

Delete a snapshot by ID.

**Response (200):**
```json
{
  "ok": true
}
```

### GET /health

Health check endpoint. No authentication required.

**Response (200):**
```json
{
  "ok": true,
  "data": {
    "service": "provisioner",
    "version": "1.0.0",
    "uptime": 3600.5,
    "timestamp": "2026-01-15T12:00:00.000Z"
  }
}
```

## Error Catalog

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `AUTH_FAILED` | 401 | Missing, malformed, or invalid Bearer token |
| `INVALID_REQUEST` | 400 | Request body is not valid JSON |
| `INVALID_SPEC` | 400 | Missing or invalid required fields in request body |
| `PROVIDER_ERROR` | 500 | Cloud provider API returned an error (message includes details) |
| `PROVIDER_UNREACHABLE` | 500 | Failed to connect to cloud provider API |
| `SERVER_NOT_FOUND` | 404 | Requested server ID does not exist |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

## Examples

### Create a server

```bash
curl -X POST http://localhost:4001/servers \
  -H "Authorization: Bearer your-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "shikigami-user-abc123",
    "region": "fsn1",
    "sshKeyIds": ["12345"],
    "labels": { "managed_by": "shikigami", "user_id": "abc123" }
  }'
```

### Check job status

```bash
curl http://localhost:4001/jobs/100 \
  -H "Authorization: Bearer your-secret"
```

### List servers by label

```bash
curl "http://localhost:4001/servers?label=managed_by=shikigami" \
  -H "Authorization: Bearer your-secret"
```

### Health check

```bash
curl http://localhost:4001/health
```

## Operational Notes

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `4001` | HTTP server port |
| `HETZNER_API_TOKEN` | Yes | -- | Hetzner Cloud API token (Read & Write) |
| `DIGITALOCEAN_API_TOKEN` | No | -- | Required only when `DEFAULT_PROVIDER=digitalocean` |
| `DEFAULT_PROVIDER` | No | `hetzner` | Cloud provider: `hetzner` or `digitalocean` |
| `LOG_LEVEL` | No | `info` | Log level: `fatal`, `error`, `warn`, `info`, `debug`, `trace` |
| `AUTH_SECRET` | Yes | -- | Shared secret for internal Bearer token auth |

### Running Locally

```bash
# Set required env vars
export HETZNER_API_TOKEN="your-hetzner-token"
export AUTH_SECRET="dev-secret"

# Start in watch mode
bun run dev

# Or run directly
bun run src/index.ts
```

### Running in Docker

```bash
# Build from monorepo root
docker build -f tools/provisioner/Dockerfile -t shikigami-provisioner .

# Run
docker run -p 4001:4001 \
  -e HETZNER_API_TOKEN=your-token \
  -e AUTH_SECRET=your-secret \
  shikigami-provisioner
```

### Running Tests

```bash
# From monorepo root
bun run test tools/provisioner

# From provisioner directory
bun run test
```

### Server Status Values

| Status | Description |
|--------|-------------|
| `initializing` | Server is being created or booting |
| `running` | Server is online and operational |
| `stopping` | Server is shutting down |
| `off` | Server is powered off |
| `deleting` | Server is being destroyed |
| `rebuilding` | Server is being rebuilt from a snapshot |
| `unknown` | Status could not be mapped from provider |
