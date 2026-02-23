# Technology Stack

**Project:** Shikigami - Personal AI Operating System
**Researched:** 2026-02-23
**Scope:** New milestone stack additions (VPS pool, OpenClaw deployment, self-evolving UI, Composio, DNS routing, multi-channel messaging, blog)
**Note:** Existing stack (Bun, TypeScript, Fastify, Next.js, Clerk, Hono, Drizzle, Biome, Vitest, pino) is decided and not re-evaluated.

---

## Recommended Stack

### VPS Infrastructure & Pool Management

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Hetzner Cloud REST API | v1 | Primary VPS provisioning | Already integrated in `tools/provisioner`. Best price/performance ratio in EU. CX22 ($4.49/mo) gives 2 vCPU, 4GB RAM -- enough for OpenClaw per user. Direct REST calls via `openapi-fetch` (already in stack) -- no need for a third-party SDK | HIGH |
| Packer (hcloud builder) | 1.11+ | Golden image creation | Build pre-warmed VPS images with OpenClaw, Node.js 22, Caddy, and starter web app pre-installed. Hetzner has an official Packer builder plugin. Snapshot from Packer = instant VPS creation from image | MEDIUM |
| @pulumi/hcloud | 1.32.1 | Infrastructure-as-code (optional) | TypeScript-native IaC for Hetzner. Useful if pool management grows complex (firewall rules, networks, SSH keys at scale). Published Feb 17 2026. However: for simple "create server from snapshot" operations, direct REST API calls via the existing provisioner tool are simpler and more appropriate. Reserve Pulumi for when/if infrastructure complexity warrants it | LOW |

**Decision: Direct Hetzner REST API via `openapi-fetch`** because the existing provisioner already uses this pattern and pool management (create from snapshot, list, delete, health check) is CRUD-level complexity. No new dependencies needed.

**Pool Strategy:**
- Use Packer to build golden images (Node.js 22 + OpenClaw + Caddy + starter app)
- Maintain a pool of 5-10 pre-created VPSes from the golden image (configurable)
- On signup: assign a pre-warmed VPS, start configuring it, replenish pool
- Pool size managed by a cron job in the API service checking `available_count < threshold`

### OpenClaw (Agent Framework on VPS)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| OpenClaw | 2026.2.x (latest) | AI agent runtime per VPS | Project requirement. Provides gateway daemon, multi-channel messaging (WhatsApp/Telegram/Discord/Slack), WebSocket API, session management, tool execution, memory system, sandboxing. 180K+ GitHub stars, actively maintained | HIGH |
| Node.js | 22.12.0+ | OpenClaw runtime on VPS | OpenClaw requires Node.js 22.12.0+. Bun is listed as "experimental" for OpenClaw with known WhatsApp/Telegram bugs. The VPS runs Node.js for OpenClaw even though the central platform uses Bun. This is a critical constraint | HIGH |

**Critical constraint: OpenClaw runs on Node.js 22, not Bun.** The VPS environment is a separate runtime from the central Shikigami platform. The central platform (Fastify API, Next.js web, Hono tools) continues using Bun. The per-user VPS runs Node.js 22 for OpenClaw compatibility. This is not a conflict -- they are separate deployments.

**OpenClaw Deployment Pattern:**
1. Golden image includes `openclaw` installed globally via npm
2. On VPS assignment: generate per-user `openclaw.json` config (JSON5)
3. OpenClaw runs as systemd service on port 18789 (localhost only)
4. Caddy on the VPS reverse-proxies WebSocket to OpenClaw gateway
5. Configuration pushed from central platform via SSH or API call during setup

**OpenClaw Key Capabilities Used:**
- Gateway WebSocket protocol for custom frontend communication
- Multi-agent routing for isolated user sessions
- WhatsApp via Baileys (QR auth), Telegram via grammY (Bot API)
- Built-in memory system (SQLite + vector embeddings)
- Tool execution with Docker sandboxing
- Session management (per-sender, per-channel)
- Cron jobs and webhooks for automation
- Canvas + A2UI for agent-generated interfaces

