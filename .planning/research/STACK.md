# Technology Stack

**Project:** Shikigami -- Personal AI OS / Meta-Agent Platform
**Researched:** 2026-02-20
**Overall confidence:** MEDIUM (OpenClaw is 3 months old; ecosystem is volatile)

---

## What OpenClaw Provides Out of the Box

Before recommending what to build, it is critical to map what OpenClaw already handles natively. OpenClaw is NOT a library you import -- it is a **full runtime gateway** that sits between LLMs and the outside world.

### OpenClaw Native Capabilities (DO NOT REBUILD)

| Capability | How It Works | Shikigami Implication |
|---|---|---|
| **Gateway control plane** | WebSocket server on :18789, routes messages between channels, agents, tools, and UIs | This IS the agent backbone -- Shikigami wraps it, does not replace it |
| **Messaging channels** | WhatsApp (Baileys), Telegram (grammY), Slack (Bolt), Discord (discord.js), Signal, iMessage (BlueBubbles), Teams, Matrix, Google Chat, WebChat | Multi-interface delivery is ~80% solved by OpenClaw channel adapters |
| **Multi-agent routing** | Multiple agents per Gateway, each with isolated workspace/sessions/credentials, deterministic routing via bindings | Sub-agent spawning is partially native; nested sub-agents added in v2026.2.14 |
| **Agent identity system** | SOUL.md (personality), AGENTS.md (instructions), USER.md (user context), IDENTITY.md (presentation) -- all Markdown, injected into system prompt | Conversational self-configuration maps to programmatic editing of these files |
| **Tool execution** | First-class tools: filesystem, exec/bash, browser automation, web search/fetch, messaging, cron, canvas, nodes | Tool/API connection framework has a strong foundation here |
| **Memory system** | Per-agent SQLite with vector embeddings (sqlite-vec), hybrid semantic + keyword search, auto-chunking of Markdown knowledge files | Persistence layer exists; may need extension for cross-agent knowledge |
| **Skill system (ClawHub)** | Skills are structured Markdown playbooks in `skills/<name>/SKILL.md`, selectively injected per turn, installable via ClawHub registry | Extensibility point for user-specific workflow configuration |
| **Node system** | Companion devices (macOS/iOS/Android/headless) connect via WebSocket, expose camera, screen, location, system commands | "Node interface for agent-to-user-machine control" is native |
| **Session management** | Append-only event logs with branching, automatic compaction, security boundaries per context type (main/dm/group) | Session isolation per user/channel is built-in |
| **Docker sandboxing** | DM/group sessions execute tools in ephemeral Docker containers; main session runs natively | Security model for multi-user needs enhancement for multi-tenant |
| **ACP (Agent Client Protocol)** | Standardized protocol for agent-to-editor communication via stdio/WebSocket | IDE integration path exists |
| **Credential storage** | `~/.openclaw/credentials/` with file permissions, OAuth token management | EXISTS but insecure for multi-tenant -- needs vault layer |

**Confidence:** MEDIUM -- verified via official docs, GitHub, multiple independent sources. OpenClaw is evolving rapidly (v2026.2.19 as of today); APIs may shift.

### What OpenClaw Does NOT Provide (MUST BUILD)

| Gap | Why It Matters | Shikigami Must Build |
|---|---|---|
| **Multi-tenant platform layer** | OpenClaw is single-user by design (one Gateway = one operator) | User management, billing, tenant isolation, provisioning orchestration |
| **VM provisioning orchestration** | OpenClaw runs on ONE machine; it has no concept of spinning up VMs per user | Infrastructure-as-code layer to create/destroy per-user VMs |
| **Web onboarding UI** | Built-in WebChat is a basic chat window, not a product onboarding experience | Custom frontend for signup, onboarding wizard, agent configuration |
| **Conversational self-configuration engine** | SOUL.md/USER.md/AGENTS.md exist but must be edited manually or by the agent | Agent logic that translates conversation into config file mutations |
| **Approval workflow system** | `exec_ask` exists for shell commands but no generalized approval queue for arbitrary actions | Structured approval UI with action staging, review, confirm/reject |
| **Credential vault for multi-tenant** | Plaintext storage in `~/.openclaw/` is a known security target | Encrypted secrets management, per-tenant key isolation |
| **Platform API / admin dashboard** | No centralized management of multiple OpenClaw instances | API to manage fleet of user VMs and their OpenClaw installations |

