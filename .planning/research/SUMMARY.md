# Project Research Summary

**Project:** Shikigami — Personal AI Operating System
**Domain:** Sovereign Agent Platform / SaaS
**Researched:** 2026-02-23
**Confidence:** MEDIUM-HIGH

## Executive Summary

Shikigami is a managed personal AI operating system where each user receives a dedicated VPS running OpenClaw, connected to their messaging channels, integrated with their tools via Composio, and accessible at a named subdomain. The architecture is a clean control plane / data plane split: the central Shikigami platform (Next.js + Fastify + PostgreSQL) handles user accounts, VPS lifecycle, DNS routing, and billing, while each user's VPS operates as a fully sovereign, self-contained agent environment that runs independently once provisioned. This is a well-documented distributed systems pattern with very strong analogies to AWS Auto Scaling warm pools, IoT fleet management, and SaaS multi-tenant architectures — with the key difference that each "tenant" is an entire server, not a schema partition.

The recommended approach is to build in strict dependency order: VPS pool management and golden snapshot creation come first because nothing else works without a reliably provisionable, pre-configured VPS. The naming ceremony, DNS routing, OpenClaw startup, and conversational onboarding are sequential — each depends on the previous. Composio integrations and multi-channel messaging layer on top of a working agent. Self-evolving UI is the highest-complexity differentiator and must be scoped as a separate post-launch phase. The whole system's viability depends on the pre-warmed pool delivering a sub-10-second signup-to-agent experience; without that, the product feels broken regardless of feature completeness.

The three non-negotiable risks are: (1) runaway agent loops causing catastrophic LLM cost explosions — must be prevented with hard circuit breakers baked into the golden VPS snapshot; (2) OpenClaw memory accumulation OOM-killing VPSes within days of launch — must be mitigated with cgroups memory limits and auto-restart configured in the snapshot; (3) WhatsApp Baileys running on Bun causing immediate crashes and carrying existential Meta ban risk — WhatsApp must be treated as an opt-in last resort, with Telegram as the primary messaging channel from day one. These three pitfalls are not optional to address later; they must be engineered into the foundation.

## Key Findings

### Recommended Stack

The existing Shikigami central platform stack (Bun, TypeScript, Fastify, Next.js, Clerk, Drizzle, Pino, Biome, Vitest) is unchanged. New additions are narrow and justified: `@composio/core` (OAuth integration hub for 850+ connectors), `cloudflare` SDK (DNS A record management for subdomain routing), `velite` (MDX blog content layer, Contentlayer replacement), and `ws` (WebSocket client for monitoring OpenClaw gateways). No new IaC tooling is needed — the existing provisioner tool's direct Hetzner REST API pattern covers VPS pool management at current scale.

The per-user VPS is a distinct runtime environment: Node.js 22 (required by OpenClaw, not Bun), OpenClaw agent framework, a Vite 6 + React 19 + Tailwind 4 + shadcn/ui web app, and Caddy 2.10 as reverse proxy. The critical constraint is that OpenClaw lists Bun as "experimental" with known WhatsApp/Telegram bugs — VPS agent runtime must be Node.js. Composio runs on each VPS (not centrally) using per-user `entity_id` isolation. Packer + Hetzner hcloud builder creates the golden snapshot; direct REST API manages pool lifecycle.

**Core technologies:**
- Hetzner Cloud REST API (via existing provisioner): VPS CRUD, snapshots, rebuild — already integrated, cheapest spec/price, CX22 at ~EUR 4.35/mo is sufficient for OpenClaw
- OpenClaw 2026.2.x on Node.js 22: AI agent runtime with native multi-channel messaging, session management, memory, tool execution, A2UI — project foundation
- Caddy 2.10 (per VPS): HTTPS reverse proxy with automatic Let's Encrypt, On-Demand TLS for dynamic subdomains — zero manual cert management
- Cloudflare DNS API: dynamic A record creation per user subdomain at naming ceremony — free tier supports up to 3500 records
- @composio/core 0.6.3: 850+ pre-built OAuth connectors, managed token lifecycle, MCP Gateway built-in — platform-level, per-user `entity_id` isolation
- Tailscale: encrypted VPN mesh for control-plane-to-VPS management traffic — ephemeral auth keys, auto-cleanup on VPS destruction
- Vite 6 + React 19 + Tailwind 4 + shadcn/ui: per-user web app built for agent file modification (self-evolving UI)
- Velite 0.3.1: MDX blog content layer with Zod frontmatter validation — active Contentlayer replacement

