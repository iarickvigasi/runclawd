# OpenClaw Reference for Shikigami Planning

**Source:** docs.openclaw.ai (fetched 2026-02-23)

## What OpenClaw Provides Natively (DO NOT REBUILD)

### Memory
- **Daily logs**: `memory/YYYY-MM-DD.md` — append-only daily notes, loaded on session start
- **Long-term memory**: `MEMORY.md` in workspace — curated reference, loaded in private sessions
- **Semantic search**: Vector embeddings + BM25 hybrid search over memory files
- **Temporal decay**: Recent memories weighted higher (configurable half-life, default 30 days)
- **Compaction flush**: Before context compaction, agent auto-saves durable memories
- **Storage**: Per-agent SQLite at `~/.openclaw/memory/<agentId>.sqlite`
- **Session memory** (experimental): Indexes session transcripts for cross-session recall

### Conversation History
- Sessions stored per-agent under `~/.openclaw/agents/<agentId>/sessions`
- Direct chats merge into shared main session
- Session reset modes: daily, idle-based, manual
- Thread bindings with TTL

### Agent Persona
- System prompts via `SOUL.md` and `USER.md` in agent workspace
- `AGENTS.md` for multi-agent configuration
- Per-agent auth profiles, model registry, configuration
- Agent workspace: files, configs, persona rules

### Telegram
- Config: `channels.telegram.enabled: true, botToken: "...", dmPolicy: "pairing"`
- DM policies: pairing (default), allowlist, open, disabled
- Group support with mention requirements
- Pairing approval flow: `openclaw pairing approve telegram <CODE>`
- Bot created via @BotFather `/newbot`

### WhatsApp
- Via Baileys (reverse-engineered WhatsApp Web)
- QR code pairing flow
- NOTE: Meta policy risk, Bun incompatible — Node.js only

### WebChat
- Native chat interface via Gateway WebSocket
- Operations: `chat.history`, `chat.send`, `chat.inject`
- Shares sessions and routing with other channels
- Auth required by default

### Multi-Agent Routing
- Per-agent workspace isolation (files, sessions, auth)
- Deterministic routing: peer match → guild → team → account → channel → default
- Never reuse agentDir across agents (causes collisions)
- Session keys: `agent:<agentId>:<mainKey>`

### Tools & Automation
- Cron jobs: scheduled tasks with concurrent execution limits
- Webhooks: HTTP endpoints with token auth
- Hooks: event-driven automation
- Browser automation, exec tools, LLM tasks
- Skills: modular capability packages
- Sub-agents with approval gates

### Gateway Configuration
- JSON5 config at `~/.openclaw/openclaw.json`
- Hot reload (hybrid/hot/restart/off)
- Config RPC: `config.apply`, `config.patch` via WebSocket
- `$include` directive for modular configs
- Strict validation — unknown keys prevent startup

### Security
- Device identity pairing (new devices require approval)
- Local connections auto-approved, remote require explicit approval
- Sandbox modes: off, non-main, all (Docker isolation)
- Auth profiles per-agent

### Installation
- `curl -fsSL https://openclaw.ai/install.sh | bash`
- Requires Node.js 22+ (NOT Bun — Bun is experimental with known bugs)
- `openclaw onboard --install-daemon` for first-time setup
- `openclaw gateway` to start
- Docker, Hetzner, Fly.io, Railway, etc. deployment options
- Env vars: OPENCLAW_HOME, OPENCLAW_STATE_DIR, OPENCLAW_CONFIG_PATH

### LLM Providers
- Anthropic, OpenAI, Bedrock, Mistral, OpenRouter, MiniMax, synthetic
- Model failover support
- Per-agent model configuration with fallbacks

## What Shikigami MUST Build (not in OpenClaw)

1. **VPS pool management** — pre-warm, assign, recycle across providers
2. **Golden snapshot creation** — Packer image with OpenClaw + Caddy + web app pre-installed
3. **DNS routing** — Cloudflare API for wildcard subdomain → VPS IP
4. **Central platform** — user accounts, VPS assignment, pool management API
5. **Self-evolving web app** — Vite+React app on VPS that agent can modify
6. **Landing page + blog** — marketing site at main domain
7. **Onboarding orchestration** — flow from naming → auth → VPS assignment → redirect
8. **Composio integration** — OAuth connector layer on top of OpenClaw tools
9. **OpenClaw configuration automation** — generate `openclaw.json` per user with correct LLM keys, channel configs, memory settings
10. **Central ↔ VPS communication** — health monitoring, updates, management

## Key Configuration for Shikigami VPS Template

```json5
{
  // Agent config
  agents: {
    defaults: {
      model: { primary: "anthropic/claude-sonnet-4-5" },
      workspace: "/home/shikigami/workspace",
      heartbeat: { every: "30m", target: "last" }
    }
  },
  // Memory
  memorySearch: {
    provider: "openai",  // or anthropic
    query: {
      hybrid: { enabled: true, vectorWeight: 0.7, textWeight: 0.3 }
    }
  },
  // Channels - configured during onboarding
  channels: {
    telegram: { enabled: false },  // enabled when user connects
    whatsapp: { enabled: false }
  },
  // Session management
  session: {
    dmScope: "main",
    reset: { mode: "idle", idleMinutes: 120 }
  },
  // Gateway
  gateway: {
    port: 18789,
    auth: { token: "${GATEWAY_TOKEN}" }
  }
}
```
