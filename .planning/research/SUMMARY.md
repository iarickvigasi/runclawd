# Project Research Summary

**Project:** ClawdBot Managed Hosting — Go Provisioner + OpenClaw Gateway v2
**Domain:** Managed cloud VM provisioner + hosted AI gateway (polyglot microservice migration)
**Researched:** 2026-02-26
**Confidence:** HIGH

## Executive Summary

This is a v2 milestone on an existing TypeScript monorepo (Fastify + Next.js). The core deliverable is a new Go microservice that replaces the existing Node.js Hetzner service for VM lifecycle management and adds SSH-based OpenClaw gateway configuration. The recommended approach is a clean service boundary: the Go provisioner owns all Hetzner Cloud API calls and SSH operations; Fastify retains ownership of auth (Clerk), billing (Stripe), and the database (PostgreSQL + Drizzle). The two services communicate over HTTP with a shared-secret-authenticated internal REST API. The Go service returns 202 Accepted immediately and exposes a status polling endpoint — Fastify's existing BullMQ job workers poll for completion rather than waiting synchronously.

The most important user-facing change is the replacement of the terminal/SSH access model with a direct "Open Dashboard" button that links users to their OpenClaw AI gateway at `http://IP:18789/#token=TOKEN`. This removes the xterm.js/ssh2 bridge entirely and delivers a dramatically simpler UX for non-technical users. The Go provisioner must create the Hetzner VM, wait for cloud-init to complete, install OpenClaw via SSH, configure per-instance token authentication, start the systemd service, verify external port reachability, and return the dashboard URL — all within a target of under 5 minutes total.

The highest-risk area is the provisioning sequence itself: multiple OpenClaw-specific pitfalls (gateway binding to loopback by default, systemd environment variable token lock-in, SSH/cloud-init race condition) and Go-specific concerns (panic recovery, orphaned resource cleanup, hcloud-go action awaiting) must be addressed deliberately in the Go provisioner implementation. Additionally, the v1-to-v2 migration must be planned before any DB schema changes are made — existing customers must not lose terminal access before their instances are migrated.

## Key Findings

### Recommended Stack

The Go provisioner is a new, standalone binary (`apps/provisioner/`) added to the existing monorepo. It is deployed alongside the existing Fastify and Next.js containers via Docker Compose and is never exposed publicly. The stack is intentionally minimal: chi v5 for HTTP routing (100% `net/http` compatible, zero framework lock-in), hcloud-go v2 for the Hetzner API (v1 is EOL since February 2025 — do not use it), `golang.org/x/crypto/ssh` directly for SSH operations, and `slog` from the standard library for structured logging. Supporting utilities are `sethvargo/go-retry` for SSH connection retry with backoff and `caarlos0/env/v11` for struct-based config from environment variables.

See `/Users/iavi/Projects/worktrees/hetzner-refine-1lv/.planning/research/STACK.md` for full stack detail, alternatives considered, and version compatibility table.

**Core technologies:**
- Go 1.24: Runtime — single binary, hcloud-go v2 requires Go 1.22+, chi v5 requires Go 1.22+
- chi v5.2.5: HTTP routing — net/http compatible, composable middleware, zero dependencies
- hcloud-go v2.36.0: Hetzner API — official SDK, v1 EOL, ID fields changed to int64 in v2
- golang.org/x/crypto/ssh: SSH client — official Go extended library, no wrapper needed
- sethvargo/go-retry v0.3.0: Retry with backoff — Fibonacci/exponential with jitter for SSH readiness polling
- caarlos0/env v11: Config — struct-based env parsing with required field validation at startup
- slog (stdlib): Logging — sufficient for provisioner workload, zero additional dependencies

### Expected Features

This milestone is scoped to v2 changes only. v1 functionality carries forward unchanged where not explicitly replaced. The pivot is from terminal-based to dashboard-based access.

See `/Users/iavi/Projects/worktrees/hetzner-refine-1lv/.planning/research/FEATURES.md` for full feature matrix, competitor analysis, and dependency graph.

**Must have (v2 launch — all P1):**
- Go provisioner service with hcloud-go — blocks every other feature
- OpenClaw install + token config via SSH — required for dashboard URL
- Dashboard URL generation (`http://IP:18789/#token=TOKEN`) and encrypted storage — core deliverable
- "Open Dashboard" button in frontend — replaces terminal UI
- Remove terminal UI (xterm.js, ssh2 bridge route, terminal service) — simplifies UX, reduces attack surface
- Fastify polling Go provisioner for status with progress forwarded via SSE — provisioning visibility
- Email notification on provisioning complete including dashboard URL — async confirmation

