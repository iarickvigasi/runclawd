# Feature Research

**Domain:** Personal AI Operating System / Agent Platform (SaaS)
**Researched:** 2026-02-23
**Confidence:** MEDIUM-HIGH (based on multi-source competitive analysis, industry trends, and OpenClaw/Composio ecosystem research)

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete or broken.

#### Core Agent Experience

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Chat interface (web)** | Users expect to talk to their agent in real-time via a web interface. Every competitor has this. No chat = no product. | MEDIUM | OpenClaw provides WebChat channel. Build a polished starter template that wraps the WebSocket connection. Don't reinvent -- connect to OpenClaw's native WebSocket API on the VPS. |
| **Persistent memory across sessions** | In 2026, contextual memory is table stakes for agentic AI (VentureBeat prediction). Users expect the agent to remember who they are, what they said last week, and what preferences they expressed. | MEDIUM | OpenClaw stores session data per agent. Sovereign data on VPS is a strong advantage. Consider Mem0-style structured memory layers (preferences, facts, episodic) on top of OpenClaw's session store for richer recall. |
| **Multi-channel messaging (Telegram + WhatsApp + web)** | Manus launched on Telegram in Feb 2026. OpenClaw natively supports WhatsApp (Baileys), Telegram (grammY), and 10+ other channels. Users of personal AI expect to reach their agent from the messaging app they already use. | MEDIUM | OpenClaw handles this natively. The complexity is in the onboarding UX -- guiding users through connecting their Telegram/WhatsApp accounts during conversational onboarding. Channel setup requires QR code scanning (WhatsApp) or bot token (Telegram). |
| **Tool/service integrations (email, calendar, Notion, Slack, GitHub)** | Lindy has 5,000+ integrations. Composio provides 850+ pre-built connectors. Users expect their agent to connect to the tools they already use. This is the "action" in "personal AI assistant." | HIGH | Composio is the right call -- pre-built OAuth connectors, managed auth, MCP gateway support. Building even 10 integrations from scratch would take months. Composio's Tool Router auto-discovers the right integration. |
| **Secure credential storage** | Auth0's Token Vault, Composio's SOC 2 Type II certification, HashiCorp Vault patterns -- industry expects encrypted credential storage with per-user isolation. Tokens must never reach LLM context. | HIGH | On-VPS encrypted vault (existing tools/vault with AES-256-GCM). Composio handles OAuth token lifecycle (rotation, refresh). Platform secrets must be isolated from VPS environments. Follow the "brokered credentials" pattern where LLM never sees raw tokens. |
| **Signup and authentication** | Every SaaS needs auth. Users expect Google login at minimum. | LOW | Already built with Clerk (Google + email). Phase 2 complete. |
| **Agent persona / personality** | AI agents are increasingly given names and specific personalities. Cofounder, Lindy, and others all have distinct agent identities. Users expect the agent to have a character, not be a generic "how can I help you." | LOW | Default Shikigami spirit persona (loyal, purposeful, mystique). Users reshape through conversation. Low implementation cost -- it's a system prompt configuration in OpenClaw's agent config. |
| **Response quality (LLM access)** | Users expect high-quality responses from frontier models (Claude, GPT-4+). A personal AI that gives bad answers is useless regardless of features. | LOW | OpenClaw supports multiple LLM providers. Configure Claude as default, allow user to bring their own API keys for cost management. |

#### Platform & Infrastructure

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Always-on availability** | VPS-based agents must be accessible 24/7. Users will message their agent from Telegram at 2am. If it's down, trust erodes immediately. | MEDIUM | VPS hosting provides always-on by default. Need health monitoring, auto-restart (systemd/supervisor), and alerting for the platform operator. |
| **Instant signup-to-agent experience** | Top AI tools let users try the product without creating an account (40% of tools studied by UserGuiding). Shikigami needs the naming-to-live-agent loop to feel instant -- no waiting for VPS provisioning. | HIGH | Pre-warmed VPS pool is the right approach. The pool management system (warm/assign/recycle) is the critical infrastructure that makes "instant" possible. Without it, users wait 2-5 minutes for server provisioning. |
| **Subdomain routing** | Each user's agent lives at `name.domain.tld`. This is part of the "sovereign space" promise. Users expect their named agent to have its own address. | MEDIUM | Wildcard DNS + reverse proxy routing to assigned VPS IP. Standard pattern but needs automation for assignment on signup. |
| **Settings and configuration** | Users expect to adjust basic preferences: LLM model, notification preferences, connected accounts, agent personality tweaks. | LOW | Part of the starter web app template on VPS. Agent can also modify settings through conversation. |