---

## Recommended Stack

### Core Agent Runtime

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **OpenClaw** | v2026.2.x (latest) | Agent gateway, messaging, tool execution, memory, skills | The entire agent layer -- 145K+ stars, active development, native messaging integrations, recently backed by OpenAI. Building from scratch would be 6-12 months of replication | HIGH |
| **Node.js** | 22 LTS | Runtime for OpenClaw and platform services | OpenClaw requires Node >= 22. All platform code should match to avoid runtime version conflicts | HIGH |
| **TypeScript** | 5.x | Language for all custom code | OpenClaw is TypeScript. Pulumi supports TypeScript. Next.js uses TypeScript. One language across the entire stack | HIGH |
| **pnpm** | 9.x | Package manager | OpenClaw uses pnpm internally. Consistency across the project avoids dependency resolution mismatches | MEDIUM |

### Platform Layer (Multi-Tenant Management)

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **Next.js** | 15.x | Web application framework for onboarding UI, admin dashboard, marketing site | App Router with React Server Components, API routes for platform backend, streaming support for real-time chat UI. Unified frontend + backend in one framework | HIGH |
| **React** | 19.x | UI library | Required by Next.js 15. Server Components reduce client bundle. Concurrent features improve streaming chat UX | HIGH |
| **PostgreSQL** | 16.x | Platform database for users, tenants, billing, VM state, audit logs | The standard for multi-tenant SaaS. Row-level security, JSONB for flexible config, proven at scale. NOT for agent memory (OpenClaw uses SQLite per-agent) | HIGH |
| **Drizzle ORM** | 0.38.x | Type-safe database access | TypeScript-native, SQL-like syntax (not abstracted), excellent migration support, lighter than Prisma with better performance | MEDIUM |
| **Better Auth** or **Clerk** | latest | Authentication and user management | Better Auth for self-hosted control; Clerk for faster launch with managed service. Decision depends on timeline vs control preference | MEDIUM |
| **Stripe** | API v2024-12 | Billing and subscription management | Industry standard for SaaS billing. Per-user VM costs make usage-based billing likely | HIGH |

