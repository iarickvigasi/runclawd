# Stack Research

**Domain:** Go cloud provisioner microservice (Hetzner VPS lifecycle + SSH configuration)
**Researched:** 2026-02-26
**Confidence:** HIGH (core libraries verified via official docs and pkg.go.dev)

---

## Context

This is a **subsequent milestone** on an existing TypeScript monorepo (Fastify + Next.js). The Go service is a new, standalone binary added alongside the existing system. It replaces the Node.js Hetzner service for VM lifecycle management and adds SSH-based OpenClaw gateway configuration.

The Fastify API retains ownership of auth (Clerk), billing (Stripe), database (PostgreSQL + Drizzle), and job queue (BullMQ). The Go provisioner is called via HTTP from Fastify and returns status over a polling endpoint.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Go | 1.24 | Runtime and language | Feb 2025 release. hcloud-go supports latest two minor versions (1.24+1.25). Go 1.22+ required by chi v5.2.x. Single binary output is ideal for a sidecar service alongside Docker containers. |
| chi router | v5.2.5 | HTTP routing and middleware | 100% net/http compatible — no framework lock-in, all standard middleware works without shims. Zero external dependencies. Used at Cloudflare, Heroku. Best choice for an internal API service where stdlib compatibility matters more than a batteries-included DX. |
| hcloud-go | v2.36.0 | Hetzner Cloud API client | Official SDK maintained by Hetzner. v1 is EOL since Feb 2025; v2 is required (ID fields changed to int64). Supports server create/delete/power, volumes, SSH keys, cloud-init UserData, and action polling. |
| golang.org/x/crypto/ssh | latest (v0.31+) | SSH client for post-boot VM configuration | Official Go extended library. Used to run remote commands on newly provisioned VMs (install OpenClaw, configure token auth, enable systemd service). No third-party SSH library needed. |
| slog (stdlib) | Go 1.21+ built-in | Structured logging | Standard library, zero dependencies. Allocates 40 B/op — matches zerolog. For a small provisioner service, slog's built-in JSON handler is sufficient. Use zerolog only if benchmarks show slog is a bottleneck (unlikely for this workload). |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| github.com/sethvargo/go-retry | v0.3.0 | Retry with configurable backoff | SSH connection retries while waiting for VM to boot. Provides Fibonacci/exponential backoff with jitter — cleaner than rolling a for-loop with sleep. Use for `waitForSSH()` and any Hetzner action polling that doesn't use hcloud-go's built-in `Action.WaitFor`. |
| github.com/caarlos0/env/v11 | v11.x | Struct-based env var config | Tag-based config parsing from environment variables. Zero file reads, no YAML. Perfect for a 12-factor service. Alternative: kelseyhightower/envconfig, but caarlos0/env has cleaner API and active maintenance. Do NOT use Viper — excessive for env-only config. |
| golang.org/x/crypto/ssh/knownhosts | same as x/crypto | Host key verification | Use `ssh.FixedHostKey()` with the public key returned by hcloud-go at provision time, not `InsecureIgnoreHostKey()`. This is the correct production pattern — you have the key at server creation time. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Air (cosmtrek/air) | Live reload for Go binary during development | `go install github.com/cosmtrek/air@latest`. Mount with Docker volume for local dev. Not needed in production. |
| golangci-lint | Linting (staticcheck, errcheck, govet, revive) | Run as pre-commit or CI step. `brew install golangci-lint` or Docker image. Config in `.golangci.yml`. |
| go test + testify | Unit + integration testing | `github.com/stretchr/testify/assert` for assertions. Interface-based Provider pattern makes mocking trivial without a mock framework. |
| Docker multi-stage build | Container packaging | `FROM golang:1.24-alpine AS builder` → `FROM alpine:3.21 AS runtime`. Final image ~20 MB. Deployed alongside existing API/web containers in docker-compose. |

---

## Installation

```bash
# Initialize Go module (inside apps/provisioner/ or services/provisioner/)
go mod init github.com/your-org/clawdbot/provisioner

# Core
go get github.com/hetznercloud/hcloud-go/v2/hcloud
go get github.com/go-chi/chi/v5
go get golang.org/x/crypto/ssh
go get golang.org/x/crypto/ssh/knownhosts

# Supporting
go get github.com/sethvargo/go-retry
go get github.com/caarlos0/env/v11

# Dev (testing)
go get github.com/stretchr/testify
```

---

## Project Structure

Standard Go layout for a service — shallow hierarchy, `internal/` for non-exported code, `cmd/` for the binary entry point.

```
services/provisioner/          # or apps/provisioner/
├── cmd/
│   └── provisioner/
│       └── main.go            # Entry point, wires deps, starts chi server
├── internal/
│   ├── config/
│   │   └── config.go          # Config struct with caarlos0/env tags
│   ├── provider/
│   │   ├── provider.go        # Provider interface definition
│   │   └── hetzner/
│   │       └── hetzner.go     # Hetzner implementation of Provider
│   ├── ssh/
│   │   └── client.go          # SSH client: run commands, wait-for-boot
│   ├── api/
│   │   ├── router.go          # chi router setup and middleware
│   │   └── handlers.go        # HTTP handlers for provision/deprovision/status
│   └── service/
│       └── provisioner.go     # Orchestration: create VM → wait → SSH configure
├── go.mod
├── go.sum
└── Dockerfile
```