#### Marketing & Discovery

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Landing page** | Every SaaS needs a landing page that explains what the product is and drives signup. Product-led growth is table stakes in 2026. | MEDIUM | Paper/ink aesthetic, minimal, bold. Explain what Shikigami is at the top, deeper vision below. CTA to onboarding. Already scoped in PROJECT.md. |
| **Blog / content platform** | SaaS marketing in 2026 demands structured content that AI systems can cite (AEO/GEO optimization). Product updates, use cases, and community stories drive organic growth. | MEDIUM | Use a lightweight headless CMS or MDX-based blog within the Next.js app. Sanity is overkill for launch. Start with MDX files in the repo, graduate to a CMS when content volume demands it. |

### Differentiators (Competitive Advantage)

Features that set Shikigami apart. Not required, but these are the reasons users choose Shikigami over alternatives.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Sovereign VPS per user** | Every competitor (Lindy, Cofounder, Manus) runs agents on shared infrastructure. Shikigami gives each user a dedicated VPS with their own data, their own agent process, their own file system. This is the core differentiator -- true data sovereignty. EU Data Act (Sep 2025) and growing privacy consciousness make this increasingly valuable. | HIGH | This is the hardest infrastructure challenge. VPS pool management, provisioning automation, multi-provider support (Hetzner + fallback), cost management at scale. But it's the moat. |
| **Self-evolving UI (agent-controlled web interface)** | Google's A2UI project (Feb 2026) and generative UI frameworks show the industry moving toward agent-generated interfaces. But no competitor gives the agent full page control over its own web app. The agent can create new pages, restyle the interface, add dashboards -- the UI evolves as the agent learns what the user needs. | VERY HIGH | This is the most technically ambitious differentiator. The starter template must be designed for agent modification from day one. Needs a safe sandboxed execution model for agent-generated code. Consider a component library the agent can compose rather than raw HTML/CSS generation. |
| **Conversational onboarding (agent-led)** | Most AI tools use form-based onboarding (3-5 questions). Shikigami's agent introduces itself as a Shikigami spirit, asks questions conversationally, learns the user's tools/workflows/preferences, and configures itself. The onboarding IS the product experience -- the user is already talking to their agent. | MEDIUM | OpenClaw handles the conversation. The onboarding flow is a carefully designed system prompt + a sequence of conversational goals (learn name, learn tools, connect integrations, set up channels). The agent uses Composio during onboarding to actually connect services. |
| **Naming ceremony (identity ritual)** | User names their Shikigami. The name becomes the subdomain, the agent's identity, the personal space. No competitor has this ritualistic moment of creating YOUR agent. It's emotional design, not just UX. | LOW | Simple naming flow, but the weight of it matters. Name validation, subdomain availability check, then the reveal: "I am [Name]. I live at name.domain.tld." This is the magical moment. |
| **MCP protocol support** | MCP has become the de facto standard for AI tool integration (75+ connectors in Claude alone, adopted by Anthropic, OpenAI, Google). Composio already acts as an MCP Gateway. Supporting MCP means users can connect any MCP-compatible tool. | MEDIUM | Composio provides MCP Gateway out of the box. OpenClaw likely supports MCP or will soon (verify during implementation). This future-proofs the integration layer. |
| **Proactive agent behavior** | In 2026, agents are shifting from reactive (respond to prompts) to proactive (detect anomalies, send reminders, morning briefings). Most personal AI assistants still wait for user input. A proactive agent that reaches out when something needs attention is a meaningful differentiator. | HIGH | Requires cron jobs (OpenClaw supports this), event monitoring, and judgment about WHEN to reach out. Alert fatigue is the risk -- the agent must be selective. Start with simple proactive patterns: morning briefings, deadline reminders. |
| **Cross-channel continuity** | Start a conversation on WhatsApp, continue on web. OpenClaw maintains consistent memory and personality across channels. Competitors like Clawdbot/OpenClaw already support this natively, but managed platforms (Lindy, Cofounder) typically don't offer multi-channel at all. | LOW | OpenClaw handles this natively with shared session stores across channels. The key is ensuring the memory layer is channel-agnostic. |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems. Explicitly NOT building these.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Visual workflow builder / no-code agent editor** | Lindy and others let users drag-and-drop workflows. Seems like a power feature. | Contradicts the "chat-first" philosophy. If users need a visual editor to configure their agent, the conversational interface has failed. Also massive engineering effort (Lindy raised $33M to build theirs). | Everything happens through conversation. The agent configures itself based on what the user says. Power users can edit OpenClaw's JSON5 config directly if needed. |
| **Multi-agent orchestration (agent swarms)** | Lindy offers "Agent Swarms." Multi-agent systems are a 2026 trend. Sounds advanced. | Premature complexity. One sovereign agent per user is the core promise. Multi-agent adds confusion ("which agent did what?"), debugging nightmares, and cost multiplication. Single-agent with good tool access covers 95% of personal use cases. | One agent per user, with access to many tools. If the agent needs sub-tasks, it decomposes them internally (OpenClaw supports multi-agent routing, but keep it as an internal implementation detail, not a user-facing feature). |
| **Real-time collaboration / shared agents** | Teams want to share agents or collaborate through the same agent. | Breaks the "personal" and "sovereign" promise. Shared access means shared data, permission complexity, and conflicting preferences. Also requires a fundamentally different architecture. | Each person gets their own agent. Agents can communicate between users' VPSes in a future phase if needed. Keep it personal. |
| **Local LLM / self-hosted model support** | Privacy-conscious users want to run models locally on the VPS. | VPS resources (2 CPU, 4GB RAM typical) cannot run useful local models. Even small models (7B) need 8GB+ RAM and GPU acceleration. Adding GPU VPSes 10x the cost. Distraction from core value. | Use cloud LLM APIs (Claude, GPT-4) with encrypted transit. The sovereignty is in the data and agent state, not the model weights. Users who want local models can self-host OpenClaw directly. |
| **Plugin / extension marketplace** | "Let the community build integrations!" App stores seem like network effects. | Premature. Need critical mass of users first. Marketplace requires review processes, security audits, versioning, and support infrastructure. Composio already provides 850+ integrations. | Use Composio's existing connector library. If users need custom integrations, they can add MCP servers or OpenClaw skills to their VPS directly. Community marketplace is a v3+ consideration. |
| **Mobile native app** | Users want an app on their phone. | Multi-channel messaging (Telegram, WhatsApp) IS the mobile experience. A native app duplicates functionality that messaging apps already provide. App store review processes, platform-specific development, and maintenance overhead for minimal value. | Web app is mobile-responsive. Telegram and WhatsApp ARE the mobile apps. PWA if users want a home screen icon. |
| **Tiered approval system (auto/review/confirm)** | Human-in-the-loop is trending (Gartner: 90% of enterprise AI will need HITL by 2026). Users want control over what the agent can do autonomously. | Important but premature for beta. Adds friction to the "magical" first experience. If the agent asks permission for everything, it feels like a dumb assistant. Trust must be established first before adding control layers. | Trust the agent for now. Start with low-risk actions (sending messages, looking things up). Add approval workflows in a later milestone when users have established trust and want the agent to take higher-stakes actions (financial, external communications). Explicitly noted as out of scope in PROJECT.md. |
| **Stripe billing integration** | Need to charge users. Revenue is important. | Premature optimization. Building billing before proving the core loop (signup -> agent -> value) wastes engineering time on infrastructure for a product that might pivot. | Defer to after core loop is proven. Use invite-only beta first. Add billing when there are users willing to pay. Explicitly noted as out of scope in PROJECT.md. |

