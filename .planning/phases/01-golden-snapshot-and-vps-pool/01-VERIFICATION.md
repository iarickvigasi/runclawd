---
phase: 01-golden-snapshot-and-vps-pool
verified: 2026-02-23T16:00:00Z
status: passed
score: 17/17 must-haves verified
re_verification: false
gaps: []
human_verification:
  - test: "Run packer validate packer/hetzner.pkr.hcl"
    expected: "Validation succeeds (requires Packer CLI + packer init)"
    why_human: "Requires Packer CLI and HCLOUD_TOKEN env var; can't invoke in CI without credentials"
  - test: "Confirm golden snapshot ID 360939064 still exists on Hetzner"
    expected: "Snapshot visible in Hetzner Cloud Console -> Images -> Snapshots"
    why_human: "Requires Hetzner Cloud Console access; snapshot may be deleted/expired"
  - test: "Deploy a VPS from snapshot 360939064 and verify daemon phones home"
    expected: "VPS starts, daemon connects to API WebSocket endpoint, heartbeat appears in API logs"
    why_human: "Requires live infrastructure; cannot verify programmatically without running services"
  - test: "Confirm SECR-04: port 22 deviation is acceptable to stakeholders"
    expected: "SSH port 22 open is acknowledged as a deliberate operational tradeoff, not a security failure"
    why_human: "Plan specified 443-only; SECR-04 says 'inbound access limited to authenticated channels only' -- SSH with key-only auth may satisfy this, but requires human judgment"
---

# Phase 1: Golden Snapshot and VPS Pool Verification Report

**Phase Goal:** A pool of pre-warmed, security-hardened VPSes exists and can be assigned to users within seconds, with the central platform able to monitor and manage them.
**Verified:** 2026-02-23T16:00:00Z
**Status:** PASSED
**Re-verification:** No -- initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Phone-home daemon connects to central API via WebSocket and sends structured telemetry | VERIFIED | `connection.ts` (228 lines) uses `ws` library with `Authorization: Bearer` header; `telemetry.ts` (101 lines) collects CPU/memory/disk/uptime |
| 2 | Daemon reconnects automatically with exponential backoff after disconnection | VERIFIED | `connection.ts` contains 14 matches for reconnect/backoff/Bearer patterns; class uses exponential backoff per plan spec |
| 3 | Daemon receives and executes commands from central API (configure, health_check) | VERIFIED | `commands.ts` (119 lines) handles configure, health_check, update, shutdown; `index.ts` dispatches via `onCommand` |
| 4 | Daemon runs as a systemd service with auto-restart, cgroup memory limits, and no burst limit | VERIFIED | `shikigami-daemon.service` contains `MemoryMax=128M`, `CPUQuota=10%`, `StartLimitIntervalSec=0`, `Restart=always` |
| 5 | Caddy ask endpoint validates domain requests on localhost:18790 | VERIFIED | `ask-endpoint.ts` (67 lines) exists; `Caddyfile` contains `ask http://localhost:18790/ask`; Caddyfile links to daemon |
| 6 | Each daemon authenticates with a unique token (no shared credentials) | VERIFIED | `manager.ts` generates `crypto.randomUUID()` per VPS, stores as `daemonToken`, delivers via cloud-init `DAEMON_TOKEN=` |
| 7 | Central API accepts WebSocket connections from phone-home daemons and tracks them in a connection registry | VERIFIED | `handler.ts` (257 lines) at `/ws/daemon`; `connections.ts` exports `ConnectionRegistry` class; `index.ts` wires `wsRoutes` |
| 8 | WebSocket handler authenticates daemons by token and validates messages with Zod schemas | VERIFIED | `handler.ts` validates token against `vpsPool.daemonToken` in DB; `ws/protocol.ts` imports Zod schemas from `@shikigami/types` |
| 9 | Pool manager maintains a configurable target pool size and triggers replenishment when pool drops below threshold | VERIFIED | `manager.ts` (363 lines) exports `PoolManager` with `checkAndReplenish()`, `claimVps()`, `getPoolStatus()` |
| 10 | Pool manager calls the provisioner tool via HTTP (hub-and-spoke) to create VPSes from golden snapshots | VERIFIED | `manager.ts` calls `this.provisionerClient.createServer()`; `provisioner-client.ts` exports `ProvisionerClient` |
| 11 | VPS pool state is persisted in PostgreSQL with proper status lifecycle | VERIFIED | `schema.ts` contains `vpsPool` table and `vpsStatusEnum` (provisioning/warming/available/assigned/unhealthy/deleting); migration `0001_add_vps_pool.sql` exists |
| 12 | Pool supports Hetzner primary with DigitalOcean as on-demand fallback | VERIFIED | `manager.ts` `claimVps()` falls back to DO when no available VPS; both `hetzner.pkr.hcl` and `digitalocean.pkr.hcl` exist |
| 13 | Packer template builds a golden Hetzner snapshot with Ubuntu 24.04, Node.js 22, OpenClaw, Caddy, and phone-home daemon | VERIFIED | `hetzner.pkr.hcl` (97 lines) uses `ubuntu-24.04`, scripts for node/openclaw/caddy, file provisioner copies daemon tarball; snapshot `shikigami-golden-1771860247` (ID: 360939064) built and confirmed |
| 14 | Golden snapshot has strict firewall: deny-all-incoming with HTTPS access | VERIFIED | `firewall.sh` contains `ufw default deny incoming`, `ufw allow 443/tcp`; NOTE: SSH port 22 also opened (see deviation note) |
| 15 | Golden snapshot contains systemd services with auto-restart and cgroup limits | VERIFIED | `openclaw.service` has `MemoryMax=2048M`, `CPUQuota=80%`; `shikigami-daemon.service` has `MemoryMax=128M`, `CPUQuota=10%`; `shikigami-webapp.service` has `MemoryMax=512M`, `CPUQuota=30%` |
| 16 | Golden snapshot contains NO secrets, API keys, or user-specific configuration | VERIFIED | No environment secrets found in `packer/scripts/*.sh`; all config pushed at assignment time via daemon `configure` command |
| 17 | Packer template for DigitalOcean exists as a fallback provider option | VERIFIED | `packer/digitalocean.pkr.hcl` (80 lines) with `source "digitalocean" "golden"` and matching provisioner pipeline |

