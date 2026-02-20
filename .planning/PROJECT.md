# Shikigami

## What This Is

Shikigami is a personal AI operating system built on top of OpenClaw. Each user gets a provisioned virtual machine with a full OS, and through conversation, an AI agent self-configures with the user's tools, integrations, personality, and workflows. The setup experience itself is the core product — users talk to their agent, and it becomes their personalized operations layer across all their digital tools and communications.

## Core Value

The agent configures itself through conversation — user talks, agent sets itself up with the right tools, integrations, and behaviors, and becomes their personal operating system.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] OpenClaw integration as the agent foundation
- [ ] Browser-based chat interface for initial agent setup and configuration
- [ ] Conversational self-configuration (agent discovers user needs through dialogue)
- [ ] VM provisioning per user/agent (full OS with docker, UI tools, etc.)
- [ ] Tool and service connection framework (APIs, messaging, email, CRM, etc.)
- [ ] Agent personality and behavior customization through conversation
- [ ] Multi-interface delivery (messaging apps, custom dashboard, browser)
- [ ] Approval-based action pattern (agent stages actions, user approves)
- [ ] Node interface for agent-to-user-machine control
- [ ] Sub-agent spawning for specialized tasks

### Out of Scope

- Full comms OS (15+ specialized agents) — build platform first, agents come later
- Health/wellness coaching agents — future milestone after core platform
- Mobile native app — web-first approach
- Self-hosted/on-premise deployment — cloud-provisioned VMs for v1

## Context

**Origin:** Evolved from RunClaw, which was a hosting platform for OpenClaw. Shikigami is the product vision built on that infrastructure foundation.

**OpenClaw Foundation:** OpenClaw is an open-source autonomous AI agent framework (180K+ GitHub stars, recently backed by OpenAI). It provides agent execution, messaging platform integration, and subagent capabilities. Current team knowledge of OpenClaw internals is surface-level — deep research into the framework's architecture, agent system, and extension points is a prerequisite before building.

**Target Users:**
- **Overloaded Operators** — Solopreneurs/freelancers drowning in communications and context-switching across tools. Highest pain: being the manual router between fragmented channels.
- **Technical Power Users** — Developers who want AI handling mechanical overhead while they focus on architecture and decisions.
- **Systems Thinkers** — People who see their life/work as interconnected workflows that should be optimized holistically.

**Key User Insight:** The dominant job-to-be-done is "help me stop losing things in the cracks between my tools." Every agent concept maps to the same pattern: detect intent → gather context → draft action → present for approval. The word "approve" is the drumbeat — trust and control are non-negotiable.

**UX Flow:**
1. User lands on browser chat → talks to their agent
2. Agent discovers needs, preferences, integrations through conversation
3. Agent self-configures: personality, skills, tool connections, credentials, sub-agents
4. User operates through their preferred interface (messaging, dashboard, chat)
5. Agent stages actions for approval — never auto-acts on high-stakes decisions

## Constraints

- **Tech Stack**: Built on OpenClaw — must work within its agent model and extension system
- **Infrastructure**: Each user needs a provisioned VM — cost and provisioning speed are constraints
- **Trust Model**: Approval-based pattern is mandatory — agent must never auto-send messages or auto-execute high-stakes actions without user consent
- **OpenClaw Knowledge**: Deep research required before architecture decisions — framework internals not yet understood

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Build on OpenClaw (not from scratch) | Active OSS community, agent primitives exist, messaging integration built-in | — Pending (needs research validation) |
| VM-per-user architecture | Full OS gives agent maximum capability (docker, tools, UI) | — Pending |
| Conversation-as-configuration UX | Setup experience IS the product — differentiator vs config-file agents | — Pending |
| Approval-based action pattern | User research shows trust/control is non-negotiable for target users | — Pending |
| Web chat as entry point, multi-interface after | Lowest friction for onboarding, messenger integration follows | — Pending |

---
*Last updated: 2026-02-20 after initialization*