## Feature Dependencies

```
[Signup/Auth (Clerk)] -----> already built (Phase 2)
    |
    v
[Landing Page] -----> [Naming Ceremony]
                           |
                           v
[VPS Pool Management] --> [VPS Assignment on Signup]
                           |
                           v
[DNS Routing] ----------> [Subdomain Live at name.domain.tld]
                           |
                           v
[OpenClaw on VPS] ------> [Starter Web App Template]
    |                          |
    |                          v
    |                     [Chat Interface (WebSocket)]
    |                          |
    v                          v
[Conversational Onboarding] --> [Agent Persona Active]
    |
    |----> [Composio Integration] --> [Tool Connections (Gmail, GitHub, etc.)]
    |
    |----> [Channel Setup (Telegram/WhatsApp)] --> [Multi-Channel Active]
    |
    v
[Persistent Memory] --> [Agent Learns User Over Time]
    |
    v
[Proactive Agent Behavior] --> [Morning Briefings, Reminders]

[Self-Evolving UI] -----> requires [Starter Web App Template] + [Agent with Page Control]
                           (highest complexity, most dependencies)

[Blog Platform] -----> independent of agent infrastructure
                        (can be built in parallel)

[Credential Vault] ---> required by [Composio Integration] + [Channel Setup]
    (existing tools/vault needs revision for per-VPS sovereign storage)

[MCP Support] --------> enhances [Tool Integrations]
                          (Composio provides MCP Gateway)

[Hybrid LLM Billing] --> requires [Usage Metering] + [API Key Management]
                           (defer until billing milestone)
```

