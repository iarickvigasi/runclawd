# Shikigami

## What This Is

Shikigami is a personal AI operating system that gives every user a dedicated, sovereign virtual private server running an OpenClaw-powered AI agent. Through conversation, the agent learns who you are, connects to every tool you use via Composio, and progressively takes over the operational overhead that drains your days. Each user's agent lives at its own subdomain, has full control over its own web interface, and is reachable from web chat, Telegram, and WhatsApp from day one. The product is a commercial SaaS built on the open-source OpenClaw framework.

## Core Value

A user signs up, names their agent, and within seconds is talking to a sovereign AI that lives on its own server — one that learns them, connects their tools, and reshapes its own interface to serve them. The loop from signup to a working personal AI must feel instant and magical.

## Requirements

### Validated

- ✓ Bun monorepo with shared types (Result pattern) and config (typed env reader) — Phase 1
- ✓ User signup and login via Clerk (Google + email) with session persistence — Phase 2
- ✓ Fastify API service with users table and Clerk webhook sync — Phase 2
- ✓ Next.js web app with route protection and auth flow — Phase 2

### Active

- [ ] Landing page with bold, minimal paper/ink aesthetic, subtle background animations, and CTA to onboarding
- [ ] Landing page content that explains what Shikigami is minimally at the top, then dives deeper into the vision below
- [ ] Blog platform for marketing/SEO content, product updates, and community posts
- [ ] Naming flow where user names their Shikigami (becomes subdomain and home)
- [ ] VPS pool management — pre-warm, assign on signup, recycle — across multiple providers (Hetzner primary + fallback)
- [ ] OpenClaw installation and configuration on pre-warmed VPSes (deployment strategy TBD via research)
- [ ] Subdomain DNS routing from `name.domain.tld` to user's assigned VPS
- [ ] Starter web app template on VPS — polished default layout (chat + sidebar + settings) that the agent can modify
- [ ] Chat interface connecting to OpenClaw on the VPS (custom vs native WebChat — TBD via research)
- [ ] Self-evolving UI — agent has full page control over the web app on the VPS, can create new pages/views/styles
- [ ] Conversational onboarding — agent introduces itself with Shikigami spirit persona, asks questions, learns the user
- [ ] Composio integration for OAuth connectors to external services (Gmail, GitHub, Slack, Notion, etc.)
- [ ] Agent connects to user's messaging channels during onboarding (Telegram, WhatsApp via OpenClaw)
- [ ] Multi-channel from day one — user can chat with agent from web, Telegram, and WhatsApp
- [ ] Agent memory lives entirely on the user's VPS — sovereign data, persistent across sessions
- [ ] Hybrid LLM billing — basic usage included in subscription, heavy usage requires own API keys or higher tier
- [ ] Credential management — encrypted storage for user API keys, OAuth tokens (Composio), platform secrets isolation
- [ ] Central platform ↔ VPS communication layer (networking approach TBD via research)
- [ ] Agent persona defaults to Shikigami spirit (loyal, purposeful, touch of mystique), user can reshape it

### Out of Scope

- Stripe billing integration — deferred, will be added after core loop proven
- Tiered approval system (auto/review/confirm) — later milestone, trust the agent for now
- Specific verticals (Client Communications, Developer Cockpit, Freelance Operations) — these are examples of what's possible, not features to build; the platform enables users and agents to set up those flows themselves
- Mobile native apps — web + messaging channels cover mobile access
- Self-hosting / open-source distribution — commercial SaaS only

## Context

**OpenClaw** is an open-source agentic framework that provides: a Gateway daemon (central control per host), multi-channel messaging (WhatsApp via Baileys, Telegram via grammY, Discord, Slack, Signal, iMessage, WebChat), WebSocket API, multi-agent routing with isolated sessions, tool execution, cron jobs, webhooks, OAuth, and a Control UI. Configuration is JSON5 at `~/.openclaw/openclaw.json`. Gateway listens on port 18789 by default. Agents have isolated workspaces, session stores, and auth profiles. See OpenClaw docs at docs.openclaw.ai.

**Composio** is an integration platform that gives AI agents pre-built OAuth connectors to 250+ services with a single API. Needs proper research during research phase to understand capabilities, limitations, and integration patterns.

**Existing codebase** is a Bun monorepo with:
- `shared/types` — Result<T> pattern, API response envelope (solid, keep)
- `shared/config` — Zod-validated env reader (solid, keep)
- `shared/auth` — Clerk abstraction layer (solid, keep)
- `services/api` — Fastify API with users table, Clerk webhooks (needs role revision — shifts from tool orchestrator to platform management: users, VPS pool, DNS, billing)
- `services/web` — Next.js with Clerk auth, route protection (becomes landing + onboarding, not the per-user interface)
- `tools/provisioner` — Hetzner VPS provisioning (needs extension for pool management and multi-provider support)
- `tools/vault` — AES-256-GCM encrypted credential storage (needs revisioning for Composio tokens, per-VPS sovereign storage, platform secrets separation)
- `tools/agent-client` — OpenClaw abstraction layer (may be unnecessary — OpenClaw runs natively on VPS, web app connects directly via WebSocket)

**Architecture shift**: The existing hub-and-spoke model (API orchestrates tools) evolves. The central platform manages users, VPS pool, DNS routing, and billing. The per-user VPS is a self-contained environment running OpenClaw + the user's web app. The central platform doesn't orchestrate the agent — the agent is sovereign on the VPS.

**Target users**: Beta testers first, scaling to hundreds of users. Freelancers, developers, consultants, solopreneurs — anyone drowning in tool overhead.

**Design language**: Paper/ink aesthetic for landing (white, minimal, bold, subtle animations). Default starter template follows this aesthetic. Agent can restyle per user preference during or after onboarding.

## Constraints

- **Runtime**: Bun only (never Node.js directly) — established convention
- **Language**: TypeScript strict mode throughout — established convention
- **Auth provider**: Clerk (Google + email) — already integrated, keep
- **VPS providers**: Hetzner primary + at least one fallback provider for capacity
- **Agent framework**: OpenClaw — external dependency, must integrate not fork
- **Integration platform**: Composio — for OAuth connectors to external services
- **Scale**: Architecture must support hundreds of concurrent user VPSes
- **Security**: All user credentials encrypted at rest on VPS, never on central infrastructure. Platform secrets never exposed to VPS environments. Each VPS is single-tenant.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Platform-first, not vertical-first | Build the architecture, provisioning, integrations, and UX so users and agents set up their own flows — verticals are examples, not features | — Pending |
| OpenClaw as agent framework | Open-source, provides multi-channel messaging, agent runtime, tools, WebSocket API out of the box | — Pending |
| Composio for integrations | 250+ pre-built OAuth connectors via single API — avoids building each integration by hand | — Pending |
| Per-user web app on VPS | Agent has full page control — can create pages, restyle, add views. True self-evolving UI. | — Pending |
| Pool of pre-warmed VPSes | Instant signup experience — no waiting for provisioning | — Pending |
| Chat-first interface | Everything happens through conversation. Agent builds more views over time. | — Pending |
| Multi-channel from day one | If user connects Telegram/WhatsApp during onboarding, they can use it immediately | — Pending |
| Commercial SaaS | Closed source product built on open-source OpenClaw | — Pending |
| Hybrid LLM billing | Basic usage included in subscription, heavy usage requires own keys or higher tier | — Pending |
| Build on existing codebase | Monorepo structure, shared packages, auth, and API service carry forward with revisions | — Pending |

---
*Last updated: 2026-02-23 after initialization*
