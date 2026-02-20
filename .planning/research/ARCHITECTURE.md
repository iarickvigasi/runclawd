# Architecture Research

**Domain:** Personal AI OS / Meta-Agent Platform (built on OpenClaw)
**Researched:** 2026-02-20
**Confidence:** MEDIUM-HIGH (OpenClaw internals verified via official docs; platform orchestration layer based on established SaaS patterns)

## System Overview

Shikigami is a **platform layer** that wraps OpenClaw instances in per-user VM isolation, adds a conversational self-configuration experience, and delivers the agent through multiple interfaces. The architecture separates into three planes: a Platform Control Plane (tenant management, billing, provisioning), per-user Application Planes (each running a full OpenClaw Gateway + Agent Runtime), and a shared Interface Layer (web chat, messaging adapters, dashboard).

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        INTERFACE LAYER                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │ Web Chat │  │ WhatsApp │  │ Telegram │  │Dashboard │  ... more       │
│  │   (SPA)  │  │  Bridge  │  │  Bridge  │  │  (SPA)   │                 │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘                 │
│       │              │              │              │                     │
├───────┴──────────────┴──────────────┴──────────────┴─────────────────────┤
│                     PLATFORM CONTROL PLANE                               │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐         │
│  │ Auth/Users │  │Provisioner │  │  Billing   │  │  Config    │         │
│  │  Service   │  │  Service   │  │  Service   │  │   Store    │         │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘         │
│                         │                                                │
│                    VM Lifecycle                                           │
│                         │                                                │
├─────────────────────────┼────────────────────────────────────────────────┤
│              PER-USER APPLICATION PLANES (VMs)                           │
│                         │                                                │
│  ┌──────────────────────┼──────────────────────────────────────────┐     │
│  │  User VM A           ▼                                          │     │
│  │  ┌─────────────────────────────────────────────────────────┐    │     │
│  │  │              OpenClaw Gateway (ws://127.0.0.1:18789)    │    │     │
│  │  │  Sessions | Routing | Events | Channel Adapters         │    │     │
│  │  └────────────────────┬────────────────────────────────────┘    │     │
│  │                       │                                          │     │
│  │  ┌────────────────────┴────────────────────────────────────┐    │     │
│  │  │              Agent Runtime (PiEmbeddedRunner)            │    │     │
│  │  │  LLM Calls | Tool Execution | Skills | Memory | Sandbox │    │     │
│  │  └─────────────────────────────────────────────────────────┘    │     │
│  │                                                                  │     │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │     │
│  │  │  Skills  │  │  Memory  │  │  Cron    │  │ Webhooks │        │     │
│  │  │  Store   │  │  SQLite  │  │  Jobs    │  │ Handlers │        │     │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │     │
│  └──────────────────────────────────────────────────────────────────┘     │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐     │
│  │  User VM B   (same structure)                                    │     │
│  └──────────────────────────────────────────────────────────────────┘     │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐     │
│  │  User VM N   (same structure)                                    │     │
│  └──────────────────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **Platform Control Plane** | User auth, VM lifecycle, billing, routing | Node.js API + PostgreSQL + Pulumi/Terraform |
| **Provisioner Service** | Creates/destroys/hibernates user VMs | API that drives Firecracker/Docker or cloud VM APIs |
| **Interface Router** | Routes user traffic to correct VM's Gateway | Reverse proxy with dynamic upstream resolution |
| **Per-User OpenClaw Gateway** | Message routing, session mgmt, event dispatch for one user | Stock OpenClaw daemon inside user's VM |
| **Per-User Agent Runtime** | LLM invocation, tool execution, skills, memory | Stock OpenClaw PiEmbeddedRunner |
| **Config Injector** | Seeds OpenClaw config from conversational onboarding | Custom service writing `openclaw.json`, `SOUL.md`, `AGENTS.md` |
| **Web Chat SPA** | Browser-based chat interface for onboarding and daily use | React/Next.js app connecting via WebSocket to user's Gateway |
| **Messaging Bridges** | Route WhatsApp/Telegram/etc. to user's OpenClaw | Either per-VM channel adapters or centralized bridge proxy |
| **Dashboard SPA** | Approval queue, agent config, integrations, activity | React/Next.js app consuming Gateway events + platform APIs |

## Recommended Project Structure

```
shikigami/
├── platform/                    # Platform Control Plane
│   ├── api/                     # REST/GraphQL API server
│   │   ├── auth/                # User registration, login, sessions
│   │   ├── provisioning/        # VM lifecycle management
│   │   ├── billing/             # Subscription & usage tracking
│   │   ├── config/              # User config generation & storage
│   │   └── routing/             # Dynamic proxy route management
│   ├── workers/                 # Background job processors
│   │   ├── vm-provisioner/      # VM creation, teardown, hibernation
│   │   ├── health-monitor/      # VM health checks, auto-recovery
│   │   └── config-sync/         # Push config changes to VMs
│   └── db/                      # Migrations, seeds
│
├── interfaces/                  # User-Facing Applications
│   ├── web-chat/                # Onboarding + daily chat SPA
│   ├── dashboard/               # Agent management, approvals, config
│   └── shared/                  # Shared UI components, WebSocket client
│
├── vm-image/                    # Per-User VM Template
│   ├── openclaw-config/         # Base openclaw.json template
│   ├── skills/                  # Default skill packs
│   ├── bootstrap/               # First-boot setup scripts
│   ├── agent-templates/         # SOUL.md, AGENTS.md templates
│   └── Dockerfile               # VM/container image definition
│
├── bridges/                     # Messaging Platform Bridges
│   ├── messaging-proxy/         # Centralized WhatsApp/Telegram proxy
│   └── webhook-router/          # Inbound webhook routing to VMs
│
├── infra/                       # Infrastructure as Code
│   ├── terraform/               # Cloud resource definitions
│   └── scripts/                 # Deployment & ops automation
│
└── packages/                    # Shared packages
    ├── types/                   # Shared TypeScript types
    ├── openclaw-client/         # Gateway WebSocket client library
    └── config-schema/           # OpenClaw config generation utilities
```

### Structure Rationale

- **platform/:** Centralizes all multi-tenant orchestration. Isolated from per-user code so it can scale independently. The control plane never touches agent logic directly.
- **interfaces/:** Separate SPAs because web chat (real-time streaming) and dashboard (CRUD + approvals) have fundamentally different UX patterns and update frequencies.
- **vm-image/:** Everything needed to stamp out a new user's environment. Treat like an immutable image -- configuration injected at boot, not baked in.
- **bridges/:** Messaging is architecturally tricky (see Messaging Architecture section below). Isolated so the messaging routing strategy can change without touching platform or VM code.

## OpenClaw Internal Architecture (Reference)

Understanding OpenClaw's internals is prerequisite for building on it. Key architectural facts verified from official documentation:

### Gateway (Control Plane per User)

- **Single daemon** per host at `ws://127.0.0.1:18789`
- **Hub-and-spoke**: All messaging channels, tools, and clients connect to Gateway via typed WebSocket protocol
- **Wire protocol**: 4 frame types -- `connect` (auth), `req/res` (RPC), `event` (server-push)
- **Event-driven state machine**: processes one event fully before the next (queue-based serialization)
- **Exactly one Gateway per host** -- this is a hard constraint, which means one OpenClaw instance per VM

**Confidence: HIGH** -- verified via official docs and architecture deep-dives

### Agent Runtime (PiEmbeddedRunner)

- Executes the LLM loop: session resolution -> context assembly -> model invocation -> tool execution -> state persistence
- **Context assembly** layers: `AGENTS.md` + `SOUL.md` + `TOOLS.md` + session history + dynamic skills + memory search results
- **Tool execution** can be host-native or Docker-sandboxed depending on session trust level
- **Session types**: `main` (full trust, operator), `dm:<channel>:<id>` (sandboxed), `group:<channel>:<id>` (sandboxed)
- **Latency budget**: access control <10ms, session load <50ms, prompt assembly <100ms, first LLM token 200-500ms

**Confidence: HIGH** -- verified via official docs

### Skills System (Extension Point #1)

- Skills are **SKILL.md files with YAML frontmatter** -- natural language instructions injected into system prompt, NOT executable code
- Three loading tiers: bundled (lowest) -> managed (`~/.openclaw/skills`) -> workspace (`<workspace>/skills`, highest)
- Skills teach the agent *how* to use tools; tools define *what* the agent can do
- Hot-reloadable with file watcher (250ms debounce)
- ClawHub public registry for discovery and installation
- **Custom skills** are the primary extension mechanism for Shikigami: drop a SKILL.md in the workspace

**Confidence: HIGH** -- verified via official docs

### Tools System (Extension Point #2)

- **Core tools**: file ops (`read`, `write`, `edit`), shell (`exec`, `bash`), process management
- **OpenClaw tools**: memory, sessions, web, browser/canvas, nodes, cron, messaging, gateway control
- **Plugin tools**: npm-installable extensions registering via `openclaw.extensions` in package.json
- **Policy resolution chain**: Base Profile -> Global Policy -> Provider Policy -> Agent Policy -> Sandbox Policy (each layer can only restrict, never expand)
- **Tool groups** for shorthand: `group:runtime`, `group:fs`, `group:sessions`, `group:memory`, `group:web`, `group:ui`, `group:openclaw`

**Confidence: HIGH** -- verified via official docs

### Multi-Agent Routing (Extension Point #3)

- Agents defined in `agents.list[]` array in `openclaw.json`
- Each agent gets: own workspace, own `agentDir`, own session store, own auth profiles
- **Bindings** route inbound messages to agents: peer match -> parent peer -> guild+roles -> guild -> team -> account -> channel -> default
- **Sub-agents** via `sessions_spawn`: flat hierarchy (main spawns sub-agents, sub-agents cannot spawn further)
- `sessions_spawn` is non-blocking, returns `{ status: "accepted", runId, childSessionKey }`

**Confidence: HIGH** -- verified via official docs

### Node System (Extension Point #4)

- Nodes are **companion devices** (macOS/iOS/Android/headless) connecting via WebSocket with `role: "node"`
- Expose capabilities: canvas, camera, location, SMS, system commands, screen recording
- Device pairing protocol: identity presentation -> pairing request -> operator approval
- `node.invoke` RPC for command execution on nodes
- **Relevant for Shikigami**: Each user's VM can be a "headless node" exposing `system.run` capabilities

**Confidence: HIGH** -- verified via official docs

### Exec Approvals (Extension Point #5 -- Critical for Shikigami)

- `tools.exec.ask` modes: `off` (no approval), `on-miss` (approve first time, remember), `always` (every time)
- `tools.exec.security` modes: `deny`, `allowlist`, `full`
- Approval flow: Gateway broadcasts `exec.approval.requested` -> operator client resolves via `exec.approval.resolve` -> Gateway forwards to execution host
- **Tiered performance**: pre-approved <50ms, session-scope <500ms, full mediation requires user confirmation
- **This is the native mechanism for Shikigami's approval-based action pattern**

**Confidence: HIGH** -- verified via official docs

## Architectural Patterns

### Pattern 1: Silo Isolation via VM-per-User

**What:** Each user gets a dedicated VM (or container with VM-level isolation) running a complete OpenClaw instance. The platform control plane provisions, monitors, and manages these VMs.

**When to use:** Always for Shikigami -- this is a core architectural decision. OpenClaw's "exactly one Gateway per host" constraint makes this natural.

**Trade-offs:**
- PRO: Complete isolation (security, data, resources), simple mental model, no multi-tenant OpenClaw hacking
- PRO: Each user can customize their agent fully without affecting others
- CON: Higher per-user cost (VM overhead)
- CON: Provisioning latency (mitigated by Firecracker: ~125ms boot)
- CON: More VMs to manage and monitor

**Implementation approach:**

For MVP, use Docker containers on a single host (or small cluster). Each container runs OpenClaw with user-specific config. The platform API manages container lifecycle.

For scale, graduate to Firecracker microVMs (125ms boot, <5MB overhead, 150 VMs/second/host) or managed container platforms (Fly.io, Railway, Northflank). Firecracker gives VM-level isolation with container-like density.

```
Platform API (provision request)
    |
    v
Provisioner Worker
    |
    ├── Create container/microVM from base image
    ├── Inject user config (openclaw.json, SOUL.md, AGENTS.md)
    ├── Start OpenClaw Gateway daemon
    ├── Register VM endpoint in routing table
    └── Return connection details to platform
```

**Confidence: MEDIUM-HIGH** -- Docker container pattern is standard; Firecracker migration path is well-documented but not yet validated for OpenClaw specifically.

### Pattern 2: Centralized Messaging Bridge (not per-VM channels)

**What:** Instead of each user's VM connecting directly to WhatsApp/Telegram/etc., run centralized messaging bridges that receive all inbound messages and route them to the correct user's VM Gateway.

**When to use:** For messaging platforms where each connection requires a phone number or bot token (especially WhatsApp, which is single-device per session).

**Trade-offs:**
- PRO: One WhatsApp connection shared across users (each user links their number but the bridge manages sessions)
- PRO: Simpler credential management at platform level
- PRO: VM can be hibernated -- bridge queues messages until VM wakes
- CON: Added latency (extra hop)
- CON: Bridge becomes a single point of failure for messaging
- CON: More complex routing logic

**Implementation approach:**

For platforms like Telegram and Discord where users create their own bot tokens, the token can live inside the user's VM and the channel adapter runs there directly. But for WhatsApp (Baileys requires persistent session state and single-device lock), a centralized bridge is more practical.

```
WhatsApp Cloud API / Baileys Bridge (centralized)
    |
    ├── Receives message for +15551234567
    ├── Looks up user VM for that phone number
    ├── Forwards to user's Gateway via WebSocket
    └── Relays response back to WhatsApp
```

**Alternative**: Each user's VM runs its own Baileys instance with its own WhatsApp session. Simpler routing but means each VM must be always-on (WhatsApp disconnects after ~14 days offline). For v1, start with per-VM adapters and move to centralized bridge only if always-on becomes untenable.

**Confidence: MEDIUM** -- both approaches work; the right choice depends on always-on VM cost vs. bridge complexity. Needs hands-on validation.

### Pattern 3: Config-as-Conversation (Conversational Self-Configuration)

**What:** The onboarding agent writes configuration files (`openclaw.json`, `SOUL.md`, skills setup, API key injection) based on natural language conversation. The agent is both the product AND the setup tool.

**When to use:** Core product pattern for Shikigami -- the setup experience IS the product.

**Trade-offs:**
- PRO: Zero-config for users, magical onboarding
- PRO: Agent understands its own configuration format and can modify itself
- CON: Need a "bootstrap agent" that works before full configuration exists
- CON: Configuration errors from LLM misunderstanding require recovery paths

**Implementation approach:**

1. VM boots with a **bootstrap configuration**: minimal `openclaw.json` with a setup-focused `SOUL.md` ("You are helping the user set up their personal AI agent")
2. Bootstrap agent has a **setup skill** that knows how to write `openclaw.json`, `SOUL.md`, connect APIs
3. User conversations trigger the agent to call tools: `write` (for config files), `exec` (for installing skills), `sessions_spawn` (to test sub-agents)
4. When setup is "complete enough," the bootstrap agent writes the production `SOUL.md` and restarts the Gateway to load new config
5. Agent transitions from setup mode to operational mode

```typescript
// Pseudo-code for setup skill behavior
// SKILL.md instructs: "When user mentions wanting email help,
// ask for their email provider, then write the gmail skill config"

// Agent writes to openclaw.json:
{
  skills: {
    entries: {
      gmail: {
        enabled: true,
        env: { GMAIL_CLIENT_ID: "<from-user>", GMAIL_CLIENT_SECRET: "<from-user>" }
      }
    }
  }
}
```

**Confidence: MEDIUM** -- the individual pieces (skills, config files, tool execution) are verified. The "bootstrap agent" pattern is novel and needs prototyping.

### Pattern 4: Approval Queue as First-Class UI

**What:** Surface OpenClaw's exec approval system as a prominent UI element in the dashboard and chat interfaces, not buried in terminal output.

**When to use:** Always -- the approval pattern is the trust mechanism that makes Shikigami viable.

**Trade-offs:**
- PRO: Directly addresses user need for control ("approve" is the drumbeat)
- PRO: Builds on OpenClaw's native approval system rather than building custom
- CON: Approval latency blocks agent execution -- needs to be fast and accessible
- CON: Mobile notification for approvals requires push notification infrastructure

**Implementation approach:**

Connect to Gateway WebSocket, subscribe to `exec.approval.requested` events. Display in dashboard as a queue with context. User approves/denies. Resolution sent via `exec.approval.resolve`.

```
Gateway Event: exec.approval.requested
    |
    ├── WebSocket → Dashboard SPA (approval card with context)
    ├── WebSocket → Web Chat (inline approval button)
    ├── Push notification → Mobile (if configured)
    └── Messaging bridge → WhatsApp/Telegram (approval prompt)
```

**Confidence: HIGH** -- this is directly supported by OpenClaw's existing approval architecture.

## Data Flow

### Onboarding Flow (New User)

```
User signs up (Web)
    ↓
Platform API: create user record, generate config seed
    ↓
Provisioner: create VM from base image
    ↓
Config Injector: write bootstrap openclaw.json + setup SOUL.md
    ↓
VM boots: OpenClaw Gateway starts, enters "setup mode"
    ↓
User connects via Web Chat SPA → WebSocket → VM Gateway
    ↓
Bootstrap Agent: "Hi! I'm your new agent. Let's get me set up..."
    ↓
Conversational loop:
    User: "I use Gmail for work email"
    Agent: [writes gmail skill config] → "Connected! What else?"
    User: "I manage tasks in Linear"
    Agent: [installs Linear skill, asks for API key] → "Got it!"
    ...
    ↓
Agent: "I think I'm ready. Here's what I can do: [summary]"
    ↓
Agent writes production SOUL.md, restarts Gateway
    ↓
User now operates with fully configured agent
```

### Operational Flow (Daily Use)

```
Inbound message (any channel)
    ↓
[If messaging bridge]: Route to user's VM Gateway
[If direct]: VM Gateway receives directly
    ↓
Gateway: Access control → Session resolution → Agent routing
    ↓
Agent Runtime: Context assembly (SOUL.md + skills + memory + history)
    ↓
LLM invocation (streaming)
    ↓
Tool calls intercepted:
    ├── Low-risk (pre-approved): Execute immediately (<50ms)
    ├── Medium-risk (session scope): Quick approve (<500ms)
    └── High-risk (novel action): Full approval flow
        ↓
        Approval requested → User notified (chat/dashboard/push)
        ↓
        User approves → Agent continues execution
    ↓
Response delivered back through originating channel
    ↓
Session state persisted to disk
```

### Sub-Agent Flow (Task Delegation)

```
Main agent receives complex request
    ↓
Agent calls sessions_spawn:
    { task: "Research competitors for our Q2 plan",
      skills: ["web-search", "research-protocol"] }
    ↓
Sub-agent session created: agent:<id>:subagent:<uuid>
    ↓
Sub-agent executes independently (own LLM calls, tools)
    ↓
Sub-agent completes → Result announced to main agent's chat
    ↓
Main agent incorporates result into response
```

### Key Data Flows

1. **User -> Agent**: Web Chat SPA -> (WebSocket) -> Platform Router -> (proxy) -> VM Gateway -> Agent Runtime -> LLM -> Tools -> Response -> (reverse path)
2. **Agent -> External API**: Agent Runtime -> Tool execution -> HTTP to external API -> Result back to agent context
3. **Config Change**: Dashboard SPA -> Platform API -> Config Store -> Config Injector -> VM filesystem -> Gateway restart
4. **Approval**: Gateway event -> (WebSocket) -> All connected interfaces -> User resolves -> (WebSocket) -> Gateway -> Agent continues

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-100 users | Single host running Docker containers. Platform API, router, and all VMs on one beefy server. Simple Docker Compose orchestration. ~$200-500/mo. |
| 100-1K users | Move to multi-host with container orchestration (Nomad or Kubernetes). Separate platform services from VM hosts. Add health monitoring and auto-recovery. VM hibernation for inactive users. ~$2K-10K/mo. |
| 1K-10K users | Firecracker microVMs for density (1000+ per host). Centralized messaging bridges mandatory. Distributed platform services. Per-user cost drops significantly. Regional deployment for latency. |
| 10K+ users | Multi-region deployment. Dedicated VM host clusters per region. Platform control plane horizontally scaled. Advanced hibernation (snapshot to S3, restore on demand). CDN for static assets. |

### Scaling Priorities

1. **First bottleneck: VM density and cost.** Each always-on VM costs money. Solution: aggressive hibernation (snapshot VM state when user is inactive for N minutes, restore on next message). Firecracker makes this fast (~125ms restore).

2. **Second bottleneck: Messaging bridge throughput.** If using centralized bridges, a single WhatsApp connection handles limited concurrent sessions. Solution: multiple bridge instances with consistent hashing for phone number routing.

3. **Third bottleneck: LLM API costs.** Each user's agent makes LLM calls. This is a pass-through cost but dominates at scale. Solution: model tiering (fast/cheap for simple tasks, powerful for complex ones), caching common responses, local models for low-stakes operations.

## Anti-Patterns

### Anti-Pattern 1: Modifying OpenClaw Core

**What people do:** Fork OpenClaw and modify its source to add multi-tenancy, custom routing, or platform features.
**Why it's wrong:** OpenClaw moves fast (multiple releases per week). A fork creates an unmaintainable divergence. Every upstream update requires manual merge conflict resolution. The project's velocity means you fall behind rapidly.
**Do this instead:** Use OpenClaw's extension points: skills (SKILL.md), plugins (npm extensions), configuration (`openclaw.json`), and the WebSocket API. Build the platform layer AROUND OpenClaw, not inside it. Treat each user's OpenClaw as a black box that you configure and connect to.

### Anti-Pattern 2: Shared OpenClaw Instance with Multi-Tenant Hacking

**What people do:** Run one OpenClaw instance and use multi-agent routing to simulate per-user isolation.
**Why it's wrong:** OpenClaw's multi-agent routing was designed for one person's multiple agents (work agent, personal agent), not multi-tenant isolation. Session stores share a filesystem. A bug in one agent's sandbox could leak to another user's data. The "one Gateway per host" design wasn't built for tenant isolation.
**Do this instead:** One OpenClaw instance per user in an isolated VM/container. More VMs to manage, but the isolation is real and simple.

### Anti-Pattern 3: Building Custom Messaging Adapters

**What people do:** Build their own WhatsApp/Telegram integration instead of using OpenClaw's built-in channel adapters.
**Why it's wrong:** OpenClaw's adapters handle authentication, reconnection, message normalization, typing indicators, media, platform-specific quirks. Reimplementing this is months of work with constant platform API changes.
**Do this instead:** Use OpenClaw's built-in adapters. If you need centralized routing, build a thin proxy that forwards messages to/from the user's OpenClaw Gateway, not a replacement adapter.

### Anti-Pattern 4: Eager VM Provisioning Without Hibernation

**What people do:** Keep every user's VM running 24/7 from day one.
**Why it's wrong:** Most users interact with their agent intermittently. An always-on VM for a user who chats once a day wastes 95%+ of compute costs.
**Do this instead:** Implement hibernation early. Snapshot idle VMs, restore on incoming message. Design the messaging bridge to queue messages during the ~2-5 second restore window. This is the single biggest cost lever for the business.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| LLM Providers (Anthropic, OpenAI, etc.) | OpenClaw native -- configured per-agent via `model` field | API keys stored in `openclaw.json` per VM. Platform can inject via config. |
| WhatsApp | OpenClaw Baileys adapter (per-VM) or centralized bridge | Baileys needs persistent session state; QR code auth flow required |
| Telegram | OpenClaw grammY adapter (per-VM) | Bot token per user via BotFather |
| Slack | OpenClaw Bolt adapter (per-VM) | OAuth app installation per workspace |
| Discord | OpenClaw discord.js adapter (per-VM) | Bot token per server |
| Gmail/Google Calendar | OpenClaw skills + OAuth | OAuth consent flow managed by platform, tokens injected to VM |
| Linear/Notion/GitHub | OpenClaw skills + API keys | User provides API key during onboarding conversation |
| Stripe | Platform control plane only | Billing, subscriptions -- never touches OpenClaw |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Web SPA <-> Platform API | REST/GraphQL over HTTPS | Standard web app pattern |
| Web SPA <-> User VM Gateway | WebSocket (proxied through Platform Router) | Platform router adds auth header, resolves user -> VM mapping |
| Platform API <-> Provisioner | Message queue (Redis/BullMQ) | Async VM lifecycle operations |
| Platform API <-> User VM | SSH/API for config injection | One-way: platform pushes config, never reads agent data |
| Messaging Bridge <-> User VM Gateway | WebSocket (`chat.send` / `chat.inject`) | Bridge acts as a client to each user's Gateway |
| Dashboard <-> User VM Gateway | WebSocket (event subscription) | Subscribe to `exec.approval.requested`, `event.chat`, etc. |

## OpenClaw Extension Points Map (How Shikigami Uses Each)

| Extension Point | What It Is | How Shikigami Uses It |
|-----------------|-----------|----------------------|
| **Skills (SKILL.md)** | Natural language instructions injected into agent prompt | Write custom skills for: onboarding flow, approval explanations, tool connection guides. The "setup agent" is primarily a set of skills. |
| **Plugins (npm)** | Code extensions registering new tools | Build plugins for: platform API calls (user settings, billing status), approval queue integration, dashboard data retrieval. |
| **Configuration (openclaw.json)** | Full agent behavior control | Generated by platform per user. Controls: model, channels, tools policy, sandbox mode, exec approvals, skill entries. |
| **Workspace files (SOUL.md, AGENTS.md)** | Agent personality and operational instructions | Written during onboarding conversation. SOUL.md = user's desired agent personality. AGENTS.md = operational constraints. |
| **WebSocket API** | Real-time event stream and RPC | Dashboard and Web Chat connect as clients. Approval flow uses `exec.approval.requested` / `exec.approval.resolve`. |
| **Multi-agent routing** | Multiple agents per instance with bindings | Power users can have multiple agents (work, personal). Each defined in `agents.list[]` with separate skills/tools. |
| **Sub-agents (sessions_spawn)** | Background task delegation | User's agent spawns specialists: "research this", "draft that email", "check my calendar". Flat hierarchy (no sub-sub-agents). |
| **Exec approvals** | Human-in-the-loop for agent actions | Core trust mechanism. Configure per-tool and per-action. Surface in dashboard and chat UI. |
| **Node system** | Device capability extension | Future: user's phone/desktop as a node, giving agent access to camera, location, local apps. |

## Suggested Build Order (Dependencies)

This ordering reflects hard dependencies between components:

```
Phase 1: Foundation (no user-facing features yet)
    ├── VM base image (OpenClaw installed, bootstrap config)
    ├── Provisioner (create/destroy containers on single host)
    ├── Platform API skeleton (auth, user CRUD)
    └── WebSocket proxy (route web client -> user's VM)

Phase 2: Core Experience (the "wow" moment)
    ├── Web Chat SPA (connects through proxy to user's Gateway)
    ├── Bootstrap agent skills (onboarding conversation flow)
    ├── Config injection (write openclaw.json from conversation)
    └── Basic tool connection (e.g., web search, file operations)

Phase 3: Integration Layer
    ├── OAuth flow for Google/GitHub/etc. (platform-managed)
    ├── API key collection in onboarding conversation
    ├── Custom skills for connected services
    └── First messaging channel (Telegram -- simplest bot token flow)

Phase 4: Trust & Control
    ├── Dashboard SPA with approval queue
    ├── Exec approval UI (approve/deny in dashboard + chat)
    ├── Action history and audit log
    └── Agent behavior controls in dashboard

Phase 5: Multi-Interface Delivery
    ├── WhatsApp integration (per-VM or bridge)
    ├── Push notifications for approvals
    ├── Messaging bridge (if needed for hibernation)
    └── Additional channels (Slack, Discord)

Phase 6: Scale & Efficiency
    ├── VM hibernation and restore
    ├── Firecracker migration (from Docker)
    ├── Centralized messaging bridges
    └── Usage metering and billing
```

**Dependency rationale:**
- VM image and provisioner come first because everything runs inside VMs
- Web Chat before Dashboard because onboarding IS the product
- Bootstrap agent before integrations because you need the conversation flow working before connecting real services
- Approval UI before multi-channel because trust must be established before expanding surface area
- Hibernation before heavy scaling because cost will kill the business otherwise

## Sources

- [OpenClaw Official Docs - Skills](https://docs.openclaw.ai/tools/skills) -- HIGH confidence
- [OpenClaw Official Docs - Multi-Agent Routing](https://docs.openclaw.ai/concepts/multi-agent) -- HIGH confidence
- [OpenClaw Official Docs - Exec Approvals](https://docs.openclaw.ai/tools/exec-approvals) -- HIGH confidence
- [OpenClaw Official Docs - Nodes](https://docs.openclaw.ai/nodes) -- HIGH confidence
- [OpenClaw Official Docs - WebChat](https://docs.openclaw.ai/web/webchat) -- HIGH confidence
- [OpenClaw Architecture Explained (innFactory)](https://innfactory.ai/en/blog/openclaw-architecture-explained/) -- HIGH confidence
- [OpenClaw Architecture Overview (Substack)](https://ppaolo.substack.com/p/openclaw-system-architecture-overview) -- MEDIUM confidence
- [OpenClaw Enterprise Deployment Guide (BetterLink)](https://eastondev.com/blog/en/posts/ai/20260205-openclaw-enterprise-deploy/) -- MEDIUM confidence
- [OpenClaw Multi-Tenant Fork (GitHub)](https://github.com/jomafilms/openclaw-multitenant) -- LOW confidence (limited docs available)
- [OpenClaw Tools & Skills DeepWiki](https://deepwiki.com/openclaw/openclaw/6-tools-and-skills) -- MEDIUM confidence
- [Firecracker MicroVM Documentation](https://firecracker-microvm.github.io/) -- HIGH confidence
- [AWS SaaS Architecture Fundamentals - Control Plane vs Application Plane](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/control-plane-vs.-application-plane.html) -- HIGH confidence
- [cto.new MicroVM Case Study (Northflank)](https://northflank.com/blog/cto-new-uses-northflank-for-secure-sandboxes) -- MEDIUM confidence
- [MCP Gateways Guide (Composio)](https://composio.dev/blog/mcp-gateways-guide) -- LOW confidence (page didn't render technical content)

---
*Architecture research for: Personal AI OS / Meta-Agent Platform (Shikigami)*
*Researched: 2026-02-20*