### Dependency Notes

- **VPS Pool Management is the critical path**: Nothing agent-related works without a provisioned, configured VPS. This must be built first and work reliably.
- **Naming Ceremony requires VPS Assignment**: User names agent, name maps to subdomain, subdomain routes to VPS. These three systems must work together.
- **Conversational Onboarding requires OpenClaw running**: The onboarding IS a conversation with the agent. OpenClaw must be installed and configured on the VPS before onboarding can begin.
- **Composio Integration requires Credential Vault**: OAuth tokens from Composio need secure storage. The vault must be operational before integrations can be connected.
- **Self-Evolving UI requires Starter Template designed for modification**: If the initial web app template isn't built with agent-modification in mind, retrofitting it will be painful. Design the template as a component library the agent can compose.
- **Blog Platform is independent**: Can be developed in parallel with agent infrastructure. No dependencies on VPS or agent systems.
- **Multi-Channel conflicts with nothing**: OpenClaw handles it natively. But channel setup during onboarding depends on OpenClaw being configured.

## MVP Definition

### Launch With (v1 -- Beta)

Minimum viable product to validate the core loop: signup -> name agent -> talk to agent -> agent connects tools -> agent is useful.

- [ ] **Landing page** -- Explains what Shikigami is, drives signup with bold paper/ink aesthetic
- [ ] **Naming ceremony** -- User names their Shikigami, gets subdomain
- [ ] **VPS pool management** -- Pre-warmed pool, assign on signup, instant experience
- [ ] **OpenClaw deployment on VPS** -- Automated installation and configuration
- [ ] **DNS routing** -- Wildcard DNS to route `name.domain.tld` to user's VPS
- [ ] **Starter web app template** -- Chat interface + sidebar + settings, designed for future agent modification
- [ ] **Conversational onboarding** -- Agent introduces itself, learns the user, connects tools
- [ ] **Composio integration** -- OAuth connectors for top 10 services (Gmail, Google Calendar, Slack, Notion, GitHub, Linear, Trello, Todoist, Outlook, Discord)
- [ ] **Telegram channel setup** -- Connect Telegram during onboarding
- [ ] **Persistent memory** -- Agent remembers user across sessions on sovereign VPS
- [ ] **Agent persona** -- Shikigami spirit default, user-reshapable through conversation
- [ ] **Credential vault (revised)** -- Per-VPS encrypted storage for Composio tokens and user API keys
- [ ] **Blog** -- MDX-based blog for product updates and launch content

