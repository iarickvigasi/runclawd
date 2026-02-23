# Phase 1: Golden Snapshot and VPS Pool - Research

**Researched:** 2026-02-23
**Domain:** VPS provisioning, golden image creation, fleet management, WebSocket communication
**Confidence:** HIGH

## Summary

Phase 1 extends the existing provisioner tool (`tools/provisioner`) to support golden snapshot creation via Packer, pre-warmed VPS pool management, and central-to-VPS communication via a WebSocket phone-home daemon. The existing codebase already has a solid CloudProvider abstraction with both Hetzner and DigitalOcean implementations, including server creation, deletion, snapshot management, and job tracking. The main work involves: (1) creating a Packer HCL template to build golden snapshots, (2) adding pool management logic to maintain a target number of warm VPSes, (3) building a phone-home daemon (Node.js systemd service on each VPS), and (4) adding a WebSocket endpoint to the central Fastify API service.

The existing provisioner already uses `cx23` server type (2 vCPU, 4GB RAM, 40GB NVMe at EUR3.49/month) and supports `snapshotId` in `ServerSpec`, meaning VPS creation from golden snapshots is already wired through the provider interface. DigitalOcean is already implemented as the fallback provider. The pool manager is a new orchestration layer that lives in the API service and calls the provisioner tool via HTTP (hub-and-spoke pattern).

**Primary recommendation:** Build the Packer template and phone-home daemon as new artifacts, extend the API service with pool management and WebSocket endpoint, and leverage the existing provisioner tool's CloudProvider interface unchanged.

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions
- WebSocket phone-home model -- VPS daemon maintains persistent WebSocket connection to central API
- Standalone systemd service (Node.js), independent of OpenClaw -- can report even if OpenClaw crashes
- Structured telemetry: CPU, memory, disk, OpenClaw process status, web app status -- real-time fleet visibility
- On disconnect: mark unhealthy, alert operator (email/Telegram). No automatic recovery actions -- manual investigation only
- Central pushes commands (configure user, update, etc.) over the WebSocket channel
- Minimal snapshot philosophy: OS + software installed, ALL configuration pushed at assignment time via WebSocket
- Ubuntu 24.04 LTS base image
- Snapshot includes: OpenClaw (pinned version, Node.js 22), Caddy (for on-demand TLS), phone-home daemon, systemd services with auto-restart, cgroup memory limits, firewall rules
- Snapshot does NOT include: user-specific config, LLM keys, agent name, persona, domain config -- all pushed at assignment
- Built with Packer (automated, reproducible, version-controlled)
- Hybrid model: platform-owned keys pushed by default at assignment, users can optionally bring their own keys
- Keys pushed via WebSocket during assignment configuration
- Keys stored on VPS only, never in snapshot
- Configurable target pool size (start small for beta, scale up as signups grow)
- VPS tier: CX22 (2 vCPU, 4GB RAM, ~EUR5/month) -- sufficient for OpenClaw + Caddy + web app
- Event-triggered replenishment: when a VPS is claimed, check pool size, create new one if below target
- No recycling or churn logic for v1 -- VPS lives as long as user pays. Billing is deferred
- Hetzner is always primary provider
- Fallback provider used only when Hetzner API fails or returns capacity errors
- Fallback provider decided during research phase (DigitalOcean, Vultr, or other)
- Fallback pool is on-demand only -- no idle warm VPSes on fallback provider
- Unified provider interface from the start: abstract provider layer with Hetzner adapter first, fallback adapter added when provider is chosen