### Web Chat Interface

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **assistant-ui** | 0.12.x | React chat component library | Purpose-built for AI chat UIs with streaming, markdown rendering, tool call visualization, multi-agent support, human-in-the-loop patterns. Used by LangChain, Browser Use. OpenClaw itself has an open issue (#1858) to refactor their WebChat to assistant-ui | MEDIUM |
| **shadcn/ui** | latest | General UI components | Composable, unstyled primitives. Copy-paste model means no dependency lock-in. Works perfectly with Tailwind and Next.js | HIGH |
| **Tailwind CSS** | 4.x | Styling | De facto standard for Next.js projects. Utility-first, excellent DX, small production bundles | HIGH |

### Infrastructure & VM Provisioning

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **Pulumi** | 5.x | Infrastructure as code (TypeScript) | TypeScript-native IaC -- same language as the rest of the stack. Pulumi already has an official blog post showing OpenClaw deployment on Hetzner. Programmatic VM creation via real code, not HCL configs | HIGH |
| **Hetzner Cloud** | API v1.32 | VM hosting | 4x cheaper than AWS for equivalent specs ($7/mo vs $33/mo for 4 vCPU / 8GB). ARM-based `cax21` instances are excellent price-performance. Official Pulumi provider exists (`@pulumi/hcloud` v1.32.1) | MEDIUM |
| **Tailscale** | latest | Secure networking between platform and user VMs | Zero-config mesh VPN. Keeps OpenClaw Gateway ports private (not internet-exposed). MagicDNS for hostname resolution. HTTPS via Tailscale Serve. The Pulumi+Hetzner+Tailscale combo is a documented pattern | MEDIUM |
| **Docker** | 27.x | Container runtime on each user VM | OpenClaw uses Docker for tool sandboxing (DM/group sessions run in ephemeral containers). docker-compose for service orchestration on each VM | HIGH |
| **cloud-init** | native | VM bootstrap automation | Standard for Ubuntu/Debian server initialization. Installs Node.js, OpenClaw, Tailscale, configures systemd service -- all from Pulumi user_data script | HIGH |

### Tool & API Connection Framework

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **Composio** | latest | Managed OAuth and API integration layer | 500+ pre-built connectors (Gmail, GitHub, Slack, Notion, CRM tools, etc.). OAuth handshake happens on Composio infrastructure -- agent never sees raw credentials. Official OpenClaw fork exists. Solves the hardest part of tool integration: auth lifecycle management | MEDIUM |
| **OpenClaw native tools** | built-in | Filesystem, exec, browser, web search, messaging, cron | First-party tools cover the "operating system" layer. Do not replace these | HIGH |
| **OpenClaw Skills (ClawHub)** | built-in | Task-specific playbooks | 100+ community skills. Custom skills for Shikigami-specific workflows can be authored as Markdown | HIGH |

### Approval & Security Layer

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **ClawBands** (pattern, not dependency) | N/A | Human-in-the-loop approval middleware | ClawBands hooks into OpenClaw's `before_tool_call` plugin event. The PATTERN is what matters -- Shikigami should implement its own approval middleware using this hook point | LOW |
| **Cedar** (AWS policy language) | latest | Fine-grained authorization policies | Enables policy-as-code for tool access control. A documented pattern exists for Cedar + OpenClaw integration. Provides Zero Trust authorization inside the agent loop | LOW |

### Monitoring & Observability

| Technology | Version | Purpose | Why | Confidence |
|---|---|---|---|---|
| **OpenClaw plugin hooks** | built-in | `llm_input`, `llm_output`, `before_tool_call` events | Native observability points for logging, cost tracking, usage analytics | MEDIUM |
| **PostgreSQL** (platform DB) | shared | Audit logs, usage metrics, billing events | All platform-level events land in the same DB. Avoid adding a separate analytics stack early on | HIGH |

---

## What NOT to Use (and Why)

| Category | Do Not Use | Why Not | Use Instead |
|---|---|---|---|
| **Agent framework** | LangChain, CrewAI, AutoGen, Semantic Kernel | OpenClaw IS the agent framework. Layering another framework on top creates abstraction conflicts and doubles complexity | OpenClaw native agent runtime (Pi agent core) |
| **Custom messaging adapters** | Building WhatsApp/Telegram/Slack integrations from scratch | OpenClaw already has battle-tested adapters for 12+ platforms. Reimplementing is 3-6 months of wasted effort | OpenClaw channel system |
| **Terraform** | For VM provisioning IaC | HCL is a separate language from the TypeScript stack. Pulumi does everything Terraform does in TypeScript, with better programmatic control for dynamic fleet management | Pulumi (TypeScript) |
| **AWS / GCP** | As primary VM host (for MVP) | 4x more expensive than Hetzner for equivalent specs. Complexity overhead of IAM, VPCs, security groups is unnecessary at MVP scale | Hetzner Cloud (migrate to multi-cloud later if needed) |
| **Kubernetes** | For per-user VM orchestration (at MVP) | K8s is massive operational overhead for a small fleet. Each user gets a full VM, not a pod. K8s adds complexity without benefit until 500+ users | Pulumi + cloud-init + systemd per VM |
| **MongoDB** | For platform data | Multi-tenant SaaS needs transactions, joins, and referential integrity. MongoDB's document model makes billing/user/VM relationships painful | PostgreSQL |
| **Prisma** | As ORM | Heavy abstraction layer, slower than Drizzle, generates a query engine binary that adds deployment complexity | Drizzle ORM |
| **E2B** | For per-user sandboxes | 24-hour session limit is incompatible with "always-on personal agent" model. E2B is designed for ephemeral code execution, not persistent agent VMs | Hetzner VMs with Docker (persistent, no time limits) |
| **Supabase** | As primary database platform | Adds unnecessary abstraction between Shikigami and PostgreSQL. Direct Postgres with Drizzle gives more control for the multi-tenant provisioning logic | PostgreSQL + Drizzle directly |
| **Firebase** | For anything | Vendor lock-in, poor fit for agent workloads, not a real database for relational multi-tenant data | PostgreSQL + Next.js API routes |

---

## OpenClaw Provides vs Shikigami Builds

This is the critical architectural boundary:

```
+------------------------------------------------------------------+
|                    SHIKIGAMI PLATFORM LAYER                       |
|                                                                   |
|  [Next.js Web App]  [Platform API]  [Admin Dashboard]            |
|  - User signup       - VM lifecycle   - Fleet management          |
|  - Onboarding chat   - Billing API    - User monitoring           |
|  - Approval queue    - Health checks  - Config management         |
|                                                                   |
|  [PostgreSQL]  [Stripe]  [Pulumi]  [Tailscale]                   |
|  - Users        - Billing  - VM IaC   - Mesh VPN                 |
|  - Tenants      - Subs     - Fleet    - Private networking        |
|  - Audit logs   - Usage    - Destroy  - HTTPS serving             |
+------------------------------------------------------------------+
           |              |              |
           v              v              v
+------------------+  +------------------+  +------------------+
|  User VM (Alice) |  |  User VM (Bob)   |  |  User VM (Carol) |
|                  |  |                  |  |                  |
|  [OpenClaw GW]   |  |  [OpenClaw GW]   |  |  [OpenClaw GW]   |
|  - Agent runtime |  |  - Agent runtime |  |  - Agent runtime |
|  - Channels      |  |  - Channels      |  |  - Channels      |
|  - Skills        |  |  - Skills        |  |  - Skills        |
|  - Memory/SQLite |  |  - Memory/SQLite |  |  - Memory/SQLite |
|  - Docker sandbox|  |  - Docker sandbox|  |  - Docker sandbox|
|  - Composio auth |  |  - Composio auth |  |  - Composio auth |
|  - SOUL/USER.md  |  |  - SOUL/USER.md  |  |  - SOUL/USER.md  |
|                  |  |                  |  |                  |
|  [Tailscale]     |  |  [Tailscale]     |  |  [Tailscale]     |
+------------------+  +------------------+  +------------------+
```

**Key insight:** OpenClaw handles everything INSIDE a single user's VM. Shikigami handles everything OUTSIDE and BETWEEN VMs.

---

## Installation & Bootstrap

### Platform Layer (Central Server)

```bash
# Create Next.js app
pnpm create next-app@latest shikigami-platform --typescript --tailwind --app --src-dir

# Core dependencies
pnpm add @pulumi/pulumi @pulumi/hcloud tailscale stripe drizzle-orm postgres
pnpm add @assistant-ui/react @assistant-ui/react-markdown

# Dev dependencies
pnpm add -D drizzle-kit @types/node typescript
```

### Per-User VM (Automated via Pulumi + cloud-init)

```bash
# Installed automatically on each VM via cloud-init user_data script:
# 1. Node.js 22 (via nvm)
# 2. OpenClaw (via npm)
# 3. Docker + Docker Compose
# 4. Tailscale (joins mesh network)
# 5. OpenClaw Gateway (configured as systemd service)
# 6. Composio plugin (for OAuth integrations)
```

### Pulumi Infrastructure

```bash
# Initialize Pulumi project
pulumi new typescript --name shikigami-infra

# Install providers
pnpm add @pulumi/hcloud @pulumi/command
```

---

## Version Pinning Strategy

OpenClaw is moving fast (multiple releases per week in February 2026). Version strategy:

1. **Pin OpenClaw to a tested release** in the cloud-init script (e.g., `npm install -g openclaw@2026.2.14`)
2. **Test new releases in staging** before rolling to user VMs
3. **Use Pulumi stack per environment** (dev, staging, prod) with different OpenClaw versions
4. **Monitor CHANGELOG.md** -- breaking changes are frequent at this project age

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not Alternative |
|---|---|---|---|
| Agent runtime | OpenClaw | Building custom on LangGraph/AutoGen | 6-12 months to replicate messaging integrations, memory, tool execution, skills |
| VM hosting | Hetzner Cloud | AWS EC2 | 4x cost, unnecessary complexity for MVP. Hetzner ARM instances ($7/mo) vs AWS t3.medium ($33/mo) |
| VM hosting | Hetzner Cloud | Fly.io | Fly.io is container-focused, not full-VM. OpenClaw needs a full OS with Docker inside |
| IaC | Pulumi (TypeScript) | Terraform (HCL) | Additional language in the stack. Pulumi is TypeScript-native, better for dynamic fleet management code |
| Web framework | Next.js 15 | Remix, SvelteKit | Next.js has largest ecosystem, best Vercel AI SDK integration, most hiring pool, assistant-ui is React-native |
| Chat UI | assistant-ui | Custom WebSocket chat | assistant-ui handles streaming, markdown, tool visualization, accessibility. Building from scratch is 2-4 weeks for an inferior result |
| API integrations | Composio | Building OAuth flows per service | Composio manages auth lifecycle for 500+ services. Building OAuth for even 10 services is a month of work |
| Database | PostgreSQL + Drizzle | Supabase, PlanetScale | Direct Postgres gives full control over multi-tenant provisioning logic. Drizzle is lighter than Prisma |
| Sandboxing | Hetzner VMs + Docker | E2B microVMs | E2B has 24-hour session limits. Shikigami agents must be always-on. Full VMs give unrestricted agent capability |
| Auth | Better Auth / Clerk | NextAuth, Auth0 | Better Auth is the modern self-hosted choice; Clerk for managed. NextAuth is being superseded; Auth0 is expensive |
| Approval system | Custom (OpenClaw hooks) | ClawBands | ClawBands is third-party middleware with unknown maintenance. Build approval on OpenClaw's native `before_tool_call` hooks |

---

## Risk Assessment

| Risk | Severity | Mitigation |
|---|---|---|
| OpenClaw breaking changes | HIGH | Pin versions, test in staging, maintain upgrade scripts |
| OpenClaw project governance shift (moving to OpenAI foundation) | MEDIUM | The open-source license protects against abandonment. Fork if necessary |
| Hetzner regional availability | LOW | Pulumi makes cloud provider migration straightforward -- swap `@pulumi/hcloud` for `@pulumi/aws` |
| Composio dependency for integrations | MEDIUM | Composio is a convenience layer. OpenClaw can handle OAuth natively (less convenient). Gradual migration path exists |
| Security of multi-tenant VM fleet | HIGH | Tailscale for network isolation, separate Hetzner projects per security boundary, credential vault (not plaintext) |
| Cost at scale (VM per user) | HIGH | Hetzner ARM at $7/mo is sustainable to ~1000 users. Beyond that, explore shared VM models or container-based isolation |

---

## Sources

### Official Documentation (HIGH confidence)
- [OpenClaw GitHub Repository](https://github.com/openclaw/openclaw) -- primary source for architecture, features, and version info
- [OpenClaw Documentation - Multi-Agent](https://docs.openclaw.ai/concepts/multi-agent) -- agent routing and configuration
- [OpenClaw Documentation - Tools](https://docs.openclaw.ai/tools) -- tool system and access control
- [OpenClaw Documentation - Memory](https://docs.openclaw.ai/concepts/memory) -- SQLite vector memory system
- [OpenClaw Documentation - Nodes](https://docs.openclaw.ai/nodes) -- device node system
- [OpenClaw Documentation - Docker](https://docs.openclaw.ai/install/docker) -- Docker deployment
- [Pulumi Hetzner Cloud Provider](https://www.pulumi.com/registry/packages/hcloud/) -- IaC for VM provisioning

### Verified Technical Analysis (MEDIUM confidence)
- [OpenClaw Architecture Overview (ppaolo/substack)](https://ppaolo.substack.com/p/openclaw-system-architecture-overview) -- hub-and-spoke architecture, Pi agent runtime
- [Pulumi Blog - Deploy OpenClaw on Hetzner](https://www.pulumi.com/blog/deploy-openclaw-aws-hetzner/) -- reference architecture for Pulumi+Hetzner+Tailscale
- [Composio - Secure OpenClaw](https://composio.dev/blog/secure-openclaw-moltbot-clawdbot-setup) -- credential isolation with Composio
- [assistant-ui GitHub](https://github.com/assistant-ui/assistant-ui) -- React chat component library
- [DigitalOcean - What is OpenClaw](https://www.digitalocean.com/resources/articles/what-is-openclaw) -- overview and features

### Community/News (LOW confidence -- patterns only)
- [CNBC - OpenClaw Rise](https://www.cnbc.com/2026/02/02/openclaw-open-source-ai-agent-rise-controversy-clawdbot-moltbot-moltbook.html) -- project history and adoption
- [OpenClaw WebChat Refactor Issue #1858](https://github.com/openclaw/openclaw/issues/1858) -- move to assistant-ui
- [ClawBands Security Middleware](https://securityboulevard.com/2026/02/clawbands-github-project-looks-to-human-controls-on-openclaw-ai-agents/) -- approval pattern reference
- [Cedar + OpenClaw Policy Integration](https://www.windley.com/archives/2026/02/a_policy-aware_agent_loop_with_cedar_and_openclaw.shtml) -- authorization pattern