### Add After Validation (v1.x)

Features to add once core loop is proven and beta users provide feedback.

- [ ] **WhatsApp channel setup** -- More complex than Telegram (requires WhatsApp Business API or Baileys QR flow). Add when users request it.
- [ ] **Self-evolving UI (basic)** -- Agent can modify page layouts, add simple dashboard views. Start with a restricted component palette, not full page control.
- [ ] **Proactive agent behavior** -- Morning briefings, deadline reminders, anomaly alerts. Add when agents have enough context from user interactions.
- [ ] **Cross-channel continuity** -- Start on web, continue on Telegram. OpenClaw supports this natively, but polish the UX.
- [ ] **MCP server support** -- Allow users to add custom MCP servers to their VPS for additional tool integrations.
- [ ] **Usage metering** -- Track LLM token usage per user for future billing.

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] **Hybrid LLM billing** -- Subscription tiers, bring-your-own-key, usage-based pricing. Defer until billing milestone.
- [ ] **Self-evolving UI (full)** -- Agent creates entirely new pages, custom views, generative UI components. Requires significant safety and sandboxing work.
- [ ] **Human-in-the-loop approval system** -- Tiered trust levels (auto/review/confirm) for agent actions. Add when agents take higher-stakes actions.
- [ ] **Additional messaging channels** -- Discord, Signal, iMessage, Slack DM. Add based on user demand.
- [ ] **Multi-provider VPS** -- Fallback providers beyond Hetzner for capacity and resilience.
- [ ] **Agent-to-agent communication** -- Allow agents on different user VPSes to communicate for collaborative workflows.

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| VPS pool management | HIGH | HIGH | P1 |
| Naming ceremony + subdomain routing | HIGH | MEDIUM | P1 |
| OpenClaw deployment automation | HIGH | HIGH | P1 |
| Chat interface (starter template) | HIGH | MEDIUM | P1 |
| Conversational onboarding | HIGH | MEDIUM | P1 |
| Landing page | HIGH | MEDIUM | P1 |
| Composio integration (top 10 tools) | HIGH | MEDIUM | P1 |
| Telegram channel setup | HIGH | LOW | P1 |
| Persistent memory | HIGH | LOW | P1 |
| Agent persona | MEDIUM | LOW | P1 |
| Credential vault (revised) | HIGH | MEDIUM | P1 |
| Blog (MDX) | MEDIUM | LOW | P1 |
| WhatsApp channel setup | MEDIUM | MEDIUM | P2 |
| Self-evolving UI (basic) | HIGH | HIGH | P2 |
| Proactive agent behavior | HIGH | HIGH | P2 |
| Cross-channel continuity | MEDIUM | LOW | P2 |
| MCP server support | MEDIUM | MEDIUM | P2 |
| Usage metering | MEDIUM | MEDIUM | P2 |
| Hybrid LLM billing | HIGH | HIGH | P3 |
| Self-evolving UI (full) | HIGH | VERY HIGH | P3 |
| Approval system (HITL) | MEDIUM | HIGH | P3 |
| Additional channels | LOW | LOW | P3 |
| Multi-provider VPS | MEDIUM | HIGH | P3 |
| Agent-to-agent comms | LOW | VERY HIGH | P3 |

**Priority key:**
- P1: Must have for beta launch
- P2: Should have, add after core loop validation
- P3: Future consideration, defer until PMF

## Competitor Feature Analysis

