# Requirements: Shikigami

**Defined:** 2026-02-20
**Core Value:** The agent configures itself through conversation -- user talks, agent sets itself up with the right tools, integrations, and behaviors, and becomes their personal operating system.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Authentication

- [x] **AUTH-01**: User can sign up with email and password
- [x] **AUTH-02**: User receives email verification after signup
- [x] **AUTH-03**: User can log in and access their agent from browser
- [x] **AUTH-04**: User session persists across browser refresh

### Infrastructure

- [x] **INFRA-01**: Platform auto-provisions a Hetzner VPS with OpenClaw for each new user
- [x] **INFRA-02**: User tokens and API keys stored in encrypted credential vault, never plaintext
- [x] **INFRA-03**: All OpenClaw interactions wrapped behind abstraction layer with version pinning
- [x] **INFRA-04**: Platform monitors VPS health and OpenClaw Gateway status per user

### Chat Interface

- [ ] **CHAT-01**: User can chat with their agent via streaming web interface
- [ ] **CHAT-02**: Agent responses render markdown, code blocks, and rich formatting
- [ ] **CHAT-03**: User can view conversation history across sessions
- [ ] **CHAT-04**: Chat connects via WebSocket through platform proxy to user's VPS Gateway

### Self-Configuration

- [ ] **CONF-01**: Agent conducts onboarding conversation to discover user needs and workflows
- [ ] **CONF-02**: Agent configures its own personality (SOUL.md) based on conversation
- [ ] **CONF-03**: Agent discovers and sets up tool integrations through conversation
- [ ] **CONF-04**: Agent installs relevant skills based on discovered workflows
- [ ] **CONF-05**: User never needs to edit config files -- all configuration through chat

### Integration

- [ ] **INTG-01**: User can connect services via OAuth flow managed by Composio
- [ ] **INTG-02**: Agent can access connected services (email, calendar, etc.) through Composio APIs
- [ ] **INTG-03**: User can connect and interact with agent via Telegram
- [ ] **INTG-04**: Agent behavior is consistent across web chat and Telegram

### Memory

- [ ] **MEM-01**: Agent remembers user preferences and context across sessions
- [ ] **MEM-02**: Agent remembers connected tools and their configurations
- [ ] **MEM-03**: Agent can reference past conversations

### Approval

- [ ] **APPR-01**: Agent requests user approval before sending external messages (email, chat messages)
- [ ] **APPR-02**: Agent requests user approval before deleting or modifying important data
- [ ] **APPR-03**: User can approve or deny pending actions through chat interface
- [ ] **APPR-04**: Low-risk actions (reading data, searching, answering) execute without approval

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Trust & Control

- **TRUST-01**: Progressive trust escalation -- agent earns autonomy over time based on approval history
- **TRUST-02**: Approval queue dashboard UI for reviewing and managing pending actions
- **TRUST-03**: Audit log of all agent actions with full context

### Dashboard

- **DASH-01**: Web dashboard showing agent status, connected tools, activity history
- **DASH-02**: Integration health monitoring and reconnection from dashboard
- **DASH-03**: Agent behavior settings adjustable from dashboard

### Intelligence

- **INTEL-01**: Agent proactively monitors connected tools and surfaces insights
- **INTEL-02**: Cross-tool workflow orchestration (detect intent in one tool, act across others)
- **INTEL-03**: Agent suggests workflow optimizations based on observed patterns

### Sub-Agents

- **SUB-01**: Primary agent spawns specialist sub-agents for specific domains
- **SUB-02**: Sub-agents configured through conversation with primary agent
- **SUB-03**: Sub-agents scoped to 3-5 specialists with limited permissions

### Channels

- **CHAN-01**: WhatsApp integration
- **CHAN-02**: Discord integration
- **CHAN-03**: Slack integration

### Scaling

- **SCALE-01**: VPS hibernation for idle users to optimize costs
- **SCALE-02**: Usage metering and per-user cost tracking
- **SCALE-03**: Billing integration with Stripe

### Device Control

- **DEV-01**: Agent can interact with user's local machine via OpenClaw node interface

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Custom hardware / native mobile app | Rabbit R1 and Humane AI Pin failed. Web-first, messaging delivery. Mobile later as PWA |
| Fully autonomous agent (no safety floor) | Trust is non-negotiable. Even with minimal v1 approvals, destructive actions always need consent |
| Visual workflow builder / agent IDE | Contradicts core premise -- configuration through conversation, not drag-and-drop |
| Model training / fine-tuning interface | Separate domain. Memory handles personalization. Behavior tuning through conversation |
| Enterprise multi-tenant / team features | Personal AI OS first. One user, one agent, one VPS. Teams come after personal experience validated |
| Blockchain / crypto / token integration | Regulatory complexity, speculative users. If needed, connect as any other API |
| Kubernetes orchestration | Massive overhead at MVP scale. Pulumi + cloud-init + systemd per VPS |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 2 | Complete |
| AUTH-02 | Phase 2 | Complete |
| AUTH-03 | Phase 2 | Complete |
| AUTH-04 | Phase 2 | Complete |
| INFRA-01 | Phase 1 | Complete |
| INFRA-02 | Phase 1 | Complete |
| INFRA-03 | Phase 1 | Complete |
| INFRA-04 | Phase 1 | Complete |
| CHAT-01 | Phase 3 | Pending |
| CHAT-02 | Phase 3 | Pending |
| CHAT-03 | Phase 3 | Pending |
| CHAT-04 | Phase 3 | Pending |
| CONF-01 | Phase 7 | Pending |
| CONF-02 | Phase 7 | Pending |
| CONF-03 | Phase 7 | Pending |
| CONF-04 | Phase 7 | Pending |
| CONF-05 | Phase 7 | Pending |
| INTG-01 | Phase 6 | Pending |
| INTG-02 | Phase 6 | Pending |
| INTG-03 | Phase 8 | Pending |
| INTG-04 | Phase 8 | Pending |
| MEM-01 | Phase 4 | Pending |
| MEM-02 | Phase 4 | Pending |
| MEM-03 | Phase 4 | Pending |
| APPR-01 | Phase 5 | Pending |
| APPR-02 | Phase 5 | Pending |
| APPR-03 | Phase 5 | Pending |
| APPR-04 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 28 total
- Mapped to phases: 28
- Unmapped: 0

---
*Requirements defined: 2026-02-20*
*Last updated: 2026-02-20 after roadmap creation*