**Should have (v2.x — after validation):**
- Copy-to-clipboard for dashboard URL
- Token regeneration action
- Provisioning retry on failure
- Instance metrics display (already in v1; evaluate relevance without terminal)

**Defer to v3+:**
- Custom domains per instance — requires DNS automation + TLS
- TLS / Caddy on VPS — explicitly deferred in project decisions
- Backup system (restic + Hetzner Storage Box) — explicitly deferred
- OIDC auth via oauth2-proxy — explicitly deferred
- Multi-provider support (DigitalOcean, Vultr) — Go Provider interface prepared; implementation deferred

**Anti-features (do not build):**
- Terminal / SSH access for end users — increases attack surface, confuses non-technical audience
- In-platform AI chat wrapping OpenClaw — duplicates OpenClaw's own dashboard
- Shared multi-tenant VMs — destroys instance isolation, which is the product's value

### Architecture Approach

The architecture is a two-service internal boundary: Go provisioner is an HTTP sidecar to Fastify, reachable only on the internal Docker network. Fastify's BullMQ provision job calls `POST /instances` on the Go service, receives a 202, then polls `GET /instances/:id/status` every 5 seconds. The Go service runs the provisioning goroutine asynchronously, maintaining job state in an in-memory store (sync.RWMutex + map). On completion, BullMQ reads the full result (server ID, volume ID, public IP, OpenClaw token) and writes everything to PostgreSQL. The Go service never touches the database. The Provider interface in Go enables future multi-cloud without changing the Fastify API contract.

See `/Users/iavi/Projects/worktrees/hetzner-refine-1lv/.planning/research/ARCHITECTURE.md` for full system diagram, data flow, HTTP API contract, and anti-patterns.

**Major components:**
1. Go Provisioner HTTP API (chi) — accepts Fastify requests, returns 202, exposes status endpoint
2. Go Provisioner Core (goroutine) — orchestrates: create VM → wait SSH → cloud-init wait → install OpenClaw → configure token → verify port → report done
3. HetznerProvider (hcloud-go v2) — implements Provider interface; all Hetzner API calls isolated here
4. Fastify ProvisionerService — HTTP client replacing hetzner.service.ts; calls Go service
5. BullMQ provision.job.ts (rewritten) — dequeues job, calls Go service, polls, writes DB, sends email
6. Frontend instance component (updated) — removes terminal, adds "Open Dashboard" button with dashboardUrl

**HTTP API contract (Fastify → Go):**
- `POST /instances` → 202 Accepted (job started)
- `GET /instances/:id/status` → step/percent/message/server_id/public_ip/token
- `DELETE /instances/:id` → 202 Accepted (cleanup started)
- `POST /instances/:id/poweron|poweroff|reboot` → 202 Accepted
- `GET /health` → 200 OK

**Key boundary rule:** Go service owns all cloud API and SSH operations. Fastify owns the database and user-facing API. All Hetzner calls go through Go — remove `hetzner.service.ts` after migration.

### Critical Pitfalls

See `/Users/iavi/Projects/worktrees/hetzner-refine-1lv/.planning/research/PITFALLS.md` for all 10 critical pitfalls with recovery strategies and a "looks done but isn't" checklist.

1. **OpenClaw gateway binds to loopback by default** — Explicitly set `gateway.bind = 0.0.0.0` in config before calling `gateway install`. Health check must verify port 18789 is reachable from the external IP, not just that the process is running.

2. **Systemd token lock-in** — Generate the OpenClaw token once before calling `gateway install`. The install command bakes the token into the systemd unit env var. Changing the config file later does not update the unit — env var takes precedence. Token is immutable post-install.

3. **SSH/cloud-init race condition** — SSH port 22 opens before cloud-init writes authorized_keys. Do not treat port-open as ready. Run `cloud-init status --wait` as the first SSH command. Implement retry with exponential backoff on auth failure.

4. **Orphaned Hetzner resources on failure** — Multi-step provisioning (create server → attach volume → wait SSH → install → configure → verify) fails at multiple points. Each step must track created resources and clean them up on failure. Add a reconciliation job that cross-references Hetzner-tagged servers with DB records.