### Claude's Discretion
- WebSocket protocol design (message format, reconnection strategy, heartbeat interval)
- Packer template structure and build pipeline
- Specific cgroup limits and LLM cost circuit breaker thresholds
- Firewall rule specifics (which ports, rate limiting)
- Phone-home daemon implementation details

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INFRA-01 | Platform maintains a pool of pre-warmed VPSes ready for instant assignment | Pool manager service in API, event-triggered replenishment, configurable target size |
| INFRA-02 | VPS pool supports multiple providers (Hetzner primary + at least one fallback) | Existing CloudProvider interface with Hetzner + DigitalOcean; DO as fallback with on-demand only |
| INFRA-03 | Each pre-warmed VPS boots from a golden snapshot with OpenClaw, Caddy, and security hardening | Packer HCL template with hcloud builder, shell provisioners for software installation |
| INFRA-05 | Central platform can reach user VPSes for health checks, updates, and management | WebSocket phone-home daemon on VPS connects to Fastify API via @fastify/websocket |
| INFRA-06 | Golden snapshot includes systemd services with auto-restart, cgroup memory limits, and LLM cost safeguards | systemd unit files with MemoryMax, Restart=always; LLM circuit breaker in OpenClaw config |
| SECR-01 | Each VPS is single-tenant -- only the user who created the agent has access | Firewall rules + no shared credentials; each VPS has unique phone-home token |
| SECR-02 | Platform secrets never exposed to user VPS environments | Minimal snapshot philosophy; API keys pushed only at assignment, never baked in |
| SECR-04 | VPS runs with strict firewall rules -- inbound limited to authenticated channels only | UFW deny-all-incoming + allow HTTPS (443) only; SSH removed post-provisioning |

</phase_requirements>

## Standard Stack

### Core
| Library/Tool | Version | Purpose | Why Standard |
|-------------|---------|---------|--------------|
| Packer | latest (1.11+) | Golden snapshot creation | HashiCorp standard for immutable image builds; HCL templates, version-controlled |
| packer-plugin-hcloud | ~> 1 | Hetzner Cloud builder for Packer | Official Hetzner-maintained plugin |
| packer-plugin-digitalocean | latest | DigitalOcean builder for Packer | Official DO-maintained plugin |
| @fastify/websocket | 11.x | WebSocket endpoint on central API | Official Fastify plugin, built on ws@8, supports hooks/auth |
| ws | 8.x | WebSocket client in phone-home daemon | Standard Node.js WebSocket library, ping/pong support built-in |
| Caddy | 2.x | Reverse proxy with on-demand TLS on VPS | Automatic HTTPS, on-demand TLS for dynamic domains |
| UFW | (system) | Firewall on VPS | Standard Ubuntu firewall frontend, simple deny-all + allow rules |

### Supporting
| Library/Tool | Version | Purpose | When to Use |
|-------------|---------|---------|-------------|
| pino | 9.x | Structured JSON logging (already in project) | All services and daemon |
| zod | 3.24+ | Schema validation for WebSocket messages | Message protocol validation |
| drizzle-orm | 0.38+ | Database schema for pool state (already in API) | Pool VPS tracking table |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| DigitalOcean (fallback) | Vultr | DO already implemented in provisioner; Vultr would require new provider implementation. DO snapshot support, API quality, and pricing ($0.06/GB/mo snapshots) are adequate. **Recommendation: Use DigitalOcean as fallback -- already implemented.** |
| UFW | Hetzner Cloud Firewalls API | Hetzner firewalls apply at network level (before traffic reaches VPS), but are Hetzner-specific. UFW works across all providers. **Use both: Hetzner firewall for network-level + UFW on-VPS for defense-in-depth.** |
| ws (on VPS daemon) | Bun WebSocket | VPS runs Node.js 22, not Bun. ws is the standard Node.js WebSocket library. |

**Installation (central platform):**
```bash
# In services/api
bun add @fastify/websocket
```

**Packer installation (local dev machine):**
```bash
# macOS
brew install packer
# then in packer/ directory
packer init .
```

## Architecture Patterns

