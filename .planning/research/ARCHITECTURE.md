# Architecture Research

**Domain:** Go cloud provisioner service integrated into TypeScript monorepo
**Researched:** 2026-02-26
**Confidence:** HIGH — based on official hcloud-go docs, inlets/cloud-provision interface design, Go project structure guides, and direct codebase analysis

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (User)                            │
│  Next.js Dashboard — instance management, "Open Dashboard" btn   │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTPS
┌───────────────────────────────▼─────────────────────────────────┐
│                   Fastify API  (TypeScript)                       │
│                                                                   │
│  Auth (Clerk) · Billing (Stripe) · Instance CRUD · SSE stream    │
│  BullMQ provision job → calls Go service                         │
│  PostgreSQL (Drizzle) · Redis (progress cache + pubsub)          │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTP  (internal network)
                                │ POST /instances
                                │ GET  /instances/:id/status
                                │ DELETE /instances/:id
┌───────────────────────────────▼─────────────────────────────────┐
│               Go Provisioner Service  (new)                       │
│                                                                   │
│  ┌─────────────────────┐   ┌───────────────────────────────────┐ │
│  │  HTTP API (chi)     │   │  Provider Interface               │ │
│  │  /instances POST    │   │  type Provider interface {        │ │
│  │  /instances/:id GET │   │    Provision(ctx, opts) (Result)  │ │
│  │  /instances/:id DEL │   │    Status(ctx, id) (Status)       │ │
│  │  /health GET        │   │    Delete(ctx, id) error          │ │
│  └──────────┬──────────┘   │    PowerOn/Off/Reboot(ctx, id)    │ │
│             │              │  }                                │ │
│  ┌──────────▼──────────┐   └───────────────┬───────────────────┘ │
│  │  Provisioner Core   │                   │ implements           │
│  │  (async goroutine)  │   ┌───────────────▼───────────────────┐ │
│  │  1. Create VM       │   │  HetznerProvider                  │ │
│  │  2. Wait SSH ready  │   │  (hcloud-go v2 SDK)               │ │
│  │  3. cloud-init wait │   └───────────────────────────────────┘ │
│  │  4. Install OpenClaw│                                          │
│  │  5. Configure token │   (future: DOProvider, VultrProvider)   │
│  │  6. Report done     │                                          │
│  └─────────────────────┘                                          │
└───────────────────────────────┬─────────────────────────────────┘
                                │ SSH (port 22)
┌───────────────────────────────▼─────────────────────────────────┐
│              Customer VPS  (Hetzner)                              │
│  Ubuntu 24.04 — cloud-init installs base packages                │
│  OpenClaw gateway — port 18789                                   │
│  Token auth: http://IP:18789/#token=TOKEN                        │
└─────────────────────────────────────────────────────────────────┘
```

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| Next.js Dashboard | UI — instance lifecycle, "Open Dashboard" button | Fastify API (REST + SSE) |
| Fastify API | Auth, billing, instance CRUD, SSE stream, orchestration | PostgreSQL, Redis, Go Provisioner, Clerk, Stripe, Resend |
| BullMQ Worker (in Fastify) | Enqueue and poll provision jobs asynchronously | Go Provisioner (HTTP), Redis (progress pubsub) |
| Go Provisioner Service | VM lifecycle: create/configure/delete Hetzner VMs | Hetzner Cloud API, Customer VPS (SSH) |
| HetznerProvider (Go) | Implements Provider interface using hcloud-go SDK | Hetzner Cloud REST API |
| PostgreSQL | Persistent state: users, instances, subscriptions, activity | Fastify API (read/write) |
| Redis | Transient state: provision progress hash + pubsub events | Fastify BullMQ workers, SSE routes |
| Customer VPS | Runs OpenClaw gateway with token auth | Users (direct browser HTTP on port 18789) |

**Key boundary rule:** The Go service owns the cloud API and SSH operations. Fastify owns the database and user-facing API. They communicate over HTTP. Neither reaches into the other's data store.

## Recommended Project Structure

```
apps/
├── provisioner/               # New: Go service
│   ├── cmd/
│   │   └── provisioner/
│   │       └── main.go        # Entry: load config, wire deps, start HTTP server
│   ├── internal/
│   │   ├── api/
│   │   │   ├── handler.go     # HTTP handlers (chi router)
│   │   │   ├── middleware.go  # Auth middleware (shared secret), logging
│   │   │   └── server.go      # Server wiring, graceful shutdown
│   │   ├── provisioner/
│   │   │   ├── provisioner.go # Core orchestration: create VM → SSH → install
│   │   │   ├── progress.go    # Job state machine: pending/running/done/error
│   │   │   └── store.go       # In-memory job store (map + sync.RWMutex)
│   │   └── provider/
│   │       ├── provider.go    # Provider interface definition
│   │       └── hetzner/
│   │           └── hetzner.go # HetznerProvider: wraps hcloud-go SDK
│   ├── go.mod
│   └── go.sum
│
├── api/                       # Existing: Fastify service (TypeScript)
│   └── src/
│       ├── services/
│       │   ├── hetzner.service.ts  # REMOVE: VM lifecycle moves to Go
│       │   └── provisioner.service.ts  # NEW: HTTP client for Go service
│       └── jobs/
│           └── provision.job.ts  # REPLACE: calls provisioner.service.ts
│
└── web/                       # Existing: Next.js frontend
    └── src/
        └── components/features/
            └── instance/      # UPDATE: remove terminal, add "Open Dashboard" button