### Expected Features

**Must have (table stakes, v1 beta launch):**
- Landing page — product-led growth entry point; paper/ink aesthetic, bold CTA
- Naming ceremony — user names their agent, gets subdomain; the emotional cornerstone
- VPS pool management — pre-warmed pool of 5-10 VPSes ensures instant signup-to-agent; the critical infrastructure path
- OpenClaw deployment automation — golden snapshot with OpenClaw, Caddy, Tailscale, web app template pre-installed
- DNS subdomain routing — automated A record creation at naming; `name.shikigami.app` live within seconds
- Starter web app template — chat UI, settings, sidebar; designed for future agent modification
- Conversational onboarding — agent introduces itself, learns user, connects tools during conversation
- Composio integration (top 10 services) — Gmail, Google Calendar, Slack, Notion, GitHub, Linear, Trello, Todoist, Outlook, Discord via managed OAuth
- Telegram channel setup — official Bot API, zero ToS risk, primary mobile channel
- Persistent memory — sovereign on-VPS storage; agent remembers user across sessions
- Agent persona — Shikigami spirit default, user-reshapable through conversation
- Credential vault (revised) — per-VPS encrypted storage, Composio handles OAuth lifecycle
- Blog (MDX) — product content for launch marketing and AEO/GEO visibility

**Should have (competitive differentiators, v1.x post-validation):**
- WhatsApp channel setup — opt-in with explicit risk warnings; dedicated SIM required; Telegram must work independently
- Self-evolving UI (basic) — agent creates new pages and views from restricted shadcn/ui component palette
- Proactive agent behavior — morning briefings, deadline reminders, anomaly alerts via cron
- Cross-channel continuity — conversation started on web continues on Telegram; OpenClaw supports natively
- MCP server support — users add custom MCP servers to VPS for additional tool integrations
- Usage metering — per-user LLM token tracking for future billing

**Defer (v2+, after product-market fit):**
- Hybrid LLM billing and subscription tiers
- Self-evolving UI (full) — agent creates entirely new pages, generative components; requires extensive sandboxing
- Human-in-the-loop approval system (tiered trust levels)
- Additional messaging channels (Discord, Signal, iMessage)
- Multi-provider VPS with automatic Hetzner failover to DigitalOcean
- Agent-to-agent communication between user VPSes

**Explicitly NOT building (anti-features):**
- Visual workflow builder / no-code editor — contradicts chat-first philosophy and $33M Lindy-level effort
- Multi-agent orchestration exposed to users — premature, single sovereign agent covers 95% of use cases
- Real-time collaboration / shared agents — breaks sovereignty model entirely
- Local LLM on VPS — CX22 has 4GB RAM, cannot run useful models; GPU VPSes are 10x cost
- Mobile native app — Telegram and WhatsApp ARE the mobile apps
- Plugin marketplace — needs user critical mass first; Composio already provides 850+ connectors

### Architecture Approach

The system follows a strict control plane / data plane separation. The central platform (control plane) manages user accounts, VPS lifecycle, DNS, and billing; it never proxies user traffic or stores user content. Each user's VPS (data plane) is sovereign and operates independently once provisioned — a central platform outage does not break existing users. Communication between control and data planes uses Tailscale as an encrypted overlay network; no management ports are exposed to the public internet. The per-VPS architecture runs three processes: OpenClaw Gateway (:18789), the custom web app (:3000), and a Shikigami agent daemon (:8080) that reports health and manages configuration. Caddy on port 443 reverse-proxies to both OpenClaw and the web app.

