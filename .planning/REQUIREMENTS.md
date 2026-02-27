# Requirements: ClawdBot Managed Hosting v2

**Defined:** 2026-02-26
**Core Value:** Users can go from payment to a working OpenClaw AI dashboard in minutes, with zero technical setup.

## v1 Requirements

Requirements for v2 milestone. Each maps to roadmap phases.

### Go Provisioner

- [x] **PROV-01**: Go service creates Hetzner VM via hcloud-go v2 with correct server type matching user's plan
- [x] **PROV-02**: Go service destroys Hetzner VM and cleans up all associated resources (server, volume, SSH key)
- [x] **PROV-03**: Go service exposes HTTP API with endpoints for provision, deprovision, and status
- [x] **PROV-04**: Go service returns provisioning status (pending, creating, configuring, ready, failed) via polling
- [x] **PROV-05**: Go service implements Provider interface abstracting cloud operations for future multi-provider support
- [x] **PROV-06**: Go service tags all Hetzner resources with instance ID and managed-by label for orphan reconciliation
- [x] **PROV-07**: Go service cleans up partial resources on provisioning failure (compensating transactions)

### OpenClaw Configuration

- [x] **OCFG-01**: Cloud-init installs base packages (Node.js, OpenClaw) on VM boot
- [x] **OCFG-02**: Go service SSHes into VM after boot and waits for cloud-init completion before configuring
- [x] **OCFG-03**: Go service generates unique 256-bit token per instance and configures OpenClaw gateway with token auth
- [x] **OCFG-04**: Go service sets OpenClaw gateway bind address to 0.0.0.0 (not loopback default)
- [x] **OCFG-05**: Go service configures and enables OpenClaw as a systemd service
- [x] **OCFG-06**: Go service verifies OpenClaw is reachable on port 18789 from public IP before marking instance as ready

### Fastify Integration

- [x] **INTG-01**: Fastify API calls Go provisioner service via HTTP to create instances (replacing direct Hetzner API calls)
- [x] **INTG-02**: Fastify API calls Go provisioner service to destroy instances
- [x] **INTG-03**: BullMQ provision job polls Go service for status and updates instance record in PostgreSQL
- [x] **INTG-04**: Instance DB record stores encrypted OpenClaw token (AES-256-GCM, same pattern as SSH keys)
- [x] **INTG-05**: Instance DB record stores dashboard URL (http://IP:18789/#token=TOKEN)
- [x] **INTG-06**: Instance API response includes dashboardUrl field when instance is running
- [x] **INTG-07**: Provisioning complete email (via Resend) includes dashboard URL

### Frontend

- [x] **FRNT-01**: Terminal UI removed (xterm.js components, terminal routes, ssh2 bridge endpoint)
- [x] **FRNT-02**: Instance detail page shows "Open Dashboard" button that opens http://IP:18789/#token=TOKEN in new tab
- [x] **FRNT-03**: Instance detail page shows copy-to-clipboard button for dashboard URL
- [x] **FRNT-04**: Instance management view simplified (no terminal-related controls or status)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Security Hardening

- **SECR-01**: Token rotation endpoint (regenerate token, update OpenClaw config, restart gateway)
- **SECR-02**: Firewall automation on VPS (ufw rules applied during provisioning)

### Access

- **ACCS-01**: Custom subdomain per instance (nick.runclaw.ai) with wildcard DNS
- **ACCS-02**: TLS via Caddy on VPS with automatic Let's Encrypt certificates
- **ACCS-03**: OIDC/trusted-proxy auth via oauth2-proxy per instance

### Reliability

- **RELY-01**: Provisioning retry on transient failures (Hetzner API errors, SSH timeouts)
- **RELY-02**: Stuck-job detection and recovery for provisioning jobs
- **RELY-03**: Orphan reconciliation cron (find and clean up untracked Hetzner resources)

### Multi-Provider

- **MPVD-01**: DigitalOcean provider implementation using godo
- **MPVD-02**: Vultr provider implementation using govultr

### Backup

- **BKUP-01**: Automated backup system (SSH + restic to Hetzner Storage Box)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature                         | Reason                                                  |
| ------------------------------- | ------------------------------------------------------- |
| Terminal / SSH access for users | Replaced by OpenClaw dashboard; reduces attack surface  |
| Shared multi-tenant VMs         | Destroys isolation; security risk                       |
| In-platform AI chat UI          | Duplicates OpenClaw's own dashboard; maintenance burden |
| Mobile app                      | Web-first; direct URL works on mobile browsers          |
| Video/media hosting on VPS      | Not relevant to AI gateway use case                     |
| Multi-provider at launch        | Go interface prepared but only Hetzner implemented      |
| OIDC auth at launch             | Token auth sufficient for v2; deferred to future        |
| Backup system at launch         | Complex, not critical for initial v2 launch             |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase   | Status   |
| ----------- | ------- | -------- |
| PROV-01     | Phase 1 | Complete |
| PROV-02     | Phase 1 | Complete |
| PROV-03     | Phase 1 | Complete |
| PROV-04     | Phase 1 | Complete |
| PROV-05     | Phase 1 | Complete |
| PROV-06     | Phase 1 | Complete |
| PROV-07     | Phase 1 | Complete |
| OCFG-01     | Phase 2 | Complete |
| OCFG-02     | Phase 2 | Complete |
| OCFG-03     | Phase 2 | Complete |
| OCFG-04     | Phase 2 | Complete |
| OCFG-05     | Phase 2 | Complete |
| OCFG-06     | Phase 2 | Complete |
| INTG-01     | Phase 3 | Complete |
| INTG-02     | Phase 3 | Complete |
| INTG-03     | Phase 3 | Complete |
| INTG-04     | Phase 3 | Complete |
| INTG-05     | Phase 3 | Complete |
| INTG-06     | Phase 3 | Complete |
| INTG-07     | Phase 3 | Complete |
| FRNT-01     | Phase 4 | Complete |
| FRNT-02     | Phase 4 | Complete |
| FRNT-03     | Phase 4 | Complete |
| FRNT-04     | Phase 4 | Complete |

**Coverage:**

- v1 requirements: 24 total
- Mapped to phases: 24
- Unmapped: 0

---

_Requirements defined: 2026-02-26_
_Last updated: 2026-02-26 after roadmap creation_
