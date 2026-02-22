# Roadmap: Shikigami

## Overview

Shikigami delivers a personal AI operating system where users talk to an agent and it configures itself into their personalized operations layer. The roadmap follows a strict dependency chain: infrastructure and security foundations first (VPS provisioning, credential vault, OpenClaw abstraction), then user-facing layers (auth, chat, memory), then the trust model (approval system), then real-world service connections (OAuth integrations), then the core differentiator (conversational self-configuration that orchestrates all preceding capabilities), and finally multi-channel delivery (Telegram). Each phase delivers a complete, verifiable capability that the next phase builds on.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Platform Foundation** - VPS provisioning, credential vault, OpenClaw abstraction layer, and health monitoring (completed 2026-02-20)
- [x] **Phase 2: Authentication** - User signup, email verification, login, and persistent sessions (completed 2026-02-22)
- [ ] **Phase 3: Chat Interface** - Streaming web chat with markdown rendering, conversation history, and WebSocket proxy
- [ ] **Phase 4: Agent Memory** - Cross-session persistence of user preferences, tool configs, and conversation references
- [ ] **Phase 5: Approval System** - Risk-tiered action approval with approve/deny through chat interface
- [ ] **Phase 6: Service Integration** - OAuth-managed connections to external services via Composio
- [ ] **Phase 7: Conversational Self-Configuration** - Agent discovers needs and configures itself entirely through conversation
- [ ] **Phase 8: Messaging Channels** - Telegram delivery with behavior consistency across web chat and messaging

## Phase Details

### Phase 1: Platform Foundation
**Goal**: A new user signup triggers automatic provisioning of a secured, monitored Hetzner VPS running OpenClaw behind an abstraction layer with encrypted credential storage
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, INFRA-04
**Success Criteria** (what must be TRUE):
  1. A new user record triggers provisioning of a Hetzner VPS with OpenClaw installed and running
  2. All tokens, API keys, and credentials are stored encrypted in a credential vault -- never plaintext on disk
  3. All OpenClaw API interactions go through an abstraction layer with version pinning -- no direct OpenClaw API calls from platform code
  4. Platform can query VPS health status and OpenClaw Gateway status for any user and surface whether the agent is reachable
**Plans**: 4 plans

Plans:
- [x] 01-01-PLAN.md -- Monorepo scaffold with Bun workspaces, shared/types (Result pattern), and shared/config (typed env reader)
- [ ] 01-02-PLAN.md -- Provisioner tool with multi-provider abstraction (Hetzner + DigitalOcean), server lifecycle management
- [ ] 01-03-PLAN.md -- Vault tool with AES-256-GCM encryption, Drizzle-managed credential storage in PostgreSQL
- [ ] 01-04-PLAN.md -- Agent-client tool with OpenClaw Gateway abstraction, version pinning, and two-layer health monitoring

### Phase 2: Authentication
**Goal**: Users can create accounts and securely access their agent from the browser
**Depends on**: Phase 1
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04
**Success Criteria** (what must be TRUE):
  1. User can sign up with email and password from the web interface
  2. User receives a verification email after signup and must verify before full access
  3. User can log in and is routed to their agent's chat interface
  4. User session survives browser refresh and tab close/reopen without requiring re-login
**Plans**: 3 plans

Plans:
- [x] 02-01-PLAN.md -- @shikigami/auth shared package with Clerk abstraction layer
- [x] 02-02-PLAN.md -- Fastify API service with users table, Clerk webhook sync, and JWT validation
- [x] 02-03-PLAN.md -- Next.js web app with Clerk auth flow, route protection, and stub dashboard

### Phase 3: Chat Interface
**Goal**: Users can have real-time conversations with their agent through a polished browser-based chat
**Depends on**: Phase 2
**Requirements**: CHAT-01, CHAT-02, CHAT-03, CHAT-04
**Success Criteria** (what must be TRUE):
  1. User can send messages and receive streaming responses from their agent in real time
  2. Agent responses correctly render markdown, code blocks, and rich formatting
  3. User can scroll back through conversation history from previous sessions
  4. Chat traffic routes through WebSocket from the browser via platform proxy to the user's VPS Gateway -- no direct VPS exposure
