---
phase: 03-starter-web-app-and-agent-core
verified: 2026-02-24T10:30:00Z
status: passed
score: 16/16 must-haves verified
re_verification: false
human_verification:
  - test: "Run `cd shrine && bun run dev`, open http://localhost:3000"
    expected: "Sidebar with 'New Chat' button, header with theme toggle and gear icon, dark mode default, ChatPanel with input area at bottom. Sidebar collapse animation on hamburger click. Mobile: sidebar becomes overlay drawer."
    why_human: "Visual layout, animation timing, responsive behavior, and dark/light no-flash behavior require a live browser."
  - test: "In dev mode, attempt to type in the chat input"
    expected: "Textarea expands as text grows, stops at ~8 lines. Enter sends, Shift+Enter adds newline. Send button shows as arrow-up, disabled when input is empty."
    why_human: "Auto-expand behavior, keyboard event handling UX, and button state transitions require interactive browser testing."
  - test: "Navigate to http://localhost:3000/settings"
    expected: "Settings panel renders with theme preference (light/dark/system) options and About section. Back link returns to chat."
    why_human: "Settings page UI and navigation require visual verification."
  - test: "Connect to a live VPS with OpenClaw configured; send a message in the Shrine"
    expected: "Streaming response appears with blinking cursor. Markdown renders (bold, inline code, code blocks with syntax highlighting, GFM tables). Stop button appears during generation. Code blocks have copy button that shows 'Copied!' feedback."
    why_human: "End-to-end WebSocket streaming requires a live OpenClaw gateway instance."
---

# Phase 3: Starter Web App and Agent Core Verification Report

