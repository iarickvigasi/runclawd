# Feature Landscape

**Domain:** Personal AI OS / Meta-Agent Platform
**Researched:** 2026-02-20
**Overall Confidence:** MEDIUM -- based on synthesis of multiple current sources (OpenClaw docs, competitor analysis, industry surveys), but this is a rapidly evolving domain where the line between table stakes and differentiator shifts quarterly.

---

## Table Stakes

Features users expect. Missing any of these and the product feels broken or incomplete compared to existing alternatives (OpenClaw standalone, Claude Code, Codex, custom agent setups).

### TS-1: Natural Language Chat Interface

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | Every AI agent product ships with chat as the primary interaction mode. Users who encounter Shikigami will assume they can talk to it immediately. OpenClaw, Claude Code, ChatGPT, Codex CLI -- all chat-first. |
| **Complexity** | Low-Medium |
| **What "Done" Looks Like** | Browser-based chat with streaming responses, markdown rendering, code blocks, conversation history. Not a CLI -- a real web interface. |
| **Notes** | OpenClaw already provides chat frontends for Discord, Slack, Telegram, web. The Shikigami differentiator is what happens THROUGH chat (self-configuration), not chat itself. |
| **Confidence** | HIGH -- universal across all competitors |

### TS-2: Persistent Memory and Context

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | Users assume the agent remembers them across sessions. OpenClaw stores context as local Markdown. Claude Code maintains project-level CLAUDE.md context. The OpenAI Agents SDK has RunContextWrapper for state persistence. "Forgetting" is the number one complaint about AI assistants. |
| **Complexity** | Medium |
| **What "Done" Looks Like** | Agent remembers user preferences, past conversations, tool configurations, and behavioral patterns across sessions. Three-tier architecture: working memory (current conversation), episodic memory (interaction history), and semantic memory (distilled knowledge about the user). |
| **Notes** | Daniel Miessler's Personal AI Infrastructure (PAI) project uses a three-tier memory system with "continuous learning signals." This is the proven architecture. Store as local files (Markdown/JSON) for transparency and portability, not just opaque vector stores. |
| **Confidence** | HIGH -- well-documented pattern, multiple implementations exist |

### TS-3: Tool and Service Integration Framework

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | OpenClaw has 50+ integrations out of the box. The entire value of a personal AI OS is bridging the user's existing tools. Without tool integration, you have a chatbot, not an OS. |
| **Complexity** | High |
| **What "Done" Looks Like** | A plugin/extension system that supports connecting to APIs (email, calendar, CRM, messaging, file storage, dev tools). Credential management with proper OAuth flows. MCP (Model Context Protocol) support for standardized tool access. |
| **Notes** | OpenClaw's plugin architecture has four slot types: channels, tools, providers, memory. This is the right abstraction. Credential management is a first-class concern -- Auth0 for AI Agents and Nango show the market expects secure, scoped token management, not raw API keys stored in plaintext. Agent-to-agent OAuth is emerging as a standard (Stytch, WorkOS). |
| **Confidence** | HIGH -- OpenClaw's existing plugin system validates the pattern |

### TS-4: Multi-Platform Messaging Delivery

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | OpenClaw already supports Telegram, Discord, Slack, Signal, iMessage, WhatsApp. Users expect to talk to their agent on the platform they already use, not be forced into a bespoke UI. |
| **Complexity** | Medium (per platform, but OpenClaw handles this) |
| **What "Done" Looks Like** | Agent is reachable on at least 3-4 major messaging platforms. Same agent, same memory, same personality regardless of channel. Context transfers seamlessly across channels. |
| **Notes** | This is a strength inherited from OpenClaw's architecture. The work here is ensuring Shikigami's layer (approval workflows, configuration state) works cleanly across all channels, not just the web chat. |
| **Confidence** | HIGH -- OpenClaw provides this natively |

