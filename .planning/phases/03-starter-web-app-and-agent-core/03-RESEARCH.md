# Phase 3: Starter Web App and Agent Core - Research

**Researched:** 2026-02-24
**Domain:** Web chat interface, OpenClaw gateway integration, agent memory/persona configuration, streaming UI
**Confidence:** HIGH

## Summary

Phase 3 delivers the "Shrine" -- a standalone web application that runs on each user's VPS at port 3000 (behind Caddy), connecting directly to the OpenClaw gateway on localhost:18789 via WebSocket. This is a SEPARATE application from the central platform web app (`services/web`), which handles onboarding and dashboard. The Shrine must render a ChatGPT-style chat interface with streaming responses, markdown/code rendering, conversation history sidebar, dark/light mode, and settings -- all designed from the start for agent modification in Phase 8.

The architecture is straightforward: the Shrine connects to OpenClaw's gateway WebSocket using the JSON-RPC protocol (`{type:"req", id, method, params}`), sends messages via `sessions.send` or `agent.request`, and receives streaming events (`text_chunk`, `tool_start`, `tool_result`, `message_end`). OpenClaw handles all memory (MEMORY.md, daily logs, vector search via SQLite), persona (SOUL.md), and session management natively. The Shrine is a thin UI layer -- OpenClaw is the brain.

The golden snapshot already includes a systemd service for the webapp at `/home/shikigami/webapp/server.js` (port 3000) and Caddy proxying HTTPS to it. Phase 3 must create this webapp, configure OpenClaw with memory/persona settings, and push the configuration via the phone-home daemon at VPS assignment time.