5. **hcloud-go action not awaited** — Every hcloud-go `Create*` or power operation returns an action. Use `client.Action.WaitForFunc(ctx, action)` before using the result. Never proceed immediately after server creation.

6. **v1 migration breakage** — Add a `version` column to `instances` before any schema changes. Keep v1 SSH terminal routes live until all v1 instances are explicitly migrated. Go provisioner handles new instances only; v1 instances remain on Node.js code.

7. **Go service panics kill in-flight jobs** — Add recover middleware to HTTP server. Provisioning goroutines need their own `recover()` that marks the job as error. Without this, a nil pointer dereference leaves multiple instances stuck in "provisioning" state permanently.

## Implications for Roadmap

Based on combined research, suggested phase structure:

### Phase 1: Migration Foundation + DB Schema

**Rationale:** Schema changes and v1/v2 versioning must happen first. Any phase that changes provisioning behavior or DB columns without this in place risks breaking existing customers. This phase has zero external dependencies and unlocks all subsequent phases.
**Delivers:** `version` column on instances table; new columns (`dashboard_url`, `openclaw_token` encrypted, `provisioner_version`); DB migration applied; v1 instances tagged; v1 routes confirmed still functional.
**Addresses:** v1 migration pitfall (Pitfall 9); token encrypted storage requirement (FEATURES.md P1)
**Avoids:** DB migration breaking existing NOT NULL constraints; v1 customers losing terminal access mid-migration

### Phase 2: Go Provisioner Service — Core (VM Lifecycle)

**Rationale:** The Go provisioner is the dependency for every user-facing v2 feature. Must be built and integration-tested against real Hetzner before the SSH configuration layer is added. Build the skeleton, Provider interface, HetznerProvider, in-memory job store, async provisioner goroutine, and HTTP API handlers (provision, status, delete, power ops).
**Delivers:** Working Go service that creates/deletes/powers Hetzner VMs; 202 Accepted pattern; status polling endpoint; health endpoint; Docker build; internal auth middleware.
**Uses:** Go 1.24, chi v5.2.5, hcloud-go v2.36.0, caarlos0/env, slog
**Implements:** Provider interface + HetznerProvider, async job store pattern, HTTP API contract
**Avoids:** hcloud-go action not awaited (Pitfall 5); Go panics kill jobs (Pitfall 10); insecure SSH host key (Pitfall 6); Hetzner called from both services (Architecture Anti-Pattern 4)

### Phase 3: Go Provisioner Service — SSH + OpenClaw Configuration

**Rationale:** SSH-based OpenClaw installation is the highest-risk, highest-complexity step. It depends on Phase 2 (VMs must exist) and Phase 1 (token column must exist). Must be implemented with all pitfall mitigations in place before integration with Fastify.
**Delivers:** SSH connection to newly provisioned VMs; cloud-init completion wait; OpenClaw binary install; per-instance token generation; config write (bind=0.0.0.0, port=18789, token); systemd service install + start; external port reachability health check.
**Addresses:** OpenClaw loopback pitfall (Pitfall 1); systemd token lock-in (Pitfall 2); SSH/cloud-init race (Pitfall 3); orphaned resources on SSH failure (Pitfall 4)
**Avoids:** Marking instance ready before port 18789 is externally reachable; token exposure in logs

### Phase 4: Fastify Integration + BullMQ Rewrite

**Rationale:** Once the Go service has a stable, tested API surface, Fastify can be wired to call it. This phase replaces `hetzner.service.ts` with `provisioner.service.ts`, rewrites `provision.job.ts` to poll the Go service, and stores the provisioning result (server IDs, public IP, dashboard URL, encrypted token) in PostgreSQL.
**Delivers:** Working end-to-end provisioning flow (Fastify → Go → Hetzner → SSH → OpenClaw); encrypted token stored in DB; dashboard URL generated and stored; email notification updated to include dashboard URL; deprovision path wired to Go DELETE endpoint.
**Uses:** Existing BullMQ, Redis pubsub for SSE progress, Resend email service
**Implements:** Fastify ProvisionerService HTTP client, provision.job.ts polling loop
**Avoids:** API contract drift (Pitfall 7); blocking HTTP on provision request (Architecture Anti-Pattern 2); Go service writing to PostgreSQL (Architecture Anti-Pattern 1)