### TS-5: Approval-Based Action Pattern (Human-in-the-Loop)

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | The PROJECT.md states this explicitly: "trust and control are non-negotiable." Codex implements three approval tiers (read-only, auto, full). LangGraph has human-in-the-loop as a core workflow primitive. Every serious agent platform includes approval gates. The Rabbit R1/Humane AI Pin failures partly stemmed from users not trusting the devices to act correctly. |
| **Complexity** | Medium |
| **What "Done" Looks Like** | Tiered approval system: (1) inform-only for low-stakes actions, (2) approve/reject for medium-stakes, (3) explicit multi-step confirmation for high-stakes (sending messages, financial actions, data deletion). Agent stages actions with clear summaries of what/why. Async approval supported (agent continues other work while waiting). |
| **Notes** | The Approval Gate pattern (stage action, hold for human signal) is the dominant design. Key best practice: reduce cognitive load on the reviewer by including a summary of what the agent did, why, and what needs approval. Log all approvals for audit trail. Permit.io and Auth0 show this is becoming a first-class identity/authorization concern, not just a UX pattern. |
| **Confidence** | HIGH -- industry consensus, multiple frameworks support this |

### TS-6: Agent Personality and Behavior Customization

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | OpenClaw supports agent personality configuration. Claude Code uses CLAUDE.md files. Personal AI Infrastructure uses "TELOS" (ten documentation files capturing identity, goals, beliefs). Users expect their personal AI to feel personal -- not generic. |
| **Complexity** | Low-Medium |
| **What "Done" Looks Like** | User-defined communication style, formality level, proactivity level, domain expertise areas. Stored as structured configuration that the agent references. Adjustable through conversation ("be more concise," "always explain your reasoning"). |
| **Notes** | The differentiator for Shikigami is that personality emerges through conversation rather than editing config files. But the underlying capability of customizable behavior is table stakes. |
| **Confidence** | HIGH -- standard feature across competitors |

### TS-7: Security and Permission Scoping

| Attribute | Detail |
|-----------|--------|
| **Why Expected** | With a full VM and tool access, security is existential. Codex sandboxes agent execution. OpenClaw recently got a dedicated security plugin (SecureClaw). Every VM-per-user architecture needs explicit permission boundaries. |
| **Complexity** | High |
| **What "Done" Looks Like** | Default-deny permission model. Agent cannot access tools/APIs without explicit user grant. Sandboxed execution environment. Credential isolation between users. Audit logging of all agent actions. Network access controls. |
| **Notes** | MicroVM isolation (Firecracker) is the gold standard for untrusted code execution -- boots in ~125ms with <5 MiB overhead. This aligns with Shikigami's VM-per-user architecture. The security model must be built into the foundation, not bolted on. |
| **Confidence** | HIGH -- non-negotiable for the architecture described |

---

## Differentiators

Features that set Shikigami apart. Not universally expected, but create the "aha" moment and competitive moat.

### D-1: Conversational Self-Configuration (The Core Differentiator)

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | Setup IS the product. Instead of editing YAML, JSON, or navigating settings panels, the user talks to the agent and it configures itself. No other product does this as the primary UX paradigm. OpenClaw requires manual character file editing. Claude Code uses CLAUDE.md files you write yourself. Codex uses TOML config. PAI has six customization layers but they are file-driven. |
| **Complexity** | High |
| **What "Done" Looks Like** | Agent conducts a structured-but-natural onboarding conversation: discovers what tools the user needs, what their workflows look like, how they want to be communicated with. Agent translates conversation into working configuration -- installs plugins, sets up integrations, configures personality, creates sub-agents. The user never sees a config file unless they want to. |
| **Notes** | This is the hardest feature to get right and the most defensible. The agent needs to: (1) ask good discovery questions, (2) translate fuzzy human needs into concrete tool/integration requirements, (3) actually execute the configuration (install extensions, set up OAuth flows, create automation rules), (4) verify the setup works, (5) iterate based on feedback. No competitor does all five steps through conversation. |
| **Confidence** | MEDIUM -- the concept is validated by market direction (everyone is moving toward natural-language config), but the end-to-end implementation at this depth is novel and unproven |

