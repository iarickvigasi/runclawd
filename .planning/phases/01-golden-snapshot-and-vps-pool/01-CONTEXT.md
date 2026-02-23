# Phase 1: Golden Snapshot and VPS Pool - Context

**Gathered:** 2026-02-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Pre-warmed VPS pool with OpenClaw, Caddy, security hardening, and central-to-VPS management. Extends the existing provisioner tool. Produces infrastructure that Phase 2 (naming/assignment) and Phase 3 (web app/agent) build on. Does NOT include user-facing flows, DNS routing, or the web app itself.

</domain>

<decisions>
## Implementation Decisions

### Central-to-VPS Communication
- WebSocket phone-home model — VPS daemon maintains persistent WebSocket connection to central API
- Standalone systemd service (Node.js), independent of OpenClaw — can report even if OpenClaw crashes
- Structured telemetry: CPU, memory, disk, OpenClaw process status, web app status — real-time fleet visibility
- On disconnect: mark unhealthy, alert operator (email/Telegram). No automatic recovery actions — manual investigation only
- Central pushes commands (configure user, update, etc.) over the WebSocket channel

### Golden Snapshot Contents
- Minimal snapshot philosophy: OS + software installed, ALL configuration pushed at assignment time via WebSocket
- Ubuntu 24.04 LTS base image
- Snapshot includes: OpenClaw (pinned version, Node.js 22), Caddy (for on-demand TLS), phone-home daemon, systemd services with auto-restart, cgroup memory limits, firewall rules
- Snapshot does NOT include: user-specific config, LLM keys, agent name, persona, domain config — all pushed at assignment
- Built with Packer (automated, reproducible, version-controlled)

### LLM API Keys
- Hybrid model: platform-owned keys pushed by default at assignment, users can optionally bring their own keys for higher limits or preferred providers
- Keys pushed via WebSocket during assignment configuration
- Keys stored on VPS only, never in snapshot

### Pool Sizing and Lifecycle
- Configurable target pool size (start small for beta, scale up as signups grow)
- VPS tier: CX22 (2 vCPU, 4GB RAM, ~EUR5/month) — sufficient for OpenClaw + Caddy + web app
- Event-triggered replenishment: when a VPS is claimed, check pool size, create new one if below target
- No recycling or churn logic for v1 — VPS lives as long as user pays. Billing is deferred.

### Multi-Provider Strategy
- Hetzner is always primary provider
- Fallback provider used only when Hetzner API fails or returns capacity errors
- Fallback provider decided during research phase (DigitalOcean, Vultr, or other — evaluate API quality, pricing, snapshot support)
- Fallback pool is on-demand only — no idle warm VPSes on fallback provider
- Unified provider interface from the start: abstract provider layer with Hetzner adapter first, fallback adapter added when provider is chosen

### Claude's Discretion
- WebSocket protocol design (message format, reconnection strategy, heartbeat interval)
- Packer template structure and build pipeline
- Specific cgroup limits and LLM cost circuit breaker thresholds
- Firewall rule specifics (which ports, rate limiting)
- Phone-home daemon implementation details

</decisions>

<specifics>
## Specific Ideas

- Existing provisioner tool (`tools/provisioner`) already handles Hetzner VPS creation — extend it rather than rebuild
- OpenClaw requires Node.js 22+ on VPSes (NOT Bun) — Bun stays on central platform only
- OpenClaw reference doc at `.planning/research/OPENCLAW-REFERENCE.md` covers installation, config format, and all native features
- Central API is Fastify — WebSocket endpoint fits naturally into existing service

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-golden-snapshot-and-vps-pool*
*Context gathered: 2026-02-23*