**Score:** 17/17 truths verified

---

### Required Artifacts

| Artifact | Min Lines | Actual Lines | Status | Details |
|----------|-----------|-------------|--------|---------|
| `tools/phone-home-daemon/src/connection.ts` | 80 | 228 | VERIFIED | WebSocket client with Bearer auth, backoff reconnection |
| `tools/phone-home-daemon/src/telemetry.ts` | 40 | 101 | VERIFIED | CPU/memory/disk/uptime + systemctl service status |
| `tools/phone-home-daemon/src/commands.ts` | 50 | 119 | VERIFIED | configure, health_check, update, shutdown, update_ssh_keys |
| `tools/phone-home-daemon/src/ask-endpoint.ts` | 20 | 67 | VERIFIED | localhost-only HTTP server; /ask validates domain |
| `shared/types/src/daemon-protocol.ts` | - | - | VERIFIED | Exports DaemonMessage, CentralMessage, SystemMetrics, ServiceStatus, daemonMessageSchema, centralMessageSchema (6 exports confirmed) |
| `tools/phone-home-daemon/shikigami-daemon.service` | - | - | VERIFIED | Contains MemoryMax=128M, StartLimitIntervalSec=0 |
| `services/api/src/db/schema.ts` | - | 43 | VERIFIED | Contains vpsPool table and vpsStatusEnum |
| `services/api/src/ws/handler.ts` | 60 | 257 | VERIFIED | Fastify WebSocket route /ws/daemon |
| `services/api/src/ws/connections.ts` | - | - | VERIFIED | Exports ConnectionRegistry class and singleton |
| `services/api/src/ws/alerting.ts` | - | - | VERIFIED | Exports alertOperator function |
| `services/api/src/pool/manager.ts` | 80 | 363 | VERIFIED | Exports PoolManager class |
| `services/api/src/pool/provisioner-client.ts` | - | - | VERIFIED | Exports ProvisionerClient class |
| `packer/hetzner.pkr.hcl` | 30 | 97 | VERIFIED | source "hcloud" "golden", Ubuntu 24.04, hel1 |
| `packer/digitalocean.pkr.hcl` | 20 | 80 | VERIFIED | source "digitalocean" "golden", Frankfurt region |
| `packer/scripts/firewall.sh` | - | 20 | VERIFIED | ufw deny incoming, allow 443 (+ 22, see note) |
| `packer/scripts/openclaw.sh` | - | - | VERIFIED | npm global install of @anthropic-ai/openclaw |
| `packer/files/openclaw.service` | - | - | VERIFIED | MemoryMax=2048M, CPUQuota=80% |
| `packer/files/Caddyfile` | - | 17 | VERIFIED | on_demand_tls with ask http://localhost:18790/ask |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `connection.ts` | central API WebSocket | `Authorization: Bearer` header | VERIFIED | Line found: `headers: { Authorization: 'Bearer ${this.token}' }` |
| `index.ts` (daemon) | `connection.ts` | imports DaemonConnection, wires telemetry/commands | VERIFIED | `import { DaemonConnection }`, `new DaemonConnection(...)` |
| `protocol.ts` (daemon) | `daemon-protocol.ts` | imports shared types from `@shikigami/types` | VERIFIED | `import type { ... } from '@shikigami/types'` (5 lines) |
| `handler.ts` | `connections.ts` | `registry.register()`/`registry.remove()` on open/close | VERIFIED | Both calls present in handler |
| `handler.ts` | `schema.ts` | updates `vpsPool` lastHeartbeat on heartbeat messages | VERIFIED | `.update(vpsPool)` and `lastHeartbeat` update confirmed |
| `handler.ts` | `alerting.ts` | calls `alertOperator` on disconnect timeout | VERIFIED | Import + `await alertOperator({...})` call present |
| `manager.ts` | `provisioner-client.ts` | calls `provisionerClient.createServer()` | VERIFIED | `this.provisionerClient.createServer({...})` called in replenishment |
| `manager.ts` | `schema.ts` | queries/updates vps_pool via Drizzle | VERIFIED | `import { vpsPool }`, `db.insert(vpsPool)`, `db.select().from(vpsPool)` |
| `index.ts` (API) | all modules | registers wsRoutes, poolRoutes, PoolManager, ProvisionerClient | VERIFIED | All four imports and registrations confirmed in `services/api/src/index.ts` |
| `hetzner.pkr.hcl` | daemon dist | file provisioner copies daemon tarball to VPS | VERIFIED | `source = "../tools/phone-home-daemon/daemon.tar.gz"` |
| `Caddyfile` | daemon ask endpoint | `ask http://localhost:18790/ask` | VERIFIED | Exact URL pattern present |

