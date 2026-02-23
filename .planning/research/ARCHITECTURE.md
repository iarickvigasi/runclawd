# Architecture Research

**Domain:** Personal AI Operating System / Sovereign Agent Platform
**Researched:** 2026-02-23
**Confidence:** MEDIUM-HIGH

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         INTERNET / USER ACCESS                              │
│                                                                             │
│  Browser → app.shikigami.tld        Browser → kira.shikigami.tld           │
│  Telegram/WhatsApp → OpenClaw        Telegram/WhatsApp → OpenClaw           │
└──────────┬──────────────────────────────────────┬───────────────────────────┘
           │                                      │
           ▼                                      ▼
┌──────────────────────────┐     ┌────────────────────────────────────────────┐
│    CENTRAL PLATFORM      │     │          USER VPS FLEET                    │
│    (Control Plane)       │     │          (Data Plane)                      │
│                          │     │                                            │
│  ┌────────────────────┐  │     │  ┌──────────────────┐ ┌────────────────┐  │
│  │  Web (Next.js)     │  │     │  │  User VPS #1     │ │  User VPS #2   │  │
│  │  Landing + Onboard │  │     │  │  ┌────────────┐  │ │  ┌──────────┐  │  │
│  └────────┬───────────┘  │     │  │  │  OpenClaw   │  │ │  │ OpenClaw │  │  │
│           │              │     │  │  │  Gateway    │  │ │  │ Gateway  │  │  │
│  ┌────────▼───────────┐  │     │  │  └─────┬──────┘  │ │  └────┬─────┘  │  │
│  │  API (Fastify)     │  │     │  │  ┌─────▼──────┐  │ │  ┌────▼─────┐  │  │
│  │  Users / Pool /    │◄─┼─────┼──┼──│  Web App   │  │ │  │ Web App  │  │  │
│  │  DNS / Billing     │  │     │  │  │  (Custom)  │  │ │  │ (Custom) │  │  │
│  └────────┬───────────┘  │     │  │  └────────────┘  │ │  └──────────┘  │  │
│           │              │     │  │  ┌────────────┐  │ │  ┌──────────┐  │  │
│  ┌────────▼───────────┐  │     │  │  │  Shikigami │  │ │  │ Shikigami│  │  │
│  │  Provisioner       │  │     │  │  │  Agent     │  │ │  │ Agent    │  │  │
│  │  (Hetzner API)     │  │     │  │  │  (Daemon)  │  │ │  │ (Daemon) │  │  │
│  └────────────────────┘  │     │  │  └────────────┘  │ │  └──────────┘  │  │
│                          │     │  └──────────────────┘ └────────────────┘  │
│  ┌────────────────────┐  │     │                                            │
│  │  DNS Manager       │  │     │  ┌──────────────────┐ ┌────────────────┐  │
│  │  (Cloudflare API)  │  │     │  │  Warm VPS #A     │ │  Warm VPS #B   │  │
│  └────────────────────┘  │     │  │  (Pre-configured, │ │  (Ready for    │  │
│                          │     │  │   awaiting user)  │ │   assignment)  │  │
│  ┌────────────────────┐  │     │  └──────────────────┘ └────────────────┘  │
│  │  PostgreSQL        │  │     │                                            │
│  │  (Platform DB)     │  │     │                                            │
│  └────────────────────┘  │     │                                            │
└──────────────────────────┘     └────────────────────────────────────────────┘
           │                                      │
           └──────────┬───────────────────────────┘
                      │
              ┌───────▼────────┐
              │  Tailscale     │
              │  (VPN Mesh)    │
              │  Control ↔ VPS │
              └────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Communicates With |
