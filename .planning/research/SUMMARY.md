# Project Research Summary

**Project:** Shikigami — Personal AI OS / Meta-Agent Platform
**Domain:** Multi-tenant Personal AI Agent Platform (built on OpenClaw)
**Researched:** 2026-02-20
**Confidence:** MEDIUM (OpenClaw is 3 months old and evolving rapidly; patterns are sound but implementation details will shift)

## Executive Summary

Shikigami is a **platform layer** that wraps isolated per-user OpenClaw instances and adds three things OpenClaw does not provide: multi-tenant infrastructure management, a conversational self-configuration experience, and a product-grade onboarding and approval UI. OpenClaw (145K+ GitHub stars, actively backed by OpenAI) handles the entire agent layer — messaging channels, tool execution, memory, skills, session management, and multi-agent routing. The recommended approach is to treat each user's OpenClaw installation as a black box running inside a dedicated VM or container, managed by a central platform control plane built on Next.js 15, PostgreSQL, Pulumi, and Hetzner Cloud. The critical architectural insight: OpenClaw handles everything *inside* a single user's environment; Shikigami handles everything *between* users and the platform.

The core differentiator that no other product delivers is conversational self-configuration — setup IS the product. A bootstrap agent conducts a structured natural-language onboarding conversation and translates it into working OpenClaw configuration (SOUL.md, openclaw.json, skill installs, OAuth flows), so users never touch a config file. This depends on a foundation of chat, persistent memory, and an approval-based action pattern. The entire feature dependency chain flows from this critical path: chat + security → memory + tools → approval → self-configuration → everything else. Do not deviate from this order.

The three risks that can kill the project before launch are: (1) plaintext credential storage inherited from OpenClaw's single-user defaults — this must be solved in Phase 1 before any user credentials touch the system; (2) building tightly against an unstable foundation without an abstraction layer — OpenClaw shipped 17 versions with 40+ security patches in February 2026 alone; and (3) VM-per-user cost spiraling without hibernation — an always-on VM per user at current cloud pricing collapses unit economics before 1,000 users. All three must be architectural decisions from day one, not retrofits.

---

## Key Findings

### Recommended Stack

The stack is anchored by OpenClaw as the agent runtime and Next.js 15 as the platform application framework, with both using Node.js 22 LTS and TypeScript throughout. For infrastructure, Pulumi (TypeScript-native IaC) provisions per-user VMs on Hetzner Cloud ($7/mo ARM instances vs. $33/mo on AWS for equivalent specs), with Tailscale as the mesh VPN keeping OpenClaw gateway ports off the public internet. PostgreSQL 16 with Drizzle ORM handles all platform-level data; OpenClaw's built-in SQLite handles per-agent memory. Composio manages OAuth lifecycle for 500+ third-party service integrations. The chat UI is built on `assistant-ui` (the React chat component library OpenClaw itself plans to adopt). Stripe handles billing.

Key decisions to enforce: do not use a competing agent framework (LangChain, AutoGen, CrewAI) alongside OpenClaw — it creates abstraction conflicts. Do not use Kubernetes for VM orchestration at MVP scale. Do not use E2B for sandboxes (24-hour session limit incompatible with always-on agents). Do not use Supabase or Firebase as the platform database — direct Postgres gives required control over multi-tenant provisioning logic.

**Core technologies:**
- **OpenClaw v2026.2.x (pinned):** Agent runtime, messaging, tools, memory, skills — this IS the agent layer; do not rebuild it
- **Node.js 22 LTS + TypeScript 5.x:** Unified language across all custom code (OpenClaw requires Node 22)
- **Next.js 15 + React 19:** Platform web app — onboarding UI, admin dashboard, API routes; App Router with streaming support
- **PostgreSQL 16 + Drizzle ORM 0.38.x:** Platform database for users, tenants, billing, VM state, audit logs
- **Pulumi 5.x (TypeScript) + Hetzner Cloud:** VM provisioning IaC — same language as the stack, 4x cheaper than AWS
- **Tailscale:** Private mesh networking — keeps agent gateway ports off the public internet
- **assistant-ui 0.12.x + shadcn/ui + Tailwind CSS 4.x:** Chat UI and general UI components
- **Composio:** Managed OAuth for 500+ third-party service integrations
- **Stripe:** Billing and subscriptions — platform layer only, never touches OpenClaw
- **Better Auth or Clerk:** Authentication — choose based on timeline vs. self-hosting preference

