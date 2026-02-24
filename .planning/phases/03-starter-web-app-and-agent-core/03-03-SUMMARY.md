---
phase: 03-starter-web-app-and-agent-core
plan: 03
subsystem: ui
tags: [websocket, react-markdown, rehype-highlight, streaming, zustand, chat, gateway-proxy]

# Dependency graph
requires:
  - phase: 03-starter-web-app-and-agent-core
    provides: "Shrine Next.js scaffold with app shell, sidebar, zustand store, CSS variables"
provides:
  - "GatewayClient WebSocket class with JSON-RPC protocol and exponential backoff reconnection"
  - "Server-side WebSocket proxy (server.ts) forwarding browser -> OpenClaw on localhost:18789 with GATEWAY_TOKEN injection"
  - "ChatPanel with streaming message rendering, auto-expanding input, and stop generation"
  - "Markdown rendering with ReactMarkdown, remarkGfm, rehypeHighlight, and custom CodeBlock with copy button"
  - "useShrineChat hook managing sendMessage, streaming events, conversation switching, and history loading"
  - "useGateway hook managing single GatewayClient lifecycle with strict-mode protection"
affects: [03-04, 04-conversational-onboarding, 08-self-evolving-ui]

# Tech tracking
tech-stack:
  added: [ws@8]
  patterns: [websocket-proxy, json-rpc-streaming, react-memo-message, auto-scroll-detection, visibility-reconnect]

key-files:
  created:
    - shrine/src/lib/gateway-client.ts
    - shrine/src/lib/gateway-types.ts
    - shrine/src/hooks/use-chat.ts
    - shrine/src/hooks/use-gateway.ts
    - shrine/src/hooks/use-auto-resize.ts
    - shrine/src/components/chat/chat-panel.tsx
    - shrine/src/components/chat/message.tsx
    - shrine/src/components/chat/message-list.tsx
    - shrine/src/components/chat/chat-input.tsx
    - shrine/src/components/chat/streaming-cursor.tsx
    - shrine/src/components/chat/code-block.tsx
    - shrine/src/app/api/ws/route.ts
    - shrine/server.ts
  modified:
    - shrine/src/lib/store.ts
    - shrine/src/app/page.tsx
    - shrine/src/app/globals.css
    - shrine/src/components/layout/app-shell.tsx
    - shrine/src/components/sidebar/sidebar.tsx
    - shrine/src/components/sidebar/conversation-item.tsx
    - shrine/src/components/sidebar/new-chat-button.tsx
    - shrine/package.json

key-decisions:
  - "Custom server.ts for WebSocket proxy instead of Next.js API route (App Router does not support WebSocket natively)"
  - "GatewayClient reconnects on visibilitychange for tab-switch resilience"
  - "React.memo on Message component with custom comparator to prevent re-rendering completed messages during streaming"
  - "Event handler cleanup via refs to prevent stale closure issues with streaming subscriptions"
  - "Streaming text stored separately from messages array for single-concat append performance"

patterns-established:
  - "WebSocket proxy pattern: browser -> server.ts (:3000/api/ws) -> OpenClaw (:18789) with server-side auth injection"
  - "JSON-RPC request/response with pending map for promise-based async call resolution"
  - "Streaming event subscription: text_chunk -> appendStreamingText, message_end -> finalizeStreaming, error -> setError"
  - "Auto-scroll detection: track isAtBottom via scroll threshold, only auto-scroll when user is near bottom"
  - "Code block rendering: ReactMarkdown custom code component detects language-* class for block vs inline"

requirements-completed: [CHAT-01, CHAT-02]

# Metrics
duration: 7min
completed: 2026-02-24
---

# Phase 3 Plan 3: Chat Experience Summary

**Full chat UI with WebSocket gateway proxy, streaming markdown/code rendering via ReactMarkdown + rehypeHighlight, and ChatGPT-style interface with auto-expanding input and conversation sidebar**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-24T09:19:29Z
- **Completed:** 2026-02-24T09:26:25Z
- **Tasks:** 3
- **Files modified:** 20

## Accomplishments
- Complete WebSocket infrastructure: GatewayClient class with JSON-RPC protocol, exponential backoff reconnection, and browser visibility-change detection
- Custom server.ts WebSocket proxy keeping GATEWAY_TOKEN server-side (SECR-05 compliance) -- browser never sees the OpenClaw auth token
- Full chat UI: streaming messages with blinking cursor, markdown rendering with syntax-highlighted code blocks, auto-expanding textarea with Enter/Shift+Enter, stop button during generation
- ChatGPT-style layout: full-width messages without bubbles, centered content at 768px max-width, clean dividers, assistant messages on secondary background
- Code blocks with language header and clipboard copy button with "Copied!" feedback
- Conversation sidebar wired to zustand store with new chat and conversation switching
- Auto-scroll to bottom with manual scroll detection (does not force-scroll when user is reading history)