### Self-Evolving UI (Per-User Web App on VPS)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vite | 6.x | Build tool for per-user web app | Fast HMR, production builds, React template. Agent modifies source files and Vite rebuilds. On VPS, Caddy serves the built output. During development, Vite dev server provides instant feedback | HIGH |
| React | 19.x | UI framework for per-user app | Same as central platform (consistency). Agent-generated components render in React. Largest ecosystem for AI-generated UI patterns. LLMs default to React when generating UI code | HIGH |
| Tailwind CSS | 4.x | Styling for per-user app | Utility-first CSS that agents can manipulate by editing class strings. No CSS-in-JS runtime overhead. Works well with AI code generation | HIGH |
| shadcn/ui | latest | Component catalog for agent | Copy-paste component library (not npm dep). Agent has a known set of components to compose. 65K+ GitHub stars, Radix UI primitives, accessible. Components live in the project source -- agent can read and modify them | HIGH |
| OpenClaw A2UI | built-in | Declarative agent-to-UI protocol | OpenClaw includes A2UI support for agent-generated interactive interfaces via declarative HTML attributes. No agent-written JavaScript needed. Provides a secure component catalog approach | MEDIUM |

**Self-Evolving UI Architecture:**

The per-user web app is a Vite + React SPA that lives on the user's VPS. Two complementary mechanisms for UI evolution:

1. **A2UI (Real-time):** OpenClaw's built-in A2UI framework lets the agent generate declarative UI components during conversation. These render in the chat interface using a pre-defined component catalog. Good for dynamic, conversation-driven UI (forms, dashboards, charts).

2. **File Modification (Persistent):** The agent uses OpenClaw's file system tools to modify the React source code in the web app. This creates persistent pages, views, and layouts that survive conversation sessions. The agent can create new route files, modify components, adjust Tailwind classes, and add new shadcn/ui components. After modification, a build step (or Vite dev server) picks up changes.

**Starter Template Structure:**
```
/app/
  src/
    components/     # shadcn/ui components + custom
    pages/
      chat.tsx      # Default chat interface
      settings.tsx  # Agent/user settings
    layouts/
      default.tsx   # Sidebar + main content
    lib/
      ws-client.ts  # OpenClaw WebSocket client
    App.tsx
    main.tsx
  public/
  index.html
  vite.config.ts
  tailwind.config.ts
```

### Composio (Integration Platform)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @composio/core | 0.6.3 | OAuth integration SDK | Project requirement. 850+ pre-built connectors. Managed OAuth 2.1 with PKCE. Multi-tenant via userId concept. TypeScript SDK with full type safety. V3 API (default for new orgs since Feb 15, 2026) | HIGH |

**Composio Integration Pattern:**

Composio runs on the **central platform**, not on individual VPSes. The flow:

1. **Auth Config setup (one-time):** Create Composio auth configs for each toolkit (Gmail, GitHub, Slack, etc.) via Composio dashboard or API
2. **User connection:** During onboarding, agent asks user which tools to connect. Central platform generates Composio hosted auth URL with `userId` = Shikigami user ID
3. **OAuth redirect:** User completes OAuth flow on provider. Composio handles token exchange, storage, refresh
4. **Tool execution:** When agent on VPS needs to call an integrated tool, it calls the central platform API, which calls Composio with the user's `connectedAccountId`
5. **Token management:** Composio automatically refreshes OAuth tokens. Connection status monitored via webhooks/polling

```typescript
// Central platform: initiate connection
const connectionRequest = await composio.connectedAccounts.link(
  userId,           // Shikigami user ID
  authConfigId,     // Pre-configured per toolkit
  { callbackUrl: 'https://shikigami.app/api/composio/callback' }
);
// Redirect user to connectionRequest.redirectUrl

// Central platform: get tools for agent
const tools = await composio.tools.get(userId, {
  toolkits: ['GMAIL', 'GITHUB', 'SLACK'],
});
```

**Why Composio on central, not VPS:** Composio API keys and auth configs are platform-level secrets. Running Composio on VPSes would expose platform credentials to user environments. The central API acts as a secure proxy for integration calls.

### DNS & Routing

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Cloudflare DNS (API) | - | Wildcard DNS + per-user subdomain records | Wildcard A record `*.shikigami.app` catches all subdomains. Per-user A records point to specific VPS IPs. Proxied records available on all plans. API for programmatic record management | HIGH |
| cloudflare (npm) | 5.2.0 | TypeScript SDK for Cloudflare API | Official Cloudflare TypeScript SDK. Type-safe DNS record CRUD. Auto-pagination, retry logic built in. Apache-2.0 license | MEDIUM |
| Caddy | 2.10.x | Reverse proxy on each VPS | Runs on every VPS. Automatic HTTPS via Let's Encrypt. Reverse-proxies `name.shikigami.app` to OpenClaw WebSocket (18789) and serves the static web app. On-Demand TLS for dynamic certificate provisioning. Zero-config HTTPS | HIGH |