**Major components:**
1. **Central API (Fastify)** — orchestrates VPS pool management, DNS creation, Composio auth, health monitoring; hub-and-spoke with all tools
2. **Provisioner tool (Hono, existing)** — Hetzner/DigitalOcean API abstraction; extended for pool labels and snapshot rebuild
3. **DNS Manager tool (Hono, new)** — Cloudflare API abstraction; A record CRUD following Provisioner pattern
4. **PostgreSQL (platform DB)** — users, vps_pool (warm/claimed/active/draining), dns_records; never stores user agent data
5. **Golden VPS snapshot (Hetzner)** — OpenClaw + Caddy + Tailscale + Vite web app + Shikigami daemon pre-baked; source of truth for all VPSes
6. **Shikigami agent daemon (TypeScript/Bun, per VPS)** — health reporting, web app hot-reload, Composio token management, update receiver
7. **Tailscale mesh** — encrypted control-plane-to-VPS management; ephemeral nodes auto-clean on VPS destruction
8. **Composio SDK (per VPS)** — per-user entity_id, manages all OAuth flows; tokens never touch central platform

**Key architectural decisions made:**
- No central reverse proxy in the user data path — direct DNS-to-VPS with per-VPS Caddy eliminates a SPOF and bandwidth bottleneck
- Agent daemon is TypeScript/Bun for monorepo consistency; it runs alongside OpenClaw (Node.js) on the same VPS
- Composio runs on VPS (not central) to keep user OAuth tokens sovereign, not on the central platform
- Self-evolving UI uses file-based page creation (persistent routes) + A2UI for ephemeral in-chat widgets; these are complementary, not competing

### Critical Pitfalls

1. **WhatsApp Baileys ban risk + Bun incompatibility** — Baileys is explicitly broken on Bun; Meta's Jan 2026 policy bans general-purpose AI chatbots from WhatsApp; user account bans are permanent with no appeal. Prevention: Telegram is the primary channel; WhatsApp is opt-in only with explicit "use a dedicated number" warnings; VPS runtime is Node.js; architecture must degrade gracefully if WhatsApp is removed.

2. **Runaway agent loops causing LLM cost explosions** — a single looping agent can burn thousands of dollars in minutes; real-world examples include $200/day and $3,600/month from one user. Prevention: hard circuit breakers (max iterations, max tokens per run, max cost per day) must be part of the golden snapshot OpenClaw config — not added later. Kill switch capability from the central platform is required.

3. **OpenClaw memory accumulation OOM-killing VPSes** — production data shows OpenClaw climbing to 28 GB memory after 3 days; a CX22 VPS with 4GB RAM dies on day one without limits. Prevention: cgroup memory limits on OpenClaw process, auto-restart on threshold breach, and periodic scheduled restarts must be in the golden snapshot from the start.

4. **Credential surface area explosion with no revocation** — when a user churns or a VPS is compromised, OAuth tokens remain active on third-party services indefinitely. VPS decommissioning must include automated Composio token revocation and credential wipe as a required step, not an afterthought. EU AI Act Article 14 (effective Aug 2, 2026) requires proof that each AI action was authorized at the time of execution.

5. **Self-evolving UI creating unrecoverable broken states** — LLM-generated code is only correct 56-66% of the time; the agent can break the only interface through which the user interacts with it. Prevention: the primary chat interface is immutable and not modifiable by the agent; agent UI lives in a separate sandboxed area; version control on agent changes with one-click rollback; fallback to default template if custom UI fails to load.

6. **Hetzner account limits blocking growth** — default limits cap servers per project; 100-server private network limit; 3600 API requests/hour rate limit. Prevention: request limit increases immediately during account setup; multi-account strategy from the start; DigitalOcean fallback in the provisioner must be production-ready, not theoretical.

7. **OpenClaw as uncontrolled external dependency** — OpenClaw ships breaking changes in minor versions; 42,665 instances found with default insecure configs; malicious ClawHub skills can compromise agents. Prevention: pin exact versions in golden snapshot; no auto-updates on production VPSes; mandatory security hardening checklist (auth enabled, TLS, firewall) before any VPS serves traffic; disable ClawHub by default.

## Implications for Roadmap

Based on research, the dependency graph is rigid: VPS infrastructure must come before agent features, which must come before integrations and channels. The suggested phase structure reflects this strict ordering.

### Phase 1: VPS Pool Foundation and Golden Snapshot

