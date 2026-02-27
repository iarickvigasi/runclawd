# ClawdBot Managed Hosting v2

## What This Is

A managed hosting platform that provisions dedicated Hetzner Cloud VMs with pre-configured OpenClaw AI gateway instances. Each customer gets an isolated VPS running OpenClaw with token-based auth, accessible via a direct URL. Users sign up, pick a plan, pay via Stripe, and get a working AI dashboard — no terminal, no SSH, no setup.

## Core Value

Users can go from payment to a working OpenClaw AI dashboard in minutes, with zero technical setup.

## Requirements

### Validated

<!-- Shipped and confirmed valuable — existing v1 capabilities. -->

- ✓ User authentication via Clerk — existing
- ✓ Stripe billing with plan tiers ($29/$79/$199) — existing
- ✓ Stripe webhook handling for subscription lifecycle — existing
- ✓ Instance CRUD (create, list, get, delete) — existing
- ✓ Instance lifecycle controls (start, stop, restart) — existing
- ✓ Instance status tracking with state machine (pending → running → stopped → error) — existing
- ✓ PostgreSQL schema for users, instances, subscriptions, activity logs — existing
- ✓ BullMQ job queue for async provisioning — existing
- ✓ Real-time provisioning progress via SSE — existing
- ✓ Hetzner VM creation with cloud-init — existing
- ✓ Per-instance SSH key pair generation and encrypted storage — existing
- ✓ Instance metrics from Hetzner API — existing
- ✓ Activity logging — existing
- ✓ Email notifications via Resend — existing
- ✓ PostHog analytics integration — existing
- ✓ Next.js dashboard with instance management UI — existing

### Active

<!-- Current scope. Building toward these. -->

- [ ] Go provisioner service with official hcloud-go library
- [ ] Provider interface in Go for future multi-cloud support (DO, Vultr)
- [ ] HTTP API contract between Fastify and Go provisioner
- [ ] Cloud-init base setup + SSH-based OpenClaw configuration
- [ ] OpenClaw installation and systemd service setup on VPS
- [ ] Token auth configuration for OpenClaw gateway
- [ ] Dashboard URL generation (http://IP:18789/#token=TOKEN)
- [ ] Token generation and encrypted storage per instance
- [ ] Simplified frontend — remove terminal UI, add "Open Dashboard" button
- [ ] Go provisioner status polling from Fastify API
- [ ] Instance deprovisioning via Go service

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- OIDC/trusted-proxy auth — deferred to future iteration after token auth is proven
- Custom domains / subdomains — start with direct IP:port, add later
- TLS / Caddy setup on VPS — not needed with direct IP access for now
- Terminal/SSH access for end users — replaced by OpenClaw dashboard
- Backup system — deferred, not critical for v2 launch
- Multi-provider support (DO, Vultr) — Go interface prepared but only Hetzner implemented
- oauth2-proxy setup — comes with OIDC auth in future iteration

## Context

This is the second iteration of ClawdBot Managed Hosting. The v1 MVP provisioned Hetzner VMs and gave users SSH terminal access via a WebSocket bridge (ssh2). The product is pivoting from "managed terminal" to "managed AI dashboard" — each VPS runs an OpenClaw gateway instance that users access directly through the browser.

The Go provisioner is a strategic architectural decision. All major cloud providers (Hetzner, DigitalOcean, Vultr, Linode) have official Go SDKs. Building the provisioner in Go with a Provider interface sets up clean multi-cloud support for future iterations.

The existing Fastify API, Clerk auth, Stripe billing, and PostgreSQL schema carry forward. The terminal bridge (ssh2 + xterm.js) is removed. The Go provisioner replaces the Node.js Hetzner service for VM lifecycle management.

Provisioning flow: Go service creates Hetzner VM via cloud-init (installs base packages), waits for boot, then SSHes in to install and configure OpenClaw with token auth. Reports status back to Fastify via HTTP polling.

## Constraints

- **Tech stack**: Go provisioner (separate service) + existing TypeScript monorepo (Fastify + Next.js)
- **Cloud provider**: Hetzner only for now, but Go Provider interface must support future providers
- **Auth on VPS**: Token auth only — simplest path, OIDC deferred
- **Access pattern**: Direct IP:port (http://IP:18789/#token=TOKEN) — no DNS, no TLS, no Caddy
- **Existing infra**: Must work with existing Clerk, Stripe, PostgreSQL, Redis setup
- **OpenClaw dependency**: VPS must have OpenClaw installed and configured via CLI commands over SSH

## Key Decisions

<!-- Decisions that constrain future work. Add throughout project lifecycle. -->

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Go for provisioner | Official SDKs for all target cloud providers (hcloud-go, godo, govultr) | — Pending |
| HTTP API between Fastify ↔ Go | Clean boundary, language-agnostic, simple REST contract | — Pending |
| Cloud-init + SSH config | Cloud-init installs packages, Go SSHes in for per-instance OpenClaw config | — Pending |
| Direct IP:port access | Simplest path — no DNS, no TLS, no Caddy complexity | — Pending |
| Token auth first | Minimal setup, URL fragment keeps token client-side only | — Pending |
| Remove terminal/SSH UI | OpenClaw dashboard replaces terminal — users don't need raw shell access | — Pending |

---
*Last updated: 2026-02-26 after initialization*
