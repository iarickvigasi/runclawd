# Roadmap: Shikigami

## Overview

Shikigami delivers a sovereign AI operating system where each user gets a dedicated VPS running an OpenClaw-powered agent. The roadmap follows the critical dependency chain: VPS infrastructure must exist before anything runs on it, the signup flow must work before users can reach their agent, the agent must be conversational before it can connect tools or channels, and the self-evolving UI comes last as the highest-complexity differentiator. Landing page and blog are independent of VPS infrastructure and can be built in parallel with later phases. Every phase delivers an independently verifiable increment toward the core value: signup to sovereign AI in seconds.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Golden Snapshot and VPS Pool** - Pre-warmed VPS pool with OpenClaw, Caddy, security hardening, and central-to-VPS management channel
- [ ] **Phase 2: Naming Ceremony and VPS Assignment** - Signup flow from naming to live subdomain with assigned VPS
- [x] **Phase 3: Starter Web App and Agent Core** - Chat interface on subdomain connecting to OpenClaw with memory, persona, and starter template
- [x] **Phase 4: Conversational Onboarding** - Agent introduces itself as a Shikigami spirit and learns the user through conversation (completed 2026-02-24)
- [ ] **Phase 5: Composio Integrations and Credentials** - Agent connects external services via OAuth and stores credentials encrypted on VPS
- [ ] **Phase 6: Telegram Channel** - Agent reachable via Telegram with setup offered during onboarding
- [ ] **Phase 7: Landing Page and Blog** - Marketing site with paper/ink aesthetic, value proposition, and MDX blog (parallelizable with Phases 4-6)
- [ ] **Phase 8: Self-Evolving UI** - Agent can create pages, restyle the interface, and add widgets with rollback protection

## Phase Details

### Phase 1: Golden Snapshot and VPS Pool
**Goal**: A pool of pre-warmed, security-hardened VPSes exists and can be assigned to users within seconds, with the central platform able to monitor and manage them
**Depends on**: Nothing (first phase) -- extends existing provisioner tool
**Requirements**: INFRA-01, INFRA-02, INFRA-03, INFRA-05, INFRA-06, SECR-01, SECR-02, SECR-04
**Success Criteria** (what must be TRUE):
  1. A golden Hetzner snapshot exists containing OpenClaw (pinned version, Node.js 22), Caddy (On-Demand TLS), systemd services with auto-restart, cgroup memory limits, and LLM cost circuit breakers
  2. The central platform maintains a pool of pre-warmed VPSes at a configurable target size, automatically creating replacements when the pool drops below threshold
  3. Each VPS in the pool boots from the golden snapshot with strict firewall rules (only HTTPS and authenticated management channels open), single-tenant isolation, and no platform secrets present on the VPS
  4. The central platform can reach any VPS in the pool for health checks, configuration pushes, and lifecycle management through an encrypted channel
  5. Pool management supports at least two VPS providers (Hetzner primary + one fallback) for capacity and resilience
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Phone-home daemon and shared WebSocket protocol types
- [x] 01-02-PLAN.md — API WebSocket handler, VPS pool DB schema, and pool manager
- [x] 01-03-PLAN.md — Packer golden snapshot templates and provisioning scripts

### Phase 2: Naming Ceremony and VPS Assignment
**Goal**: A user can name their Shikigami, create an account, and be routed to a live subdomain backed by their own VPS -- the "magical moment" from signup to sovereign agent
**Depends on**: Phase 1
**Requirements**: ONBD-01, ONBD-02, ONBD-03, ONBD-04, INFRA-04
**Success Criteria** (what must be TRUE):
  1. User can enter a name for their Shikigami with real-time validation (format rules, profanity check, uniqueness against existing subdomains)
  2. User can create an account via Clerk (Google or email) as part of the naming flow
  3. After signup, a pre-warmed VPS is claimed from the pool, personalized with the user's agent name, and a DNS A record is created at `name.domain.tld` pointing to the VPS IP -- all within seconds
  4. User is automatically redirected to their live subdomain where the agent is already running and ready to chat