```

### Structure Rationale

- **`cmd/provisioner/`:** Minimal entry point — wires config, dependencies, starts server. Follows Go's standard `cmd/` convention for executables.
- **`internal/`:** Compiler-enforced: this code cannot be imported by the Fastify monorepo, keeping the boundary clean.
- **`internal/api/`:** HTTP concerns only — request parsing, auth middleware, response marshalling. No business logic.
- **`internal/provisioner/`:** Core orchestration logic. Async provisioning runs in a goroutine. Job state stored in memory with sync.RWMutex (no DB dependency in Go service).
- **`internal/provider/`:** Interface + implementations. One file per cloud provider. The interface defines what Provision/Delete/Status/PowerOps look like; HetznerProvider wraps hcloud-go.

## Architectural Patterns

### Pattern 1: Provider Interface for Multi-Cloud

**What:** Define a Go interface that all cloud providers implement. Fastify calls Go generically; Go dispatches to the right provider.

**When to use:** Always — even when Hetzner is the only provider. The interface costs nothing to add now and prevents a rewrite later.

**Trade-offs:** Slight abstraction overhead; payoff is clean multi-cloud path. Do NOT use generics here — interfaces are the right Go idiom for this.

**Example:**
```go
// internal/provider/provider.go

package provider

import "context"

type ProvisionRequest struct {
    InstanceID  string
    Plan        string   // "starter" | "pro" | "enterprise"
    SSHPublicKey string
    UserData    string   // cloud-init script
}

type ProvisionResult struct {
    ProviderServerID string
    ProviderVolumeID string
    PublicIP         string
}

type StatusResult struct {
    ProviderServerID string
    State            string // "running" | "off" | "initializing"
    PublicIP         string
}

// Provider is the interface all cloud providers implement.
// Hetzner is the only implementation now; DO/Vultr come later.
type Provider interface {
    Provision(ctx context.Context, req ProvisionRequest) (*ProvisionResult, error)
    Status(ctx context.Context, providerServerID string) (*StatusResult, error)
    Delete(ctx context.Context, providerServerID string, providerVolumeID string) error
    PowerOn(ctx context.Context, providerServerID string) error
    PowerOff(ctx context.Context, providerServerID string) error
    Reboot(ctx context.Context, providerServerID string) error
}
```

### Pattern 2: Async Job with In-Memory State + HTTP Polling

**What:** POST /instances returns 202 Accepted immediately. Go launches a goroutine to do the actual work. Fastify polls GET /instances/:id/status until done.

**When to use:** Any operation that takes >5 seconds (VM creation takes 2-5 minutes). Keeps HTTP response times fast.

**Trade-offs:** Job state is lost on Go service restart. Acceptable because Fastify owns the authoritative instance record in PostgreSQL; Go's in-memory state is only needed during active provisioning. If Go restarts mid-provision, BullMQ in Fastify will retry the job.

**Example:**
```go
// internal/provisioner/store.go

package provisioner

import "sync"

type JobStatus string

const (
    JobPending  JobStatus = "pending"
    JobRunning  JobStatus = "running"
    JobDone     JobStatus = "done"
    JobError    JobStatus = "error"
)

type Job struct {
    InstanceID string
    Status     JobStatus
    Step       string
    Percent    int
    Message    string
    PublicIP   string
    ServerID   string
    VolumeID   string
    Error      string
    UpdatedAt  time.Time
}

type Store struct {
    mu   sync.RWMutex
    jobs map[string]*Job
}

func (s *Store) Get(instanceID string) (*Job, bool) {
    s.mu.RLock()
    defer s.mu.RUnlock()
    j, ok := s.jobs[instanceID]
    return j, ok
}