### D-2: Full OS/VM Per User (Agent Has a Computer)

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | Most AI agents operate in sandboxed, constrained environments. Shikigami gives each user's agent a full OS with Docker, browser automation, file system, networking. This means the agent can do anything a human could do on a computer -- install software, run services, manage databases, automate browser tasks. |
| **Complexity** | High |
| **What "Done" Looks Like** | Each user gets a provisioned VM (likely MicroVM via Firecracker for fast boot and low overhead). Agent has root access within its sandbox. Can install packages, run Docker containers, execute scripts, manage files. User can optionally SSH in or access a web terminal. |
| **Notes** | This is Shikigami's infrastructure differentiator. Firecracker MicroVMs boot in ~125ms with <5 MiB overhead -- viable for per-user provisioning. The cost constraint is real: a persistent VM per user is expensive. Consider hibernation/wake patterns for inactive users. GKE Sandbox and E2B show the industry moving toward per-agent compute isolation, but usually ephemeral (per-task), not persistent (per-user). Shikigami's persistent VM is more ambitious. |
| **Confidence** | MEDIUM -- technically feasible (Firecracker proves it), but cost model and operational complexity need validation |

### D-3: Sub-Agent Spawning and Orchestration

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | The user's primary agent can create specialist sub-agents for specific domains (email management, scheduling, code review, research). The user configures one agent; it builds a team. Claude Code's Agent Teams feature and AgentOrchestra's hierarchical framework validate this pattern at the framework level, but no consumer product exposes it as a user-facing feature through conversation. |
| **Complexity** | High |
| **What "Done" Looks Like** | Primary agent identifies areas where a dedicated sub-agent would help. Proposes sub-agent creation to user. Creates sub-agents with scoped permissions and specialized prompts. Orchestrates task delegation. Sub-agents report back through the primary agent. User approves sub-agent actions through the same approval workflow. |
| **Notes** | OpenClaw's agent system supports this at the framework level. The Planner/Worker/Judge pattern from production multi-agent systems is the proven architecture. Start with simple delegation (primary agent farms out tasks), evolve to persistent specialist agents. Key risk: sub-agent sprawl and coordination complexity. Limit to 3-5 sub-agents initially. |
| **Confidence** | MEDIUM -- framework support exists, but user-facing orchestration through conversation is novel |

### D-4: Proactive Intelligence (Agent Initiates, Not Just Responds)

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | Most AI assistants are reactive -- they wait for input. A personal AI OS should notice things and surface them: "You have three conflicting meetings tomorrow," "That email from your client has been sitting unanswered for 2 days," "Based on your pattern, you usually review PRs on Monday mornings -- you have 4 pending." OpenClaw lists "proactive intelligence" as a core feature. |
| **Complexity** | Medium-High |
| **What "Done" Looks Like** | Scheduled monitoring of connected tools. Pattern detection over time. Proactive notifications through the user's preferred channel. User can tune proactivity level ("tell me about everything" vs "only urgent items"). |
| **Notes** | This requires persistent memory (TS-2) and tool integration (TS-3) to be solid first. The risk is being annoying rather than helpful -- the Humane AI Pin failed partly because unsolicited AI suggestions felt intrusive. The approval pattern (TS-5) helps: proactive observations are informational, proactive actions still require approval. |
| **Confidence** | MEDIUM -- OpenClaw claims this feature, but real-world proactive agents that users actually like are rare |

### D-5: Cross-Tool Workflow Orchestration

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | The "things falling through the cracks" problem identified in PROJECT.md. The agent detects intent in one tool (email arrives requesting a meeting) and orchestrates across tools (checks calendar, drafts response, creates task in project manager). This is the "operations layer" vision. |
| **Complexity** | High |
| **What "Done" Looks Like** | Agent understands workflows that span multiple tools. Can chain actions: "When I get an email from a client, check my calendar, draft a response with available times, and stage it for my approval." Workflow templates discoverable through conversation. |
| **Notes** | This is where the "detect intent, gather context, draft action, present for approval" pattern from PROJECT.md manifests. Zapier/n8n do this with explicit automation rules; Shikigami does it with AI understanding of the user's intent. The key differentiator is that the workflow is implicit (the agent figures it out) not explicit (the user builds an automation). |
| **Confidence** | MEDIUM -- individual pieces exist, but implicit cross-tool orchestration is bleeding edge |