**Plans**: 2 plans

Plans:
- [ ] 02-01-PLAN.md — Backend: DB schema (shikigami/queue tables), service modules (DNS, email, slug, analytics), onboarding orchestrator, SSE route, CORS
- [ ] 02-02-PLAN.md — Frontend: Naming ceremony /summon page (progressive reveal), shared API/SSE clients, PostHog provider, returning-user dashboard

### Phase 3: Starter Web App and Agent Core
**Goal**: Users land on their subdomain and can immediately chat with a responsive, memory-equipped agent through a polished web interface
**Depends on**: Phase 1 (golden snapshot includes starter web app skeleton)
**Requirements**: CHAT-01, CHAT-02, CHAT-03, CHAT-04, CHAT-06, SECR-05
**Success Criteria** (what must be TRUE):
  1. User can send messages and receive streaming responses from their agent through a web chat interface at their subdomain
  2. Agent responses render markdown, code blocks, and rich formatting correctly in the chat
  3. Agent remembers information from previous sessions -- sovereign memory (MEMORY.md, daily logs, vector search) persists entirely on the user's VPS
  4. Agent has a default Shikigami spirit persona (via SOUL.md) that is reshapable through conversation
  5. The starter web app is a polished default layout (chat panel, sidebar, settings) that loads reliably and is designed from the start for future agent modification
**Plans**: 4 plans

Plans:
- [x] 03-01-PLAN.md — Shrine scaffold: Next.js standalone project, app shell, sidebar, theming, settings, zustand store
- [x] 03-02-PLAN.md — OpenClaw configuration: openclaw.json, SOUL.md persona, daemon configure extension, LLM key isolation
- [x] 03-03-PLAN.md — Chat interface: gateway WebSocket client, streaming hooks, markdown rendering, ChatGPT-style UI
- [x] 03-04-PLAN.md — Packer integration: bundle Shrine into golden snapshot, systemd service update, end-to-end verification

### Phase 4: Conversational Onboarding
**Goal**: New users experience a guided first conversation where the agent introduces itself, learns who they are, and begins building context for future assistance
**Depends on**: Phase 3 (chat interface and agent persona must be working)
**Requirements**: ONBD-05, ONBD-06
**Success Criteria** (what must be TRUE):
  1. On first visit, the agent introduces itself with the Shikigami spirit persona -- loyal, purposeful, with a touch of mystique -- and explains what it can do
  2. The agent asks questions to learn the user's identity, profession, workflows, tools, and what they need help with, storing responses in persistent memory
  3. The onboarding conversation feels natural and adaptive (not a rigid questionnaire) and smoothly transitions into normal agent interaction
**Plans**: 2 plans

Plans:
- [ ] 04-01-PLAN.md — Onboarding template generators (BOOTSTRAP.md, USER.md, SOUL.md extension, ConfigurePayload types)
- [ ] 04-02-PLAN.md — Daemon and orchestrator wiring (write BOOTSTRAP.md/USER.md to VPS, include in configure payload)

### Phase 5: Composio Integrations and Credentials
**Goal**: The agent can connect to the user's external services via OAuth and take actions on their behalf, with all credentials stored encrypted on the user's VPS
**Depends on**: Phase 4 (onboarding conversation is where integrations are first offered)
**Requirements**: INTG-01, INTG-02, INTG-03, SECR-03, ONBD-07
**Success Criteria** (what must be TRUE):
  1. During onboarding (or any conversation), the agent can offer to connect the user's tools and initiate an OAuth flow for services like Gmail, GitHub, Slack, Notion, and Google Calendar via Composio
  2. Connected service credentials (OAuth tokens, API keys) are encrypted at rest on the user's VPS using AES-256-GCM and never stored on or transmitted to the central platform
  3. The agent can use connected tools to take actions on behalf of the user (read email, create tasks, check calendar, etc.) through Composio's tool execution layer
  4. The user can see which services are connected and disconnect them through conversation or the web interface