### Recommended Project Structure
```
tools/provisioner/         # EXISTING - CloudProvider interface, Hetzner/DO adapters
  src/providers/
    interface.ts           # CloudProvider contract (DO NOT CHANGE)
    hetzner.ts             # Hetzner implementation (already done)
    digitalocean.ts        # DigitalOcean implementation (already done)

services/api/              # EXISTING - Fastify API service
  src/
    db/
      schema.ts            # ADD: vps_pool table
    routes/
      pool.ts              # NEW: pool management endpoints
    ws/
      handler.ts           # NEW: WebSocket phone-home handler
      connections.ts       # NEW: active connection registry
      protocol.ts          # NEW: message type definitions
    pool/
      manager.ts           # NEW: pool sizing logic, replenishment

packer/                    # NEW: golden snapshot build
  hetzner.pkr.hcl          # Packer template for Hetzner
  digitalocean.pkr.hcl     # Packer template for DigitalOcean
  variables.pkr.hcl        # Shared variables
  scripts/
    base.sh                # OS updates, security hardening
    node.sh                # Node.js 22 installation
    openclaw.sh            # OpenClaw installation
    caddy.sh               # Caddy installation
    daemon.sh              # Phone-home daemon installation
    firewall.sh            # UFW rules
    cleanup.sh             # Cloud-init cleanup, disk trim

tools/phone-home-daemon/   # NEW: VPS-side daemon (Node.js, NOT Bun)
  src/
    index.ts               # Entry point
    telemetry.ts           # System metrics collection
    connection.ts          # WebSocket client with reconnection
    commands.ts            # Command handler (configure, update, etc.)
  package.json             # Node.js deps (ws, pino)
  shikigami-daemon.service # systemd unit file
```

### Pattern 1: Pool Manager (Event-Triggered Replenishment)
**What:** The API service maintains a target pool size. When a VPS is claimed (assigned to a user), the pool manager checks if the pool is below the target and triggers creation of a replacement.
**When to use:** Every time a VPS is claimed or a VPS is found unhealthy and removed.
**Example:**
```typescript
// services/api/src/pool/manager.ts
interface PoolConfig {
  targetSize: number;
  snapshotId: string;
  region: string;
  sshKeyIds: string[];
}

async function checkAndReplenish(config: PoolConfig): Promise<void> {
  const available = await db.select()
    .from(vpsPool)
    .where(eq(vpsPool.status, 'available'));

  const deficit = config.targetSize - available.length;
  if (deficit <= 0) return;

  for (let i = 0; i < deficit; i++) {
    // Call provisioner tool via HTTP (hub-and-spoke)
    const result = await provisionerClient.createServer({
      name: `shikigami-pool-${Date.now()}`,
      region: config.region,
      sshKeyIds: config.sshKeyIds,
      snapshotId: config.snapshotId,
      labels: { role: 'pool', status: 'warming' },
    });
    if (result.ok) {
      await db.insert(vpsPool).values({
        serverId: result.data.serverId,
        jobId: result.data.jobId,
        provider: 'hetzner',
        status: 'provisioning',
      });
    }
  }
}
```

### Pattern 2: WebSocket Phone-Home Protocol
**What:** Each VPS runs a daemon that maintains a persistent WebSocket connection to the central API. The daemon sends telemetry and receives commands.
**When to use:** All central-to-VPS communication flows through this channel.
**Example (message protocol):**
```typescript
// Shared protocol types (used by both API and daemon)
type DaemonMessage =
  | { type: 'register'; serverId: string; token: string }
  | { type: 'heartbeat'; metrics: SystemMetrics }
  | { type: 'status'; openclaw: ServiceStatus; caddy: ServiceStatus }
  | { type: 'command_result'; commandId: string; result: Result<unknown> };

type CentralMessage =
  | { type: 'configure'; commandId: string; config: VpsConfig }
  | { type: 'update'; commandId: string; packages: string[] }
  | { type: 'health_check'; commandId: string }
  | { type: 'shutdown'; commandId: string; reason: string };

interface SystemMetrics {
  cpuPercent: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  uptimeSeconds: number;
}

type ServiceStatus = 'running' | 'stopped' | 'failed' | 'unknown';
```