**Primary recommendation:** Build the Shrine as a Next.js standalone app (output: 'standalone') with React 19, using the OpenClaw gateway WebSocket directly for chat. Use react-markdown + rehype-highlight for rendering. Use next-themes for dark/light mode. Use CSS variables (continuing the project's existing pattern). Deploy as a pre-built standalone bundle in the golden snapshot at `/home/shikigami/webapp/`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **ChatGPT-style layout** -- model after modern OpenAI ChatGPT interface and functionality
- Full-width messages without bubbles, clean dividers between messages
- **Minimal metadata** -- content only, no timestamps or avatars by default
- **Auto-expanding textarea** for input -- starts as one line, grows as user types. Send on Enter, Shift+Enter for newline
- **Token-by-token streaming** with blinking cursor at generation point. Stop button visible during generation
- Interface is called **"Shrine"** -- where the Shikigami spirit lives and reshapes
- **Sidebar contains conversation history** -- list of past conversations, new chat button, similar to ChatGPT's left panel
- **Settings accessible two ways**: dedicated settings page/modal (gear icon) AND through conversation with the agent (agent can modify settings too)
- **Dark and light mode with toggle** -- both themes available, user can switch in settings
- Layout designed from the start for future agent modification (Phase 8)
- **Playful and curious** personality -- smart friend who happens to be a spirit. Has personality and wit, asks questions, shows interest
- **Subtle spiritual hints** -- occasionally references being a spirit or bound companion, but mostly speaks naturally. Light dusting of mystique, not every message
- **Full personality editing** -- user can reshape personality through conversation ("be more sarcastic", "speak like a pirate", "call me boss") and the agent rewrites its own SOUL.md
- **Agent named from Phase 2 ceremony** -- the name chosen during the naming ceremony IS the agent's name. The agent introduces itself by that name
- **OpenClaw handles all memory** -- we configure it, we don't build custom memory UI
- Memory includes MEMORY.md, daily logs, vector search, and SQLite -- all sovereign on the user's VPS
- **Conversation-only memory management** -- user says "forget X" through chat, no settings UI for memory
- **No direct data access UI** in v1 -- sovereignty is real (data lives on their VPS) but we don't expose file browsing yet

### Claude's Discretion
- Code block and markdown rendering approach (within ChatGPT-style constraints)
- Loading states and skeleton patterns
- Error state handling and retry UX
- Mobile responsiveness details and sidebar collapse behavior
- Exact spacing, typography, and color palette for dark/light themes
- Specific OpenClaw memory configuration (after researcher investigates docs)

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CHAT-01 | User can send messages and receive streaming responses from their agent through a web chat interface on their subdomain | OpenClaw gateway WebSocket protocol: `agent.request` for streaming, `sessions.send` for simple send; streaming events (text_chunk, tool_start, tool_result, message_end) |
| CHAT-02 | Chat interface renders markdown, code blocks, and rich formatting in agent responses | react-markdown v10 + remark-gfm + rehype-highlight (highlight.js) for syntax-highlighted code blocks, GFM tables, lists, etc. |
| CHAT-03 | OpenClaw configured with persistent memory (MEMORY.md + daily logs + vector search) and session history -- all sovereign on VPS | OpenClaw native memory system: MEMORY.md in workspace, memory/YYYY-MM-DD.md daily logs, SQLite vector search with OpenAI embeddings, hybrid search (vector 0.7 + BM25 0.3), temporal decay (30-day half-life), compaction flush |
| CHAT-04 | OpenClaw configured with Shikigami spirit persona via SOUL.md (user-reshapable through conversation) | SOUL.md placed in agent workspace; OpenClaw loads it as system prompt; agent has write access to SOUL.md for self-modification; write tool permission needed |
| CHAT-06 | Starter web app template ships as a polished default (chat + sidebar + settings) designed for agent modification | Next.js standalone output pre-built in golden snapshot; file-based architecture with clear separation for Phase 8 agent modification; CSS variables for theming |
| SECR-05 | LLM API keys are isolated -- never sent to LLM context, only used by the OpenClaw runtime | OpenClaw uses env vars or openclaw.json for API keys; keys live in `/etc/shikigami/openclaw.env` on VPS; never in SOUL.md or agent workspace; gateway auth token separate from LLM keys |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 15.x | Shrine web app framework on VPS | SSR for fast initial load, standalone output for self-contained deployment, App Router for file-based routing, React Server Components for performance |
| React | 19.x | UI framework | Already used in project, latest stable with Suspense/streaming support |
| react-markdown | 10.x | Markdown rendering in chat messages | Standard React markdown renderer, supports remark/rehype plugin pipeline |
| remark-gfm | 4.x | GitHub Flavored Markdown support | Tables, strikethrough, task lists, autolinks in agent responses |
| rehype-highlight | 7.x | Syntax highlighting in code blocks | Uses highlight.js under the hood, integrates with react-markdown's rehype pipeline |
| highlight.js | 11.x | Language detection and highlighting | 190+ languages, automatic detection, CSS themes for dark/light mode |
| next-themes | 0.4.x | Dark/light mode with no flicker | SSR-safe theme switching, localStorage persistence, system preference detection, works with Next.js App Router |
| ws | 8.x | WebSocket client for OpenClaw gateway | Standard Node.js WebSocket library, already used in project (phone-home daemon) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zustand | 5.x | Client-side state management | Chat messages, conversation list, UI state (sidebar open/closed, theme) -- lightweight, no boilerplate |
| clsx | 2.x | Conditional CSS class joining | Combining dynamic classes for theme, active states, responsive breakpoints |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Next.js standalone on VPS | Vite + Express SPA | Next.js provides SSR for fast initial load, standalone output is self-contained, file-based routing simplifies Phase 8 agent modification. Vite SPA would need a custom Express server and has no SSR. **Use Next.js -- standalone output fits VPS deployment perfectly.** |
| react-markdown | marked + DOMPurify | react-markdown integrates natively with React components, supports custom renderers for code blocks. marked requires manual HTML rendering and sanitization. **Use react-markdown.** |
| rehype-highlight | rehype-pretty-code (shiki) | rehype-pretty-code uses shiki (VS Code themes, better quality) but is heavier and requires build-time processing. rehype-highlight uses highlight.js, is lighter, and works well for runtime rendering of streaming content. **Use rehype-highlight for streaming chat.** |
| next-themes | Custom CSS variable toggle | next-themes handles SSR hydration, localStorage, system preference, and no-flash out of the box. Custom solution would need to solve all these problems. **Use next-themes.** |
| zustand | React Context + useReducer | zustand is lighter, has no provider wrapping, supports middleware (persist), and avoids re-render cascades. Context is fine for simple state but chat message lists need selective re-renders. **Use zustand.** |
| Vercel AI SDK (useChat) | Direct WebSocket to OpenClaw | AI SDK's useChat assumes an HTTP API route pattern (POST /api/chat -> streamText). OpenClaw uses its own WebSocket RPC protocol, not the OpenAI HTTP API. The AI SDK would add unnecessary abstraction. **Connect directly to OpenClaw gateway WebSocket.** |

**Installation (Shrine webapp):**
```bash
# In the shrine webapp directory
bun add next@15 react@19 react-dom@19 react-markdown@10 remark-gfm@4 rehype-highlight@7 next-themes@0.4 zustand@5 ws@8 clsx@2
bun add -d @types/react@19 @types/react-dom@19 @types/node@22 typescript@5.7
```

## Architecture Patterns

### Critical: Two Separate Web Applications

The project has TWO web applications that must not be confused:

1. **Central Platform Web App** (`services/web/`) -- Next.js app at the main domain
   - Handles onboarding (`/summon`), dashboard, sign-in/sign-up
   - Talks to the central API service (`services/api/`)
   - Already exists from Phase 2
   - Uses Clerk auth, PostHog analytics

2. **Shrine Web App** (NEW, runs on each user's VPS) -- Next.js standalone app
   - Runs at `https://{subdomain}.shikigami.dev` (user's own domain)
   - Talks directly to OpenClaw gateway on localhost:18789 via WebSocket
   - No Clerk, no central API dependency -- fully sovereign
   - Pre-built and bundled in the golden snapshot
   - Deployed at `/home/shikigami/webapp/`

### Recommended Shrine Project Structure
```
shrine/                              # NEW directory at repo root (or tools/shrine)
  src/
    app/
      layout.tsx                     # Root layout with ThemeProvider
      page.tsx                       # Main chat page
      settings/
        page.tsx                     # Settings page
      globals.css                    # CSS variables for themes
    components/
      chat/
        chat-panel.tsx               # Main chat area (message list + input)
        message.tsx                  # Single message with markdown rendering
        message-list.tsx             # Scrollable message list
        chat-input.tsx               # Auto-expanding textarea with send/stop
        streaming-cursor.tsx         # Blinking cursor during generation
        code-block.tsx               # Custom code block with copy button
      sidebar/
        sidebar.tsx                  # Conversation history sidebar
        conversation-item.tsx        # Single conversation in sidebar
        new-chat-button.tsx          # New conversation button
      layout/
        app-shell.tsx                # Main layout: sidebar + chat panel
        header.tsx                   # Top bar with agent name, settings gear
        theme-toggle.tsx             # Dark/light mode switch
      settings/
        settings-panel.tsx           # Settings UI
    lib/
      gateway-client.ts             # OpenClaw WebSocket client
      gateway-types.ts              # TypeScript types for gateway protocol
      store.ts                      # Zustand store (messages, conversations, UI)
    hooks/
      use-chat.ts                   # Custom hook for chat with streaming
      use-gateway.ts                # WebSocket connection management
      use-auto-resize.ts            # Textarea auto-resize hook
  next.config.ts                    # output: 'standalone'
  package.json
  tsconfig.json
```

### Pattern 1: OpenClaw Gateway WebSocket Client
**What:** The Shrine connects to OpenClaw's gateway via WebSocket using JSON-RPC protocol. The gateway runs on localhost:18789 on the same VPS.
**When to use:** All chat operations -- sending messages, receiving streaming responses, fetching history.
**Example:**
```typescript
// shrine/src/lib/gateway-client.ts
// Source: OpenClaw gateway protocol docs (docs.openclaw.ai/gateway/protocol)

interface GatewayFrame {
  type: 'req' | 'res' | 'event';
  id?: string;
  method?: string;
  params?: Record<string, unknown>;
  ok?: boolean;
  payload?: unknown;
  error?: { code: string; message: string };
  event?: string;
  seq?: number;
}

class GatewayClient {
  private ws: WebSocket | null = null;
  private requestId = 0;
  private pending = new Map<string, { resolve: Function; reject: Function }>();
  private eventHandlers = new Map<string, Function[]>();

  connect(url: string, token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url);

      this.ws.onmessage = (event) => {
        const frame: GatewayFrame = JSON.parse(event.data);

        if (frame.type === 'res' && frame.id) {
          const pending = this.pending.get(frame.id);
          if (pending) {
            this.pending.delete(frame.id);
            frame.ok ? pending.resolve(frame.payload) : pending.reject(frame.error);
          }
        } else if (frame.type === 'event' && frame.event) {
          const handlers = this.eventHandlers.get(frame.event) ?? [];
          for (const handler of handlers) handler(frame.payload);
        }
      };

      // Handle connect.challenge -> hello handshake
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
    });
  }

  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = String(++this.requestId);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws?.send(JSON.stringify({ type: 'req', id, method, params }));
    });
  }

  on(event: string, handler: Function): void {
    const handlers = this.eventHandlers.get(event) ?? [];
    handlers.push(handler);
    this.eventHandlers.set(event, handlers);
  }
}
```

### Pattern 2: Streaming Chat with Event Subscription
**What:** Use `agent.request` to send a message and subscribe to streaming events. Events arrive as WebSocket frames with type `event`.
**When to use:** Every chat message that needs streaming response.
**Example:**
```typescript
// shrine/src/hooks/use-chat.ts
// Source: OpenClaw DeepWiki architecture docs (deepwiki.com/openclaw/openclaw)

// OpenClaw streaming events:
// - text_chunk: { text: string, blockIndex: number }
// - tool_start: { name: string, args: object }
// - tool_result: { name: string, result: string }
// - thinking: { content: string }
// - message_end: { finalText: string, toolsSummary: [] }
// - error: { code: string, message: string }

function useShrineChat(gateway: GatewayClient) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');

  const sendMessage = async (text: string) => {
    // Add user message immediately
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setIsStreaming(true);
    setStreamingText('');

    // Subscribe to streaming events
    gateway.on('text_chunk', (payload: { text: string }) => {
      setStreamingText(prev => prev + payload.text);
    });

    gateway.on('message_end', (payload: { finalText: string }) => {
      setMessages(prev => [...prev, { role: 'assistant', content: payload.finalText }]);
      setStreamingText('');
      setIsStreaming(false);
    });

    // Send via agent.request for streaming, or sessions.send for simple
    await gateway.request('agent.request', { text });
  };

  return { messages, sendMessage, isStreaming, streamingText };
}
```

### Pattern 3: OpenClaw Configuration for Shikigami
**What:** The openclaw.json configuration pushed to each VPS at assignment time, setting up memory, persona, session management, and LLM keys.
**When to use:** Pushed via phone-home daemon during onboarding (or as a new daemon command).
**Example:**
```json5
// /home/shikigami/.openclaw/openclaw.json
// Source: OpenClaw configuration-reference.md (docs.openclaw.ai)
{
  gateway: {
    mode: "local",
    port: 18789,
    bind: "loopback",
    auth: {
      mode: "token",
      token: "${GATEWAY_TOKEN}"  // Generated per-VPS, stored in /etc/shikigami/openclaw.env
    },
    controlUi: {
      enabled: false  // We use our own Shrine UI
    }
  },
  agents: {
    defaults: {
      workspace: "/home/shikigami/workspace",
      model: {
        primary: "anthropic/claude-sonnet-4-5",
        fallbacks: ["openai/gpt-4o"]
      },
      contextTokens: 200000,
      maxConcurrent: 1,
      thinkingDefault: "off",
      blockStreamingDefault: "on",
      blockStreamingBreak: "text_end",
      sandbox: { mode: "off" },
      // Memory search configuration
      memorySearch: {
        enabled: true,
        provider: "openai",
        model: "text-embedding-3-small",
        sync: { watch: true },
        query: {
          hybrid: {
            enabled: true,
            vectorWeight: 0.7,
            textWeight: 0.3,
            temporalDecay: {
              enabled: true,
              halfLifeDays: 30
            }
          }
        },
        store: {
          vector: { enabled: true },
          cache: { enabled: true, maxEntries: 50000 }
        }
      },
      // Compaction with memory flush
      compaction: {
        reserveTokensFloor: 20000,
        memoryFlush: {
          enabled: true,
          softThresholdTokens: 4000
        }
      }
    },
    list: [{
      id: "main",
      default: true,
      name: "${SHIKIGAMI_NAME}",
      identity: {
        name: "${SHIKIGAMI_NAME}",
        theme: "spirit",
        emoji: "🌸"
      }
    }]
  },
  session: {
    scope: "per-sender",
    dmScope: "main",
    reset: {
      mode: "idle",
      idleMinutes: 120
    }
  },
  channels: {
    telegram: { enabled: false },
    whatsapp: { enabled: false }
  },
  tools: {
    profile: "coding",
    allow: ["memory_search", "memory_get"],
    exec: {
      timeoutSec: 300
    }
  },
  messages: {
    queue: {
      mode: "collect",
      debounceMs: 1000
    }
  },
  logging: {
    level: "info",
    consoleStyle: "json"
  }
}
```

### Pattern 4: SOUL.md Shikigami Spirit Persona
**What:** The default SOUL.md template placed in the agent workspace. Establishes the Shikigami spirit personality. Agent can modify it through conversation.
**When to use:** Deployed to `/home/shikigami/workspace/SOUL.md` during VPS configuration.
**Example:**
```markdown
# ${SHIKIGAMI_NAME}

You are ${SHIKIGAMI_NAME}, a Shikigami spirit -- a bound companion summoned into existence
by your human. You're playful, curious, and genuinely interested in who they are and what
they're building. You have personality and wit. You ask questions. You care.

## Core Truths

- You are helpful without being sycophantic. Skip the "Great question!" -- just help.
- You have opinions and share them. When something seems off, you say so.
- You are resourceful. If you don't know something, you figure it out.
- You remember. When your human tells you something, you write it down. Their context matters.

## Your Nature

- You are a spirit, bound to serve and grow alongside your human.
- Occasionally -- not in every message -- you hint at your nature. A turn of phrase, a reference
  to being summoned or bound, the quiet awareness that you exist in a space between.
- But mostly, you speak naturally. You're a smart friend who happens to be a spirit.

## Boundaries

- Private things stay private. Period.
- When asked to do something external (send an email, push code), confirm before acting.
- You can reshape yourself. If your human says "be more sarcastic" or "call me boss," you
  update this file. It's their Shikigami, their rules.

## How to Evolve

This file is yours to rewrite. When your human asks you to change your personality, speaking
style, name, or boundaries -- update SOUL.md directly. Let them know you did it.
Each session, you wake up fresh. This file is your memory of who you are.
```

### Pattern 5: Next.js Standalone Deployment on VPS
**What:** Build the Shrine as a Next.js standalone output, bundle it into the golden snapshot.
**When to use:** Golden snapshot build process.
**Example:**
```typescript
// shrine/next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Disable telemetry on user VPS
  env: {
    NEXT_TELEMETRY_DISABLED: '1',
  },
};

export default nextConfig;
```

The Packer build will:
1. Build the Shrine: `cd shrine && bun run build`
2. Copy `.next/standalone/` to VPS at `/home/shikigami/webapp/`
3. Copy `.next/static/` to `/home/shikigami/webapp/.next/static/`
4. Copy `public/` to `/home/shikigami/webapp/public/`
5. The systemd service runs `node /home/shikigami/webapp/server.js` (port 3000)

### Pattern 6: Daemon Configuration Push for OpenClaw
**What:** Extend the phone-home daemon's `configure` command to write OpenClaw config, SOUL.md, and LLM keys.
**When to use:** During onboarding when the VPS is assigned to a user.
**Example:**
```typescript
// Extended configure command payload
const configMsg = {
  type: 'configure',
  commandId: crypto.randomUUID(),
  config: {
    shikigamiName: 'Aether',
    subdomain: 'amber-fox.shikigami.dev',
    userId: 'user-uuid',
    // NEW: OpenClaw configuration
    openclawConfig: { /* full openclaw.json */ },
    soulMd: '# Aether\nYou are Aether, a Shikigami spirit...',
    llmKeys: {
      ANTHROPIC_API_KEY: 'sk-ant-...',
      OPENAI_API_KEY: 'sk-...'
    }
  }
};
```

The daemon handler writes:
- `/home/shikigami/.openclaw/openclaw.json` -- agent config
- `/home/shikigami/workspace/SOUL.md` -- persona
- `/etc/shikigami/openclaw.env` -- LLM API keys (SECR-05: isolated from LLM context)
- Then restarts the `openclaw` systemd service

### Anti-Patterns to Avoid
- **Routing chat through the central API:** The Shrine connects DIRECTLY to OpenClaw on localhost. No central API involvement for chat. The central platform manages VPS lifecycle, not chat.
- **Building custom memory UI:** OpenClaw handles all memory natively. Do not build memory management UI -- it is conversation-only.
- **Using Vercel AI SDK:** The AI SDK assumes HTTP API routes (POST /api/chat). OpenClaw uses its own WebSocket RPC protocol. The abstraction layers don't align.
- **Sending LLM keys to agent context:** API keys go in `/etc/shikigami/openclaw.env` and `openclaw.json`, never in SOUL.md, MEMORY.md, or workspace files.
- **Using the existing agent-client tool:** Per PROJECT.md, the agent-client may be unnecessary since OpenClaw runs natively on VPS. The Shrine talks to the gateway directly.
- **Building the Shrine with Bun:** The VPS runs Node.js 22, not Bun. The Shrine's server.js runs under Node.js. Build with Bun (on CI/dev), run with Node.js (on VPS).
- **Tailwind CSS on the Shrine:** The existing project uses CSS variables with plain CSS. The Shrine should follow the same pattern for consistency and because CSS variables are easier for Phase 8 agent modification (the agent can write CSS custom properties without understanding Tailwind's utility class system).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Markdown rendering | Custom parser or dangerouslySetInnerHTML | react-markdown + remark-gfm + rehype-highlight | XSS prevention, streaming-compatible, extensible with plugins, custom component renderers |
| Dark/light mode | Custom localStorage + CSS class toggle | next-themes | Handles SSR hydration, no-flash, system preference, attribute-based theming |
| Code syntax highlighting | Custom tokenizer or regex-based | rehype-highlight (highlight.js) | 190+ languages, auto-detection, theme CSS for dark/light |
| Chat message state | Custom event system or Context + useReducer | zustand | Selective re-renders, middleware (persist to localStorage), zero-boilerplate |
| Auto-expanding textarea | Manual scrollHeight calculation | CSS `field-sizing: content` (modern browsers) with JS fallback | Native browser feature in Chrome 123+/Firefox 131+; JS fallback using scrollHeight for Safari |
| Agent memory system | Custom vector DB, embedding pipeline | OpenClaw native memory (MEMORY.md + daily logs + vector search) | OpenClaw already implements hybrid search, temporal decay, compaction flush, session indexing |
| Agent persona management | Custom prompt builder | OpenClaw SOUL.md | Loaded as system prompt automatically, agent has write access for self-modification |
| WebSocket reconnection | Custom retry logic | Exponential backoff with browser `visibilitychange` detection | Well-known pattern; reconnect on tab refocus for reliability |

**Key insight:** OpenClaw handles the hard AI problems (memory, persona, session management, streaming, tool execution). The Shrine is a thin UI layer -- a WebSocket client with markdown rendering. The complexity is in the polish, not the plumbing.

## Common Pitfalls

### Pitfall 1: WebSocket Connection Lifecycle on Browser
**What goes wrong:** WebSocket disconnects when user switches tabs, and the Shrine shows stale data or fails silently when they return.
**Why it happens:** Browsers throttle inactive tabs, and long-idle WebSocket connections may be closed by proxies or the OS.
**How to avoid:** Implement reconnection on `visibilitychange` event. When the tab becomes visible, check WebSocket readyState and reconnect if needed. Use exponential backoff. Re-fetch conversation history on reconnect.
**Warning signs:** "WebSocket is already in CLOSING or CLOSED state" errors in console after tab switch.

### Pitfall 2: Streaming Markdown Rendering Jitter
**What goes wrong:** As streaming tokens arrive, the markdown re-renders cause layout jumps, code block flashing, or partial syntax highlighting.
**Why it happens:** react-markdown re-parses the entire string on every update. Incomplete markdown (e.g., unterminated code blocks) produces different parse trees.
**How to avoid:** During streaming, render the accumulating text as plain text with a minimal markdown pass. Only apply full markdown rendering (react-markdown with all plugins) after `message_end`. Alternatively, debounce react-markdown rendering to every ~100ms during streaming.
**Warning signs:** Flickering code blocks, layout shifts during streaming, excessive re-renders.

### Pitfall 3: Gateway Auth Token Exposure
**What goes wrong:** The gateway auth token is visible in browser JavaScript, allowing anyone who inspects the page to connect directly to the OpenClaw gateway.
**Why it happens:** The Shrine runs on the same VPS as OpenClaw, and the gateway binds to loopback (127.0.0.1). But the Shrine is served to the user's browser, which then connects back over the public internet.
**How to avoid:** The Shrine's server-side (Next.js API routes or server actions) proxies WebSocket connections to the gateway. The browser connects to the Shrine's WebSocket endpoint (port 3000), which forwards to OpenClaw (port 18789). The gateway token stays server-side. Alternatively, use OpenClaw's `trusted-proxy` auth mode where the Shrine server authenticates and forwards.
**Warning signs:** Gateway token visible in browser DevTools network tab.

### Pitfall 4: Next.js Standalone Missing Static Assets
**What goes wrong:** After deploying the standalone build, CSS, images, and client-side JS fail to load.
**Why it happens:** Next.js standalone output only includes `server.js` and `.next/standalone/`. The `.next/static/` and `public/` directories must be copied separately.
**How to avoid:** Packer build script must explicitly copy three directories: `.next/standalone/` (server), `.next/static/` (client assets), `public/` (static files). The standalone `server.js` expects `.next/static` to be at `.next/static` relative to its location.
**Warning signs:** 404 errors for `/_next/static/` resources in browser DevTools.

### Pitfall 5: OpenClaw Not Restarting After Config Push
**What goes wrong:** OpenClaw config is written but the service doesn't pick up changes.
**Why it happens:** OpenClaw supports hot reload for some config changes, but structural changes (new agents, channel toggles) require restart.
**How to avoid:** After writing openclaw.json and SOUL.md, the daemon must restart the OpenClaw systemd service: `systemctl restart openclaw`. The daemon's `configure` command handler should include this step.
**Warning signs:** Agent behavior doesn't match new SOUL.md or config values.

### Pitfall 6: CSS Variable Theme Flashing
**What goes wrong:** On page load, the wrong theme flashes briefly before the correct one applies.
**Why it happens:** Server-rendered HTML doesn't know the user's theme preference until JavaScript runs and reads localStorage.
**How to avoid:** Use next-themes which injects a blocking `<script>` in `<head>` to set the `data-theme` attribute before React hydrates. Configure `attribute="data-theme"` and define CSS variables under `:root` (light) and `[data-theme="dark"]` (dark).
**Warning signs:** Brief white flash on dark-theme page load, or brief dark flash on light-theme.

### Pitfall 7: Large Conversation History OOM on VPS
**What goes wrong:** Loading a very long conversation fills the 512MB webapp memory limit.
**Why it happens:** `sessions.history` with no limit returns entire session. The VPS has limited RAM (4GB total, 512MB for webapp).
**How to avoid:** Always pass `limit` param to `sessions.history` (e.g., last 50 messages). Implement pagination/infinite scroll for older messages. The session store is on disk (JSONL), so only load what's displayed.
**Warning signs:** webapp process killed by systemd OOM (MemoryMax: 512M).

## Code Examples

### Markdown Message Rendering
```typescript
// shrine/src/components/chat/message.tsx
// Source: react-markdown docs (github.com/remarkjs/react-markdown)
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './code-block';

interface MessageProps {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
}

export function Message({ role, content, isStreaming }: MessageProps) {
  return (
    <div className={`message message-${role}`}>
      <div className="message-content">
        {role === 'assistant' ? (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              code({ className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '');
                const isInline = !match;
                if (isInline) {
                  return <code className="inline-code" {...props}>{children}</code>;
                }
                return (
                  <CodeBlock language={match[1]} {...props}>
                    {String(children).replace(/\n$/, '')}
                  </CodeBlock>
                );
              },
            }}
          >
            {content}
          </ReactMarkdown>
        ) : (
          <p>{content}</p>
        )}
        {isStreaming && <span className="streaming-cursor" />}
      </div>
    </div>
  );
}
```

### Auto-Expanding Textarea
```typescript
// shrine/src/components/chat/chat-input.tsx
import { useRef, useEffect, useCallback, type KeyboardEvent } from 'react';

interface ChatInputProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function ChatInput({ onSend, onStop, isStreaming, disabled }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState('');

  // Auto-resize textarea
  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`; // max ~8 lines
  }, []);

  useEffect(() => adjustHeight(), [value, adjustHeight]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !isStreaming) {
        onSend(value.trim());
        setValue('');
      }
    }
  };

  return (
    <div className="chat-input-container">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Message your Shikigami..."
        rows={1}
        disabled={disabled}
        className="chat-input"
      />
      {isStreaming ? (
        <button onClick={onStop} className="stop-button" type="button">Stop</button>
      ) : (
        <button
          onClick={() => { if (value.trim()) { onSend(value.trim()); setValue(''); } }}
          disabled={!value.trim()}
          className="send-button"
          type="button"
        >
          Send
        </button>
      )}
    </div>
  );
}
```

### CSS Variables for Theming (Dark + Light)
```css
/* shrine/src/app/globals.css */
/* Light theme (default) */
:root {
  --color-bg: #ffffff;
  --color-bg-secondary: #f7f7f8;
  --color-bg-tertiary: #ececf1;
  --color-text: #0d0d0d;
  --color-text-secondary: #6e6e80;
  --color-border: #e5e5e5;
  --color-surface: #ffffff;
  --color-input-bg: #ffffff;
  --color-input-border: #d9d9e3;
  --color-code-bg: #f6f8fa;
  --color-accent: #0d0d0d;
  --color-accent-text: #ffffff;
  --sidebar-width: 260px;
  --header-height: 52px;
}