**Rationale:** This is the absolute critical path. Nothing agent-related works without a reliably provisionable, pre-configured VPS. The golden snapshot must include OpenClaw (pinned version, security-hardened, with circuit breakers and memory limits), Caddy (On-Demand TLS), Tailscale (ephemeral auth key injection), the Shikigami agent daemon, and the Vite web app starter template. This is where most debugging time will be spent — it integrates six distinct technologies into a single bootable image.

**Delivers:** A golden Hetzner snapshot from which any VPS can be created within seconds, complete with all required services starting automatically. A pre-warmed pool of 5-10 VPSes ready for assignment. Pool reconciliation cron maintaining target pool size. DNS Manager tool (new tool following Provisioner pattern).

**Addresses features:** VPS pool management, OpenClaw deployment automation, always-on availability, Hetzner account limit management

**Avoids pitfalls:** OpenClaw memory OOM (memory limits in snapshot), OpenClaw insecure defaults (hardening checklist), OpenClaw version drift (pinned), Hetzner rate limits (polling budgets), runaway agent loops (circuit breakers in OpenClaw config)

**Needs research-phase:** YES — Packer + Hetzner hcloud builder integration, cloud-init bootstrap for Tailscale + OpenClaw on Ubuntu 24.04, Caddy On-Demand TLS configuration for wildcard subdomains, OpenClaw security hardening configuration reference

---

### Phase 2: Naming Ceremony, DNS Routing, and VPS Assignment

**Rationale:** Depends entirely on Phase 1. With a working pool, the assignment workflow connects the user-facing naming flow to infrastructure. This is the "magical moment" — user names their agent, subdomain goes live, they are redirected.

**Delivers:** Naming flow in Next.js web app (subdomain uniqueness validation), VPS claim + DNS A record creation + personalization orchestration in the API service, redirect to `name.shikigami.app` where the agent is already running, onboarding begins.

**Addresses features:** Naming ceremony (core differentiator), subdomain routing, instant signup-to-agent experience

**Avoids pitfalls:** DNS propagation delays (handled in signup flow UX), wildcard SSL gaps (Caddy On-Demand TLS per VPS)

**Needs research-phase:** NO — Cloudflare DNS API and Caddy configuration are well-documented; the provisioner pattern is established

---

### Phase 3: Conversational Onboarding and Agent Persona

**Rationale:** Depends on Phase 2 (VPS must be active and agent must be running). This is where the conversational onboarding system prompt and flow are designed and implemented. The agent introduces itself, learns the user's tools and workflows, and configures itself.

**Delivers:** Conversational onboarding flow (OpenClaw agent configuration), Shikigami spirit default persona, persistent memory across sessions, agent persona configured through conversation.

**Addresses features:** Conversational onboarding (differentiator), agent persona, persistent memory, response quality via LLM configuration

**Avoids pitfalls:** Overly aggressive/autonomous agent persona eroding trust early (start conservative, explain reasoning, ask before acting)

**Needs research-phase:** NO — OpenClaw agent configuration (system prompts, AGENTS.md, SOUL.md) is well-documented; the onboarding flow is a design problem, not a technology problem

---

### Phase 4: Composio Integration and Credential Management

**Rationale:** Depends on Phase 3 (onboarding is where integrations are connected). Composio is the mechanism by which the agent gains the ability to act on behalf of users in external services. The credential vault revisions for per-VPS sovereign storage must be complete before OAuth tokens are issued.

**Delivers:** Composio SDK deployed on VPS, OAuth flows for top 10 services (Gmail, Google Calendar, Slack, Notion, GitHub, Linear, Trello, Todoist, Outlook, Discord), credential vault revised for per-VPS isolated storage, VPS decommissioning flow with automated token revocation, user-facing connection status dashboard.

**Addresses features:** Tool/service integrations, secure credential storage, MCP protocol support (via Composio MCP Gateway)

**Avoids pitfalls:** Credential surface area explosion (revocation in decommissioning), OAuth token lifecycle failures (short-lived tokens + auto-refresh monitoring)

**Needs research-phase:** YES — Composio on-VPS deployment pattern with per-user entity_id isolation needs validation; the docs assume cloud-hosted usage; running SDK entirely on sovereign VPSes requires empirical testing