### Pattern 3: Phone-Home Daemon Reconnection
**What:** The VPS daemon uses exponential backoff with jitter for reconnection. Never gives up.
**When to use:** Always -- the daemon must be resilient to network interruptions and API restarts.
**Example:**
```typescript
// tools/phone-home-daemon/src/connection.ts
import WebSocket from 'ws';

const INITIAL_DELAY_MS = 1000;
const MAX_DELAY_MS = 60000;
const HEARTBEAT_INTERVAL_MS = 30000;
const PONG_TIMEOUT_MS = 10000;

function connect(url: string, token: string): void {
  let retryCount = 0;
  let heartbeatTimer: NodeJS.Timer | null = null;
  let pongTimer: NodeJS.Timer | null = null;

  function createConnection(): void {
    const ws = new WebSocket(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    ws.on('open', () => {
      retryCount = 0; // Reset on successful connection
      ws.send(JSON.stringify({ type: 'register', serverId, token }));
      startHeartbeat(ws);
    });

    ws.on('pong', () => {
      if (pongTimer) clearTimeout(pongTimer);
    });

    ws.on('close', () => {
      stopHeartbeat();
      scheduleReconnect();
    });

    ws.on('error', () => {
      // Will trigger 'close' event
    });
  }

  function startHeartbeat(ws: WebSocket): void {
    heartbeatTimer = setInterval(() => {
      ws.ping();
      pongTimer = setTimeout(() => {
        ws.terminate(); // Force close, triggers reconnect
      }, PONG_TIMEOUT_MS);
    }, HEARTBEAT_INTERVAL_MS);
  }

  function scheduleReconnect(): void {
    const delay = Math.min(
      INITIAL_DELAY_MS * Math.pow(2, retryCount) + Math.random() * 1000,
      MAX_DELAY_MS,
    );
    retryCount++;
    setTimeout(createConnection, delay);
  }

  createConnection();
}
```

### Anti-Patterns to Avoid
- **Storing pool state in provisioner:** The provisioner is stateless by design (see its CLAUDE.md). Pool state belongs in the API service's PostgreSQL database.
- **Polling for VPS status:** Do not poll Hetzner API for VPS health. Use the WebSocket phone-home for real-time status. Only poll Hetzner as a fallback for VPSes that never connect.
- **Baking secrets into snapshots:** Never include API keys, tokens, or configuration in the Packer image. All pushed at assignment time.
- **Running Bun on VPS:** OpenClaw requires Node.js 22. Bun stays on central platform only.
- **Tools calling tools:** The provisioner never calls the API service. The API service orchestrates everything (hub-and-spoke).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Image creation automation | Custom scripts to SSH and snapshot | Packer with hcloud plugin | Packer handles SSH, provisioning, snapshotting, cleanup atomically. Custom scripts are brittle. |
| TLS certificate management | Let's Encrypt + certbot setup | Caddy on-demand TLS | Caddy handles certificate issuance, renewal, OCSP stapling automatically. Zero config per domain. |
| WebSocket server on Fastify | Raw ws server alongside Fastify | @fastify/websocket plugin | Integrates with Fastify hooks, auth middleware, and lifecycle. Route-based WebSocket handlers. |
| WebSocket reconnection | Custom retry logic from scratch | Exponential backoff with jitter pattern (ws + setTimeout) | Well-known pattern; ws provides ping/pong natively. No extra library needed for this simple case. |
| Firewall management | Raw iptables rules | UFW + Hetzner Cloud Firewalls | UFW is the standard Ubuntu abstraction; Hetzner firewalls add network-level defense. |
| cgroup resource limits | Manual cgroup filesystem manipulation | systemd service directives (MemoryMax, CPUQuota) | systemd integrates with cgroup v2 natively on Ubuntu 24.04. |
| System metrics collection | Custom /proc parsing | Node.js os module + child_process for systemctl | os.cpus(), os.totalmem(), os.freemem() cover basics; systemctl for service status. |

**Key insight:** This phase integrates many well-solved problems (image building, TLS, firewalls, process management). The complexity is in orchestration, not in any single component.

## Common Pitfalls