|-----------|----------------|-------------------|
| **Web (Next.js)** | Landing page, signup, naming flow, onboarding redirect | API Service, Clerk |
| **API Service (Fastify)** | User CRUD, VPS pool orchestration, DNS management, billing tracking, VPS assignment | Provisioner, DNS Manager, PostgreSQL, Clerk |
| **Provisioner (Hono)** | Hetzner/DigitalOcean API abstraction: create, delete, snapshot, rebuild servers | Hetzner API, DigitalOcean API |
| **DNS Manager (new)** | Cloudflare API abstraction: create/update/delete subdomain A records | Cloudflare API |
| **PostgreSQL** | Platform state: users, VPS assignments, pool status, billing events | API Service |
| **Tailscale mesh** | Encrypted overlay network for platform-to-VPS management traffic | All VPSes, API Service host |
| **User VPS** | Sovereign compute: runs OpenClaw Gateway, web app, Shikigami agent daemon | End users (web/messaging), Central platform (via Tailscale) |
| **OpenClaw Gateway** | AI agent runtime: messaging channels, tool execution, session management, Canvas | User browser, Telegram, WhatsApp, Shikigami agent daemon |
| **User Web App** | Per-user frontend: chat interface, agent-created pages, self-evolving UI | OpenClaw Gateway (WebSocket), User browser |
| **Shikigami Agent Daemon** | VPS-side management: health reporting, self-update, Composio token relay, web app templating | Central platform (via Tailscale), OpenClaw Gateway |

## Recommended Project Structure

```
/                               # Monorepo root (Bun workspaces)
├── services/
│   ├── web/                    # Next.js — landing, signup, onboarding
│   │   ├── src/app/
│   │   │   ├── (marketing)/    # Landing page, blog
│   │   │   ├── (auth)/         # Clerk auth pages
│   │   │   └── (onboarding)/   # Name your agent, payment, assignment
│   │   └── ...
│   └── api/                    # Fastify — platform control plane
│       └── src/
│           ├── routes/
│           │   ├── users.ts
│           │   ├── pool.ts     # VPS pool management endpoints
│           │   ├── dns.ts      # Subdomain routing endpoints
│           │   └── webhooks.ts
│           ├── orchestration/
│           │   ├── assign-vps.ts    # Pool claim + DNS + init workflow
│           │   └── recycle-vps.ts   # Teardown + re-warm workflow
│           └── db/
│               └── schema.ts   # users, vps_pool, dns_records tables
│
├── tools/
│   ├── provisioner/            # Hetzner/DO server lifecycle (exists)
│   ├── dns-manager/            # Cloudflare DNS record management (new)
│   └── vault/                  # Credential encryption (exists, revise)
│
├── packages/
│   └── vps-template/           # Files deployed to every user VPS
│       ├── web-app/            # Starter Next.js/Vite app template
│       │   ├── src/
│       │   │   ├── chat/       # Chat UI connecting to OpenClaw WebSocket
│       │   │   ├── pages/      # Agent-modifiable page directory
│       │   │   └── layout/     # Sidebar, settings, base layout
│       │   └── ...
│       ├── shikigami-agent/    # VPS-side daemon
│       │   ├── health.ts       # Reports to central platform
│       │   ├── web-manager.ts  # Hot-reloads web app on agent changes
│       │   └── composio.ts     # Manages Composio entity connections
│       ├── openclaw-config/    # Default openclaw.json template
│       └── setup.sh            # cloud-init bootstrap script
│
└── shared/
    ├── types/                  # Result<T>, API envelope (exists)
    ├── config/                 # Zod env reader (exists)
    └── auth/                   # Clerk abstraction (exists)
```

### Structure Rationale