**DNS Architecture:**

```
User browser -> name.shikigami.app
  -> Cloudflare DNS (A record -> VPS IP)
  -> Caddy on VPS (auto HTTPS, reverse proxy)
  -> OpenClaw Gateway (WebSocket) + Static web app (Vite build)
```

**Flow on VPS assignment:**
1. Central platform provisions or assigns a pre-warmed VPS
2. Central platform calls Cloudflare API to create A record: `name.shikigami.app -> VPS_IP`
3. Caddy on VPS is configured with On-Demand TLS for `*.shikigami.app`
4. First request to `name.shikigami.app` triggers Caddy to obtain Let's Encrypt cert
5. Caddy routes `/ws` to OpenClaw Gateway (localhost:18789), everything else to Vite build output

**Caddyfile template per VPS:**
```
{$DOMAIN} {
  # WebSocket to OpenClaw
  handle /ws/* {
    reverse_proxy localhost:18789
  }

  # WebChat (OpenClaw built-in)
  handle /webchat/* {
    reverse_proxy localhost:18789
  }

  # Static web app
  handle {
    root * /app/dist
    file_server
    try_files {path} /index.html
  }
}
```

### Multi-Channel Messaging

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| OpenClaw WhatsApp (Baileys) | built-in | WhatsApp integration | OpenClaw uses `@whiskeysockets/baileys` for WhatsApp Web protocol. QR code authentication. Persistent WebSocket session. Built into OpenClaw -- no separate integration needed | HIGH |
| OpenClaw Telegram (grammY) | built-in | Telegram integration | OpenClaw uses `grammY` for Telegram Bot API. Token-based auth. Long-polling transport. Built into OpenClaw | HIGH |
| OpenClaw WebChat | built-in | Web-based chat | Gateway serves WebChat at `/webchat`. Uses same WebSocket protocol. Can be embedded or replaced with custom UI | HIGH |

**No additional dependencies needed.** OpenClaw handles all messaging channels natively. Configuration is via `openclaw.json`:

```json5
{
  channels: {
    whatsapp: {
      enabled: true,
      dmPolicy: "pairing",  // Requires approval for new contacts
    },
    telegram: {
      enabled: true,
      token: "${TELEGRAM_BOT_TOKEN}",
      dmPolicy: "allowlist",
    },
    webchat: {
      enabled: true,
    }
  }
}
```

**Channel setup during onboarding:**
1. Agent asks user which channels to connect
2. WhatsApp: Generate QR code via OpenClaw API, user scans with phone
3. Telegram: User creates bot via @BotFather, provides token to agent
4. WebChat: Available immediately at `name.shikigami.app`

### Blog Platform

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Velite | 0.3.1 | MDX content layer | Type-safe content with Zod schema validation. Framework-agnostic. Supports MDX out of box. Active replacement for Contentlayer (which is unmaintained). Zod already in our stack | MEDIUM |
| @next/mdx | latest | MDX rendering in Next.js | Official Next.js MDX integration. Supports App Router. React components in Markdown. Already part of Next.js ecosystem | HIGH |
| next-mdx-remote | latest | Remote/dynamic MDX | For MDX content that needs dynamic loading (e.g., from API or DB). Complements @next/mdx for more complex content patterns | MEDIUM |

**Blog Architecture:**

The blog lives in the existing `services/web` Next.js app as additional routes:

```
services/web/
  content/
    blog/
      welcome-to-shikigami.mdx
      building-personal-ai.mdx
  src/app/
    blog/
      page.tsx           # Blog listing
      [slug]/page.tsx    # Individual post
```

**Why file-based MDX, not a CMS:** The team is small, content is developer-authored, and MDX allows embedding React components (demos, interactive examples). Git-based workflow keeps content versioned alongside code. No external CMS dependency.