### Pitfall 1: Packer SSH Connection Timeout
**What goes wrong:** Packer fails to SSH into the new Hetzner server during image build.
**Why it happens:** Server not fully booted, cloud-init still running, or SSH not ready. Default SSH timeout may be too short.
**How to avoid:** Set `ssh_timeout` to at least `5m` in Packer template. Add `pause_before` between provisioners if needed. Use `ssh_username = "root"` (Hetzner default).
**Warning signs:** "Timeout waiting for SSH" errors during `packer build`.

### Pitfall 2: Snapshot Size Bloat
**What goes wrong:** Golden snapshot is larger than necessary, increasing creation time and storage cost.
**Why it happens:** Package caches, log files, cloud-init artifacts, and temporary files left in the image.
**How to avoid:** Add a cleanup provisioner script as the final step: `apt-get clean`, `rm -rf /var/cache/apt/*`, `truncate -s 0 /var/log/*`, `fstrim --all`.
**Warning signs:** Snapshot size > 2GB for what should be a minimal install.

### Pitfall 3: WebSocket Connection Limits
**What goes wrong:** Central API runs out of file descriptors or memory as fleet grows.
**Why it happens:** Each WebSocket connection consumes a file descriptor and memory for the socket buffer.
**How to avoid:** Set `ulimit -n` appropriately on the API server. Monitor connection count. For beta scale (< 100 VPSes), this is not a concern. Plan for horizontal scaling if needed later.
**Warning signs:** "EMFILE: too many open files" errors.

### Pitfall 4: Caddy On-Demand TLS Abuse
**What goes wrong:** Attackers request certificates for arbitrary domains, exhausting Let's Encrypt rate limits.
**Why it happens:** On-demand TLS without an `ask` endpoint issues certificates for any domain in the TLS handshake.
**How to avoid:** Always configure the `on_demand_tls { ask }` global option pointing to a validation endpoint. The endpoint checks if the domain belongs to an assigned VPS.
**Warning signs:** Unexpected certificate issuance in Caddy logs, Let's Encrypt rate limit errors.

### Pitfall 5: Phone-Home Daemon Crash Loop
**What goes wrong:** Daemon crashes repeatedly and systemd stops restarting it.
**Why it happens:** Default systemd `StartLimitBurst` (5 starts in 10 seconds) exceeded.
**How to avoid:** Set `StartLimitIntervalSec=0` in the systemd unit to disable the burst limit, or increase `StartLimitBurst`. The daemon's own exponential backoff handles reconnection; systemd only needs to restart on actual process crashes.
**Warning signs:** `systemctl status shikigami-daemon` showing "start-limit-hit".

### Pitfall 6: Server Type Mismatch (CX22 vs CX23)
**What goes wrong:** The CONTEXT.md mentions CX22, but the existing provisioner code uses `cx23`.
**Why it happens:** Hetzner introduced CX23 as a newer generation (Gen3) replacing CX22. CX23 has the same specs (2 vCPU, 4GB, 40GB) at a lower price (EUR3.49 vs EUR5).
**How to avoid:** Use `cx23` (the server_type already in the provisioner code). It is the current-generation equivalent of what was described as CX22 in the context discussion.
**Warning signs:** Hetzner API returning "invalid server_type" if CX22 is deprecated.

### Pitfall 7: DigitalOcean Snapshot Region Lock
**What goes wrong:** Cannot create a droplet from a snapshot in a different region.
**Why it happens:** DigitalOcean snapshots are region-bound by default. Must explicitly transfer to other regions.
**How to avoid:** After creating a DO snapshot, transfer it to target regions via the API. Or accept that fallback DO VPSes are only available in the snapshot's region.
**Warning signs:** "Snapshot not found in region" errors when creating fallback VPSes.

## Code Examples