| Feature | Lindy | Cofounder | Manus | OpenClaw (self-hosted) | Shikigami (Our Approach) |
|---------|-------|-----------|-------|----------------------|--------------------------|
| **Chat interface** | Web + embedded | Web | Web + Telegram | Web + multi-channel | Web + multi-channel (OpenClaw native) |
| **Agent personality** | Customizable per agent | Fixed personality | Generic | Configurable per agent | Shikigami spirit default, user-reshapable |
| **Tool integrations** | 5,000+ | Notion, Linear, Gmail, Slack | Web browsing, code, data analysis | Manual skill setup | 850+ via Composio + MCP |
| **Memory** | Across workflow steps | Workspace context | Session-based | File-based per agent | Sovereign on-VPS, structured memory |
| **Multi-channel** | No (web only) | No (web only) | Telegram (new) | WhatsApp, Telegram, Discord, Slack, etc. | WhatsApp, Telegram, web (day one) |
| **Data sovereignty** | Shared cloud | Shared cloud | Shared cloud (Meta) | Full (self-hosted) | Full (dedicated VPS per user) |
| **Self-evolving UI** | No | No | No | No (manual config) | Yes (agent controls web interface) |
| **Onboarding** | Template gallery | Form-based | Task-based | CLI wizard | Conversational (agent-led) |
| **Proactive behavior** | Trigger-based workflows | Task notifications | Background task execution | Cron jobs | Agent-initiated messaging |
| **Pricing** | $19.99/mo (usage credits) | $39.99/mo (usage credits) | Free tier + subscription | Free (self-hosted + LLM costs) | Subscription (hybrid LLM billing) |
| **Target user** | Business teams (no-code) | Productivity power users | General consumers | Developers / power users | Freelancers, developers, solopreneurs |
| **Approval system** | No | Yes (approve/reject) | No | No | Deferred (v2+) |

### Key Competitive Insights

1. **No competitor offers sovereign VPS per user.** Lindy, Cofounder, and Manus all run on shared infrastructure. OpenClaw self-hosting requires technical skill. Shikigami bridges the gap: sovereign infrastructure with managed simplicity.

2. **No competitor offers self-evolving UI.** This is genuinely novel. Google's A2UI project (Feb 2026) shows the industry is heading this direction, but nobody ships it as a consumer feature yet.

3. **Multi-channel is rare in managed platforms.** Lindy and Cofounder are web-only. Manus just added Telegram. OpenClaw handles it natively. Shikigami inherits OpenClaw's multi-channel strength.

4. **Conversational onboarding is uncommon.** Most platforms use forms or template galleries. An agent-led onboarding where the agent is already working during onboarding is differentiated.

5. **Manus was acquired by Meta for $2-3B.** The personal AI agent market is validated at the billion-dollar level. The space is real.

## Sources