### Phase 5: Frontend — Terminal Removal + Dashboard Button

**Rationale:** Frontend changes depend on `dashboardUrl` being present in the instance API response (Phase 4). Terminal removal is a prerequisite for the simplified UX and reduces attack surface. This phase is low complexity but must wait for the backend to supply the dashboard URL.
**Delivers:** xterm.js and ssh2 bridge route removed; "Open Dashboard" button rendering `http://IP:18789/#token=TOKEN`; provisioning progress UI updated with step/percent from Go service; instance detail page simplified; no terminal or SSH concepts visible to end user.
**Addresses:** Terminal removal anti-feature decision (FEATURES.md); dashboard URL visibility only after reachability confirmed (UX pitfall)
**Avoids:** Dashboard URL exposed before OpenClaw is accepting connections; token in query param vs URL fragment (verify with OpenClaw before committing)

### Phase 6: Hardening + Observability

**Rationale:** After end-to-end flow works, address production robustness: orphan reconciliation, stuck-job detection, monitoring, security hardening, and contract validation.
**Delivers:** Reconciliation job that detects orphaned Hetzner VMs and instances stuck in "provisioning" > 15 min; gosec/golangci-lint in CI catching InsecureIgnoreHostKey; integration tests exercising actual Go HTTP boundary from Fastify test suite; Hetzner firewall rules applied post-provisioning (block port 22 from public); systemd `Restart=on-failure` on OpenClaw unit; token redaction from Fastify logs.
**Addresses:** Orphaned resources (Pitfall 4); Go panics (Pitfall 10); API contract drift (Pitfall 7); security checklist from PITFALLS.md security section

### Phase Ordering Rationale

- Phase 1 first because DB schema changes are irreversible and must be backwards-compatible with v1 data. No downstream work is safe without this.
- Phase 2 before Phase 3 because you cannot test SSH configuration without real VMs, and the Provider/job-store architecture must be solid before adding the complex SSH layer.
- Phase 3 before Phase 4 because Fastify should integrate with a tested, stable Go API rather than a work-in-progress.
- Phase 4 before Phase 5 because the frontend needs `dashboardUrl` in the instance response before it can render the button.
- Phase 6 last because hardening is most effective when the full happy path is working and edge cases are observable.
- This order directly follows the build sequence from ARCHITECTURE.md (steps 1-10) and respects all feature dependencies from FEATURES.md.

### Research Flags

Phases likely needing deeper research during planning:

- **Phase 3 (SSH + OpenClaw config):** OpenClaw installation commands, config file format, and systemd unit structure need verification against current OpenClaw docs before writing the SSH configuration code. The pitfalls research identified specific GitHub issues (token baked into systemd unit, bind address default) that require targeted testing against a real OpenClaw install.
- **Phase 3 (token in URL fragment):** Verify that OpenClaw's dashboard UI reads `#token=` from the URL fragment and passes it to the WebSocket handshake before committing to this delivery mechanism. If it only supports `?token=` query params, the security tradeoff must be explicitly decided.
- **Phase 4 (Fastify HTTP client timeout):** Verify what timeout to set on Fastify's HTTP client calls to the Go provisioner. Status polls should be short (5s). The initial provision POST should have a longer timeout matching the maximum expected provision time.

Phases with standard patterns (research not needed):

- **Phase 1 (DB migration):** Drizzle migration workflow is well-established. Adding nullable columns to an existing table is a standard migration.
- **Phase 2 (Go service skeleton):** chi + hcloud-go + in-memory store patterns are well-documented and covered by research at HIGH confidence.
- **Phase 5 (Frontend button swap):** Replacing xterm.js terminal with a button is a straightforward component change with no new external integrations.
- **Phase 6 (gosec, golangci-lint):** Standard Go CI tooling with established configuration patterns.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Core libraries (Go 1.24, chi v5, hcloud-go v2, x/crypto/ssh) verified via official docs and pkg.go.dev. hcloud-go v1 EOL confirmed. Version requirements verified. |
| Features | HIGH (core) / MEDIUM (differentiators) | Table stakes and anti-features are HIGH — sourced directly from PROJECT.md and OpenClaw official docs. Competitor analysis is MEDIUM — based on press releases and third-party comparisons. |
| Architecture | HIGH | Pattern (202 async, Provider interface, in-memory job store, HTTP polling) is battle-tested; verified against inlets/cloud-provision production code and official Go blog. Component boundaries are explicit and logically sound. |
| Pitfalls | HIGH | 9 of 10 critical pitfalls are backed by specific GitHub issues (OpenClaw repo), official hcloud-go docs/changelog, or cloud-init issue tracker. Pitfall 9 (v1 migration) is inferred from the existing codebase but well-grounded. |