## Task Commits

Each task was committed atomically:

1. **Task 1: Gateway WebSocket client, server-side proxy, and chat hooks** - `447f970` (feat)
2. **Task 2: Core chat components -- message rendering, input, streaming cursor, and code blocks** - `0c3e310` (feat)
3. **Task 3: Wire chat into app shell, page, and sidebar** - `51f2b8f` (feat)

## Files Created/Modified
- `shrine/src/lib/gateway-client.ts` - GatewayClient class with connect, request, on/off, disconnect, exponential backoff
- `shrine/src/lib/gateway-types.ts` - GatewayFrame, StreamingEvent union, Message, Conversation, ConnectionStatus types
- `shrine/src/hooks/use-chat.ts` - useShrineChat hook: sendMessage, streaming events, stopGeneration, loadConversations, switchConversation
- `shrine/src/hooks/use-gateway.ts` - useGateway hook: single GatewayClient lifecycle, strict-mode protection, connection status
- `shrine/src/hooks/use-auto-resize.ts` - useAutoResize hook for textarea height adjustment (200px max)
- `shrine/src/components/chat/chat-panel.tsx` - Main chat orchestrator: MessageList + ChatInput, connection banner, error display
- `shrine/src/components/chat/message.tsx` - Message component: ReactMarkdown with remarkGfm + rehypeHighlight for assistant, plain text for user
- `shrine/src/components/chat/message-list.tsx` - Scrollable list with auto-scroll detection, empty state, streaming message rendering
- `shrine/src/components/chat/chat-input.tsx` - Auto-expanding textarea with Enter to send, stop button, disabled when disconnected
- `shrine/src/components/chat/streaming-cursor.tsx` - Blinking cursor (0.7s CSS animation)
- `shrine/src/components/chat/code-block.tsx` - Code block with language header, copy-to-clipboard, syntax highlighting
- `shrine/src/app/api/ws/route.ts` - Placeholder route returning 426 for non-WebSocket requests
- `shrine/server.ts` - Custom Node.js server proxying WebSocket to OpenClaw with GATEWAY_TOKEN injection
- `shrine/src/lib/store.ts` - Updated: connectionStatus, error, setMessages, setConnectionStatus, setError, clearError actions
- `shrine/src/app/page.tsx` - Updated: renders ChatPanel inside AppShell
- `shrine/src/app/globals.css` - Updated: message content styles (tables, lists, headings, blockquotes), chat input focus, code copy hover
- `shrine/src/components/layout/app-shell.tsx` - Updated: overflow hidden for chat scroll containment
- `shrine/src/components/sidebar/sidebar.tsx` - Updated: imports Conversation type from gateway-types
- `shrine/src/components/sidebar/conversation-item.tsx` - Updated: imports Conversation type from gateway-types
- `shrine/src/components/sidebar/new-chat-button.tsx` - Updated: cleaner store access pattern
- `shrine/package.json` - Updated: ws and @types/ws added as dependencies

## Decisions Made
- **Custom server.ts for WebSocket proxy:** Next.js App Router does not support WebSocket upgrade natively. Created a custom Node.js server that wraps Next.js's request handler and intercepts /api/ws upgrade requests using the ws library. This is the recommended pattern for Next.js standalone deployment with WebSocket.
- **GatewayClient reconnects on visibilitychange:** When the user switches tabs, the browser may throttle or close the WebSocket. On tab refocus, the client checks readyState and reconnects with reset backoff delay.
- **React.memo on Message component:** Prevents re-rendering completed messages during streaming. Custom comparator checks role, content, and isStreaming -- completed messages (content unchanged) skip re-render entirely.
- **Event handler cleanup via refs:** Streaming event handlers (text_chunk, message_end, error) are tracked in a ref and cleaned up between messages. Prevents stale closures and duplicate handler accumulation.
- **Separate streamingText from messages array:** During streaming, appendStreamingText does a single string concatenation. The full message is only added to the messages array on message_end via finalizeStreaming. This avoids re-rendering the entire message list on each token.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required. The WebSocket proxy reads GATEWAY_TOKEN from the environment, which is already written by the daemon's configure command (Plan 02).

## Next Phase Readiness
- Chat UI complete and ready for integration with live OpenClaw gateway
- Custom server.ts ready for standalone deployment (build with `bun run build`, run with `node server.js`)
- Plan 04 can configure OpenClaw settings page with agent name, theme, and about section
- Phase 8 can modify CSS variables and component structure for agent-driven UI evolution

## Self-Check: PASSED

- All 13 created files verified present on disk
- All 3 task commits verified in git log
- Build succeeds with standalone output
- Gateway token stays server-side (SECR-05)

---
*Phase: 03-starter-web-app-and-agent-core*
*Completed: 2026-02-24*