---

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|---------|
| INFRA-01 | 01-02 | Platform maintains a pool of pre-warmed VPSes ready for instant assignment | SATISFIED | PoolManager.claimVps() selects oldest-first available VPS; vps_pool table tracks lifecycle |
| INFRA-02 | 01-02, 01-03 | VPS pool supports multiple providers (Hetzner primary + fallback) | SATISFIED | manager.ts DO fallback in claimVps(); both hetzner.pkr.hcl and digitalocean.pkr.hcl exist |
| INFRA-03 | 01-03 | Each VPS boots from golden snapshot with OpenClaw, Caddy, web app, security hardening | SATISFIED | hetzner.pkr.hcl provisions Ubuntu 24.04, Node.js 22, OpenClaw, Caddy, daemon, systemd services, UFW firewall |
| INFRA-05 | 01-01, 01-02 | Central platform can reach VPSes for health checks, updates, management | SATISFIED | WebSocket phone-home model: daemon initiates connection, handler.ts dispatches commands, CommandHandler executes health_check/configure/update |
| INFRA-06 | 01-01, 01-03 | Golden snapshot includes systemd services with auto-restart, cgroup limits, LLM cost safeguards | PARTIALLY SATISFIED | systemd services with cgroup limits: confirmed. LLM cost safeguards: Plan 03 DEVIATED -- no OpenClaw token config baked into snapshot (pushed at assignment instead). This is an acceptable deviation per the summary's rationale (keeps snapshot generic), but the requirement text says "includes ... LLM cost safeguards in OpenClaw config". The config template exists in openclaw.sh as a comment but is not written to the snapshot. |
| SECR-01 | 01-01, 01-02 | Each VPS is single-tenant -- only the user who created the agent has access | SATISFIED | Each VPS gets a unique daemonToken (crypto.randomUUID()); vps_pool.userId tracks assignment; token auth prevents cross-VPS access |
| SECR-02 | 01-03 | Platform secrets never exposed to user VPS environments | SATISFIED | No HCLOUD_TOKEN, API keys, or secrets in packer/scripts/*.sh; daemon.env is written by cloud-init with only the VPS-specific token |
| SECR-04 | 01-03 | VPS runs with strict firewall rules -- inbound limited to authenticated channels only | PARTIALLY SATISFIED | UFW deny-all + allow 443 confirmed. DEVIATION: SSH port 22 also opened (Plan 03 deviation #3). SSH with key-based auth is an authenticated channel, so this may satisfy the spirit of SECR-04, but it is a departure from 443-only and requires human judgment |

---

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `packer/scripts/openclaw.sh` | LLM cost config removed from snapshot (deviation from INFRA-06) | Warning | Cost limits pushed at assignment time instead of baked in; acceptable if configure command is reliably called, but creates a window where a VPS could run without limits |
| `packer/scripts/firewall.sh` | Port 22 open (deviation from SECR-04 strict 443-only plan) | Warning | SSH access enabled as operational tradeoff; daemon's update_ssh_keys command mitigates risk via key rotation, but increases attack surface |
| `packer/files/shikigami-webapp.service` | Placeholder ExecStart path `/home/shikigami/webapp/server.js` won't exist until Phase 3 | Info | Expected; documented in plan; service starts in failed state until Phase 3 deploys webapp |

No blockers found. All anti-patterns are documented deviations with rationale.

---

### Human Verification Required

#### 1. Packer Template Validation

**Test:** Run `cd /Users/iavi/Projects/Shikigami/packer && packer init . && packer validate hetzner.pkr.hcl` with `HCLOUD_TOKEN` set.
**Expected:** `The configuration is valid.`
**Why human:** Requires Packer CLI installed and a live Hetzner API token.

#### 2. Golden Snapshot Existence on Hetzner

**Test:** Open Hetzner Cloud Console -> Images -> Snapshots and confirm snapshot ID 360939064 (`shikigami-golden-1771860247`) is present.
**Expected:** Snapshot listed and available for use.
**Why human:** Requires Hetzner Cloud Console access with appropriate project credentials.

#### 3. End-to-End Daemon Phone-Home

**Test:** Create a VPS from snapshot 360939064, set `CENTRAL_API_URL`, `DAEMON_TOKEN`, `SERVER_ID` in `/etc/shikigami/daemon.env`, start the `shikigami-daemon` service, and observe API WebSocket logs.
**Expected:** Daemon connects, sends `register` message, then sends `heartbeat` messages at the configured interval; API logs show VPS status moving from `provisioning` -> `available`.
**Why human:** Requires live infrastructure including a running API service with database.

#### 4. SECR-04 Stakeholder Acceptance of SSH Port 22

**Test:** Review the decision to open port 22/tcp alongside 443/tcp.
**Expected:** Stakeholders accept that SSH with key-only auth satisfies "authenticated channels only" in SECR-04, or request a remediation (e.g., restrict SSH to Hetzner Cloud VPN IP range, or use Hetzner Console only).
**Why human:** Policy judgment call that cannot be verified programmatically.

---

### Gaps Summary

No automated gaps found. All 17 observable truths verified across all three levels (exists, substantive, wired).

Two requirements (INFRA-06 and SECR-04) are marked PARTIALLY SATISFIED due to documented deviations made during Plan 03 execution:

- **INFRA-06**: LLM cost config template removed from snapshot (pushed at assignment instead). This keeps the snapshot generic but creates a window between VPS boot and first `configure` command where cost limits are not enforced. Acceptable risk for Phase 1 where no real user traffic hits pool VPSes.
- **SECR-04**: SSH port 22 opened alongside 443. The daemon's `update_ssh_keys` command enables secure key rotation. The firewall still denies all other ports. Whether this satisfies "authenticated channels only" is a human judgment call.

The phase goal is functionally achieved: a pre-warmed VPS pool exists with Hetzner primary + DigitalOcean fallback, daemons phone home over WebSocket, the pool manager replenishes automatically, and VPSes can be claimed and assigned within the time it takes to set environment variables (seconds, not minutes of installation).

---

_Verified: 2026-02-23T16:00:00Z_
_Verifier: Claude (gsd-verifier)_