**Phase Goal:** Users land on their subdomain and can immediately chat with a responsive, memory-equipped agent through a polished web interface
**Verified:** 2026-02-24T10:30:00Z
**Status:** PASSED
**Re-verification:** No -- initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can type a message and receive a streaming response from the agent via WebSocket | VERIFIED | `use-chat.ts`: `sendMessage` calls `client.request('agent.request', { text })`, subscribes `text_chunk`/`message_end` events; `chat-panel.tsx` wires `sendMessage` to `ChatInput.onSend` |
| 2 | Agent responses render markdown with syntax-highlighted code blocks, GFM tables, and lists | VERIFIED | `message.tsx`: `ReactMarkdown` with `remarkGfm` and `rehypeHighlight`; custom `CodeBlock` component; `globals.css` has table/list/heading styles; `hljs` override themes for light and dark |
| 3 | Streaming responses show a blinking cursor during generation with a stop button visible | VERIFIED | `streaming-cursor.tsx` uses `.streaming-cursor` CSS class with 0.7s blink animation; `chat-input.tsx` renders `<StopIcon>` button when `isStreaming=true` |
| 4 | Send on Enter, Shift+Enter for newline, auto-expanding textarea | VERIFIED | `chat-input.tsx` line 123: `if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }`; `use-auto-resize` hook adjusts height up to 200px max |
| 5 | Conversation history sidebar lists past sessions from OpenClaw | VERIFIED | `use-chat.ts`: `loadConversations` calls `gateway.request('sessions.list')`; `chat-panel.tsx` calls `loadConversations()` on `connectionStatus === 'connected'`; `sidebar.tsx` renders from zustand `conversations[]` |
| 6 | Messages display as full-width without bubbles, ChatGPT-style | VERIFIED | `message.tsx`: no bubble styling; `max-width: 768px` centered content; `color-bg-secondary` background for assistant; clean border-bottom divider |
| 7 | App shell renders with collapsible sidebar, header, and main content area | VERIFIED | `app-shell.tsx`: `Sidebar` + `Header` + `{children}` layout; `sidebarOpen` from zustand; mobile overlay drawer via `sidebar-overlay` CSS |
| 8 | Dark and light theme toggle works with no flash on page load | VERIFIED | `layout.tsx`: `ThemeProvider attribute="data-theme" defaultTheme="dark" disableTransitionOnChange`; `theme-toggle.tsx`: mounted state guards hydration; `globals.css`: `[data-theme='dark']` variables |
| 9 | OpenClaw configuration template includes memory search, persona, and session management | VERIFIED | `openclaw-config.ts`: `memorySearch` with hybrid vector 0.7/text 0.3, temporal decay, compaction; `per-sender` sessions with 120min idle reset |
| 10 | SOUL.md template includes playful/curious personality with subtle spiritual hints and self-modification instructions | VERIFIED | `soul-template.ts`: "Shikigami spirit -- a bound companion summoned into existence"; "you hint at your nature"; "update SOUL.md directly" |
| 11 | LLM API keys are isolated in /etc/shikigami/openclaw.env -- never in SOUL.md, workspace files, or agent context | VERIFIED | `commands.ts`: keys written to `/etc/shikigami/openclaw.env` with mode `0o600` and `chmodSync`; zero API key references in `soul-template.ts` or `openclaw-config.ts` |
| 12 | Daemon configure command writes openclaw.json, SOUL.md, and openclaw.env to correct VPS paths and restarts OpenClaw | VERIFIED | `commands.ts`: writes to `/home/shikigami/.openclaw/openclaw.json`, `/home/shikigami/workspace/SOUL.md`, `/etc/shikigami/openclaw.env`; `execSync('systemctl restart openclaw')` on any change |
| 13 | Onboarding orchestrator sends OpenClaw config, SOUL.md, and LLM keys in the configure command payload | VERIFIED | `onboarding-orchestrator.ts` lines 244-253: `openclawConfig: generateOpenclawConfig(...)`, `soulMd: generateSoulMd(...)`, `llmKeys: { ANTHROPIC_API_KEY, OPENAI_API_KEY }` |
| 14 | Shrine standalone build is bundled into the golden snapshot at /home/shikigami/webapp/ | VERIFIED | `shrine-standalone.tar.gz` and `shrine-static.tar.gz` exist; `packer/scripts/webapp.sh` extracts tarballs to `/home/shikigami/webapp/`; `hetzner.pkr.hcl` includes file + shell provisioners |
| 15 | shikigami-webapp systemd service starts the Shrine on port 3000 with NODE_ENV=production | VERIFIED | `shikigami-webapp.service`: `ExecStart=/usr/bin/node /home/shikigami/webapp/server.js`; `Environment=PORT=3000`; `Environment=NODE_ENV=production` |
| 16 | Caddy proxies HTTPS to localhost:3000 -- Shrine is accessible at user's subdomain | VERIFIED | Pre-existing `Caddyfile` proxies to port 3000 (established Phase 1); `After=openclaw.service` ensures OpenClaw ready before Shrine; `EnvironmentFile=/etc/shikigami/openclaw.env` injects `GATEWAY_TOKEN` |