---

### Phase 5: Multi-Channel Messaging (Telegram First)

**Rationale:** Depends on Phase 3 (OpenClaw must be configured). Telegram is the primary mobile channel with zero ToS risk via the official Bot API. WhatsApp is deferred to a separate sub-phase with explicit risk warnings.

**Delivers:** Telegram channel setup flow during onboarding (user creates bot via @BotFather, provides token), Telegram channel working independently of other channels, graceful degradation if any channel fails, cross-channel memory continuity (OpenClaw native).

**Addresses features:** Multi-channel messaging, cross-channel continuity

**Avoids pitfalls:** WhatsApp Baileys ban risk (Telegram first, WhatsApp as separate opt-in), Bun incompatibility (VPS runtime already Node.js)

**Needs research-phase:** NO — Telegram Bot API integration via OpenClaw is well-documented; the complexity is in onboarding UX design, not technology

---

### Phase 6: Landing Page and Blog

**Rationale:** Independent of agent infrastructure — can be developed in parallel with Phases 4-5. Must be ready by the time Phase 5 completes for a coherent launch readiness.

**Delivers:** Landing page (paper/ink aesthetic, bold value proposition, CTA to onboarding), MDX-based blog (Velite + Next.js App Router, Zod frontmatter validation), initial launch content (welcome post, building personal AI).

**Addresses features:** Landing page, blog/content platform, AEO/GEO optimization

**Avoids pitfalls:** None architecture-related — this is standard Next.js feature work

**Needs research-phase:** NO — Velite + @next/mdx in Next.js App Router is well-documented; Velite is the established Contentlayer replacement

---

### Phase 7: Self-Evolving UI (Basic)

**Rationale:** The most technically ambitious differentiator and the highest-risk phase. It requires the starter web app template to have been designed for agent modification from Phase 1, and requires the agent to have context (from Phase 3 onboarding) to make meaningful UI decisions. Deferred until core loop is proven.

**Delivers:** Agent can create new page routes (writes .tsx files to `~/.shikigami/web-app/src/pages/`), Shikigami daemon file watcher triggers Vite hot-reload, rollback mechanism (version snapshot before each modification), immutable chat interface (never modifiable), CSP headers on VPS web app, A2UI for ephemeral in-chat widgets (charts, forms, data tables), fallback-to-default on custom UI load failure.

**Addresses features:** Self-evolving UI (basic, restricted component palette)

**Avoids pitfalls:** Self-evolving UI unrecoverable broken states (immutable chat, rollback, sandboxed agent UI area)

**Needs research-phase:** YES — agent file modification workflow, pre-deployment static analysis integration, rollback/snapshot mechanism for VPS web app files, CSP configuration for agent-generated content

---

### Phase 8: Proactive Agent Behavior

**Rationale:** Requires the agent to have accumulated sufficient user context from Phase 3 onboarding and ongoing conversations. Proactive behavior without context is noise; with context it is genuinely valuable.

**Delivers:** Morning briefings cron (OpenClaw cron jobs), deadline reminders (from calendar/task integrations), anomaly alerts (agent-initiated messaging to Telegram), usage metering infrastructure, user-configurable alert frequency/types.

**Addresses features:** Proactive agent behavior (differentiator), usage metering

**Avoids pitfalls:** Alert fatigue (agent must be selective; start with explicit user opt-in for each proactive pattern)

**Needs research-phase:** NO — OpenClaw cron job configuration is documented; the design challenge is behavioral, not technical

---

### Phase Ordering Rationale

- **Phases 1-2 are infrastructure prerequisites.** Zero user-facing features work until there is a provisioned, DNS-routed VPS with a running agent. Any attempt to build agent features before this creates rework.
- **Phase 3 (onboarding) must follow Phase 2.** The agent only starts when the VPS is live. Onboarding design can happen in parallel, but implementation requires a live VPS.
- **Phase 4 (Composio) must follow Phase 3.** Integrations are connected during onboarding. Composio setup before onboarding exists has no trigger point.
- **Phase 5 (Telegram) must follow Phase 3.** Channel setup happens during onboarding. The channel configuration UX is part of the onboarding flow.
- **Phase 6 (landing + blog) is independent.** Blog MDX in Next.js has zero dependency on VPS infrastructure. Build this work in parallel with Phases 4-5 to hit launch readiness.
- **Phase 7 (self-evolving UI) is intentionally last** among beta features. It requires the starter template to be built with modification in mind (Phase 1), a working agent with context (Phase 3), and sufficient sandboxing infrastructure that cannot be bolted on later.
- **Phase 8 (proactive)** requires user context depth that only exists after real usage. Not a launch feature.