### Packer HCL Template for Hetzner Golden Snapshot
```hcl
# packer/hetzner.pkr.hcl
packer {
  required_plugins {
    hcloud = {
      source  = "github.com/hetznercloud/hcloud"
      version = "~> 1"
    }
  }
}

variable "hcloud_token" {
  type      = string
  sensitive = true
  default   = env("HCLOUD_TOKEN")
}

variable "snapshot_name" {
  type    = string
  default = "shikigami-golden-{{timestamp}}"
}

source "hcloud" "golden" {
  token       = var.hcloud_token
  image       = "ubuntu-24.04"
  location    = "hel1"
  server_type = "cx23"
  ssh_username = "root"
  snapshot_name = var.snapshot_name
  snapshot_labels = {
    role    = "golden"
    project = "shikigami"
  }
}

build {
  sources = ["source.hcloud.golden"]

  provisioner "shell" {
    script = "scripts/base.sh"
  }

  provisioner "shell" {
    script = "scripts/node.sh"
  }

  provisioner "shell" {
    script = "scripts/openclaw.sh"
  }

  provisioner "shell" {
    script = "scripts/caddy.sh"
  }

  provisioner "file" {
    source      = "../tools/phone-home-daemon/dist/"
    destination = "/opt/shikigami-daemon/"
  }

  provisioner "file" {
    source      = "files/shikigami-daemon.service"
    destination = "/etc/systemd/system/shikigami-daemon.service"
  }

  provisioner "shell" {
    script = "scripts/firewall.sh"
  }

  provisioner "shell" {
    script = "scripts/cleanup.sh"
  }
}
```

### Systemd Unit File for Phone-Home Daemon
```ini
# packer/files/shikigami-daemon.service
[Unit]
Description=Shikigami Phone-Home Daemon
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/node /opt/shikigami-daemon/index.js
Restart=always
RestartSec=5
StartLimitIntervalSec=0
MemoryMax=128M
CPUQuota=10%
Environment=NODE_ENV=production
EnvironmentFile=-/etc/shikigami/daemon.env
StandardOutput=journal
StandardError=journal
SyslogIdentifier=shikigami-daemon

[Install]
WantedBy=multi-user.target
```

### Systemd Unit File for OpenClaw
```ini
# packer/files/openclaw.service
[Unit]
Description=OpenClaw AI Agent Gateway
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=shikigami
ExecStart=/usr/bin/openclaw gateway
Restart=always
RestartSec=10
MemoryMax=2048M
CPUQuota=80%
Environment=NODE_ENV=production
Environment=OPENCLAW_HOME=/home/shikigami/.openclaw
WorkingDirectory=/home/shikigami
StandardOutput=journal
StandardError=journal
SyslogIdentifier=openclaw

[Install]
WantedBy=multi-user.target
```

### Caddy On-Demand TLS Configuration
```
# Caddyfile installed on VPS
{
    on_demand_tls {
        ask http://localhost:18790/ask
    }
}

https:// {
    tls {
        on_demand
    }
    reverse_proxy localhost:18789
}
```

The `/ask` endpoint runs on the phone-home daemon (port 18790) and validates that the requested domain matches the configured domain for this VPS. Returns 200 if valid, 403 if not.

### UFW Firewall Rules Script
```bash
#!/bin/bash
# packer/scripts/firewall.sh
set -euo pipefail

# Reset UFW to defaults
ufw --force reset

# Default policies: deny incoming, allow outgoing
ufw default deny incoming
ufw default allow outgoing

# Allow HTTPS only (Caddy handles TLS)
ufw allow 443/tcp

# Temporarily allow SSH for Packer provisioning
# This rule will be REMOVED in cleanup.sh after provisioning
# SSH access is not needed post-provisioning (WebSocket phone-home handles management)
# ufw allow 22/tcp  -- DO NOT ENABLE in final image

# Enable UFW
ufw --force enable

echo "Firewall configured: deny-all-incoming, allow 443/tcp only"
```

### Fastify WebSocket Handler for Phone-Home
```typescript
// services/api/src/ws/handler.ts
import type { FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';

export async function wsRoutes(fastify: FastifyInstance) {
  await fastify.register(websocket);

  fastify.get('/ws/daemon', { websocket: true }, (socket, req) => {
    const logger = fastify.log.child({ remote: req.ip });

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        // Validate with Zod schema
        // Handle message by type: register, heartbeat, status, command_result
      } catch (e) {
        logger.warn({ err: e }, 'Invalid WebSocket message');
      }
    });

    socket.on('close', () => {
      // Remove from connection registry
      // Mark VPS as disconnected
      // Start disconnect timer for unhealthy alert
    });
  });
}
```

