# Roadmap: ClawdBot Managed Hosting v2

## Overview

This roadmap delivers the v1-to-v2 pivot from terminal-based SSH access to browser-based OpenClaw AI dashboards. The work flows through four phases: build the Go provisioner that manages Hetzner VMs, add SSH-based OpenClaw configuration to those VMs, wire the existing Fastify API to the new Go service, and update the frontend to replace the terminal UI with a dashboard button. Each phase delivers a complete, verifiable capability that unblocks the next.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Go Provisioner Service** - Go service independently manages Hetzner VM lifecycle via HTTP API (completed 2026-02-26)
- [x] **Phase 2: OpenClaw VM Configuration** - Provisioned VMs boot with OpenClaw running and externally reachable with token auth (completed 2026-02-26)
- [ ] **Phase 3: Fastify Integration** - Fastify orchestrates full provisioning lifecycle through Go service with DB persistence
- [x] **Phase 4: Frontend Update** - Users access OpenClaw dashboard via button click, terminal UI removed (completed 2026-02-27)

## Phase Details

### Phase 1: Go Provisioner Service

**Goal**: Go service independently manages Hetzner VM lifecycle via HTTP API
**Depends on**: Nothing (first phase)
**Requirements**: PROV-01, PROV-02, PROV-03, PROV-04, PROV-05, PROV-06, PROV-07
**Success Criteria** (what must be TRUE):

1. Go service creates a Hetzner VM with the correct server type for a given plan and returns a job ID via HTTP 202
2. Go service reports provisioning progress (step and percentage) via a polling endpoint, culminating in server ID and public IP when complete
3. Go service destroys a Hetzner VM and all associated resources (server, volume, SSH key) via HTTP DELETE
4. Go service tags all Hetzner resources with instance ID and managed-by labels (verifiable in Hetzner console)
5. Go service cleans up partially created resources when provisioning fails mid-sequence (no orphaned VMs or volumes left behind)
   **Plans:** 3/3 plans complete

Plans:

- [ ] 01-01-PLAN.md — Go module scaffolding, Provider interface, job store, HTTP API skeleton
- [ ] 01-02-PLAN.md — HetznerProvider implementation, SSH key generation, provisioning orchestrator with compensating transactions
- [ ] 01-03-PLAN.md — MockProvider, provisioner and handler tests, Dockerfile

### Phase 2: OpenClaw VM Configuration

**Goal**: Newly provisioned VMs boot with OpenClaw running and externally reachable with token auth
**Depends on**: Phase 1
**Requirements**: OCFG-01, OCFG-02, OCFG-03, OCFG-04, OCFG-05, OCFG-06
**Success Criteria** (what must be TRUE):

1. VM boots with base packages (Node.js, OpenClaw) installed via cloud-init, and Go service waits for cloud-init completion before proceeding with configuration
2. Go service generates a unique token per instance and configures OpenClaw gateway with that token before systemd service installation
3. OpenClaw gateway runs as a systemd service bound to 0.0.0.0:18789 (not loopback default)
4. Go service confirms OpenClaw is reachable from the public IP on port 18789 before reporting the instance as ready
   **Plans:** 2/2 plans complete

Plans:

- [x] 02-01-PLAN.md — Cloud-init template, SSH client, OpenClaw config/token/systemd packages
- [x] 02-02-PLAN.md — Wire into provisioner runProvision, external health check, tests

### Phase 3: Fastify Integration

**Goal**: Fastify API orchestrates the full provisioning lifecycle through the Go service, storing all results in PostgreSQL
**Depends on**: Phase 2
**Requirements**: INTG-01, INTG-02, INTG-03, INTG-04, INTG-05, INTG-06, INTG-07
**Success Criteria** (what must be TRUE):

1. Fastify create-instance and delete-instance endpoints call the Go provisioner service over HTTP (replacing direct Hetzner API calls)
2. BullMQ provision job polls Go service for status, updates instance record in PostgreSQL, and forwards progress to the frontend via SSE
3. Instance record in PostgreSQL stores encrypted OpenClaw token and dashboard URL after successful provisioning
4. Instance API response includes dashboardUrl field when the instance is running
5. Provisioning-complete email includes the dashboard URL
   **Plans**: 2 plans

Plans:

- [x] 03-01-PLAN.md — DB schema (token/URL columns), types, ProvisionerService HTTP client, services plugin wiring
- [ ] 03-02-PLAN.md — Rewrite provision/deprovision jobs to use Go provisioner, update email and API response with dashboard URL, tests

### Phase 4: Frontend Update

**Goal**: Users access their OpenClaw dashboard via a single button click with no terminal or SSH concepts visible
**Depends on**: Phase 3
**Requirements**: FRNT-01, FRNT-02, FRNT-03, FRNT-04
**Success Criteria** (what must be TRUE):

1. Terminal UI components, terminal routes, and ssh2 bridge endpoint are removed from the codebase
2. Instance detail page shows an "Open Dashboard" button that opens the OpenClaw dashboard URL in a new tab
3. Instance detail page shows a copy-to-clipboard button for the dashboard URL
4. Instance management view contains no terminal-related controls or status indicators
   **Plans**: 3 plans

Plans:

- [x] 04-01-PLAN.md — Remove all terminal code: delete terminal files, backend route/service/WebSocket, frontend components/page, dependencies (ssh2, xterm, @fastify/websocket), clean up references in routes/jobs/tests
- [x] 04-02-PLAN.md — Add dashboard URL buttons to instance views, update deploy flow, remove terminal from admin page, update plan features and types
- [x] 04-03-PLAN.md — Gap closure: fix stale test assertions (instance-card, email service), fix lucide-react mock, remove dead xterm mocks

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4

| Phase                        | Plans Complete | Status   | Completed  |
| ---------------------------- | -------------- | -------- | ---------- |
| 1. Go Provisioner Service    | 3/3            | Complete | 2026-02-26 |
| 2. OpenClaw VM Configuration | 2/2            | Complete | 2026-02-26 |
| 3. Fastify Integration       | 2/2            | Complete | 2026-02-27 |
| 4. Frontend Update           | 3/3            | Complete | 2026-02-27 |