### D-6: Progressive Trust Escalation

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | Instead of static permission tiers, the agent earns more autonomy over time. New tool connections start with approve-everything. As the agent proves reliability, the user can grant auto-approve for routine actions. Codex has three static tiers; Shikigami makes this dynamic and conversational. |
| **Complexity** | Medium |
| **What "Done" Looks Like** | Agent tracks its own accuracy per action type. Suggests trust level changes: "I've sent 50 calendar invites and you've approved all of them. Want me to auto-send these going forward?" User can revoke trust at any time. Per-action-type, per-tool granularity. |
| **Notes** | This directly addresses the core user insight from PROJECT.md -- trust is earned, not configured. The feedback loop also serves as training data for improving the agent's judgment. Requires solid audit logging. |
| **Confidence** | MEDIUM -- the concept is intuitive, implementation is straightforward, but UX design for trust calibration is uncharted |

### D-7: Unified Agent Dashboard (Observability + Control)

| Attribute | Detail |
|-----------|--------|
| **Value Proposition** | Beyond chat: a visual interface showing what the agent is doing, what it's monitoring, pending approvals, activity history, connected tools status, sub-agent status. The "cockpit" for your personal AI OS. |
| **Complexity** | Medium-High |
| **What "Done" Looks Like** | Web dashboard showing: pending approval queue, recent agent actions with outcomes, connected tool health/status, memory/context summary, sub-agent activity, cost/usage metrics. Not a replacement for chat -- a complement to it. |
| **Notes** | The industry trend is toward "action-first" dashboards where users approve/reject from the dashboard itself rather than always going through chat. Microsoft Copilot, Grafana Agent Framework, and AgentOps all show the pattern. This is where "multi-interface delivery" goes beyond messaging -- the dashboard is a first-class interface, not just monitoring. |
| **Confidence** | MEDIUM -- the pattern is well-established in enterprise agent platforms, applying it to personal AI OS is the novel part |

---

## Anti-Features

Features to explicitly NOT build. These are traps that waste time, alienate users, or create unsolvable problems.

### AF-1: Custom Hardware / Native Mobile App (First)

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Building a dedicated device, native iOS/Android app, or wearable integration as a launch priority | Rabbit R1 ($199) and Humane AI Pin ($699) both failed catastrophically. Both tried to replace existing devices instead of integrating with them. Hardware is a money pit with long iteration cycles. Native mobile apps add two additional platforms to maintain before the core product is validated. | Web-first, accessible from any device browser. Deliver through messaging platforms users already have (Telegram, Discord, Slack, iMessage). Mobile can come later as a PWA or native app once the core experience is validated. |

### AF-2: Fully Autonomous Agent (No Approval Required)

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Letting the agent take actions without any approval mechanism, even if the user asks for it | The PROJECT.md is explicit: "agent must never auto-send messages or auto-execute high-stakes actions without user consent." Beyond the product requirement, fully autonomous agents are a liability risk and trust destroyer. One wrong auto-sent email ends the user relationship. | Tiered approval with progressive trust (D-6). Even "full auto" mode should have guardrails on destructive/irreversible actions. The user can reduce friction over time, but a safety floor always exists. |

### AF-3: Build-Your-Own-Agent IDE / Visual Workflow Builder

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| A drag-and-drop visual builder for creating agent workflows, automation rules, or custom agent behaviors | n8n, Zapier, and dozens of low-code platforms already do this well. Building a visual workflow IDE is a massive engineering effort that competes with established players. It also contradicts Shikigami's core premise -- the whole point is that you TALK to configure, not drag-and-drop. | Conversation-driven configuration (D-1). If power users need explicit automation rules, expose them as text-based recipes the agent can interpret, not a visual builder. |

### AF-4: General-Purpose AI Model Training / Fine-Tuning Interface

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Letting users train custom models, fine-tune LLMs, or manage model weights | Model training is a separate domain with massive infrastructure requirements. It distracts from the product's job (personal operations layer). Users don't want to train models; they want their agent to work. | Model-agnostic architecture (use whatever LLM backend OpenClaw supports). Memory and context (TS-2) handle personalization. Behavioral tuning through conversation (TS-6), not model weights. |