### Competitor & Market Analysis (MEDIUM confidence -- multi-source WebSearch)
- [DataCamp: Best AI Agents in 2026](https://www.datacamp.com/blog/best-ai-agents)
- [Lindy: AI Agent Platform Features](https://www.lindy.ai/blog/ai-agent-platform)
- [Lindy AI Review 2026](https://www.nocode.mba/articles/lindy-ai-review)
- [Arahi AI: Best Personal AI Assistants 2026](https://www.arahi.ai/blog/which-personal-ai-assistant-should-you-choose-practical-guide-2026)
- [Manus AI Review 2026 (Cybernews)](https://cybernews.com/ai-tools/manus-ai-review/)
- [Manus 1.6 Release](https://manus.im/blog/manus-max-release)
- [Meta acquires Manus (TechRadar)](https://www.techradar.com/pro/meta-buys-manus-for-usd2-billion-to-power-high-stakes-ai-agent-race)
- [Manus on Telegram (SiliconANGLE)](https://siliconangle.com/2026/02/16/manus-launches-personal-ai-agents-telegram-messaging-apps-come/)

### Technology & Infrastructure (MEDIUM-HIGH confidence -- official docs + multi-source)
- [Composio: AI Agent Integration Platforms 2026](https://composio.dev/blog/ai-agent-integration-platforms)
- [Composio: Secure AI Agent Infrastructure Guide](https://composio.dev/blog/secure-ai-agent-infrastructure-guide)
- [Composio: AI Agent Authentication Platforms](https://composio.dev/blog/ai-agent-authentication-platforms)
- [OpenClaw: Multi-Agent Routing Docs](https://docs.openclaw.ai/concepts/multi-agent)
- [OpenClaw GitHub](https://github.com/openclaw/openclaw)
- [Auth0: Token Vault for AI Agents](https://auth0.com/ai/docs/intro/token-vault)
- [Auth0: Secure HITL Interactions](https://auth0.com/blog/secure-human-in-the-loop-interactions-for-ai-agents/)
- [HashiCorp Vault: AI Agent Identity](https://developer.hashicorp.com/validated-patterns/vault/ai-agent-identity-with-hashicorp-vault)

### UX & Onboarding (MEDIUM confidence -- multi-source WebSearch)
- [UserGuiding: How Top AI Tools Onboard 2026](https://userguiding.com/blog/how-top-ai-tools-onboard-new-users)
- [NNGroup: New Users Need Support with AI Tools](https://www.nngroup.com/articles/new-AI-users-onboarding/)
- [Gleap: AI-Powered Onboarding Trends 2026](https://www.gleap.io/blog/ai-powered-onboarding-trends-2026)

### Self-Evolving UI & Generative UI (MEDIUM confidence -- emerging field)
- [Google A2UI: Agent-Driven Interfaces](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/)
- [Generative UI Frameworks 2026 (Medium)](https://medium.com/@akshaychame2/the-complete-guide-to-generative-ui-frameworks-in-2026-fde71c4fa8cc)
- [Radiyal: Agentic UX & Sentient Interfaces 2026](https://radiyal.com/agentic-ux-the-rise-of-sentient-interfaces-shaping-ui-ux-in-2026/)
- [Google NAI: Natively Adaptive Interfaces](https://www.marktechpost.com/2026/02/10/google-ai-introduces-natively-adaptive-interfaces-nai-an-agentic-multimodal-accessibility-framework-built-on-gemini-for-adaptive-ui-design/)

### Industry Trends (MEDIUM confidence -- analyst reports + multi-source)
- [StackOne: AI Agent Tools Landscape 2026 (120+ tools mapped)](https://www.stackone.com/blog/ai-agent-tools-landscape-2026)
- [LangChain: State of Agent Engineering](https://www.langchain.com/state-of-agent-engineering)
- [MCP Specification](https://modelcontextprotocol.io/specification/2025-11-25)
- [Anthropic: Model Context Protocol Introduction](https://www.anthropic.com/news/model-context-protocol)
- [Chargebee: Pricing AI Agents 2026](https://www.chargebee.com/blog/pricing-ai-agents-playbook/)
- [Traceloop: Track LLM Token Usage Per User](https://www.traceloop.com/blog/from-bills-to-budgets-how-to-track-llm-token-usage-and-cost-per-user)

### Data Sovereignty & Privacy (MEDIUM confidence -- regulatory + multi-source)
- [SecurePrivacy: Data Privacy Trends 2026](https://secureprivacy.ai/blog/data-privacy-trends-2026)
- [Computer Weekly: Sovereign Cloud 2026](https://www.computerweekly.com/feature/Sovereign-cloud-and-AI-services-tipped-for-take-off-in-2026)
- [Pearl Cohen: Privacy & AI Laws 2026](https://www.pearlcohen.com/new-privacy-data-protection-and-ai-laws-in-2026/)

### VPS Hosting for AI Agents (MEDIUM confidence -- multi-source)
- [WPDeveloper: Best VPS for OpenClaw 2026](https://wpdeveloper.com/best-vps-for-openclaw/)
- [DigitalOcean: What is OpenClaw](https://www.digitalocean.com/resources/articles/what-is-openclaw)
- [Netcup: OpenClaw VPS Hosting Guide](https://www.netcup.com/en/blog/servers/openclaw-ki-agent-vps-hosting)

---
*Feature research for: Personal AI Operating System / Agent Platform*
*Researched: 2026-02-23*