- **services/**: Deployable processes that form the central platform. Web handles user-facing pages; API handles all orchestration logic.
- **tools/**: Stateless single-purpose HTTP services following the existing hub-and-spoke pattern. DNS management is a new tool following the same CloudProvider-style interface abstraction.
- **packages/vps-template/**: Everything that gets deployed to a user VPS. This is the "golden image" content. The web app template, agent daemon, and OpenClaw config all live here and get baked into the Hetzner snapshot.
- **shared/**: Cross-cutting packages consumed by all services and tools. Already established.

## Architectural Patterns

### Pattern 1: Control Plane / Data Plane Separation

**What:** The central platform (control plane) manages user accounts, VPS lifecycle, DNS, and billing. Each user VPS (data plane) is a sovereign, self-contained environment that runs independently once provisioned. The control plane does not proxy user traffic or orchestrate the agent.

**When to use:** Always. This is the foundational pattern for the entire system.

**Trade-offs:**
- PRO: Each VPS is independently operational. Central platform outage does not break existing users.
- PRO: Scales linearly. Each VPS handles its own user. No shared bottleneck.
- CON: Updating deployed VPSes requires push-based update mechanism (Shikigami agent daemon).
- CON: Monitoring/debugging requires reaching into distributed nodes.

**Source:** AWS Builders' Library describes this as the standard pattern for fleet management, where "data plane services execute customer requests" and "control plane services manage configuration." The data plane fleet exceeds the control plane by 100x or more. [HIGH confidence -- well-documented industry pattern]

### Pattern 2: Warm Pool with Snapshot-Based Provisioning

**What:** Maintain a pool of pre-provisioned VPSes created from a golden snapshot. On user signup, claim a warm VPS from the pool (instant), configure its subdomain DNS, and run a personalization cloud-init script. A background reconciliation loop ensures the pool stays at target capacity.

**When to use:** For the signup-to-working-agent flow. The target is sub-10-second assignment.

**Implementation:**

```
Pool States:
  WARM     → Pre-provisioned, OpenClaw installed, no user assigned
  CLAIMED  → Assigned to user, DNS being configured
  ACTIVE   → Fully operational, user is using it
  DRAINING → User deleted, being recycled
  RECYCLED → Rebuilt from snapshot, returns to WARM

Pool Management (in API service):
  - Reconciliation cron: every 60s, check pool size vs target
  - If below target: call Provisioner to create from snapshot
  - If VPS in DRAINING: call Provisioner to rebuild from snapshot
  - Target pool size: configurable, start with 5-10 warm VPSes
```

```typescript
// Pool schema (services/api/src/db/schema.ts)
export const vpsPool = pgTable('vps_pool', {
  id: serial('id').primaryKey(),
  serverId: text('server_id').notNull(),       // Hetzner server ID
  ipv4: text('ipv4').notNull(),
  status: text('status').notNull(),             // warm | claimed | active | draining
  userId: text('user_id'),                      // null when warm
  subdomain: text('subdomain'),                 // null when warm
  tailscaleIp: text('tailscale_ip'),            // VPN overlay address
  claimedAt: timestamp('claimed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});
```

**Trade-offs:**
- PRO: Instant assignment (no waiting for server creation).
- PRO: Golden snapshot ensures consistency across all VPSes.
- CON: Idle VPSes cost money. At Hetzner CX22 pricing (~EUR 4.35/mo), 10 warm servers = ~EUR 43.50/mo.
- CON: Snapshot must be kept current. Any OpenClaw update requires rebuilding the golden snapshot.

**Source:** AWS ASG Warm Pools uses the identical pattern -- pre-warmed instances transition from Stopped/Running pool to active service on demand. VMware Cloud Architecture Patterns documents the same VM Pool pattern with factory/recycle lifecycle. [MEDIUM confidence -- pattern is standard, specific Hetzner implementation is our design]

### Pattern 3: Tailscale Overlay Network for Fleet Management

**What:** Every VPS joins a Tailscale tailnet using an ephemeral auth key injected via cloud-init. The central platform communicates with VPSes over this encrypted overlay network, never over the public internet for management traffic.

**When to use:** For all control plane to data plane communication: health checks, configuration updates, agent management commands, Composio token delivery.

**Implementation:**

```bash
# In cloud-init / setup.sh on VPS
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up --authkey=${TAILSCALE_AUTH_KEY} --hostname=shiki-${SERVER_ID}
```

```typescript
// Central platform calls VPS management endpoints via Tailscale IP
const healthUrl = `http://${vps.tailscaleIp}:8080/health`;
const response = await fetch(healthUrl);
```

**Trade-offs:**
- PRO: Zero exposed management ports on VPS. Only 80/443 face the internet.
- PRO: Tailscale handles NAT traversal, key rotation, identity.
- PRO: Ephemeral nodes auto-clean when VPS is destroyed.
- CON: Tailscale dependency. Free tier supports up to 100 devices; paid plans needed at scale.
- CON: ~30-60s for Tailscale to establish connection on new VPS boot.

**Alternative considered:** Raw WireGuard -- rejected because it has no orchestration layer, requiring manual peer management. Tailscale adds the control plane WireGuard lacks.

**Source:** Tailscale docs on ephemeral nodes confirm auto-removal after 30-60 min of inactivity, tagged auth keys for fleet management, and `--state=mem:` for stateless operation. [HIGH confidence -- official documentation]

### Pattern 4: Cloudflare DNS API for Dynamic Subdomain Routing

**What:** When a VPS is assigned to a user, the platform creates an A record mapping `{name}.shikigami.tld` to the VPS's public IPv4 address via the Cloudflare API. A wildcard A record (`*.shikigami.tld`) is NOT used because each subdomain must point to a different IP.

**When to use:** During the VPS assignment workflow (user names their agent).

**Implementation:**

```typescript
// DNS Manager tool (new) - tools/dns-manager/
interface DnsProvider {
  createRecord(zone: string, name: string, ip: string): Promise<Result<DnsRecord>>;
  deleteRecord(zone: string, recordId: string): Promise<Result<void>>;
  getRecord(zone: string, name: string): Promise<Result<DnsRecord | null>>;
}

// Assignment workflow in API service:
// 1. Claim warm VPS from pool
// 2. Create DNS A record: kira.shikigami.tld → VPS_IP
// 3. Run personalization (set agent name, inject Tailscale key)
// 4. Update pool status to ACTIVE
```

**Trade-offs:**
- PRO: Each subdomain has its own A record. No proxy/load balancer needed. Direct user-to-VPS.
- PRO: Cloudflare provides free SSL via their proxy, DDoS protection.
- CON: DNS propagation delay (typically 30s-2min with Cloudflare proxy enabled, longer without).
- CON: Subdomain uniqueness must be enforced at the application layer.

**Why not Caddy wildcard reverse proxy:** A central reverse proxy that routes `*.shikigami.tld` to different backends introduces a single point of failure and bandwidth bottleneck. Direct DNS-to-VPS eliminates this entirely. Each VPS runs its own Caddy for TLS termination.

**Source:** Cloudflare API is well-documented for programmatic DNS record management. Caddy community discussions confirm wildcard-to-dynamic-upstream requires custom modules. [HIGH confidence]

### Pattern 5: VPS-Side Architecture (Sovereign Data Plane)

**What:** Each user VPS runs three processes: (1) OpenClaw Gateway on port 18789, (2) the user's web app on port 3000, and (3) the Shikigami agent daemon on port 8080. Caddy on port 80/443 reverse-proxies to both OpenClaw and the web app.

**When to use:** On every user VPS.

```
┌─────────────────────────────────────────────────────┐
│  User VPS (Ubuntu 24.04, CX22)                      │
│                                                     │
│  ┌─────────────────────────────────────────────┐    │
│  │  Caddy (ports 80/443)                       │    │
│  │  *.shikigami.tld → Let's Encrypt cert       │    │
│  │  /          → localhost:3000 (web app)       │    │
│  │  /ws        → localhost:18789 (OpenClaw WS)  │    │
│  │  /api       → localhost:18789 (OpenClaw API) │    │
│  └─────────────────────────────────────────────┘    │
│                                                     │
│  ┌──────────────┐  ┌──────────┐  ┌──────────────┐  │
│  │  OpenClaw    │  │  Web App │  │  Shikigami   │  │
│  │  Gateway     │  │  (Bun)  │  │  Agent Daemon │  │
│  │  :18789      │  │  :3000  │  │  :8080        │  │
│  │  - Agent     │  │  - Chat │  │  - Health     │  │
│  │  - Channels  │  │  - Pages│  │  - Updates    │  │
│  │  - Tools     │  │  - A2UI │  │  - Composio   │  │
│  │  - Memory    │  │         │  │  - Web mgmt   │  │
│  └──────────────┘  └──────────┘  └──────────────┘  │
│                                                     │
│  ┌──────────────┐  ┌──────────────────────────┐    │
│  │  Tailscale   │  │  ~/.openclaw/            │    │
│  │  (VPN mesh)  │  │  - openclaw.json         │    │
│  │  Mgmt only   │  │  - sessions/             │    │
│  └──────────────┘  │  - memory/               │    │
│                     │  - credentials/          │    │
│                     │  ~/.shikigami/           │    │
│                     │  - config.json           │    │
│                     │  - web-app/              │    │
│                     └──────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

**Trade-offs:**
- PRO: Full sovereignty. User data never leaves their VPS.
- PRO: OpenClaw handles messaging channels natively. No custom channel integration needed.
- PRO: Agent can modify web app files directly (self-evolving UI).
- CON: Each VPS is an ops concern. Must handle updates, monitoring, recovery.
- CON: Resource constrained. CX22 has 2 vCPU / 4GB RAM -- must be efficient.

### Pattern 6: Self-Evolving UI via Agent File Writes

**What:** The agent modifies the web app by writing/editing files in the `~/.shikigami/web-app/` directory. The Shikigami agent daemon watches for file changes and triggers hot-reload. Pages are created by the agent writing new route files. Styles are changed by modifying CSS/config files. The web app starts with a polished default template that the agent progressively customizes.

**When to use:** For the "self-evolving UI" feature where the agent creates new pages, views, and styles.

**Implementation approach:**

```
Agent wants to create a "tasks" page:
1. Agent uses bash/file tools to write ~/.shikigami/web-app/src/pages/tasks.tsx
2. File watcher in Shikigami daemon detects change
3. Daemon triggers Bun rebuild/hot-reload
4. New page appears at kira.shikigami.tld/tasks

Agent wants to restyle the chat:
1. Agent edits ~/.shikigami/web-app/src/styles/theme.css
2. Hot-reload picks up the change
3. Chat UI updates in real-time
```

**Why NOT A2UI/Canvas for the primary interface:**
OpenClaw's Canvas and A2UI are designed for ephemeral, agent-driven UI surfaces -- great for showing a quick chart or form during a conversation. They are NOT designed for persistent, navigable multi-page web applications. A2UI renders a flat list of components from a catalog; it cannot express routing, layouts, or complex state management. The self-evolving UI needs actual file-based pages that persist and have URLs.

**A2UI is still useful** for inline chat components: showing a graph, a form, or a data table within the conversation stream. Use both: file-based pages for persistent UI, A2UI for ephemeral in-chat widgets.

**Source:** OpenClaw docs confirm Canvas runs on separate port 18793, renders agent-written HTML, supports A2UI v0.8 with limited surface types. Google's A2UI spec confirms it is "a declarative data format, not executable code" with a flat component catalog model. [HIGH confidence]

## Data Flow

### User Signup and VPS Assignment Flow

```
User visits app.shikigami.tld
    │
    ▼
[1] Sign up via Clerk (Google/email)
    │
    ▼
[2] Clerk webhook → API service → Create user in PostgreSQL
    │
    ▼
[3] User enters agent name ("Kira") → API validates uniqueness
    │
    ▼
[4] API claims warm VPS from pool (UPDATE vps_pool SET status='claimed', user_id=...)
    │
    ▼
[5] API calls DNS Manager → Create A record: kira.shikigami.tld → VPS_IP
    │
    ▼
[6] API sends personalization command to VPS via Tailscale:
    - Set agent name in openclaw.json
    - Configure Caddy with subdomain
    - Set user identity in Shikigami config
    │
    ▼
[7] API updates pool status to ACTIVE
    │
    ▼
[8] User redirected to kira.shikigami.tld → Chat with agent begins
    │
    ▼
[9] Conversational onboarding: agent introduces itself, learns user
```

### User Chat Flow (Steady State)

```
User at kira.shikigami.tld
    │
    ▼
[1] Browser loads web app from VPS Caddy (port 443)
    │
    ▼
[2] Web app opens WebSocket to /ws → Caddy proxies to OpenClaw Gateway :18789
    │
    ▼
[3] User sends message via WebSocket
    │
    ▼
[4] OpenClaw Gateway:
    a. Resolves session (main session for web chat)
    b. Assembles context (history, AGENTS.md, SOUL.md, memories)
    c. Calls configured LLM (user's API key or platform-provided)
    d. Streams response back via WebSocket
    e. If tool calls: executes tools (bash, file, browser, etc.)
    f. Persists session state to disk
    │
    ▼
[5] Web app renders streamed response in chat UI
```

### Platform Health Monitoring Flow

```
API Service (cron every 60s)
    │
    ▼
[1] List all ACTIVE VPSes from PostgreSQL
    │
    ▼
[2] For each VPS, call http://{tailscale_ip}:8080/health via Tailscale
    │
    ▼
[3] Shikigami Agent Daemon responds with:
    - OpenClaw Gateway status (up/down)
    - Web app status (up/down)
    - Disk usage, memory usage
    - Last user activity timestamp
    │
    ▼
[4] API stores health status, alerts on failures
    │
    ▼
[5] If VPS unreachable for >5min: attempt restart via Hetzner API
    If VPS unreachable for >30min: flag for manual review
```

### VPS Pool Reconciliation Flow

```
API Service (cron every 60s)
    │
    ▼
[1] Count VPSes by status in PostgreSQL:
    warm=3, claimed=1, active=47, draining=2
    │
    ▼
[2] Compare warm count to target (e.g., 5)
    │
    ▼
[3] If warm < target:
    a. Call Provisioner → createServer(from golden snapshot)
    b. Wait for server to boot
    c. Server cloud-init: installs Tailscale, joins tailnet
    d. Insert into vps_pool as WARM
    │
    ▼
[4] If draining VPSes exist:
    a. Call Provisioner → rebuildServer(from golden snapshot)
    b. On completion, update status to WARM
```

### Composio Integration Flow

```
User asks agent to connect Gmail during onboarding
    │
    ▼
[1] Agent calls Composio SDK (installed on VPS)
    │
    ▼
[2] Composio initiates OAuth flow:
    a. Returns authorization URL
    b. Agent sends URL to user (in chat or opens in browser)
    │
    ▼
[3] User authorizes in browser → redirects back to Composio
    │
    ▼
[4] Composio exchanges code for tokens, stores as ConnectedAccount
    - entity_id = user's unique ID
    - Composio manages token refresh automatically
    │
    ▼
[5] Agent confirms connection: "Gmail connected! I can now read/send emails."
    │
    ▼
[6] Future: Agent calls Composio actions (read email, send email)
    with entity_id to execute on user's behalf
```

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| **Hetzner Cloud** | REST API via Provisioner tool | Server CRUD, snapshots, actions. Already implemented. |
| **Cloudflare** | REST API via DNS Manager tool | A record CRUD for subdomains. New tool needed. |
| **Tailscale** | CLI + REST API | Auth keys via API, `tailscale up` via cloud-init. Ephemeral nodes. |
| **Clerk** | SDK (Next.js + Fastify plugins) | User auth, webhooks. Already implemented. |
| **Composio** | SDK on each VPS | Per-user OAuth flows. entity_id per user. Tokens managed by Composio. |
| **OpenClaw** | Runs natively on VPS | No API integration needed from central platform. Agent runs locally. |
| **LLM Providers** | Configured in OpenClaw | OpenAI, Anthropic, Google -- user brings keys or platform provides. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Web -> API | HTTP REST | Same as current. Clerk JWT auth. |
| API -> Provisioner | HTTP REST | Hub-and-spoke. Bearer token auth. Exists. |
| API -> DNS Manager | HTTP REST | Hub-and-spoke. Bearer token auth. New tool. Same pattern as Provisioner. |
| API -> Vault | HTTP REST | Hub-and-spoke. Bearer token auth. Exists. For platform secrets only. |
| API -> VPS (mgmt) | HTTP via Tailscale | New. Shikigami daemon :8080 on Tailscale IP. Bearer token auth. |
| VPS web app -> OpenClaw | WebSocket localhost | Internal to VPS. No auth needed (loopback). |
| VPS daemon -> OpenClaw | HTTP localhost | Internal to VPS. Health checks, config updates. |
| VPS -> Composio | HTTPS (external API) | Composio SDK calls. Per-user entity_id. |

## Anti-Patterns

### Anti-Pattern 1: Central Proxy for User Traffic

**What people do:** Route all user traffic through a central reverse proxy (Nginx/Caddy on platform) that dispatches to VPSes based on subdomain.
**Why it's wrong:** Creates a single point of failure and bandwidth bottleneck. Every user's chat messages, file uploads, and page loads flow through one server. At 100 users with active WebSockets, the proxy becomes the scaling constraint, not the VPSes.
**Do this instead:** Direct DNS-to-VPS routing. Each subdomain has its own A record pointing directly to its VPS. Each VPS runs its own Caddy for TLS. No central proxy in the user data path.

### Anti-Pattern 2: Central Platform Orchestrating the Agent

**What people do:** Have the central platform proxy chat messages to VPSes, manage agent sessions centrally, or store conversation history in a central database.
**Why it's wrong:** Defeats the sovereignty model. Creates coupling between platform availability and agent availability. Adds latency to every interaction. Makes the central platform a data liability.
**Do this instead:** The agent is sovereign on the VPS. The central platform only manages lifecycle (create, destroy, health check). Once a VPS is active, it operates independently. The existing `agent-client` tool in the codebase should be removed or repurposed -- the central platform should NOT proxy agent interactions.

### Anti-Pattern 3: Mutable VPS Configuration

**What people do:** SSH into VPSes to apply updates, install packages, change configs manually.
**Why it's wrong:** Configuration drift. VPS #37 has a different OpenClaw version than VPS #38. Debugging becomes impossible. Rollbacks are impossible.
**Do this instead:** Immutable golden snapshot. All VPS changes go through: (1) update the VPS template in the repo, (2) build a new golden snapshot, (3) new VPSes get the new snapshot, (4) existing VPSes receive updates via the Shikigami agent daemon (pull-based, not push-based SSH).

### Anti-Pattern 4: Storing User Credentials on Central Platform

**What people do:** Store user API keys and OAuth tokens in the central vault, then proxy them to VPSes as needed.
**Why it's wrong:** Central platform becomes a high-value target. Breach exposes all users' credentials. Violates the sovereignty model.
**Do this instead:** User credentials live on the user's VPS only. OpenClaw has its own `~/.openclaw/credentials/` with 0600 permissions. Composio manages OAuth tokens per entity. The central vault stores only platform secrets (Hetzner token, Cloudflare token, Tailscale key), never user secrets.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **0-50 users** | Single API server, 5-10 warm pool, single Hetzner project. Tailscale free tier (100 devices). Manual snapshot updates. |
| **50-500 users** | Multiple Hetzner projects (server limits per project). Tailscale paid plan. Automated snapshot pipeline. Health monitoring dashboard. Multiple warm pools across regions (eu-central, us-east). |
| **500-5000 users** | Multi-provider (Hetzner + DigitalOcean + Vultr fallback). Regional pool managers. Automated VPS update rollouts via daemon. Central platform horizontally scaled (multiple API instances behind LB). Dedicated monitoring (Grafana/Prometheus via Tailscale). |

### Scaling Priorities

1. **First bottleneck: VPS creation speed.** Hetzner API has rate limits. Solution: maintain larger warm pools, pre-create during off-peak. The provisioner already handles async job tracking.

2. **Second bottleneck: Tailscale device count.** Free tier = 100 devices. At 50 users + warm pool, you hit this. Solution: Tailscale Business plan or self-hosted Headscale coordination server.

3. **Third bottleneck: Snapshot updates.** Updating 500 active VPSes requires a rolling update mechanism. The Shikigami agent daemon must support pull-based updates (check for new version, download, apply, restart). This is the most complex scaling challenge.

4. **Fourth bottleneck: DNS record management.** Cloudflare free tier supports 3500 DNS records per zone. At 3000+ users, need multiple zones or Cloudflare Pro.

## Build Order (Dependencies)

Components must be built in this order based on dependencies:

```
Phase 1: VPS Pool Foundation
  └─ DNS Manager tool (new, follows Provisioner pattern)
  └─ Extend Provisioner for pool labels and snapshot workflows
  └─ VPS pool table in PostgreSQL
  └─ Pool reconciliation cron in API service

Phase 2: Golden Snapshot
  └─ VPS template package (web app, daemon, OpenClaw config)
  └─ cloud-init setup script (Tailscale, Caddy, OpenClaw, Bun)
  └─ Build golden snapshot on Hetzner
  └─ Test: create server from snapshot, verify all services start

Phase 3: Assignment Workflow
  └─ Naming flow in web app (depends on Phase 1: pool must exist)
  └─ VPS claim + DNS creation + personalization orchestration in API
  └─ Redirect user to subdomain (depends on Phase 2: VPS must be functional)

Phase 4: User VPS Experience
  └─ Chat UI connecting to OpenClaw WebSocket (depends on Phase 2: OpenClaw running)
  └─ Conversational onboarding (OpenClaw agent configuration)
  └─ Composio integration for tool connections
  └─ Self-evolving UI (agent modifies web app files)

Phase 5: Operations
  └─ Health monitoring via Tailscale (depends on Phase 1: Tailscale mesh)
  └─ VPS update/rollout mechanism via daemon
  └─ Recycling workflow (user deletion → VPS drain → rebuild)
```

**Critical path:** Phase 2 (golden snapshot) is the highest-risk phase because it requires integrating OpenClaw, Caddy, Tailscale, the web app template, and the agent daemon into a working bootable image. This is where most debugging time will be spent.

## Key Decisions Required

| Decision | Options | Recommendation | Rationale |
|----------|---------|----------------|-----------|
| **VPS-side web framework** | Next.js, Vite+React, plain HTML | Vite+React | Lighter than Next.js for VPS resource constraints (2 vCPU/4GB). No SSR needed -- pure SPA connecting via WebSocket. Agent writes TSX files, Vite hot-reloads. |
| **VPS networking** | Tailscale, raw WireGuard, SSH tunnels, Nebula | Tailscale | Managed control plane, ephemeral nodes, ACLs, auto-cleanup. WireGuard has no orchestration. SSH tunnels are fragile at scale. |
| **DNS provider** | Cloudflare, Route53, custom | Cloudflare | Free tier with 3500 records, fast propagation, built-in proxy/DDoS, excellent API. |
| **VPS TLS termination** | Caddy on VPS, Cloudflare proxy, central LB | Caddy on each VPS + Cloudflare proxy | Caddy auto-provisions certs. Cloudflare proxy adds caching/DDoS. Defense in depth. |
| **Chat UI approach** | Custom React chat, OpenClaw WebChat, A2UI | Custom React chat connecting to OpenClaw WebSocket | OpenClaw WebChat is basic Lit components. Custom chat gives full control over UX, personality, and agent-driven modifications. OpenClaw WebSocket API is OpenAI-compatible -- straightforward to connect. |
| **Agent daemon language** | TypeScript/Bun, Go, Bash | TypeScript/Bun | Consistency with monorepo. Bun is already on the VPS for the web app. Single runtime. |

## Sources

### HIGH Confidence
- OpenClaw architecture: [OpenClaw System Architecture Overview](https://ppaolo.substack.com/p/openclaw-system-architecture-overview) -- comprehensive technical analysis of Gateway, agents, channels, Canvas, A2UI
- OpenClaw architecture lessons: [Lessons from OpenClaw's Architecture for Agent Builders](https://blog.agentailor.com/posts/openclaw-architecture-lessons-for-agent-builders) -- patterns, anti-patterns, security considerations
- OpenClaw Canvas: [OpenClaw docs - Canvas](https://docs.openclaw.ai/platforms/mac/canvas) -- official documentation
- Tailscale ephemeral nodes: [Tailscale docs](https://tailscale.com/kb/1111/ephemeral-nodes) -- official documentation
- Caddy reverse proxy: [Caddy docs](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy), [community discussion on dynamic upstreams](https://caddy.community/t/wildcard-subdomain-to-dynamic-upstreams/23321)
- Hetzner Python client: [hcloud-python docs](https://hcloud-python.readthedocs.io/en/latest/api.clients.servers.html) -- server creation from snapshots with cloud-init
- Existing provisioner code: `/Users/iavi/Projects/Shikigami/tools/provisioner/` -- already supports snapshots, cloud-init, labels

### MEDIUM Confidence
- Control plane/data plane pattern: [AWS Builders' Library](https://aws.amazon.com/builders-library/avoiding-overload-in-distributed-systems-by-putting-the-smaller-service-in-control/) -- industry standard
- Composio entity/connected account model: [Composio docs](https://docs.composio.dev/patterns/Auth/connected_account), [Authenticating Tools](https://docs.composio.dev/docs/authenticating-tools) -- SDK documentation, limited depth retrieved
- A2UI specification: [a2ui.org](https://a2ui.org/) -- Google-backed open project for agent-driven interfaces
- Personal AI OS patterns: [Medium - Sovereign Agent treatise](https://elamir.medium.com/the-sovereign-agent-a-comprehensive-treatise-on-clawdbot-and-the-rise-of-the-personal-ai-operating-cb4ebe9d6e45) -- ecosystem analysis

### LOW Confidence
- Hetzner API rate limits and per-project server limits -- not found in documentation during research. Need to verify empirically or contact support.
- Composio on-VPS deployment pattern -- Composio docs assume cloud-hosted usage. Running their SDK entirely on user VPSes with per-user entity isolation needs validation.
- Cloudflare DNS record limits per zone -- mentioned as 3500 in community sources, needs verification against current plan documentation.

---
*Architecture research for: Shikigami personal AI operating system*
*Researched: 2026-02-23*