**Score:** 16/16 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `shrine/package.json` | Next.js standalone project with all dependencies | VERIFIED | Contains `next`, `react-markdown`, `zustand`, `next-themes`, `ws` dependencies |
| `shrine/src/app/layout.tsx` | Root layout with ThemeProvider | VERIFIED | `ThemeProvider attribute="data-theme" defaultTheme="dark"` wrapping children |
| `shrine/src/app/globals.css` | CSS variables for light and dark themes | VERIFIED | `:root` light theme + `[data-theme='dark']` dark theme; 14 color tokens + layout vars |
| `shrine/src/components/layout/app-shell.tsx` | Main layout with sidebar + content area | VERIFIED | `sidebarOpen` from `useChatStore`; renders `<Sidebar>`, `<Header>`, `{children}` |
| `shrine/src/lib/store.ts` | Zustand store for UI state | VERIFIED | `useChatStore` with `messages`, `streamingText`, `isStreaming`, `conversations`, `sidebarOpen`, `connectionStatus`, all actions |
| `shrine/src/lib/gateway-client.ts` | OpenClaw gateway WebSocket client with JSON-RPC protocol | VERIFIED | `GatewayClient` class: `connect`, `request`, `on/off`, `disconnect`, exponential backoff, visibilitychange handler |
| `shrine/src/hooks/use-chat.ts` | Chat hook managing message send, streaming events, and stop | VERIFIED | `useShrineChat`: `sendMessage`, `stopGeneration`, `loadConversations`, `loadHistory`, `switchConversation`, `newConversation` |
| `shrine/src/components/chat/message.tsx` | Message component with ReactMarkdown rendering | VERIFIED | `ReactMarkdown` with `remarkGfm` + `rehypeHighlight`; `CodeBlock` for blocks; `StreamingCursor` appended when `isStreaming` |
| `shrine/src/components/chat/chat-input.tsx` | Auto-expanding textarea with Enter to send and stop button | VERIFIED | `onKeyDown` Enter handling; `StopIcon` when `isStreaming`; `useAutoResize` hook; `disabled` when disconnected |
| `shrine/src/components/chat/code-block.tsx` | Code block with syntax highlighting and copy button | VERIFIED | `CodeBlock`: language header, `navigator.clipboard.writeText`, "Copied!" feedback with `CheckIcon` |
| `shrine/server.ts` | Server-side WebSocket proxy to OpenClaw gateway (auth token stays server-side) | VERIFIED | Intercepts `/api/ws` upgrade; proxies to `ws://127.0.0.1:18789`; injects `GATEWAY_TOKEN` on `connect.hello`; browser never sees token |
| `shrine/src/app/api/ws/route.ts` | WebSocket route placeholder | VERIFIED | Returns HTTP 426 for non-WebSocket requests; documents the proxy pattern |
| `services/api/src/services/openclaw-config.ts` | OpenClaw configuration template generator | VERIFIED | `generateOpenclawConfig`: `memorySearch`, compaction, sessions, tools, logging |
| `services/api/src/services/soul-template.ts` | SOUL.md template generator with agent name interpolation | VERIFIED | `generateSoulMd`: "Shikigami spirit", name interpolation, self-modification instructions; zero secrets |
| `tools/phone-home-daemon/src/commands.ts` | Extended configure command handler writing openclaw.json, SOUL.md, and env files | VERIFIED | `handleConfigure`: writes all three files, restarts OpenClaw via `execSync('systemctl restart openclaw')` |
| `shared/types/src/daemon-protocol.ts` | Updated ConfigureCommand type with openclawConfig, soulMd, llmKeys fields | VERIFIED | `ConfigurePayload` interface + `configurePayloadSchema` Zod schema with all three optional fields |
| `packer/scripts/webapp.sh` | Shell script to build and install the Shrine during Packer image creation | VERIFIED | Extracts `shrine-standalone.tar.gz` and `shrine-static.tar.gz` to `/home/shikigami/webapp/` |
| `packer/files/shikigami-webapp.service` | Updated systemd service with GATEWAY_TOKEN env var and EnvironmentFile | VERIFIED | `EnvironmentFile=/etc/shikigami/openclaw.env`; `After=openclaw.service`; `PORT=3000`; `NODE_ENV=production` |
| `packer/hetzner.pkr.hcl` | Updated Packer template including Shrine build provisioner | VERIFIED | File provisioners for both tarballs; shell provisioner for `webapp.sh` |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `shrine/src/app/layout.tsx` | `shrine/src/app/globals.css` | CSS import and ThemeProvider data-theme attribute | WIRED | `attribute="data-theme"` matches `[data-theme='dark']` selector in globals.css; CSS imported at line 3 |
| `shrine/src/components/layout/app-shell.tsx` | `shrine/src/lib/store.ts` | Zustand store for sidebarOpen state | WIRED | `useChatStore((state) => state.sidebarOpen)` at line 45; `toggleSidebar` wired to overlay click and escape key |
| `shrine/src/hooks/use-chat.ts` | `shrine/src/lib/gateway-client.ts` | GatewayClient.request('agent.request') for sending messages | WIRED | `client.request('agent.request', { text })` at line 94; `client.on('text_chunk', ...)` for streaming |
| `shrine/src/components/chat/message.tsx` | `react-markdown` | ReactMarkdown with rehype-highlight for rendering | WIRED | `ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}` at lines 57-59 |
| `shrine/server.ts` | `localhost:18789` | WebSocket proxy keeping gateway token server-side | WIRED | `const gatewayUrl = process.env.GATEWAY_URL ?? 'ws://127.0.0.1:18789'`; `GATEWAY_TOKEN` injected in `connect.hello` |
| `shrine/src/components/chat/chat-panel.tsx` | `shrine/src/lib/store.ts` | Zustand store for messages and streaming state | WIRED | `useChatStore` for `connectionStatus`, `isStreaming`, `error`; `useShrineChat(getClient)` for chat operations |
| `services/api/src/services/onboarding-orchestrator.ts` | `tools/phone-home-daemon/src/commands.ts` | WebSocket configure command with openclawConfig, soulMd, llmKeys payload | WIRED | Orchestrator sends `{ type: 'configure', config: { openclawConfig, soulMd, llmKeys } }`; daemon `handleConfigure` processes all three fields |
| `tools/phone-home-daemon/src/commands.ts` | `/etc/shikigami/openclaw.env` | writeFileSync for LLM API keys (SECR-05 isolation) | WIRED | `writeFileSync(OPENCLAW_ENV_FILE, envContent, { mode: 0o600 })` + `chmodSync` at lines 85-86 |
| `packer/scripts/webapp.sh` | `shrine/` | Build Shrine tarballs and copy standalone output to /home/shikigami/webapp/ | WIRED | `tar xzf /tmp/shrine-standalone.tar.gz -C /home/shikigami/webapp`; tarballs confirmed present at `shrine/shrine-standalone.tar.gz` (contains `server.js`) |
| `packer/files/shikigami-webapp.service` | `/etc/shikigami/openclaw.env` | EnvironmentFile directive for GATEWAY_TOKEN | WIRED | `EnvironmentFile=/etc/shikigami/openclaw.env` at line 16 |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| CHAT-01 | 03-03 | User can send messages and receive streaming responses from their agent through a web chat interface on their subdomain | SATISFIED | `use-chat.ts` `sendMessage` + `agent.request`; `text_chunk` streaming; `chat-panel.tsx` fully wired |
| CHAT-02 | 03-03 | Chat interface renders markdown, code blocks, and rich formatting in agent responses | SATISFIED | `message.tsx` with `ReactMarkdown` + `remarkGfm` + `rehypeHighlight`; `code-block.tsx`; `globals.css` table/heading/list styles |
| CHAT-03 | 03-02 | OpenClaw configured with persistent memory (MEMORY.md + daily logs + vector search) and session history -- all sovereign on VPS | SATISFIED | `openclaw-config.ts`: `memorySearch.enabled=true`, hybrid search, vector store, cache; `per-sender` session scope |
| CHAT-04 | 03-02 | OpenClaw configured with Shikigami spirit persona via SOUL.md (user-reshapable through conversation) | SATISFIED | `soul-template.ts`: spirit persona with name interpolation and self-modification instructions; daemon writes to `/home/shikigami/workspace/SOUL.md` |
| CHAT-06 | 03-01, 03-04 | Starter web app template ships as a polished default (chat + sidebar + settings) designed for agent modification | SATISFIED | Complete app shell with sidebar, header, chat panel, settings page; pure CSS variables for Phase 8 modification; bundled into Packer golden snapshot |
| SECR-05 | 03-02 | LLM API keys are isolated -- never sent to LLM context, only used by the OpenClaw runtime | SATISFIED | Keys flow: API env vars -> orchestrator -> daemon configure -> `/etc/shikigami/openclaw.env` (mode 0600); zero key references in `soul-template.ts` or `openclaw-config.ts`; browser WebSocket proxy injects `GATEWAY_TOKEN` server-side |