### Database Schema for VPS Pool
```typescript
// services/api/src/db/schema.ts (additions)
import { pgEnum, pgTable, text, timestamp, uuid, integer } from 'drizzle-orm/pg-core';

export const vpsStatusEnum = pgEnum('vps_status', [
  'provisioning',   // Being created by provider
  'warming',        // Created, waiting for phone-home
  'available',      // In pool, ready for assignment
  'assigned',       // Claimed by a user
  'unhealthy',      // Failed health check or disconnected
  'deleting',       // Being destroyed
]);

export const vpsPool = pgTable('vps_pool', {
  id: uuid('id').defaultRandom().primaryKey(),
  serverId: text('server_id').notNull(),       // Provider server ID
  provider: text('provider').notNull(),         // 'hetzner' | 'digitalocean'
  ipv4: text('ipv4'),
  region: text('region').notNull(),
  status: vpsStatusEnum('status').notNull().default('provisioning'),
  userId: uuid('user_id').references(() => users.id),  // null if in pool
  snapshotId: text('snapshot_id').notNull(),
  jobId: text('job_id'),                        // Provisioning job ID
  lastHeartbeat: timestamp('last_heartbeat'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  assignedAt: timestamp('assigned_at'),
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| CX22 server type | CX23 (Gen3 shared vCPU) | Oct 2025 | Same specs, lower price (EUR3.49/mo). CX22 may be deprecated. Use `cx23`. |
| cgroup v1 | cgroup v2 (unified) | Ubuntu 22.04+ | systemd directives (MemoryMax, CPUQuota) work natively. No manual cgroup setup needed. |
| Packer JSON templates | HCL2 templates (.pkr.hcl) | Packer 1.7+ | HCL2 is the current standard. JSON still supported but new features are HCL-only. |
| Manual TLS with certbot | Caddy on-demand TLS | Caddy 2.x | Zero-config per-domain TLS. Must configure `ask` endpoint to prevent abuse. |
| @fastify/websocket v4 | @fastify/websocket v11 | 2024 | Built on ws@8. Compatible with Fastify v5. Route-level websocket handlers. |

**Deprecated/outdated:**
- CX22 Hetzner server type: Replaced by CX23 (Gen3). Use `cx23` in all configurations.
- Packer JSON templates: Use HCL2 format exclusively.
- `interval` and `burst` options in Caddy `on_demand_tls`: Explicitly NOT recommended by Caddy docs. Use `ask` endpoint instead.

## Open Questions

1. **SSH access during Packer build vs. production**
   - What we know: Packer needs SSH to provision the image. Production VPSes should not have SSH open.
   - What's unclear: Whether to remove SSH completely from the golden image or keep it behind a Hetzner Cloud Firewall rule that blocks all inbound (as an emergency backdoor).
   - Recommendation: Keep sshd installed but do NOT open port 22 in UFW. Hetzner Cloud Console provides emergency access. SSH can be enabled manually via console if needed. This keeps the attack surface minimal while preserving escape hatch.

2. **LLM Cost Circuit Breaker Implementation**
   - What we know: OpenClaw itself supports model configuration and failover. The circuit breaker should prevent runaway costs.
   - What's unclear: Whether to implement at the OpenClaw config level (model rate limits) or as an external proxy/wrapper.
   - Recommendation: Use OpenClaw's native gateway configuration with conservative token limits. If a user exceeds limits, the OpenClaw gateway will reject requests. No custom circuit breaker code needed for v1 -- configure `maxTokensPerMinute` or equivalent in the OpenClaw config pushed at assignment.

3. **Phone-home daemon auth token provisioning**
   - What we know: Each VPS needs a unique token to authenticate with the central API. Token cannot be in the snapshot.
   - What's unclear: How to deliver the initial token before the daemon can connect.
   - Recommendation: Use Hetzner's `user_data` (cloud-init) to write the token to `/etc/shikigami/daemon.env` on first boot. Cloud-init runs once on first boot and the data is passed via the Hetzner API at server creation time. The provisioner already supports `userData` in `ServerSpec`.

4. **Caddy ask endpoint location**
   - What we know: Caddy needs an `ask` endpoint to validate domains for on-demand TLS.
   - What's unclear: Whether the ask endpoint should be on the phone-home daemon, OpenClaw gateway, or a separate service.
   - Recommendation: Put it on the phone-home daemon (port 18790, localhost only). The daemon knows the assigned domain name (pushed via configure command). Simple constant-time lookup. Caddy connects to localhost -- no network exposure.

## Sources

### Primary (HIGH confidence)
- Hetzner Cloud Packer Plugin: [Official docs](https://developer.hashicorp.com/packer/integrations/hetznercloud/hcloud/latest/components/builder/hcloud) - Builder configuration, parameters, examples
- Caddy on-demand TLS: [Official docs](https://caddyserver.com/docs/caddyfile/options) - Global `on_demand_tls` configuration, ask endpoint
- Caddy TLS directive: [Official docs](https://caddyserver.com/docs/caddyfile/directives/tls) - `on_demand` subdirective, security warnings
- @fastify/websocket: [GitHub README](https://github.com/fastify/fastify-websocket) - Route handlers, hooks, TypeScript, error handling
- ws library: [GitHub docs](https://github.com/websockets/ws/blob/master/doc/ws.md) - Ping/pong API, connection events, autoPong
- Existing codebase: `tools/provisioner/` - CloudProvider interface, Hetzner/DO implementations, ServerSpec with snapshotId
- Existing codebase: `services/api/` - Fastify v5.2, Drizzle ORM, PostgreSQL, Clerk auth
- OpenClaw reference: `.planning/research/OPENCLAW-REFERENCE.md` - Installation, config, gateway, channels

### Secondary (MEDIUM confidence)
- Hetzner CX23 specs: [VPS Benchmarks](https://www.vpsbenchmarks.com/hosters/hetzner/plans/cx22), [Spare Cores](https://sparecores.com/server/hcloud/cx23) - 2 vCPU, 4GB, 40GB, EUR3.49/mo
- systemd cgroup v2: [Ubuntu security docs](https://documentation.ubuntu.com/security/security-features/privilege-restriction/cgroups/) - MemoryMax, CPUQuota directives
- UFW: [DigitalOcean tutorial](https://www.digitalocean.com/community/tutorials/how-to-set-up-a-firewall-with-ufw-on-ubuntu) - deny-all + allow rules, SSH before enable
- DigitalOcean snapshots: [DO docs](https://docs.digitalocean.com/products/snapshots/details/pricing/) - $0.06/GB/mo, region-bound
- Hetzner Firewalls API: [Community docs](https://hetzner.ljchuello.com/functions-and-methods/firewalls) - Rule structure, apply_to resources

### Tertiary (LOW confidence)
- LLM circuit breaker patterns: [Various blog posts](https://leapcell.io/blog/fortifying-node-js-apis-with-rate-limiting-and-circuit-breakers) - opossum library, token bucket pattern. Not needed for v1 if OpenClaw config suffices.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All tools are well-established, documented, and already partially implemented in the codebase
- Architecture: HIGH - Hub-and-spoke pattern, provider abstraction, and WebSocket phone-home are well-understood patterns with clear implementation paths
- Pitfalls: HIGH - Common issues documented from official docs and community experience
- VPS server type: MEDIUM - CX22 vs CX23 naming needs confirmation; CX23 is current but CX22 may still be valid
- LLM circuit breaker: MEDIUM - Deferred to OpenClaw native config; may need custom solution later

**Research date:** 2026-02-23
**Valid until:** 2026-03-23 (30 days - stable technologies, Hetzner pricing may shift)
