# Requirements: Shikigami

**Defined:** 2026-02-23
**Core Value:** A user signs up, names their agent, and within seconds is talking to a sovereign AI that lives on its own server — one that learns them, connects their tools, and reshapes its own interface to serve them.

## v1 Requirements

Requirements for beta launch. Each maps to roadmap phases.

### Infrastructure

- [x] **INFRA-01**: Platform maintains a pool of pre-warmed VPSes ready for instant assignment on user signup
- [x] **INFRA-02**: VPS pool supports multiple providers (Hetzner primary + at least one fallback) for capacity and resilience
- [x] **INFRA-03**: Each pre-warmed VPS boots from a golden snapshot with OpenClaw (Node.js 22+), Caddy, starter web app, and security hardening pre-installed
- [x] **INFRA-04**: User's named subdomain (`name.domain.tld`) routes to their assigned VPS via automated DNS record creation (Cloudflare API)
- [x] **INFRA-05**: Central platform can reach user VPSes for health checks, updates, and management (networking approach TBD — Tailscale, agent-phones-home, or direct API)
- [x] **INFRA-06**: Golden snapshot includes systemd services for OpenClaw and web app with auto-restart, cgroup memory limits, and LLM cost safeguards in OpenClaw config

### Landing & Content

- [ ] **LAND-01**: Landing page at the main domain with bold, minimal paper/ink aesthetic and subtle background animations
- [ ] **LAND-02**: Landing page explains what Shikigami is minimally at the top, then dives deeper into the vision below
- [ ] **LAND-03**: Landing page CTA drives users directly into the onboarding flow (naming ceremony)
- [ ] **LAND-04**: Blog platform for marketing/SEO content, product updates, and community posts (MDX-based)

### Onboarding

- [x] **ONBD-01**: User names their Shikigami through a naming ceremony flow (name validation, availability check)
- [x] **ONBD-02**: User creates account via Clerk (Google or email) during the onboarding flow
- [x] **ONBD-03**: Named Shikigami is assigned a pre-warmed VPS from the pool within seconds of completing signup
- [x] **ONBD-04**: User is immediately routed to their live agent at `name.domain.tld` after VPS assignment
- [x] **ONBD-05**: Agent introduces itself with Shikigami spirit persona (loyal, purposeful, touch of mystique) during first conversation
- [x] **ONBD-06**: Agent asks questions to learn who the user is, what they do, what tools they use, and what they need help with
- [ ] **ONBD-07**: Agent offers to connect user's tools via Composio during the onboarding conversation
- [ ] **ONBD-08**: Agent offers to connect Telegram during the onboarding conversation

### Chat & Agent

- [x] **CHAT-01**: User can send messages and receive streaming responses from their agent through a web chat interface on their subdomain
- [x] **CHAT-02**: Chat interface renders markdown, code blocks, and rich formatting in agent responses
- [x] **CHAT-03**: OpenClaw configured with persistent memory (MEMORY.md + daily logs + vector search) and session history — all sovereign on VPS
- [x] **CHAT-04**: OpenClaw configured with Shikigami spirit persona via SOUL.md (user-reshapable through conversation)
- [ ] **CHAT-05**: OpenClaw configured with Telegram channel support — user connects via bot token during onboarding
- [x] **CHAT-06**: Starter web app template ships as a polished default (chat + sidebar + settings) designed for agent modification

### Integrations

- [ ] **INTG-01**: Agent can connect to external services via Composio OAuth connectors (Gmail, GitHub, Slack, Notion, Google Calendar, and more)
- [ ] **INTG-02**: Connected service credentials are stored encrypted on the user's VPS, never on central infrastructure
- [ ] **INTG-03**: Agent can use connected tools to take actions on behalf of the user (read email, create tasks, etc.)

### Self-Evolving UI

- [ ] **EVUI-01**: Agent has full page control over the web app on the user's VPS — can create new pages, views, and routes
- [ ] **EVUI-02**: Agent can restyle the web interface (colors, fonts, layout) based on user preferences expressed in conversation
- [ ] **EVUI-03**: Agent can add dashboard widgets and panels alongside the chat interface
- [ ] **EVUI-04**: Chat interface itself is an immutable core — the agent cannot break the primary communication channel
- [ ] **EVUI-05**: Agent-modified UI changes persist across browser refreshes and VPS restarts
- [ ] **EVUI-06**: User can request a rollback to the previous version of the interface if an agent modification breaks something

### Security