### Expected Features

See `FEATURES.md` for full details and feature dependency graph.

**Must have (table stakes) — Phase 1-2:**
- **Natural language chat interface (TS-1):** Streaming, markdown, conversation history — the entry point for everything
- **Persistent memory (TS-2):** Three-tier architecture (working, episodic, semantic) — agent must remember across sessions
- **Tool and service integration framework (TS-3):** Plugin system with OAuth, MCP support, credential management
- **Multi-platform messaging delivery (TS-4):** Telegram, Discord, Slack minimum — inherited largely from OpenClaw
- **Approval-based action pattern (TS-5):** Tiered human-in-the-loop — non-negotiable per the product vision
- **Agent personality customization (TS-6):** User-defined behavior through conversation
- **Security and permission scoping (TS-7):** Default-deny, sandboxed execution, credential isolation, audit logs

**Should have (differentiators) — Phase 3-4:**
- **Conversational self-configuration (D-1):** THE core differentiator — setup is the product. No competitor does all five steps (discover, translate, execute, verify, iterate) through conversation.
- **Full OS/VM per user (D-2):** Agent has a real computer — Docker, filesystem, browser automation, installable software
- **Proactive intelligence (D-4):** Agent initiates, not just responds — monitoring, pattern detection, surfaced insights
- **Cross-tool workflow orchestration (D-5):** Implicit automation across connected services — the "operations layer" vision
- **Progressive trust escalation (D-6):** Trust earned dynamically through approval history, not statically configured

**Defer (Phase 4+):**
- **Sub-agent spawning and orchestration (D-3):** OpenClaw supports it natively; the user-facing configuration through conversation is the novel part — defer until platform is stable, limit to 3-5 sub-agents initially
- **Unified agent dashboard (D-7):** Valuable complement to chat; not required for initial validation

**Explicit anti-features — never build:**
- Custom hardware or native mobile app before web validation
- Fully autonomous agent mode without a safety floor
- Visual workflow builder / agent IDE (contradicts conversational premise)
- General-purpose model training or fine-tuning interface
- Enterprise multi-tenant admin / team features (Phase 1+)
- Blockchain/crypto/token primitives baked into the platform

### Architecture Approach

Shikigami's architecture separates into three planes: a **Platform Control Plane** (user auth, VM lifecycle, billing, routing — runs centrally on Next.js + PostgreSQL + Pulumi), per-user **Application Planes** (each an isolated VM running a full OpenClaw instance — one Gateway per host is a hard OpenClaw constraint), and a shared **Interface Layer** (Web Chat SPA, Dashboard SPA, messaging bridges). The platform control plane never touches agent logic directly; it configures and manages VMs as black boxes. The architectural key that unlocks the product is the Config-as-Conversation pattern: a bootstrap agent runs on a freshly provisioned VM with a minimal setup-focused SOUL.md, conducts the onboarding conversation, and rewrites its own configuration files (openclaw.json, SOUL.md, AGENTS.md, skill installs) based on the conversation. When setup is complete, it restarts the Gateway with the production config.