All 6 requirement IDs from plan frontmatter accounted for. No orphaned requirements found for Phase 3.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `shrine/src/components/layout/theme-toggle.tsx` | 64 | `return <div style={styles.placeholder} />` | Info | Intentional SSR hydration guard for next-themes; component renders correctly after mount |
| `shrine/server.ts` | 132 | `console.log(...)` | Info | Development-only (`if (dev)` guard); correct -- no structured logger in standalone Next.js server |

No blockers. No stub implementations. No forbidden patterns.

---

### Sovereignty Check

- Zero `@shikigami/*` workspace imports in `shrine/src/`: CONFIRMED (grep returned no results)
- Zero Tailwind CSS usage in shrine: CONFIRMED (grep returned no results)
- All shrine styling uses CSS custom properties: CONFIRMED (14 variables in `:root` and `[data-theme='dark']`)

---

### Build Artifact Check

- `shrine/shrine-standalone.tar.gz`: EXISTS -- contains `server.js` (confirmed via `tar tzf`)
- `shrine/shrine-static.tar.gz`: EXISTS
- `shrine/.next/standalone/`: NOT PRESENT in working tree (correctly gitignored; tarballs are the deploy artifact)
- Git commits: All 8 task commits verified present (`4151621`, `045d150`, `04f9bed`, `1586b72`, `447f970`, `0c3e310`, `51f2b8f`, `1460caa`)