### Supporting Libraries (New Additions)

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| cloudflare | 5.2.0 | Cloudflare DNS API client | Creating/updating/deleting subdomain DNS records when VPSes are assigned or recycled | MEDIUM |
| @composio/core | 0.6.3 | Integration platform SDK | Connecting user OAuth accounts to 850+ services, executing tool actions on behalf of users | HIGH |
| ssh2 | 1.16.0 | SSH client for VPS management | Executing commands on VPSes from central platform (OpenClaw setup, config push, health checks). Alternative: use Hetzner Cloud API + cloud-init for initial setup, SSH for runtime management | LOW |
| ws | 8.18.x | WebSocket client | Central platform connecting to OpenClaw gateways on VPSes for health monitoring and management commands | MEDIUM |
| velite | 0.3.1 | MDX content processing | Blog content compilation with Zod-validated frontmatter | MEDIUM |

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| VPS Provider | Hetzner (direct API) | DigitalOcean, Vultr, AWS Lightsail | Hetzner is 2-4x cheaper per spec. Already integrated. DigitalOcean kept as fallback provider (existing provisioner supports it) |
| IaC | Direct REST API | Pulumi, Terraform | Pool management is CRUD-level. IaC adds complexity without proportional benefit at hundreds of VPSes. Revisit if infrastructure grows to thousands |
| Per-user Web App | Vite + React SPA | Next.js on VPS, Astro, plain HTML | SPA is simpler to deploy (static files via Caddy). Agent modifies source, rebuilds. Next.js is overkill for a single-user app. Astro's island architecture doesn't suit a chat-first SPA |
| Reverse Proxy | Caddy | Nginx, Traefik | Caddy has automatic HTTPS with zero config, On-Demand TLS, simpler config syntax. Nginx requires manual cert management. Traefik is container-oriented |
| DNS Provider | Cloudflare | Route53, DNSimple | Cloudflare free tier supports wildcard records + proxied wildcards on all plans. Official TypeScript SDK. Already widely used for DNS management |
| Self-Evolving UI | A2UI + File Modification | Google A2UI standalone, CopilotKit, Vercel AI SDK | A2UI is built into OpenClaw already. CopilotKit/Vercel AI SDK are for apps where AI assists humans -- here the agent IS the primary interface builder. File modification gives full persistent control |
| Blog | Velite + MDX in Next.js | Contentful, Sanity, WordPress | External CMS adds complexity, cost, and a dependency. MDX in Git is simpler for a developer-authored blog. Contentlayer is unmaintained; Velite is the active successor |
| Integration Platform | Composio | Nango, Merge, custom OAuth | Composio purpose-built for AI agents with 850+ connectors. Managed OAuth with automatic token refresh. Custom OAuth for 250+ services would take months. Nango is good but less agent-focused |
| OpenClaw Runtime | Node.js 22 on VPS | Bun on VPS | OpenClaw officially requires Node.js 22. Bun listed as "experimental" with known WhatsApp/Telegram bugs. Not worth the risk for production messaging |
| SSH Management | ssh2 (npm) | Ansible, cloud-init only | For tens of VPSes, ssh2 is sufficient. Ansible adds operational complexity. cloud-init handles initial setup; ssh2 handles runtime config changes |
| Content Layer | Velite | Contentlayer, @next/mdx alone | Contentlayer is unmaintained. @next/mdx alone lacks frontmatter validation. Velite provides Zod schema validation + MDX rendering |

---

## Per-Environment Stack Summary

### Central Platform (Existing + Extensions)

```
Runtime:       Bun 1.3.9
Language:      TypeScript (strict)
API:           Fastify 5.2.0 (services/api)
Web:           Next.js 15 + React 19 (services/web)
Auth:          Clerk (@clerk/backend, @clerk/fastify, @clerk/nextjs)
Tools:         Hono (tools/provisioner, tools/vault)
Database:      PostgreSQL + Drizzle ORM
New additions: @composio/core, cloudflare (DNS SDK), velite (blog), ws (WebSocket client)
```

### Per-User VPS

```
Runtime:       Node.js 22.12.0+
Agent:         OpenClaw (openclaw npm package)
Web App:       Vite 6 + React 19 + Tailwind CSS 4 + shadcn/ui
Reverse Proxy: Caddy 2.10
Database:      SQLite (OpenClaw memory, via OpenClaw)
Config:        openclaw.json (JSON5)
Process Mgmt:  systemd (OpenClaw gateway service)
```

---

## Installation

```bash
# Central platform new dependencies
bun add @composio/core cloudflare velite ws

# Dev dependencies
bun add -D @types/ws

# VPS golden image (via Packer or setup script)
# Node.js 22 (via nvm or nodesource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# OpenClaw
npm install -g openclaw@latest

# Caddy
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install caddy

# Vite starter app (pre-built in golden image)
npm create vite@latest app -- --template react-ts
cd app && npm install
npm install tailwindcss @tailwindcss/vite
npx shadcn@latest init
```