**Plans**: TBD

Plans:
- [ ] 05-01: TBD
- [ ] 05-02: TBD

### Phase 6: Telegram Channel
**Goal**: Users can chat with their agent from Telegram, with the channel setup offered naturally during onboarding
**Depends on**: Phase 4 (onboarding is where channel connection is offered)
**Requirements**: CHAT-05, ONBD-08
**Success Criteria** (what must be TRUE):
  1. OpenClaw on the user's VPS is configured with Telegram channel support -- the user connects by creating a bot via @BotFather and providing the token
  2. During onboarding, the agent offers to connect Telegram and guides the user through the setup process
  3. Messages sent via Telegram reach the same agent with the same memory and context as web chat -- the conversation is continuous across channels
**Plans**: TBD

Plans:
- [ ] 06-01: TBD

### Phase 7: Landing Page and Blog
**Goal**: Visitors to the main domain understand what Shikigami is, feel the product's personality, and are drawn into the onboarding flow -- with a blog for ongoing content
**Depends on**: Phase 2 (CTA must route to a working onboarding flow) -- but development can be parallelized with Phases 4-6
**Requirements**: LAND-01, LAND-02, LAND-03, LAND-04
**Success Criteria** (what must be TRUE):
  1. Landing page at the main domain has a bold, minimal paper/ink aesthetic with subtle background animations that convey the product's personality
  2. Landing page explains what Shikigami is minimally at the top (hook), then dives deeper into the vision, architecture, and differentiation below the fold
  3. A clear CTA on the landing page drives users directly into the naming ceremony (onboarding flow)
  4. An MDX-based blog exists for marketing content, product updates, and community posts with proper SEO metadata
**Plans**: TBD

Plans:
- [ ] 07-01: TBD
- [ ] 07-02: TBD

### Phase 8: Self-Evolving UI
**Goal**: The agent can reshape its own web interface -- creating pages, adding widgets, restyling -- while the primary chat channel remains unbreakable, with rollback if things go wrong
**Depends on**: Phase 3 (starter web app must be designed for modification), Phase 4 (agent needs user context to make meaningful UI decisions)
**Requirements**: EVUI-01, EVUI-02, EVUI-03, EVUI-04, EVUI-05, EVUI-06
**Success Criteria** (what must be TRUE):
  1. The agent can create new pages, views, and routes on the user's web app by writing files to the VPS, with changes reflected via hot-reload
  2. The agent can restyle the web interface (colors, fonts, layout) based on user preferences expressed in conversation
  3. The agent can add dashboard widgets and panels alongside the chat interface to surface relevant information
  4. The chat interface is an immutable core -- the agent cannot modify or break the primary communication channel under any circumstances
  5. Agent-modified UI changes persist across browser refreshes and VPS restarts
  6. The user can request a rollback to the previous version of the interface if an agent modification breaks something, with a fallback to the default template as a last resort
**Plans**: TBD

Plans:
- [ ] 08-01: TBD
- [ ] 08-02: TBD
- [ ] 08-03: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8
Note: Phase 7 (Landing Page) can be developed in parallel with Phases 4-6.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Golden Snapshot and VPS Pool | 3/3 | Complete | 2026-02-23 |
| 2. Naming Ceremony and VPS Assignment | 0/2 | Planned | - |
| 3. Starter Web App and Agent Core | 4/4 | Complete | 2026-02-24 |
| 4. Conversational Onboarding | 0/2 | Complete    | 2026-02-24 |
| 5. Composio Integrations and Credentials | 0/2 | Not started | - |
| 6. Telegram Channel | 0/1 | Not started | - |
| 7. Landing Page and Blog | 0/2 | Not started | - |
| 8. Self-Evolving UI | 0/3 | Not started | - |