### Research Flags

Phases needing deeper research during planning (`/gsd:research-phase`):
- **Phase 1 (Golden Snapshot):** Packer + hcloud builder workflow, cloud-init bootstrap sequence for Tailscale + OpenClaw + Caddy on Ubuntu 24.04, OpenClaw security hardening configuration keys, cgroup memory limit configuration for OpenClaw. This is the highest-complexity phase.
- **Phase 4 (Composio):** On-VPS Composio SDK deployment pattern with per-user entity_id. Composio docs assume cloud-hosted; sovereign VPS deployment needs validation. Token revocation API calls in decommissioning flow.
- **Phase 7 (Self-Evolving UI):** Agent file modification sandboxing, pre-deployment syntax validation pipeline, rollback snapshot mechanism, CSP configuration for agent-generated React components.

Phases with standard, well-documented patterns (skip research-phase):
- **Phase 2 (Naming + DNS):** Cloudflare API and DNS A record management is mature and well-documented. Provisioner pattern already established in codebase.
- **Phase 3 (Onboarding + Persona):** OpenClaw system prompt and agent configuration is documented. The work is prompt engineering and UX design, not technology research.
- **Phase 5 (Telegram):** OpenClaw Telegram configuration via grammY Bot API is documented. Bot token setup flow is standard.
- **Phase 6 (Landing + Blog):** Velite + Next.js App Router MDX is a fully documented pattern. Standard Next.js feature work.
- **Phase 8 (Proactive):** OpenClaw cron job configuration is documented. The challenge is behavioral design, not technology.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Existing stack is proven. New additions (@composio/core, cloudflare SDK, velite, ws) are verified on npm with recent publication dates. OpenClaw Node.js requirement is confirmed in official docs. Critical VPS vs Bun constraint is verified against multiple sources. |
| Features | MEDIUM-HIGH | Competitive analysis from multi-source WebSearch is solid. Manus acquisition by Meta at $2-3B validates market. Feature priorities are defensible. Anti-features list is opinionated but well-argued. |
| Architecture | MEDIUM-HIGH | Control plane / data plane pattern is a proven industry standard. Tailscale ephemeral nodes are documented by official Tailscale docs. Hetzner provisioner pattern is already proven in codebase. Three LOW confidence items: Hetzner API rate limits per project need empirical verification, Composio on-VPS pattern needs validation, Cloudflare DNS record limit of 3500 needs plan-specific verification. |
| Pitfalls | HIGH | WhatsApp ban risk is documented in Baileys GitHub issues and Meta policy (primary sources). OpenClaw memory leak is from production post-mortem with specific metrics. Cost explosion risk is from real-world examples with dollar amounts. OWASP Agentic Applications 2026 framework is authoritative. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **Hetzner API rate limits and per-project server limits:** Documented as 3600 req/hour for rate limit, 100 servers for private networks, but specific server count limit per project not found in docs. Verify empirically or via Hetzner support before designing pool management at scale. Start with a dedicated Hetzner project for Shikigami immediately and request limit increase proactively.
- **Composio on-VPS deployment pattern:** Composio SDK docs assume cloud-hosted usage patterns. Running `@composio/core` entirely on user VPSes with per-user `entity_id` isolation in a sovereign environment needs a proof-of-concept during Phase 4 planning. Alternative: Composio integration could run on the central platform API as a proxy (trades sovereignty for operational simplicity).
- **Tailscale device count at scale:** Free tier = 100 devices. At 50 users + warm pool of 10 = 60+ devices. Paid plan required before reaching ~80 users. Budget for Tailscale Business plan in operational cost projections.
- **OpenClaw security hardening checklist:** PITFALLS.md references a required hardening checklist but the specific configuration keys (auth enable, TLS settings, firewall rules) need to be extracted from OpenClaw's configuration reference during Phase 1 planning.
- **WhatsApp as opt-in (timeline):** WhatsApp is listed as a v1.x feature but carries existential risk. A clear decision on whether to offer it at all — versus redirecting those users to Telegram permanently — should be made before Phase 5 completes.