**Plans**: TBD

Plans:
- [ ] 03-01: TBD
- [ ] 03-02: TBD
- [ ] 03-03: TBD

### Phase 4: Agent Memory
**Goal**: The agent remembers everything relevant about the user across sessions -- preferences, tool configurations, and past conversations
**Depends on**: Phase 3
**Requirements**: MEM-01, MEM-02, MEM-03
**Success Criteria** (what must be TRUE):
  1. User can close the browser, return hours later, and the agent remembers their name, preferences, and prior context without being re-told
  2. Agent retains knowledge of which tools are connected and their configurations across Gateway restarts
  3. User can ask the agent about something discussed in a previous conversation and get a relevant, context-aware response
**Plans**: TBD

Plans:
- [ ] 04-01: TBD
- [ ] 04-02: TBD

### Phase 5: Approval System
**Goal**: The agent requests explicit user approval before taking high-stakes actions while executing low-risk operations autonomously
**Depends on**: Phase 4
**Requirements**: APPR-01, APPR-02, APPR-03, APPR-04
**Success Criteria** (what must be TRUE):
  1. When the agent would send an external message (email, chat), it presents a draft and waits for user approval before sending
  2. When the agent would delete or modify important data, it describes the action and waits for explicit user consent
  3. User can approve or deny any pending action directly from the chat interface with a single interaction
  4. Low-risk operations (reading data, searching, answering questions) execute immediately without approval prompts
**Plans**: TBD

Plans:
- [ ] 05-01: TBD
- [ ] 05-02: TBD
- [ ] 05-03: TBD

### Phase 6: Service Integration
**Goal**: Users can connect their external services (email, calendar, etc.) through managed OAuth and the agent can access them
**Depends on**: Phase 5
**Requirements**: INTG-01, INTG-02
**Success Criteria** (what must be TRUE):
  1. User can initiate an OAuth flow from the chat interface and connect a service (e.g., Google, GitHub) with credentials managed by Composio
  2. Agent can read from and write to connected services through Composio APIs -- e.g., list calendar events, draft an email
**Plans**: TBD

Plans:
- [ ] 06-01: TBD
- [ ] 06-02: TBD

### Phase 7: Conversational Self-Configuration
**Goal**: The agent conducts an onboarding conversation to discover user needs and configures itself -- personality, tools, skills -- entirely through dialogue with no config files
**Depends on**: Phase 6
**Requirements**: CONF-01, CONF-02, CONF-03, CONF-04, CONF-05
**Success Criteria** (what must be TRUE):
  1. A new user's agent initiates a structured onboarding conversation that discovers their workflows, tools, and preferences
  2. Agent writes its own personality file (SOUL.md) based on the conversation -- user can observe the personality shift in subsequent interactions
  3. Agent discovers which services the user needs and walks them through connecting each one via OAuth
  4. Agent installs relevant skills from the curated catalog based on discovered workflows without the user specifying skill names
  5. User never opens a config file, YAML, or settings page -- every configuration happens through the chat conversation
**Plans**: TBD

Plans:
- [ ] 07-01: TBD
- [ ] 07-02: TBD
- [ ] 07-03: TBD

### Phase 8: Messaging Channels
**Goal**: Users can interact with their agent through Telegram with the same capabilities and behavior as the web chat
**Depends on**: Phase 7
**Requirements**: INTG-03, INTG-04
**Success Criteria** (what must be TRUE):
  1. User can connect their Telegram account and send/receive messages with their agent through the Telegram app
  2. Agent responses, approval requests, and formatting are consistent whether the user is chatting via web or Telegram
**Plans**: TBD

Plans:
- [ ] 08-01: TBD
- [ ] 08-02: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Platform Foundation | 1/4 | Complete    | 2026-02-20 |
| 2. Authentication | 3/3 | Complete | 2026-02-22 |
| 3. Chat Interface | 0/3 | Not started | - |
| 4. Agent Memory | 0/2 | Not started | - |
| 5. Approval System | 0/3 | Not started | - |
| 6. Service Integration | 0/2 | Not started | - |
| 7. Conversational Self-Configuration | 0/3 | Not started | - |
| 8. Messaging Channels | 0/2 | Not started | - |