func (s *Store) Set(job *Job) {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.jobs[job.InstanceID] = job
}
```

### Pattern 3: HTTP API Contract (Fastify → Go)

**What:** A small, explicit REST contract. Four operations: provision, status, delete, power ops. All requests authenticated via shared secret in Authorization header.

**When to use:** This contract is the integration boundary. Both sides should be designed against it from the start.

**Trade-offs:** Simple polling is easier to debug than callbacks/webhooks. The Fastify BullMQ job polls every 5s until done or error.

**Contract:**

```
Authentication: Authorization: Bearer <PROVISIONER_SHARED_SECRET>

POST /instances
Body: {
  "instance_id": "uuid",
  "plan": "starter|pro|enterprise",
  "ssh_public_key": "ssh-ed25519 ...",
  "user_data": "#!/bin/bash\n..."
}
Response 202: {
  "job_id": "uuid",
  "instance_id": "uuid",
  "status": "pending"
}

GET /instances/:instance_id/status
Response 200: {
  "instance_id": "uuid",
  "status": "pending|running|done|error",
  "step": "creating_server|waiting_ssh|configuring|complete",
  "percent": 65,
  "message": "Installing OpenClaw...",
  "server_id": "12345",         // Hetzner server ID (set once created)
  "volume_id": "67890",         // Hetzner volume ID (set once attached)
  "public_ip": "1.2.3.4",       // VPS IP (set once server boots)
  "error": "",
  "updated_at": "2026-02-26T10:00:00Z"
}

DELETE /instances/:instance_id
Response 202: { "status": "deprovisioning" }

POST /instances/:instance_id/poweron
POST /instances/:instance_id/poweroff
POST /instances/:instance_id/reboot
Response 202: { "status": "accepted" }

GET /health
Response 200: { "status": "ok" }
```

### Pattern 4: SSH-Based OpenClaw Configuration

**What:** Go service SSHes into the VPS after cloud-init completes and runs installation commands over SSH sessions using `golang.org/x/crypto/ssh`.

**When to use:** Required because OpenClaw configuration (token generation, service setup) needs per-instance data that can't be fully encoded in cloud-init user-data.

**Trade-offs:** SSH config is sequential and slower than baking everything into an AMI. Acceptable for this scale. Do not use `goph` wrapper library — `golang.org/x/crypto/ssh` directly is simpler and has no hidden behaviors.

**Steps in sequence:**
```go
// internal/provisioner/provisioner.go

func (p *Provisioner) configure(ctx context.Context, serverIP, privateKey string, token string) error {
    // 1. Dial SSH
    sshClient, err := dialSSH(ctx, serverIP, privateKey)

    // 2. Wait for cloud-init to complete
    err = runSSH(sshClient, "cloud-init status --wait")

    // 3. Install OpenClaw (download binary, make executable)
    err = runSSH(sshClient, "curl -Lo /usr/local/bin/openclaw https://dl.openclaw.ai/latest/openclaw-linux-amd64 && chmod +x /usr/local/bin/openclaw")

    // 4. Write config with token
    cfg := fmt.Sprintf("[gateway]\ntoken = %s\nport = 18789\n", token)
    err = uploadFile(sshClient, "/etc/openclaw/config.toml", cfg)

    // 5. Install and start systemd service
    err = runSSH(sshClient, "systemctl daemon-reload && systemctl enable --now openclaw")

    return nil
}
```

## Data Flow

### Provision Request Flow

```
User clicks "Create Instance"
    ↓
Next.js Dashboard → POST /api/instances (Fastify)
    ↓
Fastify: creates DB record (status=pending), enqueues BullMQ job → returns 201
    ↓
Next.js Dashboard: opens SSE stream to /api/instances/:id/provision-stream
    ↓
BullMQ Worker (Fastify): dequeues job
    ↓ generates SSH key pair, stores encrypted private key in PostgreSQL
    ↓
BullMQ Worker → POST /instances (Go Provisioner, HTTP)
    ↓
Go Provisioner: starts goroutine, returns 202
    ↓
BullMQ Worker: polls GET /instances/:id/status every 5s
    ↓ each poll: reads step/percent/message → writes to Redis hash + publishes to Redis channel
    ↓
SSE endpoint (Fastify): subscribes to Redis channel, pushes events to browser
    ↓
Next.js Dashboard: receives SSE events, updates progress UI in real-time

[In Go Provisioner goroutine - 2-5 minutes total]:
  1. hcloud-go: CreateServer + CreateVolume (10-25% progress)
  2. Poll SSH port open (25-55% progress, up to 5 min)
  3. cloud-init --wait over SSH (55-75% progress)
  4. Install OpenClaw + write token config (75-90% progress)
  5. systemctl enable --now openclaw (90-95% progress)
  6. Health check: curl http://IP:18789/health (95-100% progress)