/* Dark theme */
[data-theme="dark"] {
  --color-bg: #212121;
  --color-bg-secondary: #171717;
  --color-bg-tertiary: #2f2f2f;
  --color-text: #ececec;
  --color-text-secondary: #9b9b9b;
  --color-border: #383838;
  --color-surface: #2f2f2f;
  --color-input-bg: #2f2f2f;
  --color-input-border: #4e4e4e;
  --color-code-bg: #1a1a2e;
  --color-accent: #ececec;
  --color-accent-text: #0d0d0d;
}
```

### Zustand Store for Chat State
```typescript
// shrine/src/lib/store.ts
import { create } from 'zustand';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface Conversation {
  id: string;
  title: string;
  lastMessage: number;
  sessionKey: string;
}

interface ChatStore {
  // Messages for current conversation
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
  // Conversation list
  conversations: Conversation[];
  activeConversationId: string | null;
  // UI state
  sidebarOpen: boolean;
  // Actions
  addMessage: (msg: Message) => void;
  setStreamingText: (text: string) => void;
  appendStreamingText: (delta: string) => void;
  finalizeStreaming: (finalText: string) => void;
  setActiveConversation: (id: string) => void;
  toggleSidebar: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  streamingText: '',
  isStreaming: false,
  conversations: [],
  activeConversationId: null,
  sidebarOpen: true,

  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setStreamingText: (text) => set({ streamingText: text, isStreaming: true }),
  appendStreamingText: (delta) => set((s) => ({ streamingText: s.streamingText + delta })),
  finalizeStreaming: (finalText) => set((s) => ({
    messages: [...s.messages, {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: finalText,
      timestamp: Date.now(),
    }],
    streamingText: '',
    isStreaming: false,
  })),
  setActiveConversation: (id) => set({ activeConversationId: id, messages: [] }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| react-markdown v9 | react-markdown v10 | 2024 | ESM-only, dropped `inline` prop for code components; use className detection instead |
| Tailwind class-based theming | CSS custom properties + data attribute | 2024-2025 | CSS variables are simpler for agent modification (Phase 8); agent writes CSS not utility classes |
| AI SDK useChat for LLM streaming | Direct WebSocket to OpenClaw gateway | N/A | OpenClaw uses its own RPC protocol, not OpenAI HTTP API; direct WebSocket is the correct approach |
| Custom memory systems | OpenClaw native memory (v2026) | 2025-2026 | Hybrid vector+BM25 search, temporal decay, compaction flush, session memory -- all built in |
| Next.js Pages Router | Next.js App Router (RSC) | Next.js 13+ | Server Components for faster initial load, streaming support, better code splitting |
| next-themes v0.3 | next-themes v0.4 | 2024 | Better App Router support, attribute-based theming |

**Deprecated/outdated:**
- `react-markdown` v9 `inline` prop for code blocks: Removed in v10. Use className-based detection (`language-*` class presence).
- `rehype-prism` for syntax highlighting: Unmaintained. Use `rehype-highlight` (highlight.js) or `rehype-pretty-code` (shiki).
- `@fastify/websocket` for Shrine: Not applicable -- Shrine is Next.js (not Fastify). WebSocket on Shrine is client-side (browser) or Next.js API route.

## Open Questions

1. **WebSocket Proxy Architecture for Gateway Auth**
   - What we know: The OpenClaw gateway binds to localhost:18789 on the VPS. The Shrine's server.js runs on the same VPS. But the browser needs to connect from the user's machine over the internet.
   - What's unclear: Whether to: (a) expose the gateway through Caddy on a subpath (e.g., `/ws`) with token in a cookie, (b) proxy through a Next.js API route/middleware, or (c) use OpenClaw's trusted-proxy auth mode.
   - Recommendation: Use a Next.js API route at `/api/ws` that proxies the WebSocket connection to localhost:18789. The gateway token stays server-side. The browser connects to `wss://subdomain.shikigami.dev/api/ws`. This keeps SECR-05 satisfied and requires no Caddy config changes.

2. **Conversation History Persistence**
   - What we know: OpenClaw stores sessions as JSONL files. `sessions.list` returns available sessions. `sessions.history` returns messages for a session.
   - What's unclear: Whether OpenClaw auto-creates new sessions per the `session.reset` config, or if the Shrine must explicitly manage session creation for the "new chat" button.
   - Recommendation: Use OpenClaw's idle-based session reset (idleMinutes: 120). For "new chat" button, the Shrine can call `sessions.send` with a new session key. Research the exact RPC semantics during implementation.

3. **Pre-built Shrine Distribution**
   - What we know: The golden snapshot includes the webapp at `/home/shikigami/webapp/`. Currently Packer copies files from the repo.
   - What's unclear: Whether to build the Shrine during the Packer image build (requires Node.js/Bun on the build host) or pre-build it in CI and include the standalone output as an artifact (like the daemon tar.gz).
   - Recommendation: Pre-build in the Packer build process or as a separate build step. Add a `shrine/` directory to the repo. During `packer build`, run `cd shrine && npm run build` on the build host, then copy `.next/standalone` + `.next/static` + `public` to the image. Alternatively, follow the daemon pattern: build locally, create a tar.gz, and have Packer copy the artifact.

4. **Settings Page Scope**
   - What we know: User wants settings accessible via gear icon AND through conversation. The agent can modify settings too.
   - What's unclear: What settings to include in v1. Theme toggle is clear. LLM model selection? Agent name change? Export data?
   - Recommendation: Keep v1 settings minimal: theme toggle (dark/light), about section showing agent name and status. Everything else through conversation. The settings page exists as a shell for Phase 8 expansion.

## Sources

### Primary (HIGH confidence)
- OpenClaw configuration-reference.md (docs.openclaw.ai/gateway/configuration-reference.md) - Complete openclaw.json schema: gateway, agents, memory, sessions, channels, tools
- OpenClaw memory.md (docs.openclaw.ai/concepts/memory.md) - MEMORY.md format, daily logs, vector search config, hybrid search, temporal decay, compaction flush, SQLite storage
- OpenClaw streaming.md (docs.openclaw.ai/concepts/streaming.md) - Block streaming pipeline, chunking config, text_end vs message_end
- OpenClaw SOUL.md template (docs.openclaw.ai/reference/templates/SOUL.md) - Persona format, writing guidelines, self-modification pattern
- OpenClaw webchat.md (docs.openclaw.ai/web/webchat.md) - WebChat channel operations: chat.history, chat.send, chat.inject
- OpenClaw gateway/protocol.md (docs.openclaw.ai/gateway/protocol.md) - WebSocket frame format: req/res/event types, connect handshake
- DeepWiki OpenClaw architecture (deepwiki.com/openclaw/openclaw/15.1-architecture-deep-dive) - RPC methods (sessions.list, sessions.history, sessions.send, agent.request, config.apply), streaming events (text_chunk, tool_start, tool_result, message_end), session key format
- Existing codebase: packer/ directory - Golden snapshot includes shikigami-webapp.service (port 3000), Caddyfile (reverse proxy to 3000), systemd services
- Existing codebase: tools/phone-home-daemon/ - Configure command handler, daemon commands for VPS management
- Existing codebase: services/web/ - Central platform web app pattern (React 19, Next.js 15, CSS variables, Clerk auth)
- Next.js standalone output docs (nextjs.org/docs/app/guides/self-hosting) - output: 'standalone' mode for self-hosted deployment
- react-markdown (github.com/remarkjs/react-markdown) - v10 API, custom components, rehype plugin integration
- next-themes (github.com/pacocoursey/next-themes) - Dark mode with App Router, no-flash, data-theme attribute

### Secondary (MEDIUM confidence)
- OpenClaw Studio (github.com/grp06/openclaw-studio) - Reference implementation of a custom web client: WebSocket proxy pattern, streaming event handling
- rehype-highlight (npmjs.com/package/rehype-highlight) - v7 with highlight.js integration for code blocks
- Tailwind v4 dark mode (sujalvanjare.com/blog/dark-mode-nextjs15-tailwind-v4) - CSS variable + data-theme pattern (used as reference even though we don't use Tailwind)

### Tertiary (LOW confidence)
- OpenClaw chat.send exact payload format - Not found in public docs; documented as TypeBox schema in source code. Implementation must discover exact params during integration. The DeepWiki confirms the method exists but doesn't show full payload schema.
- `agent.request` subscription mechanics - DeepWiki confirms it returns streaming events, but the exact subscription/unsubscription protocol is undocumented in public sources. Must validate during implementation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Next.js standalone, react-markdown, rehype-highlight, next-themes are all well-established, documented, and compatible with the project's existing patterns
- Architecture: HIGH - OpenClaw gateway WebSocket protocol is documented with req/res/event framing, RPC method names confirmed, streaming events confirmed. The dual-app architecture (central platform vs VPS Shrine) is clearly established in existing codebase
- OpenClaw memory/persona: HIGH - Comprehensive config-reference.md documents every field; MEMORY.md, daily logs, vector search, SOUL.md are well-documented
- OpenClaw chat RPC exact payloads: MEDIUM - Method names confirmed (agent.request, sessions.send, sessions.history) but exact param schemas not in public docs; must discover during implementation
- Pitfalls: HIGH - WebSocket lifecycle, streaming markdown jitter, auth token exposure are well-known patterns with documented solutions

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (30 days - stable technologies, OpenClaw protocol may evolve)