---

### Human Verification Required

#### 1. Visual App Shell Layout

**Test:** Run `cd shrine && bun run dev`, open http://localhost:3000
**Expected:** Sidebar on left with "New Chat" button and empty conversation list; header at top with hamburger, "Shrine" title, theme toggle (moon icon in dark mode), gear icon; chat input area at bottom with "Message your Shikigami..." placeholder. No flash on load (dark default).
**Why human:** Visual layout, responsive breakpoints at 768px, and the "no flash" behavior require a live browser.

#### 2. Sidebar Collapse Animation

**Test:** Click the hamburger button in the header
**Expected:** Sidebar slides out with CSS transition. On desktop: main content expands. On mobile viewport: sidebar becomes an overlay with dark backdrop; clicking backdrop closes it.
**Why human:** CSS transition animation and mobile overlay behavior require interactive browser testing.

#### 3. Theme Toggle

**Test:** Click the sun/moon icon in the header
**Expected:** Toggle switches between dark and light themes. `data-theme` attribute changes on `<html>`. No transition flash. System preference respected on first load.
**Why human:** Theme transition behavior and system preference detection require live browser.

#### 4. Chat Input Behavior

**Test:** Type in the chat input textarea; try Enter and Shift+Enter
**Expected:** Textarea grows with content (max ~8 lines / 200px). Enter submits. Shift+Enter adds newline. Button shows arrow-up icon when text present; disabled (opacity 0.4) when empty.
**Why human:** Auto-resize behavior and keyboard event handling UX require interactive testing.

#### 5. End-to-End Chat Flow

**Test:** With a VPS that has OpenClaw configured, open the Shrine at the user's subdomain and send a message
**Expected:** "Connecting to your Shikigami..." banner briefly appears. First message from the agent streams in with a blinking cursor. Markdown renders (bold, code, tables). Stop button appears during generation. Code blocks show language name and copy button.
**Why human:** Requires live OpenClaw gateway instance; streaming behavior and WebSocket proxy cannot be verified statically.

---

### Gaps Summary

None. All 16 observable truths verified. All 6 requirement IDs satisfied. All 19 artifacts exist, are substantive, and are wired. No blocking anti-patterns found. The phase goal -- "Users land on their subdomain and can immediately chat with a responsive, memory-equipped agent through a polished web interface" -- is architecturally complete. The implementation is production-ready pending human visual verification and live end-to-end testing with an OpenClaw instance.

---

_Verified: 2026-02-24T10:30:00Z_
_Verifier: Claude (gsd-verifier)_