[On 100% done]:
Go Provisioner job store: status=done, server_id, volume_id, public_ip, openclaw_token
    ↓
BullMQ Worker: reads done status
    ↓ generates dashboardUrl = "http://{public_ip}:18789/#token={openclaw_token}"
    ↓ updates PostgreSQL: status=running, serverIp, serverId, volumeId, dashboardUrl, openclawToken
    ↓ publishes complete event to Redis
    ↓ sends email notification (Resend)
```

### Delete Request Flow

```
User clicks "Delete Instance"
    ↓
Fastify: updates DB status=deprovisioning
    ↓
Fastify BullMQ: enqueues deprovision job
    ↓
BullMQ Worker → DELETE /instances/:id (Go Provisioner)
    ↓
Go Provisioner: hcloud-go DeleteServer + DetachVolume + DeleteVolume
    ↓
BullMQ Worker: polls status → updates DB status=deleted
```

### Power Operation Flow

```
User clicks Start/Stop/Restart
    ↓
Fastify route: validates ownership + current status
    ↓
Fastify → POST /instances/:id/poweron|poweroff|reboot (Go Provisioner)
    ↓
Go Provisioner: hcloud-go PowerOn/Off/Reboot (fast, <1s)
    ↓
BullMQ monitor job: health-checks every 5 min to sync status from Hetzner
```

### Token Storage Flow

```
Go Provisioner: generates openclaw_token (crypto/rand, 32 bytes, hex)
    ↓
Stored in Go job result: { openclaw_token: "..." }
    ↓
BullMQ Worker: reads from Go status response
    ↓
Fastify: encrypts token (AES-256-GCM, same key as SSH private key)
    ↓
PostgreSQL instances.openclawToken: encrypted token stored here
    ↓
Dashboard: Fastify decrypts on read → sends URL to frontend
    (token is ONLY in fragment hash — never stored plaintext in DB or logs)