## Sources

### Primary (HIGH confidence)
- [OpenClaw GitHub + Official Docs](https://github.com/openclaw/openclaw) — architecture, runtime requirements, channel configuration, security considerations
- [OpenClaw Configuration Reference](https://docs.openclaw.ai/gateway/configuration-reference) — JSON5 config, channels, sandboxing
- [OpenClaw Gateway Protocol](https://docs.openclaw.ai/gateway/protocol) — WebSocket RPC API
- [Composio Authenticating Tools](https://docs.composio.dev/docs/authenticating-tools) — OAuth flow, Entity/userId concept, V3 API (default Feb 2026)
- [Cloudflare DNS Docs](https://developers.cloudflare.com/dns/manage-dns-records/reference/wildcard-dns-records/) — wildcard behavior, proxied support
- [Caddy Automatic HTTPS + On-Demand TLS](https://caddyserver.com/docs/automatic-https) — per-VPS TLS termination
- [Tailscale Ephemeral Nodes](https://tailscale.com/kb/1111/ephemeral-nodes) — fleet management, auto-cleanup
- [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/) — security framework
- [Baileys GitHub Issue #1869](https://github.com/WhiskeySockets/Baileys/issues/1869) — WhatsApp ban risk primary source
- [Meta WhatsApp ToS Change (TechCrunch)](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/) — Jan 2026 policy ban
- [Microsoft Security Blog: Running OpenClaw Safely](https://www.microsoft.com/en-us/security/blog/2026/02/19/running-openclaw-safely-identity-isolation-runtime-risk/) — security guidance
- [Hetzner API Documentation](https://docs.hetzner.cloud/) — REST API, rate limits (3600 req/hr)

### Secondary (MEDIUM confidence)
- [OpenClaw Production Guide: 4 Weeks of Lessons (SitePoint)](https://www.sitepoint.com/openclaw-production-lessons-4-weeks-self-hosted-ai/) — memory leak metrics, production patterns
- [Google A2UI Project](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/) — declarative agent UI, flat component catalog model
- [Composio Secure AI Agent Infrastructure Guide](https://composio.dev/blog/secure-ai-agent-infrastructure-guide) — multi-tenant patterns, token lifecycle
- [DataCamp: Best AI Agents 2026](https://www.datacamp.com/blog/best-ai-agents) — competitor analysis
- [Meta acquires Manus (TechRadar)](https://www.techradar.com/pro/meta-buys-manus-for-usd2-billion-to-power-high-stakes-ai-agent-race) — market validation
- [Okta: AI Agent Security — Authorization Lifecycle](https://www.okta.com/blog/ai/ai-agent-security-when-authorization-outlives-intent/) — credential surface area analysis
- [ISACA: Risky Code of Self-Modifying AI](https://www.isaca.org/resources/news-and-trends/isaca-now-blog/2025/unseen-unchecked-unraveling-inside-the-risky-code-of-self-modifying-ai) — self-evolving UI risk analysis
- [AWS Builders' Library: Control/Data Plane Pattern](https://aws.amazon.com/builders-library/avoiding-overload-in-distributed-systems-by-putting-the-smaller-service-in-control/) — architectural foundation

### Tertiary (LOW confidence — needs validation)
- Hetzner per-project server count limit (100) — community source, verify with Hetzner support
- Composio on-VPS deployment pattern — SDK docs assume cloud-hosted; empirical testing needed
- Cloudflare DNS records per zone (3500) — community sources, verify against current plan documentation
- Packer hcloud builder specific version (1.11+) — training data, verify against HashiCorp docs
- ssh2 npm version (1.16.0) — verify before use

---
*Research completed: 2026-02-23*
*Ready for roadmap: yes*