---

## Provider Interface Design

The Provider interface is the core architectural decision enabling future multi-cloud support. Define it in terms of what the provisioner needs — not what the cloud APIs expose.

```go
// internal/provider/provider.go
package provider

import "context"

type ServerSpec struct {
    Name       string
    ServerType string   // e.g. "cpx11"
    Image      string   // e.g. "ubuntu-24.04"
    Location   string   // e.g. "hel1"
    SSHPubKey  string   // public key content to inject
    UserData   string   // cloud-init script
}

type ServerInfo struct {
    ID        string
    PublicIP  string
    Status    string
    CreatedAt time.Time
}

type Provider interface {
    CreateServer(ctx context.Context, spec ServerSpec) (*ServerInfo, error)
    DeleteServer(ctx context.Context, serverID string) error
    GetServer(ctx context.Context, serverID string) (*ServerInfo, error)
    PowerOn(ctx context.Context, serverID string) error
    PowerOff(ctx context.Context, serverID string) error
}
```

Hetzner implementation: `internal/provider/hetzner/hetzner.go` wraps hcloud-go's `ServerClient` and satisfies this interface. DigitalOcean/Vultr implementations can be added later without touching the provisioner service logic.

---

## SSH Post-Boot Configuration Pattern

After VM creation, the provisioner must wait for sshd to be ready, then run install commands.

```go
// Pattern: use FixedHostKey — you got the host key at creation time from Hetzner
signer, _ := ssh.ParsePrivateKey(privateKeyBytes)
config := &ssh.ClientConfig{
    User: "root",
    Auth: []ssh.AuthMethod{ssh.PublicKeys(signer)},
    // Use the host key returned by hcloud-go's ServerCreateResult
    HostKeyCallback: ssh.FixedHostKey(hostKey),
    Timeout:         10 * time.Second,
}

// Retry connection with backoff until VM is ready
err = retry.Do(ctx, retry.WithMaxRetries(30, retry.NewFibonacci(2*time.Second)), func(ctx context.Context) error {
    client, err := ssh.Dial("tcp", ip+":22", config)
    if err != nil {
        return retry.RetryableError(err)
    }
    defer client.Close()
    return runCommands(client, commands)
})
```

Note: `hcloud.ServerCreateResult` does not directly expose the host key. Use `InsecureIgnoreHostKey()` only for local dev/testing. For production, fetch and store the host key on first successful connection using `knownhosts` subpackage, or inject host key via cloud-init.

---

## HTTP API Contract (Fastify ↔ Go Provisioner)

Chi with stdlib `net/http` for a simple REST API. No gRPC — unnecessary for this internal service.

```go
// router.go
r := chi.NewRouter()
r.Use(middleware.Logger)        // slog-compatible via adaptor
r.Use(middleware.Recoverer)
r.Use(middleware.RequestID)

// Internal auth: shared secret in header (X-Internal-Token)
r.Use(internalAuthMiddleware)

r.Post("/provision", handlers.Provision)
r.Delete("/provision/{id}", handlers.Deprovision)
r.Get("/provision/{id}/status", handlers.GetStatus)
r.Get("/health", handlers.Health)
```

Shared secret (`X-Internal-Token`) is sufficient for Fastify ↔ Go communication on the same host/Docker network. Do NOT expose this service publicly.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| chi v5 | Echo v4/v5 | Echo is reasonable if you want a built-in validator, binder, and auto-TLS. For this internal provisioner with 4 routes, chi is 300 lines less framework surface area. |
| chi v5 | stdlib net/http | Use stdlib for a single-endpoint service. With 4+ endpoints needing middleware (auth, logging, panic recovery), chi's composable middleware chain is worth the zero-dependency addition. |
| chi v5 | Gin | Gin uses its own `Context` type, breaking net/http compatibility. Unnecessary coupling for an internal service. |
| golang.org/x/crypto/ssh | melbahja/goph | goph is a higher-level SSH client that wraps x/crypto/ssh. Adds convenience but hides the host key handling we need to control explicitly. |
| caarlos0/env | Viper | Viper supports multiple config file formats and remote config stores. Overkill for a service with 10-15 env vars. caarlos0/env does exactly what's needed. |
| sethvargo/go-retry | Manual for-loop | Manual loops with `time.Sleep` work but have no jitter, no context cancellation, no backoff strategy. go-retry adds these with minimal API surface. |
| slog (stdlib) | zerolog / zap | zerolog is measurably faster. For a provisioner that handles one job at a time (not thousands of RPS), slog is sufficient and eliminates the dependency. Revisit if log throughput becomes an issue. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| hcloud-go v1 (`github.com/hetznercloud/hcloud-go/hcloud`) | EOL since February 2025. ID fields are `int` not `int64`. No security patches. | hcloud-go v2 (`/v2/hcloud`) |
| `ssh.InsecureIgnoreHostKey()` in production | Susceptible to MITM. CodeQL flags it as a security vulnerability. | `ssh.FixedHostKey()` with the key from hcloud-go's CreateResult, or `knownhosts` subpackage on first connect |
| Gin framework | Custom `gin.Context` breaks net/http compatibility, making middleware from the ecosystem unusable without adapters | chi (net/http compatible) |
| Gorilla Mux | Project was archived in Dec 2022, unarchived later but chi has surpassed it in community adoption and is actively maintained | chi v5 |
| `os.Getenv` scattered throughout code | No type safety, no required field validation at startup, fails silently | caarlos0/env struct tags with `required:"true"` |
| Shared PostgreSQL writes from Go service | Creates a split-brain between the Go service and Fastify's Drizzle ORM schema | Go service communicates status via HTTP only; Fastify owns all DB writes |