### AF-5: Enterprise Multi-Tenant Admin / Team Management (Initially)

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Team workspaces, admin consoles, SSO/SAML, role-based access control for organizations | Enterprise features dramatically increase complexity and shift focus from the personal AI OS experience. PwC's Agent OS and enterprise platforms serve this market. Shikigami's value is personal, not organizational. | Build for individual users first. One user, one agent, one VM. Team/shared features can come in a later phase once the personal experience is validated. |

### AF-6: Blockchain/Crypto/Token Integration

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Native cryptocurrency wallet, token gating, on-chain agent identity, or Web3 features | OpenClaw has significant crypto/Web3 community overlap (its origins include token-based projects). Crypto integration adds regulatory complexity, attracts speculative users instead of product users, and distracts from the core value proposition of personal operations. | Keep the integration framework general-purpose (TS-3). If a user wants crypto tools, they can connect them like any other API. Don't build crypto primitives into the core platform. |

---

## Feature Dependencies

```
TS-1: Chat Interface -----> TS-2: Persistent Memory (memory requires conversation context)
                     \
                      ----> D-1: Conversational Self-Config (config happens through chat)

TS-3: Tool Integration ---> TS-5: Approval Pattern (tool actions need approval gates)
                       \
                        --> D-5: Cross-Tool Workflows (orchestration requires tool connections)

TS-2: Persistent Memory --> D-4: Proactive Intelligence (proactivity needs history/patterns)
                       \
                        --> D-6: Progressive Trust (trust tracking needs memory)

TS-5: Approval Pattern --> D-6: Progressive Trust (trust builds on approval history)

TS-7: Security/Perms ----> D-2: VM Per User (VM needs security model first)
                      \
                       --> D-3: Sub-Agent Spawning (sub-agents need permission scoping)

D-1: Conversational Self-Config --> D-3: Sub-Agent Spawning (user configures sub-agents through conversation)

D-2: VM Per User ---------> D-5: Cross-Tool Workflows (VM enables tool execution)

TS-4: Multi-Platform -----> D-7: Dashboard (dashboard is another delivery interface)
```

### Critical Path

The dependency chain that must be built first:

```
TS-1 (Chat) + TS-7 (Security) --> TS-2 (Memory) + TS-3 (Tools) --> TS-5 (Approval) --> D-1 (Self-Config)
```

Everything else builds on this foundation.

---

## MVP Recommendation

### Must Ship (Phase 1 -- Core Loop)

1. **TS-1: Chat Interface** -- The entry point. Without it, nothing else matters.
2. **TS-7: Security/Permission Scoping** -- Foundation for everything. Build it in from day one.
3. **TS-2: Persistent Memory** -- Agent must remember the user. Three-tier memory (working, episodic, semantic).
4. **TS-5: Approval Pattern** -- The trust model is non-negotiable per PROJECT.md. Implement the Approval Gate pattern.
5. **D-1: Conversational Self-Configuration (Basic)** -- Even a basic version of "talk to configure" is the core differentiator. Start with personality setup and basic tool discovery through conversation.

### Ship Next (Phase 2 -- Integration Layer)

6. **TS-3: Tool Integration Framework** -- Plugin/extension system with OAuth credential management. Start with 3-5 high-value integrations (email, calendar, messaging).
7. **D-2: VM Per User (Basic)** -- MicroVM provisioning with Firecracker. Start with basic sandbox, not full OS capabilities.
8. **TS-4: Multi-Platform Messaging** -- Leverage OpenClaw's existing channel support (Telegram, Discord, Slack minimum).

### Ship After (Phase 3 -- Intelligence Layer)

9. **TS-6: Personality Customization** -- Deepen beyond basic configuration to nuanced behavioral tuning.
10. **D-4: Proactive Intelligence** -- Agent starts monitoring and surfacing insights.
11. **D-5: Cross-Tool Workflows** -- Agent chains actions across integrated tools.
12. **D-6: Progressive Trust** -- Trust escalation based on approval history.

### Defer (Phase 4+)