**Overall confidence:** HIGH

### Gaps to Address

- **OpenClaw install command syntax:** Research identified the configuration requirements (bind address, token, systemd unit) but the exact CLI invocation for `openclaw gateway install` and supported flags (e.g., `--token`, `--bind`) should be verified against the current OpenClaw CLI docs or source before Phase 3 implementation. The PITFALLS.md reference to `gateway install` baking the token into systemd suggests a `--token` flag exists — confirm.

- **URL fragment behavior:** Whether `http://IP:18789/#token=TOKEN` causes OpenClaw's UI to authenticate vs requiring `?token=TOKEN` in the query string is not confirmed from research. This determines whether the CVSS 8.2 token exposure issue (Pitfall 8) can be mitigated. Test before implementing dashboard URL generation.

- **hcloud-go host key retrieval:** The recommended pattern (`ssh.FixedHostKey`) requires the host public key. Research notes that `hcloud.ServerCreateResult` does not directly expose it. The alternative of using `knownhosts` on first connect, or retrieving via Hetzner serial console log API, needs to be chosen and implemented. The current code uses `InsecureIgnoreHostKey` — this must be resolved before production.

- **Hetzner firewall automation:** PITFALLS.md recommends blocking port 22 from public after provisioning. Whether this is implemented via Hetzner Firewall API (automated) or documented as a manual step needs a decision during Phase 6 planning.

## Sources

### Primary (HIGH confidence)
- hcloud-go v2 pkg.go.dev (`pkg.go.dev/github.com/hetznercloud/hcloud-go/v2/hcloud`) — ServerCreateOpts, ActionClient, WaitForFunc, v2.36.0
- hcloud-go releases — v1 EOL February 2025, v2 current, WatchProgress deprecated
- chi v5 pkg.go.dev (`pkg.go.dev/github.com/go-chi/chi/v5`) — v5.2.5, Go 1.22+ minimum
- golang.org/x/crypto/ssh pkg.go.dev — ClientConfig, FixedHostKey, knownhosts
- Go 1.24 release notes (February 2025)
- Go 1.25 release notes (August 2025)
- OpenClaw GitHub Issues #19409, #17223 — systemd token lock-in
- OpenClaw GitHub Issue #9435 — CVSS 8.2 token in URL exposure
- OpenClaw GitHub Issues #1690, #7749 — webchat token auth behavior
- OpenClaw Gateway Authentication Docs (`docs.openclaw.ai/gateway/authentication`)
- OpenClaw Security Docs (`docs.openclaw.ai/gateway/security`)
- cloud-init GitHub Issue #3708 — SSH race condition
- golang.org/x/crypto/ssh InsecureIgnoreHostKey security rule GO501
- inlets/cloud-provision — Provider interface design pattern (production multi-cloud)
- REST RFC 7231 / `restfulapi.net` — 202 pattern for long-running tasks
- Go Cloud portable interfaces (`go.dev/blog/go-cloud`)

### Secondary (MEDIUM confidence)
- Ansible Forum — cloud-init SSH race condition observed in EC2
- Go project structure guide 2025 (glukhov.org) — aligns with official Go conventions
- Go framework comparison 2025/2026 (Encore, JetBrains, LogRocket surveys) — chi adoption
- slog vs zerolog vs zap benchmarks 2025 (Dash0, BetterStack) — slog adequate for low-throughput provisioner
- sethvargo/go-retry pkg.go.dev — Fibonacci backoff, RetryableError pattern
- caarlos0/env GitHub — v11 active maintenance, struct tag config
- PROJECT.md (project decisions, out-of-scope list, plan tiers) — primary project context
- Codebase CONCERNS.md — existing tech debt, known v1 bugs

### Tertiary (LOW confidence)
- FinancialContent: OpenClaw Direct launch announcement (2026-02-25) — press release, competitor context
- 5 Best AI Gateways 2026 (getmaxim.ai) — single source, market context only

---
*Research completed: 2026-02-26*
*Ready for roadmap: yes*