---

## Stack Patterns by Variant

**If the provisioner needs to run long-lived jobs (>30s per provision):**
- Return a job ID immediately from `POST /provision`
- Store state in-memory (sync.Map) or Redis
- Poll via `GET /provision/{id}/status`
- This pattern is already aligned with Fastify's BullMQ polling approach

**If multi-cloud (DO, Vultr) is added:**
- Add new Provider implementation file: `internal/provider/digitalocean/do.go`
- Wire via config: `CLOUD_PROVIDER=hetzner|digitalocean|vultr`
- Zero changes to provisioner service logic or API contract

**If the Go service is deployed separately (not same host as Fastify):**
- Add TLS via chi middleware or put behind nginx
- Rotate the `X-Internal-Token` secret
- Add rate limiting: `chi.Use(httprate.Limit(10, time.Minute))`

---

## Version Compatibility

| Package | Go Version | Notes |
|---------|------------|-------|
| hcloud-go v2.36.0 | Go 1.22+ (supports latest two minors) | As of Feb 2026: Go 1.24 and 1.25 supported |
| chi v5.2.5 | Go 1.22+ | CHANGELOG: "Bump minimum Go to 1.22 and use new features" |
| golang.org/x/crypto | Go 1.21+ | Follows Go compatibility promise |
| caarlos0/env v11 | Go 1.21+ | Uses generics, requires Go 1.18+ minimum but v11 targets 1.21+ |
| sethvargo/go-retry v0.3 | Go 1.18+ | Generics-based API |

Recommend Go 1.24 as the pinned version in `go.mod` and Dockerfile (`FROM golang:1.24-alpine`).

---

## Sources

- [hcloud-go v2 pkg.go.dev](https://pkg.go.dev/github.com/hetznercloud/hcloud-go/v2/hcloud) — ServerCreateOpts fields, ServerClient API, v2.36.0 confirmed (Jan 22, 2026) — **HIGH confidence**
- [hcloud-go releases](https://github.com/hetznercloud/hcloud-go/releases) — v1 EOL Feb 2025 confirmed, v2 is current — **HIGH confidence**
- [chi v5 pkg.go.dev](https://pkg.go.dev/github.com/go-chi/chi/v5) — v5.2.5, published Feb 5, 2026 — **HIGH confidence**
- [chi releases](https://github.com/go-chi/chi/releases) — v5.2.5 release notes, Go 1.22+ minimum confirmed — **HIGH confidence**
- [golang.org/x/crypto/ssh pkg.go.dev](https://pkg.go.dev/golang.org/x/crypto/ssh) — ClientConfig, AuthMethod, FixedHostKey, knownhosts — **HIGH confidence**
- [Go 1.24 release notes](https://go.dev/doc/go1.24) — Feb 2025 release, stable — **HIGH confidence**
- [Go 1.25 release notes](https://go.dev/doc/go1.25) — Aug 2025 release, no language changes — **HIGH confidence**
- [sethvargo/go-retry pkg.go.dev](https://pkg.go.dev/github.com/sethvargo/go-retry) — Fibonacci backoff, RetryableError pattern — **MEDIUM confidence** (pkg.go.dev verified, not Context7)
- [caarlos0/env](https://github.com/caarlos0/env) — struct tag config, v11 active — **MEDIUM confidence** (multiple community sources agree)
- WebSearch: Go framework comparison 2025/2026 (Encore, JetBrains, LogRocket) — chi at ~12% adoption, net/http most common, chi standard for composable internal APIs — **MEDIUM confidence**
- WebSearch: slog vs zerolog vs zap 2025 (Dash0, BetterStack) — slog adequate for low-throughput provisioner — **MEDIUM confidence**

---

*Stack research for: Go cloud provisioner service (Hetzner VPS + SSH + OpenClaw)*
*Researched: 2026-02-26*