---

## Version Verification Matrix

| Technology | Claimed Version | Verification Source | Verified |
|------------|----------------|---------------------|----------|
| @composio/core | 0.6.3 | npm registry, published ~19 days ago | Yes (WebSearch) |
| cloudflare | 5.2.0 | npm registry, published ~5 months ago | Yes (WebSearch) |
| @pulumi/hcloud | 1.32.1 | Pulumi Registry, published Feb 17 2026 | Yes (WebSearch) |
| Caddy | 2.10.x | GitHub releases, caddyserver.com | Yes (WebSearch + official site) |
| OpenClaw | 2026.2.x | npm registry, GitHub releases | Yes (WebSearch) |
| Velite | 0.3.1 | npm registry, published ~2 months ago | Yes (WebSearch) |
| Node.js (VPS) | 22.12.0+ | OpenClaw docs requirement | Yes (multiple sources) |
| Packer hcloud builder | 1.11+ | HashiCorp Developer docs | Partial (training data, verify) |
| Vite | 6.x | vite.dev official | Yes (WebSearch) |
| shadcn/ui | latest (Feb 2026) | ui.shadcn.com changelog | Yes (WebSearch) |
| Tailwind CSS | 4.x | shadcn/ui Tailwind v4 docs | Yes (WebSearch) |

---

## Sources

### HIGH Confidence (Official Docs / Multiple Sources)
- [OpenClaw GitHub](https://github.com/openclaw/openclaw) -- architecture, runtime requirements
- [OpenClaw Configuration Reference](https://docs.openclaw.ai/gateway/configuration-reference) -- JSON5 config, channels, sandboxing
- [OpenClaw Gateway Protocol](https://docs.openclaw.ai/gateway/protocol) -- WebSocket RPC API
- [OpenClaw Architecture Deep Dive](https://ppaolo.substack.com/p/openclaw-system-architecture-overview) -- comprehensive system overview
- [Composio Authenticating Tools](https://docs.composio.dev/docs/authenticating-tools) -- OAuth flow, Entity/userId concept
- [Composio GitHub](https://github.com/ComposioHQ/composio) -- SDK details, framework support
- [Cloudflare Wildcard DNS Records](https://developers.cloudflare.com/dns/manage-dns-records/reference/wildcard-dns-records/) -- wildcard behavior, proxied support
- [Cloudflare TypeScript SDK](https://github.com/cloudflare/cloudflare-typescript) -- official SDK
- [Hetzner API Docs](https://docs.hetzner.cloud/) -- REST API for server management
- [Pulumi Hetzner Registry](https://www.pulumi.com/registry/packages/hcloud/) -- v1.32.1, TypeScript support
- [Caddy Automatic HTTPS](https://caddyserver.com/docs/automatic-https) -- On-Demand TLS
- [Caddy On-Demand TLS](https://caddyserver.com/on-demand-tls) -- SaaS wildcard pattern
- [Next.js MDX Guide](https://nextjs.org/docs/app/guides/mdx) -- official MDX integration
- [shadcn/ui](https://ui.shadcn.com/) -- component library, Tailwind v4 + React 19

### MEDIUM Confidence (Verified with Multiple Sources)
- [Composio Blog: Secure AI Agent Infrastructure](https://composio.dev/blog/secure-ai-agent-infrastructure-guide) -- multi-tenant patterns
- [Composio Changelog](https://docs.composio.dev/docs/changelog) -- V3 release, Feb 2026 default
- [A2UI Official Site](https://a2ui.org/) -- declarative UI protocol
- [Google A2UI Blog Post](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/) -- December 2025 launch
- [OpenClaw Control UI Docs](https://docs.openclaw.ai/web/control-ui) -- Vite + Lit SPA, WebSocket integration
- [Velite GitHub](https://github.com/zce/velite) -- Contentlayer alternative, Zod-based
- [Hetzner Packer Builder](https://developer.hashicorp.com/packer/integrations/hetznercloud/hcloud/latest/components/builder/hcloud) -- golden image creation
- [OpenClaw Channel Comparison](https://zenvanriel.nl/ai-engineer-blog/openclaw-channel-comparison-telegram-whatsapp-signal/) -- multi-channel details

### LOW Confidence (Single Source / Unverified)
- ssh2 npm package version -- from training data, verify before installing
- Packer specific version -- verify against HashiCorp docs
- Vite 6 specific features -- verify against vite.dev release notes