- **D-3: Sub-Agent Spawning** -- Powerful but complex. Needs the full platform stable first. Risk of sprawl.
- **D-7: Unified Dashboard** -- Valuable but not required for initial validation. Chat-only is fine for early users.

### Rationale for Ordering

The MVP validates the core hypothesis: "Can users configure a personal AI through conversation and trust it to take actions on their behalf?" This requires chat, memory, approval, and basic self-configuration -- nothing else. Tool integration comes second because the agent needs something to integrate WITH, and that requires the configuration UX to be working. The VM layer comes with tools because that is where the agent executes. Intelligence features (proactivity, cross-tool workflows, trust escalation) come third because they require data from actual user interactions to be meaningful.

---

## Sources

- [OpenClaw DigitalOcean Guide](https://www.digitalocean.com/resources/articles/what-is-openclaw) -- Feature overview, plugin system, integrations (MEDIUM confidence)
- [OpenClaw AGENTS.md](https://github.com/openclaw/openclaw/blob/main/AGENTS.md) -- Channel support, development stack (HIGH confidence)
- [OpenClaw Framework v2026.2.17 Release](https://cybersecuritynews.com/openclaw-ai-framework-v2026-2-17/) -- Current version, Anthropic model support (MEDIUM confidence)
- [Daniel Miessler's Personal AI Infrastructure](https://github.com/danielmiessler/Personal_AI_Infrastructure) -- Memory system, TELOS concept, architecture patterns (MEDIUM confidence)
- [Codex CLI Features](https://developers.openai.com/codex/cli/features/) -- Approval modes, agent skills (HIGH confidence)
- [Codex Upgrades](https://openai.com/index/introducing-upgrades-to-codex/) -- MCP integration, web search, todo tracking (HIGH confidence)
- [Claude Code Overview](https://code.claude.com/docs/en/overview) -- Multi-surface support, CLAUDE.md, Agent Teams (HIGH confidence)
- [Anthropic Advanced Tool Use](https://www.anthropic.com/engineering/advanced-tool-use) -- Tool Search, Programmatic Tool Calling (HIGH confidence)
- [Rabbit R1 / Humane AI Pin Failures](https://medium.com/@thcookieh/why-did-the-rabbit-r1-and-humane-ai-pin-fail-at-launch-c108d6e2bebb) -- Anti-pattern lessons (MEDIUM confidence)
- [AI Agent Sandbox Strategies](https://northflank.com/blog/how-to-sandbox-ai-agents) -- MicroVM isolation, Firecracker specs (HIGH confidence)
- [HITL Best Practices](https://www.permit.io/blog/human-in-the-loop-for-ai-agents-best-practices-frameworks-use-cases-and-demo) -- Approval Gate pattern, escalation (MEDIUM confidence)
- [Auth0 HITL Security](https://auth0.com/blog/secure-human-in-the-loop-interactions-for-ai-agents/) -- Identity-governed approval, audit logging (MEDIUM confidence)
- [AI Agent Memory Survey](https://arxiv.org/abs/2512.13564) -- Memory architecture taxonomy (HIGH confidence)
- [Mem0 Paper](https://arxiv.org/abs/2504.19413) -- Production memory system design (MEDIUM confidence)
- [OpenAI Context Engineering Cookbook](https://cookbook.openai.com/examples/agents_sdk/context_personalization) -- RunContextWrapper, state management (HIGH confidence)
- [Nango AI Integration Platform](https://nango.dev/blog/best-ai-agent-integration-platforms) -- OAuth, credential management (MEDIUM confidence)
- [Agent-to-Agent OAuth Guide](https://stytch.com/blog/agent-to-agent-oauth-guide/) -- MCP + OAuth patterns (MEDIUM confidence)
- [Subagent Orchestration Guide](https://www.eesel.ai/blog/subagent-orchestration) -- Hierarchical agent patterns (MEDIUM confidence)
- [Deloitte AI Agent Orchestration 2026](https://www.deloitte.com/us/en/insights/industry/technology/technology-media-and-telecom-predictions/2026/ai-agent-orchestration.html) -- Market sizing, enterprise trends (MEDIUM confidence)