**Major components:**
1. **Platform Control Plane** — User auth, VM lifecycle (create/hibernate/destroy), billing, WebSocket proxy routing to user VMs; built on Next.js API routes + PostgreSQL + Pulumi + Tailscale
2. **VM Provisioner + Config Injector** — Creates per-user VMs from a base image, injects bootstrap OpenClaw config; migrates from Docker containers (MVP) to Firecracker microVMs (scale, 125ms boot)
3. **Per-User OpenClaw Gateway + Agent Runtime** — Stock OpenClaw daemon inside each user's isolated VM; extended only via skills, plugins, and configuration — never forked
4. **Web Chat SPA** — Next.js + assistant-ui; primary onboarding interface; connects via WebSocket through the platform proxy to the user's VM Gateway
5. **Dashboard SPA** — Approval queue, integration status, activity history, agent controls; subscribes to `exec.approval.requested` Gateway events
6. **Messaging Bridge** — Centralized proxy routing WhatsApp/Telegram/etc. to the correct user's VM Gateway; also queues messages during VM hibernation

**Key patterns to follow:**
- Silo isolation via VM-per-user (OpenClaw's "one Gateway per host" makes this natural)
- Centralized messaging bridge for platforms where sessions are single-device (WhatsApp)
- Config-as-Conversation (bootstrap agent writes its own config files)
- Approval queue as first-class UI surface (built on OpenClaw's native `exec.approval.requested` events)
- Abstraction layer between Shikigami and all OpenClaw APIs (critical for version stability)

### Critical Pitfalls

See `PITFALLS.md` for full details, warning signs, recovery costs, and phase-to-prevention mapping.

1. **Plaintext credential storage (Phase 1)** — OpenClaw defaults to plaintext credentials in `~/.openclaw/`. Building a multi-tenant platform on this creates a honeypot. Prevention: external credential vault (HashiCorp Vault or equivalent), short-lived scoped tokens at execution time, agent never reads credential files directly. This must be solved before any user connects a service — retrofitting is a security incident.

2. **Building tightly against an unstable foundation without an abstraction layer (Phase 1)** — OpenClaw shipped 17 versions with 40+ security patches in February 2026 alone, with breaking API changes in at least 2 releases. Prevention: pin OpenClaw to a tested release, wrap every OpenClaw API interaction behind Shikigami-controlled interfaces, run a staging environment tracking OpenClaw main, budget explicit "upgrade validation" engineering time per release cycle.

3. **VM cost spiral without hibernation (Phase 1)** — A 24/7 VM for a user who interacts 30 minutes/day wastes 97% of compute. At 1,000 users this is $36K-$144K/month wasted. Prevention: design VM lifecycle management (suspend/hibernate/resume) from day one alongside provisioning; target <10 second cold-start with VM snapshot restore; model cost-per-user metric from the start and set a target (<$5/user/month infrastructure).

4. **Supply chain attacks via malicious skills (Phase 2)** — ClawHub had ~800 malicious skills (~20% of the entire registry) delivering the AMOS infostealer in early 2026. Prevention: never expose ClawHub directly to users; maintain a curated, security-scanned skill catalog; run skills in sandboxed execution with restricted filesystem and network access; implement skill signing.

5. **Conversational configuration that silently misconfigures (Phase 2-3)** — LLMs fill ambiguity with reasonable-sounding assumptions that may be wrong. Prevention: always confirm critical configuration choices with structured UI elements (not just chat); implement a post-setup configuration review screen; run automated validation tests that verify integrations actually work after setup; log every configuration decision with the conversation context that prompted it.

6. **Approval fatigue leading to rubber-stamping (Phase 3)** — If everything requires approval, nothing gets meaningful review. Prevention: risk-tiered approval (low-risk auto-executes with notification, medium-risk has undo window, high-risk requires explicit approval with distinct UI); high-risk approval UI must be visually distinct; daily digest of automated actions; track approval time analytics.

---

## Implications for Roadmap

Based on combined research, the feature dependency graph in FEATURES.md and the build order in ARCHITECTURE.md converge on a 6-phase structure. The ordering is driven by hard dependencies (the VM must exist before any agent runs), security requirements (credentials must be safe before users connect services), and the product hypothesis (conversational self-configuration must be validated before expanding scope).

### Phase 1: Infrastructure Foundation
**Rationale:** Everything runs on VMs. Nothing can be built until the provisioning, networking, and security foundations exist. The three most expensive pitfalls (plaintext credentials, OpenClaw version instability, VM cost spiral) must all be addressed here — they cannot be retrofitted. This phase produces no user-facing features but enables all subsequent work.
**Delivers:** Working VM provisioning (Docker containers on single host), platform API skeleton (auth, user CRUD), WebSocket proxy routing web client to user VMs, credential vault infrastructure, OpenClaw abstraction layer, VM lifecycle management (hibernate/resume), per-user cost monitoring baseline
**Addresses:** TS-7 (security foundation), the platform "MUST BUILD" gaps from STACK.md
**Avoids:** Pitfalls 1 (plaintext credentials), 2 (OpenClaw instability), 3 (VM cost spiral)
**Research flag:** NEEDS RESEARCH — credential vault selection (HashiCorp Vault vs. managed alternatives), VM snapshot/restore implementation for OpenClaw state, Tailscale automation for per-VM joining

### Phase 2: Core Experience (The "Wow" Moment)
**Rationale:** The product hypothesis — "can users configure a personal AI through conversation and trust it to take actions?" — must be testable as early as possible. This phase delivers the end-to-end onboarding loop: user signs up, VM provisions, bootstrap agent conducts setup conversation, configuration is written. The product is now demonstrable.
**Delivers:** Web Chat SPA (assistant-ui + Next.js, connects through proxy to user's Gateway), bootstrap agent with setup skills (onboarding conversation flow), Config Injector (writes openclaw.json/SOUL.md from conversation), conversational self-configuration (basic — personality + tool discovery), curated skill catalog with security scanning
**Addresses:** TS-1 (chat), TS-2 (memory, OpenClaw built-in), TS-6 (personality customization), D-1 (conversational self-config, basic)
**Avoids:** Pitfall 4 (malicious skills — curated catalog from day one), Pitfall 5 (silent misconfiguration — structured confirmation UI built into onboarding)
**Research flag:** NEEDS RESEARCH — bootstrap agent skill design (the SKILL.md files that drive the onboarding conversation flow), Config Injector implementation pattern for translating conversation to openclaw.json mutations

### Phase 3: Integration Layer
**Rationale:** The agent needs real tools to be useful. This phase connects Shikigami to the external services users actually care about, managed through the OAuth infrastructure the platform owns. Approval mechanics must be solid before connecting real services — a misconfigured email or calendar integration with no approval gate causes immediate trust damage.
**Delivers:** OAuth flow for Google/GitHub/Slack/etc. (platform-managed, tokens in vault), API key collection in onboarding conversation, first messaging channel (Telegram — simplest bot token flow), approval-based action pattern (risk-tiered: auto/undo-window/explicit), structured confirmation UI for configuration choices, automated integration validation (does Gmail actually work after setup?)
**Addresses:** TS-3 (tool integration), TS-4 (multi-platform messaging — Telegram first), TS-5 (approval pattern), D-1 (conversational self-config, full), D-5 (cross-tool workflow foundation)
**Avoids:** Pitfall 5 (silent misconfiguration — validation step), Pitfall 6 (approval fatigue — risk-tiered from the start)
**Research flag:** STANDARD PATTERNS — OAuth flows, Composio integration, OpenClaw exec approval hooks are all documented

### Phase 4: Trust and Control Dashboard
**Rationale:** Once real services are connected and the agent is taking real actions, users need visibility and control beyond the chat window. The dashboard surfaces the approval queue, activity history, integration status, and agent controls as a first-class UI. This is also where multi-interface approval delivery (Telegram, push notifications) must be solved, because approvals need to reach users wherever they are.
**Delivers:** Dashboard SPA (Next.js, approval queue, activity history, integration status, agent behavior controls), exec approval UI surfaced in dashboard and chat (approve/deny with context cards), audit log of all agent actions, push notifications for approvals, agent behavior settings (proactivity level, trust tiers per action type)
**Addresses:** D-7 (unified dashboard), D-6 (progressive trust escalation), TS-5 (approval pattern — full multi-interface)
**Avoids:** Pitfall 6 (approval fatigue — distinct UI for high-risk actions), multi-interface inconsistency pitfall
**Research flag:** STANDARD PATTERNS — WebSocket event subscription from OpenClaw Gateway is documented; push notification infrastructure is standard

### Phase 5: Intelligence Layer
**Rationale:** With a stable platform, real integrations, and a trust model in place, the agent can begin operating proactively. This phase adds the "personal operations layer" intelligence: monitoring, pattern detection, cross-tool workflow orchestration, and progressive trust escalation based on approval history. Sub-agent spawning also arrives here, but scoped to 3-5 specialists.
**Delivers:** Proactive intelligence (scheduled monitoring of connected tools, pattern detection, surfaced insights through preferred channel), cross-tool workflow orchestration (implicit automation — agent detects intent in one tool and acts across others), progressive trust escalation (approval history drives auto-promotion of routine actions), sub-agent spawning (limited to 3-5 specialists, flat hierarchy, user-configured through conversation), WhatsApp integration (per-VM Baileys or centralized bridge)
**Addresses:** D-4 (proactive intelligence), D-5 (cross-tool workflows), D-6 (progressive trust), D-3 (sub-agent spawning), TS-4 (WhatsApp + additional channels)
**Avoids:** Pitfall — sub-agent coordination failures (enforce maxChildrenPerAgent, verify announcement delivery under gateway restart); approval fatigue (proactive observations are informational only, proactive actions still require approval)
**Research flag:** NEEDS RESEARCH — cross-tool implicit workflow detection is bleeding edge and needs prototyping before committing to implementation approach; WhatsApp bridge vs. per-VM Baileys decision needs hands-on validation

### Phase 6: Scale and Efficiency
**Rationale:** Cost and operational efficiency become critical at meaningful user scale. This phase introduces the infrastructure optimizations that make the business model viable: Firecracker microVMs for density, centralized messaging bridges for hibernation-compatible messaging, usage metering, and multi-host orchestration. These are not day-one concerns but must be planned for.
**Delivers:** VM hibernation and restore (snapshot idle VMs, <10s restore on incoming message), Firecracker microVM migration (from Docker containers — 125ms boot, 1000+/host density), centralized messaging bridges (queue messages during hibernation window), usage metering and per-user cost dashboards, billing integration (Stripe usage-based), multi-host orchestration (from single-host Docker Compose to Nomad or lightweight Kubernetes)
**Addresses:** VM cost spiral (97% idle waste → aggressive hibernation), scaling considerations from ARCHITECTURE.md
**Avoids:** The "always-on VM" anti-pattern that makes unit economics unviable beyond 100 users
**Research flag:** STANDARD PATTERNS — Firecracker is well-documented; the specific integration with OpenClaw hibernation (preserving agent state, session context, active WebSocket sessions across snapshot/restore) needs validation

### Phase Ordering Rationale

- **Foundation before experience:** The VM, proxy, and credential vault must exist before any agent can run. No shortcuts here — the pitfalls that cannot be retrofitted live in Phase 1.
- **Validation before expansion:** Phase 2 tests the core product hypothesis with minimal complexity. Only after conversational self-configuration works end-to-end does it make sense to connect real services (Phase 3).
- **Trust before intelligence:** The approval and audit infrastructure (Phase 4) must be rock-solid before the agent starts operating proactively (Phase 5). A proactive agent with a weak trust model is a liability.
- **Hibernate before scaling:** VM hibernation (Phase 6) is not a "nice to have" — at meaningful scale it is the difference between a viable and unviable business. It is deferred only because it cannot be validated without real users.
- **Messaging channels are graduated:** Telegram in Phase 3 (simplest — one bot token per user), WhatsApp in Phase 5 (most complex — persistent Baileys session, potential bridge architecture). Discord and Slack follow naturally once the bridge pattern is established.

### Research Flags

Phases likely needing deeper research during planning (`/gsd:research-phase`):
- **Phase 1:** Credential vault architecture for the specific OpenClaw + Hetzner VM pattern; VM snapshot/restore preserving OpenClaw agent state; Tailscale automation for automated per-VM provisioning
- **Phase 2:** Bootstrap agent skill design — the SKILL.md content that drives the onboarding conversation flow; Config Injector implementation — how conversation state maps to openclaw.json mutations and how Gateway restart is orchestrated without user-visible disruption
- **Phase 5:** Cross-tool implicit workflow detection is acknowledged as "bleeding edge" in FEATURES.md; real-world proactive agents that users actually like are rare — needs prototyping before architectural commitment; WhatsApp bridge vs. per-VM Baileys decision

Phases with well-documented, standard patterns (skip research-phase or light research only):
- **Phase 3:** OAuth flows, Composio integration, OpenClaw exec approval hooks — all well-documented
- **Phase 4:** WebSocket event subscription from OpenClaw Gateway, push notification infrastructure, dashboard CRUD — standard patterns
- **Phase 6:** Firecracker microVM architecture — well-documented, though OpenClaw-specific hibernation behavior needs validation

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM | OpenClaw internals verified via official docs and independent sources. Hetzner + Pulumi + Tailscale pattern is documented (official Pulumi blog post). Composio is MEDIUM — convenience layer with an existing exit path. The biggest uncertainty is OpenClaw's API stability — the version pinning strategy is mandatory, not optional. |
| Features | MEDIUM | Table stakes (TS-1 through TS-7) are HIGH confidence — universal across competitors with multiple implementations. Differentiators (D-1 through D-7) are MEDIUM — concepts are validated by market direction, but conversational self-configuration at this depth is novel and unproven in production. |
| Architecture | MEDIUM-HIGH | OpenClaw internals are HIGH confidence (verified via official docs). The platform control plane pattern follows established SaaS architecture (AWS whitepapers). Config-as-Conversation and the bootstrap agent pattern are MEDIUM — individual pieces verified, end-to-end pattern is novel and needs prototyping. |
| Pitfalls | MEDIUM-HIGH | Critical pitfalls are documented with specific CVEs, incident reports, and source material (CVE-2026-25253, ClawHavoc campaign, OpenClaw release changelogs). Approval fatigue and conversational misconfiguration pitfalls are MEDIUM — synthesized from industry evidence, not direct Shikigami-specific experience. |

**Overall confidence:** MEDIUM

### Gaps to Address

- **Bootstrap agent skill design:** The SKILL.md files that power the onboarding conversation flow are the most novel part of the architecture. There is no reference implementation. This needs prototyping in Phase 2 before committing to the approach.
- **OpenClaw state persistence across VM hibernate/resume:** Whether OpenClaw's in-memory Gateway state (active WebSocket sessions, pending tool calls, conversation context) survives a snapshot/restore cycle is not confirmed. This could require OpenClaw-specific adaptation or a "soft restart" protocol. Address in Phase 1 design.
- **Config Injector semantics:** The exact mechanism for translating conversational output into openclaw.json mutations, and for triggering a Gateway restart without user-visible disruption, needs to be prototyped. Gateway restart time and state loss are unknowns.
- **WhatsApp bridge vs. per-VM Baileys:** Both approaches work but have different trade-offs for hibernating VMs. The right choice depends on always-on requirements and bridge operational complexity. Needs hands-on validation in Phase 3-4 before Phase 5 commitment.
- **OpenClaw version upgrade cadence:** OpenClaw is pre-1.0 and moving at multiple releases per week. The abstraction layer is mandatory, but the engineering cost of maintaining it and validating each OpenClaw release needs to be budgeted explicitly in the roadmap.
- **Cost model validation:** The $5/user/month infrastructure target needs validation against actual Hetzner pricing, VM snapshot storage costs, Tailscale pricing at scale, and Composio costs. Model this before Phase 6.

---

## Sources

### Primary (HIGH confidence)
- [OpenClaw Official Docs — Multi-Agent, Tools, Memory, Nodes, Exec Approvals, WebChat](https://docs.openclaw.ai/) — Core architecture, extension points, approval mechanisms
- [OpenClaw GitHub Repository](https://github.com/openclaw/openclaw) — Version history, breaking changes, issue tracking
- [Pulumi Hetzner Cloud Provider](https://www.pulumi.com/registry/packages/hcloud/) — IaC for VM provisioning
- [Firecracker MicroVM Documentation](https://firecracker-microvm.github.io/) — MicroVM boot specs (125ms boot, <5MB overhead)
- [AWS SaaS Architecture Fundamentals — Control Plane vs. Application Plane](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/control-plane-vs.-application-plane.html) — Platform architecture pattern
- [OpenClaw Security Documentation](https://docs.openclaw.ai/gateway/security) — Sandbox, workspace access controls
- [OpenClaw Sub-Agents Documentation](https://docs.openclaw.ai/tools/subagents) — Spawning limits, communication patterns
- The OpenClaw Security Crisis (Conscia) — CVE-2026-25253, plaintext credential storage, ClawHavoc malicious skill campaign

### Secondary (MEDIUM confidence)
- [OpenClaw Architecture Overview (ppaolo/substack)](https://ppaolo.substack.com/p/openclaw-system-architecture-overview) — Hub-and-spoke architecture, Pi agent runtime internals
- [Pulumi Blog — Deploy OpenClaw on Hetzner](https://www.pulumi.com/blog/deploy-openclaw-aws-hetzner/) — Reference Pulumi + Hetzner + Tailscale pattern
- [Composio — Secure OpenClaw](https://composio.dev/blog/secure-openclaw-moltbot-clawdbot-setup) — Credential isolation with Composio
- [assistant-ui GitHub](https://github.com/assistant-ui/assistant-ui) — React chat component library
- [Daniel Miessler's Personal AI Infrastructure](https://github.com/danielmiessler/Personal_AI_Infrastructure) — Three-tier memory system, TELOS concept
- [HITL Best Practices (Permit.io)](https://www.permit.io/blog/human-in-the-loop-for-ai-agents-best-practices-frameworks-use-cases-and-demo) — Approval Gate pattern, risk tiering
- [AI Agent Sandbox Strategies (Northflank)](https://northflank.com/blog/how-to-sandbox-ai-agents) — MicroVM isolation, Firecracker specs
- [Auth0 — Handling Third-Party Access Tokens Securely in AI Agents](https://auth0.com/blog/third-party-access-tokens-secure-ai-agents/) — Token vault patterns
- OpenClaw GitHub Issues #18702, #17511, #17330 — Version pinning bugs, sub-agent nesting constraints
- [OpenClaw 2026.2.12 Released to Patch 40+ Security Vulnerabilities (GBHackers)](https://gbhackers.com/openclaw-2026-2-12-released/) — Breaking change scope

### Tertiary (LOW confidence — patterns only)
- [ClawBands Security Middleware (SecurityBoulevard)](https://securityboulevard.com/2026/02/clawbands-github-project-looks-to-human-controls-on-openclaw-ai-agents/) — Approval pattern reference (informed decision NOT to use ClawBands)
- [Cedar + OpenClaw Policy Integration](https://www.windmill.dev/archives/2026/02/a_policy-aware_agent_loop_with_cedar_and_openclaw.shtml) — Authorization pattern (deferred to later phase)
- [Human-in-the-Loop Has Hit the Wall (SiliconAngle)](https://siliconangle.com/2026/01/18/human-loop-hit-wall-time-ai-oversee-ai/) — Approval fatigue research basis
- [OpenClaw Multi-Tenant Fork (GitHub jomafilms)](https://github.com/jomafilms/openclaw-multitenant) — Confirms anti-pattern (forking is wrong approach)

---
*Research completed: 2026-02-20*
*Ready for roadmap: yes*
