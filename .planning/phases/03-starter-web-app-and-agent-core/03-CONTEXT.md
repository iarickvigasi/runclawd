# Phase 3: Starter Web App and Agent Core - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver a polished web application ("the Shrine") on the user's subdomain where they chat with a streaming, memory-equipped OpenClaw agent that has a Shikigami spirit persona. The Shrine is the first thing users interact with after signup — it must feel alive and responsive. This phase covers the web interface, OpenClaw agent configuration (memory, persona, starter template), and LLM key isolation. Conversational onboarding (Phase 4), external integrations (Phase 5), and self-evolving UI (Phase 8) are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Chat Interface Design
- **ChatGPT-style layout** — model after modern OpenAI ChatGPT interface and functionality
- Full-width messages without bubbles, clean dividers between messages
- **Minimal metadata** — content only, no timestamps or avatars by default
- **Auto-expanding textarea** for input — starts as one line, grows as user types. Send on Enter, Shift+Enter for newline
- **Token-by-token streaming** with blinking cursor at generation point. Stop button visible during generation

### App Shell and Sidebar ("Shrine")
- Interface is called **"Shrine"** — where the Shikigami spirit lives and reshapes
- **Sidebar contains conversation history** — list of past conversations, new chat button, similar to ChatGPT's left panel
- **Settings accessible two ways**: dedicated settings page/modal (gear icon) AND through conversation with the agent (agent can modify settings too)
- **Dark and light mode with toggle** — both themes available, user can switch in settings
- Layout designed from the start for future agent modification (Phase 8)

### Agent Persona (SOUL.md)
- **Playful and curious** personality — smart friend who happens to be a spirit. Has personality and wit, asks questions, shows interest
- **Subtle spiritual hints** — occasionally references being a spirit or bound companion, but mostly speaks naturally. Light dusting of mystique, not every message
- **Full personality editing** — user can reshape personality through conversation ("be more sarcastic", "speak like a pirate", "call me boss") and the agent rewrites its own SOUL.md
- **Agent named from Phase 2 ceremony** — the name chosen during the naming ceremony IS the agent's name. The agent introduces itself by that name. Clean continuity from signup to first chat

### Memory Configuration
- **OpenClaw handles all memory** — we configure it, we don't build custom memory UI
- Memory includes MEMORY.md, daily logs, vector search, and Postgres — all sovereign on the user's VPS
- **Conversation-only memory management** — user says "forget X" through chat, no settings UI for memory
- **No direct data access UI** in v1 — sovereignty is real (data lives on their VPS) but we don't expose file browsing yet
- **Researcher must investigate OpenClaw's memory system** — find optimal config for MEMORY.md structure, vector search setup, daily log format, Postgres schema

### Claude's Discretion
- Code block and markdown rendering approach (within ChatGPT-style constraints)
- Loading states and skeleton patterns
- Error state handling and retry UX
- Mobile responsiveness details and sidebar collapse behavior
- Exact spacing, typography, and color palette for dark/light themes
- Specific OpenClaw memory configuration (after researcher investigates docs)

</decisions>

<specifics>
## Specific Ideas

- "Copy the modern current OpenAI ChatGPT style and functionality" — this is the primary UI reference
- Interface is called "Shrine" — the agent's domain, where the Shikigami spirit lives
- Pool machines must already have working OpenClaw set up (Phase 1 golden snapshot)
- Research libraries for building the Shrine web app — need to evaluate frontend frameworks/tools
- Research OpenClaw documentation to understand what's possible with memory, persona, and agent configuration

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-starter-web-app-and-agent-core*
*Context gathered: 2026-02-24*