- [x] **SECR-01**: Each VPS is single-tenant — only the user who created the agent has access
- [x] **SECR-02**: Platform secrets (Hetzner API keys, Clerk keys) are never exposed to user VPS environments
- [ ] **SECR-03**: User API keys and OAuth tokens are encrypted at rest on the VPS (AES-256-GCM)
- [x] **SECR-04**: VPS runs with strict firewall rules — inbound access limited to authenticated channels only
- [x] **SECR-05**: LLM API keys are isolated — never sent to LLM context, only used by the OpenClaw runtime

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Channels

- **CHAN-01**: User can connect WhatsApp to chat with their agent (via Baileys or WhatsApp Business API)
- **CHAN-02**: Cross-channel continuity — start conversation on web, continue on Telegram seamlessly

### Agent Intelligence

- **AGNT-01**: Agent proactively reaches out with morning briefings, deadline reminders, and anomaly alerts
- **AGNT-02**: MCP server support — users can add custom MCP servers to their VPS for additional tool integrations

### Platform

- **PLAT-01**: Stripe billing integration with subscription tiers
- **PLAT-02**: Hybrid LLM billing — basic usage included, heavy usage requires own keys or higher tier
- **PLAT-03**: Usage metering — track LLM token usage per user
- **PLAT-04**: Tiered approval system (auto/review/confirm) for agent actions

### Self-Evolving UI (Advanced)

- **EVUI-07**: Agent can generate entirely new UI components from scratch (generative UI)
- **EVUI-08**: Component marketplace — pre-built widgets the agent can install

## Out of Scope

| Feature | Reason |
|---------|--------|
| Visual workflow builder / no-code agent editor | Contradicts chat-first philosophy. If users need a visual editor, the conversational interface has failed. |
| Multi-agent swarms (user-facing) | Premature complexity. One sovereign agent per user covers 95% of personal use cases. |
| Real-time collaboration / shared agents | Breaks the personal and sovereign promise. Each person gets their own agent. |
| Local LLM / self-hosted models | VPS resources (2 CPU, 4GB RAM) cannot run useful local models. Sovereignty is in data, not model weights. |
| Plugin / extension marketplace | Premature. Need critical mass first. Composio provides 850+ integrations already. |
| Mobile native app | Telegram IS the mobile app. Web is mobile-responsive. PWA if needed. |
| Specific verticals (Client Comms, Dev Cockpit, Freelance Ops) | These are examples of what's possible, not features to build. The platform enables users and agents to set up their own flows. |
| Open-source distribution | Commercial SaaS only. Users who want self-hosting can use OpenClaw directly. |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFRA-01 | Phase 1 | Complete |
| INFRA-02 | Phase 1 | Complete |
| INFRA-03 | Phase 1 | Complete |
| INFRA-04 | Phase 2 | Complete |
| INFRA-05 | Phase 1 | Complete |
| INFRA-06 | Phase 1 | Complete |
| LAND-01 | Phase 7 | Pending |
| LAND-02 | Phase 7 | Pending |
| LAND-03 | Phase 7 | Pending |
| LAND-04 | Phase 7 | Pending |
| ONBD-01 | Phase 2 | Complete |
| ONBD-02 | Phase 2 | Complete |
| ONBD-03 | Phase 2 | Complete |
| ONBD-04 | Phase 2 | Complete |
| ONBD-05 | Phase 4 | Complete |
| ONBD-06 | Phase 4 | Complete |
| ONBD-07 | Phase 5 | Pending |
| ONBD-08 | Phase 6 | Pending |
| CHAT-01 | Phase 3 | Complete |
| CHAT-02 | Phase 3 | Complete |
| CHAT-03 | Phase 3 | Complete |
| CHAT-04 | Phase 3 | Complete |
| CHAT-05 | Phase 6 | Pending |
| CHAT-06 | Phase 3 | Complete |
| INTG-01 | Phase 5 | Pending |
| INTG-02 | Phase 5 | Pending |
| INTG-03 | Phase 5 | Pending |
| EVUI-01 | Phase 8 | Pending |
| EVUI-02 | Phase 8 | Pending |
| EVUI-03 | Phase 8 | Pending |
| EVUI-04 | Phase 8 | Pending |
| EVUI-05 | Phase 8 | Pending |
| EVUI-06 | Phase 8 | Pending |
| SECR-01 | Phase 1 | Complete |
| SECR-02 | Phase 1 | Complete |
| SECR-03 | Phase 5 | Pending |
| SECR-04 | Phase 1 | Complete |
| SECR-05 | Phase 3 | Complete |

**Coverage:**
- v1 requirements: 35 total
- Mapped to phases: 35
- Unmapped: 0

---
*Requirements defined: 2026-02-23*
*Last updated: 2026-02-23 after Phase 1 completion*