```

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Hetzner Cloud API | hcloud-go v2 SDK (`github.com/hetznercloud/hcloud-go/v2`) | Official Go client; use `hcloud.NewClient(hcloud.WithToken(...))` |
| Customer VPS (SSH) | `golang.org/x/crypto/ssh` directly | No wrapper library; per-instance private key (PEM format) |
| Fastify API (caller) | HTTP client in Fastify using `fetch` or `node:http` | Shared secret in Authorization header |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Fastify API ↔ Go Provisioner | HTTP REST, internal network, shared secret auth | Go service binds on port 7000 (internal only, not exposed to internet) |
| Go Provisioner ↔ Hetzner | hcloud-go SDK (wraps REST API) | Go owns all Hetzner credentials; Fastify never calls Hetzner directly (after migration) |
| BullMQ Worker ↔ Redis | ioredis pubsub for SSE events, hset for progress state | Progress key: `provision:progress:{instanceId}`, event channel: `provision:events:{instanceId}` |
| Fastify ↔ PostgreSQL | Drizzle ORM | DB schema unchanged; add `dashboard_url`, `openclaw_token` columns to instances |

## Suggested Build Order (Dependencies)

The following order respects hard dependencies between components:

1. **Go service skeleton + health endpoint** — required before Fastify can call it; validates Docker build and network connectivity
2. **Provider interface + HetznerProvider (VM create/delete/power)** — core functionality; must work before provisioner logic can be written
3. **Go in-memory job store + async provisioner goroutine** — depends on HetznerProvider; implements the async 202-pattern
4. **Go HTTP API handlers (provision, status, delete, power ops)** — wraps the provisioner; this is what Fastify calls
5. **Fastify ProvisioerService HTTP client** — replaces `hetzner.service.ts` calls to Hetzner with calls to Go service
6. **BullMQ provision.job.ts rewrite** — wire Fastify's job worker to call Go service instead of Hetzner directly
7. **SSH-based OpenClaw installation in Go provisioner** — requires VPS connectivity; implement + test against real Hetzner VM
8. **Token generation + encrypted storage** — add `openclawToken` + `dashboardUrl` to DB schema and instance responses
9. **Frontend: remove terminal, add "Open Dashboard" button** — depends on `dashboardUrl` in instance API response
10. **Deprovisioning path** — wire BullMQ deprovision job to call Go service DELETE endpoint

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-500 instances | Single Go provisioner process; in-memory job store is fine |
| 500-5k instances | Add PostgreSQL-backed job store in Go (replace sync.Map); run 2 Go service replicas behind internal load balancer |
| 5k+ instances | Separate the SSH configuration step into its own worker pool; provision jobs queue up independently of configure jobs |

### Scaling Priorities

1. **First bottleneck:** SSH configuration is sequential and slow (2-3 min per instance). At >20 concurrent provisions, goroutine pool needed with semaphore limit.
2. **Second bottleneck:** In-memory job store lost on restart. At scale, persist jobs to PostgreSQL or Redis. This is a non-issue for v2 — Fastify's BullMQ is the retry mechanism.

## Anti-Patterns

### Anti-Pattern 1: Go Service Writes to PostgreSQL

**What people do:** Give the Go service its own database connection and write instance state directly.
**Why it's wrong:** Fastify owns the schema. Two writers creates sync conflicts. The Go service becomes coupled to Drizzle schema changes.
**Do this instead:** Go service maintains in-memory job state only. Fastify polls and writes final state to PostgreSQL.

### Anti-Pattern 2: Blocking HTTP on Provision Request

**What people do:** POST /instances blocks until VM is created (synchronous response after 2-5 min).
**Why it's wrong:** HTTP request timeout (default 30s), BullMQ job timeout, brittle retry logic.
**Do this instead:** Return 202 Accepted immediately, provide status endpoint for polling. This is the standard pattern for long-running tasks per RFC 7231.

### Anti-Pattern 3: Storing OpenClaw Token in Plaintext

**What people do:** Store the dashboard token in the DB as plaintext for convenience.
**Why it's wrong:** The token grants full access to the user's OpenClaw instance. A DB leak exposes all instances.
**Do this instead:** Encrypt with AES-256-GCM using the existing `SSH_ENCRYPTION_KEY` (same pattern as SSH private keys). Decrypt only when generating the dashboard URL for an authenticated user.

### Anti-Pattern 4: Calling Hetzner from Both Fastify and Go

**What people do:** Leave `hetzner.service.ts` in Fastify for power ops and metrics, while Go handles provision/deprovision.
**Why it's wrong:** Split ownership. Hetzner server IDs live in Go's domain; Fastify has to keep them in sync. Firewall rule changes need updating in two places.
**Do this instead:** All Hetzner calls go through the Go service. Fastify calls Go for power ops too. Remove `hetzner.service.ts` entirely after migration.

### Anti-Pattern 5: Embedding SSH Private Key in cloud-init

**What people do:** Include the SSH private key in cloud-init user-data to avoid separate key generation.
**Why it's wrong:** cloud-init user-data is visible via Hetzner metadata endpoint from within the VM. Private key exposure.
**Do this instead:** Generate key pair in Go. Upload public key to Hetzner for injection. Store encrypted private key in PostgreSQL. Never put the private key in user-data.

## Sources

- hcloud-go official SDK: [https://pkg.go.dev/github.com/hetznercloud/hcloud-go/hcloud](https://pkg.go.dev/github.com/hetznercloud/hcloud-go/hcloud) — HIGH confidence
- cloud-provision provider interface design (inlets): [https://github.com/inlets/cloud-provision](https://github.com/inlets/cloud-provision) — HIGH confidence (battle-tested pattern from production multi-cloud tooling)
- Go project structure best practices 2025: [https://www.glukhov.org/post/2025/12/go-project-structure/](https://www.glukhov.org/post/2025/12/go-project-structure/) — MEDIUM confidence (community guide, aligns with official Go conventions)
- REST API for long-running tasks (202 pattern): [https://restfulapi.net/rest-api-design-for-long-running-tasks/](https://restfulapi.net/rest-api-design-for-long-running-tasks/) — HIGH confidence (standard REST design)
- golang.org/x/crypto/ssh: [https://pkg.go.dev/golang.org/x/crypto/ssh](https://pkg.go.dev/golang.org/x/crypto/ssh) — HIGH confidence (official Go extended library)
- chi router: [https://github.com/go-chi/chi](https://github.com/go-chi/chi) — HIGH confidence (most used lightweight Go HTTP router, 100% net/http compatible)
- Go Cloud portable interfaces post: [https://go.dev/blog/go-cloud](https://go.dev/blog/go-cloud) — HIGH confidence (official Go blog)
- Graceful shutdown in Go (2025): [https://victoriametrics.com/blog/go-graceful-shutdown/](https://victoriametrics.com/blog/go-graceful-shutdown/) — MEDIUM confidence

---
*Architecture research for: Go cloud provisioner service + TypeScript monorepo integration*
*Researched: 2026-02-26*
