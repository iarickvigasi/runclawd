# Shikigami — Your Personal AI Operating System

## The Vision

Shikigami is a personal AI operating system that gives every user a dedicated, sovereign agent running on its own server — one that learns how you work, connects to every tool you use, and progressively takes over the operational overhead that drains your days. It is not a chatbot. It is not another SaaS dashboard. It is a living digital entity that inhabits its own compute environment, has root access to its own machine, and exists for one purpose: to become the autonomous operator of your professional and personal life so you can focus on the work that actually matters.

The name comes from Japanese folklore — a shikigami is a spirit servant summoned by an onmyōji practitioner, one that carries out its master's will with perfect loyalty and tireless execution. That is exactly what we are building. You describe your world — your work, your tools, your pain points, your rhythms — and the system conjures an agent that progressively learns to handle everything you shouldn't have to do yourself.

---

## The Problem We're Solving

Modern knowledge workers, freelancers, solopreneurs, and small teams are drowning — not in a lack of tools, but in an excess of them. The average professional juggles multiple email accounts, several messaging platforms, a project management tool, a CRM, a calendar, file storage, dev environments, and dozens of niche apps that each solve one problem while creating three new integration gaps. The human becomes the glue — the manual router standing at the center of a spider web of disconnected systems, spending more time on operational overhead than on the high-value work they actually get paid for.

Messages arrive in Slack that should become tasks in Asana. Emails contain commitments that should become calendar events. Client conversations span five platforms and the only place the full context lives is inside someone's overwhelmed brain. Every day is a battle against context-switching, against losing things in the cracks between tools, against the slow bleed of hours spent on scheduling, triaging, searching, and following up instead of thinking, creating, and deciding.

Existing AI assistants offer conversation. Existing automation platforms offer rigid if-this-then-that workflows. Neither understands you, your work, your clients, your preferences, or the nuanced web of relationships and responsibilities that define your professional life. What's missing is an intelligent, persistent, autonomous layer that sits between you and all of your tools — one that watches, learns, acts, and adapts.

---

## What We're Building

Shikigami gives each user a Master Meta Agent — an intelligent orchestrator backed by its own dedicated virtual private server. This is not a sandboxed API wrapper. It is a full Linux environment where your agent has the power to install software, spin up databases, configure cron jobs, run Docker containers, write and execute code, manage files, and build whatever tools it needs to serve you. When we say the agent adapts to you, we mean it literally — it reshapes its own infrastructure to match your needs.

When a new user arrives, the system doesn't hand them a blank dashboard and a documentation wiki. Instead, the agent begins a conversation. It interviews you. What do you do for work? What tools do you depend on? Where does your time go? What falls through the cracks? Based on your answers, it begins provisioning — connecting to your email, your calendar, your messaging platforms, your project tools. It doesn't just integrate with these services; it inhabits them. It reads your communication patterns, learns your response style, maps your professional network, and begins surfacing the intelligence you need exactly when you need it.

The experience should feel like magic. You describe a problem in natural language — "I keep forgetting to follow up with prospects after initial calls" — and the agent doesn't just suggest a solution. It builds one. It connects to your calendar and CRM, identifies stale follow-ups, drafts personalized messages, and queues them for your approval. Over time, as it learns what you approve and what you edit, its drafts get sharper. Its timing gets better. Its judgment improves. The human remains in the loop — approving, redirecting, refining — but the operational gravity shifts from you doing the work to you overseeing the work.

---

## Talk to Your Agent From Anywhere

Your agent lives on a server, but you reach it from wherever you are — Telegram, WhatsApp, a web chat, or any messaging channel you prefer. This is not a feature we bolt on; it is the foundational communication layer provided by OpenClaw. Setting it up should take seconds, not hours. You connect a channel, the agent appears there, and from that moment on it is listening, responding, and acting on your behalf through that channel just as naturally as through any other.

This matters because the agent's value multiplies when it is always reachable. You're on your phone waiting for coffee — you approve a client proposal via Telegram. You're in a meeting and a thought strikes you — you fire a quick WhatsApp message to your agent and it starts working on it immediately. You're at your desk and want the full picture — you open the web dashboard. The agent is the same entity across all of these surfaces; the context is unified, the memory is shared, the conversation is continuous regardless of which channel carries it.

The multi-channel layer also means the agent can reach you through your preferred channel for approvals, alerts, briefings, and nudges. It learns which channel you respond to fastest at different times of day and adapts accordingly. The principle is simple: the agent meets you where you are, not where a product designer decided you should be.

---

## The Self-Evolving Interface

Here is where Shikigami diverges radically from every other product in the market: the interface itself is a living artifact that the agent can rewrite on your command.

Every user gets a web-based chat and dashboard — the primary visual surface for interacting with your agent, reviewing approvals, monitoring automations, and seeing the state of your digital world. But unlike a traditional SaaS product where the UI is fixed and identical for every user, Shikigami's web interface is source code that lives on your VPS and that your agent has full authority to modify. You don't file a feature request. You don't wait for a product update. You just tell your agent what you want.

"Make the background dark green and switch to a monospace font." The agent updates the code, spins up a preview on a test subdomain so you can review it, and once you approve, deploys it to your live dashboard. "Add a panel on the right side that shows my pending Upwork proposals." The agent builds the component, connects it to the relevant data source, and integrates it into your layout. "I want a button that triggers my daily client briefing on demand." Done. The agent writes it, wires it up, and it appears in your interface.

This is not a theming engine or a drag-and-drop page builder. It is a fundamentally different paradigm: the agent is both the backend intelligence and the frontend developer of your personal workspace. Your dashboard evolves alongside your needs because the same entity that understands your workflows is the one building the interface you use to manage them. Over time, no two Shikigami dashboards look alike — each one is a bespoke control center shaped by the unique demands of its owner.

The technical foundation for this is straightforward but powerful. The web interface is a containerized application running on the user's VPS. The agent can modify its source code, rebuild it, deploy a preview to a staging subdomain, and promote it to production — all within the standard development workflow it already knows how to execute. The user sees the magic; the agent handles the engineering.

---

## The Architecture of a Personal OS

Under the hood, Shikigami operates as a layered system. The foundation is OpenClaw — our open-source agentic engine that provides the LLM gateway, the agentic execution loop, multi-channel messaging (Telegram, WhatsApp, web chat), tool integrations, and the coordination layer that lets multiple specialized sub-agents collaborate under one orchestrator. On top of OpenClaw, Shikigami adds the product layer: user onboarding, VPS provisioning, the self-evolving interface, and the three core capability verticals — Freelance Operations, Developer Orchestration, and Client Communications.

The **Orchestrator Layer** is the Meta Agent itself — the central intelligence that understands your intent, maintains your context across every tool and conversation, plans multi-step workflows, and decides when to act autonomously versus when to ask for approval. It is your digital chief of staff. It coordinates specialized sub-agents — a CRM agent, a code agent, a comms agent — dispatching tasks to whichever specialist is best equipped to handle them, and synthesizing their outputs into coherent actions.

The **System Layer** is the VPS — a real server that your agent owns and operates. This is where the magic of sovereignty lives. Because the agent has its own compute environment, it is never limited by pre-built integrations or marketplace plugins. If it needs a tool that doesn't exist, it writes one. If it needs a database to track your client interactions, it spins one up. If it needs a scheduled job that checks your inbox every thirty minutes and triages messages by urgency, it sets up a cron job and makes it happen. If it needs to run a headless Chrome browser to scrape a job board, it installs one. The server is the agent's body — and it can build whatever limbs it needs.

The **Integration Layer** handles the connections to the outside world — OAuth flows for Google, Microsoft, GitHub, Slack, Telegram, WhatsApp, CRMs, project management tools, Upwork, payment platforms, and anything else with an API or a web interface. The goal is to make connecting a new service as frictionless as possible: one tap, one authorization, and the agent starts learning that new channel immediately. For services without clean APIs, the agent can fall back to browser automation — logging in, navigating, extracting data, and performing actions just as a human would.

The **Execution Layer** is where automations live and run — the actual scripts, scheduled tasks, browser automation routines, monitoring loops, and reactive workflows that the agent has built to serve you. Every action is logged, every decision is auditable, and every automation can be paused, modified, or rolled back.

The architecture is deliberately designed so that these layers are composable and persona-agnostic. The same system layer that powers a freelancer's Upwork scraper powers a developer's CI pipeline powers a consultant's email triage. The orchestrator simply configures different sub-agents and automations depending on who the user is and what they need. This means we can start with one persona and expand to others without rearchitecting the foundation.

---

## The Three Worlds We Serve

Shikigami launches with three tightly-defined user personas — not because these are the only people who would benefit, but because their pain is the most acute, their willingness to pay is the highest, and their use cases exercise the full depth of what a sovereign agent with its own server can do.

### World 1: Freelancers, Agencies, and the Upwork Hustle

Freelancers and small agencies live or die by their pipeline. Finding new clients, qualifying leads, writing proposals, tracking projects, managing invoices, maintaining relationships — it is a full-time job layered on top of the actual full-time job of delivering work. The tools exist — CRMs, project trackers, proposal generators — but they are all separate islands that require the human to manually shuttle information between them.

Shikigami collapses this operational overhead into a single intelligent layer. During onboarding, the agent connects to whatever the freelancer already uses — Notion, Obsidian, a spreadsheet, a formal CRM — or, if they have nothing, it provisions its own: an Obsidian vault backed by a database on the VPS, functioning as a personal CRM that the agent maintains and the user can browse. It connects to GitHub for code-related work. It connects to communication channels. And then it starts working.

The Upwork workflow is a perfect example of the agent's power. The user provides their Upwork credentials. The agent schedules a cron job that, every thirty minutes, launches a headless Chrome browser on the VPS, logs into Upwork, navigates the job feed, and scans for opportunities that match the user's skills and preferences. When it finds interesting jobs, it packages them — title, description, budget, client history, relevance score — and sends them to the user through their preferred messaging channel. The user reviews and taps "apply." The agent drafts a tailored proposal based on the job description, the user's portfolio, and what it has learned about the user's writing style and positioning. It sends the draft for approval. One more tap, and the proposal is submitted. The CRM updates automatically: new lead, proposal sent, date, job details, all logged.

But the value extends far beyond job hunting. The agent tracks active projects — deadlines, milestones, deliverables. It monitors client communications across channels and flags when a response is overdue or a commitment is at risk. It prepares weekly status summaries. It notices when a project is about to close and suggests follow-up or upsell opportunities. It maintains a knowledge graph of every client, every project, every skill demonstrated, every lesson learned — a compounding institutional memory that makes the freelancer sharper with every engagement.

For agencies, this scales to multiple team members, multiple client relationships, and multiple pipelines running in parallel — all coordinated by the same orchestrator. The agent becomes the operations layer that small agencies can't afford to staff with a human.

### World 2: Developers and the Remote Coding Cockpit

Developers are expensive. Their time is valuable. And an astonishing amount of it is consumed not by creative problem-solving but by mechanical overhead — setting up environments, writing boilerplate, running tests, debugging build failures, managing deployments. Shikigami's Developer Orchestrator exists to compress this overhead ruthlessly.

The core concept is environment mirroring. The developer connects their machine to Shikigami — the agent clones the development environment onto the VPS. Repository state, dependency configuration, environment variables, credentials, toolchain versions — everything needed to build and test the project is replicated on the agent's server. The agent then has the ability to run Claude Code, Codex, or other AI coding tools within this mirrored environment, with a GSD (Get Shit Done) plugin that keeps the coding agent focused and productive.

Here is where it gets transformative: the developer can walk away from their machine and the agent keeps working. They step out for lunch, go for a bike ride, take a nap — and from their phone, via Telegram or WhatsApp, they continue to direct the agent. "How's the auth refactor going?" The agent responds with a summary of changes made, tests passing, and any decisions that need human input. "The login endpoint should use JWT instead of session tokens." The agent adjusts the implementation. "Show me the diff." The agent sends a formatted code diff right there in the chat. "Looks good, merge it." Done.

This is not remote desktop. This is not SSH from a phone. This is a conversational interface to a fully autonomous development process — one where the agent handles the coding, testing, and iteration loop while the human retains architectural control and decision authority through the messaging channel that fits in their pocket. The developer's role shifts from writing every line of code to being the technical director who guides, reviews, and approves.

The GitHub integration is essential here. The agent works within the standard git workflow — branches, commits, pull requests, code reviews. It can push code, open PRs, respond to review comments, and trigger CI pipelines. The guardrails are built in: no force-pushes to main, no deployments without approval, no credential exposure. The developer's existing engineering practices are respected and reinforced, not bypassed.

Over time, the agent learns the codebase. It knows which modules are fragile, which tests are flaky, which patterns the developer prefers. It becomes a pair programmer with perfect memory and infinite patience — one that works while you sleep and asks smart questions when you wake up.

### World 3: Client Communications Across Every Channel

The third world is the universal pain shared by all three personas but acute enough to stand on its own: managing client communications across a chaotic landscape of channels. Emails, WhatsApp, Telegram, Instagram DMs, Slack, sometimes even SMS — clients reach out wherever is convenient for them, and the professional is expected to be present, responsive, and contextually aware on all of them.

Shikigami's Client Communications layer applies the same pattern it uses for Upwork — credential connection, scheduled monitoring, intelligent triage, draft-and-approve workflow — but generalized across every communication channel. The user authorizes the agent to monitor their email inbox, their WhatsApp Business account, their Telegram, their Instagram DMs. The agent watches all of them, classifies incoming messages by urgency and intent, and routes them through a unified triage pipeline.

A new inquiry from a potential client on Instagram? The agent flags it, enriches it with whatever public information it can find about the person, drafts a warm response in the user's voice, and sends it to WhatsApp for approval. A client on WhatsApp asking about project status? The agent pulls the latest data from the CRM and project tracker, drafts a concise update, stages it for review. An email thread that has gone cold for a week? The agent notices, drafts a follow-up nudge, and queues it. In every case, the human sees the draft, taps approve or edits, and the message goes out through the original channel. The agent never auto-sends on high-stakes communications. Control is absolute.

What makes this more than a multi-channel inbox is the People Memory layer underneath it. The agent maintains a living profile for every person the user interacts with — assembled from every message, email, meeting note, and transaction across all channels. When a client named Maria sends a message, the agent already knows: she's the CEO of a design studio in Barcelona, she hired you for a branding project last year that came in under budget, she prefers WhatsApp for quick questions and email for formal deliverables, and she mentioned her company is expanding into the US market. This context is surfaced automatically, turning every interaction from a cold lookup into a warm, informed exchange.

The same infrastructure that powers client communications today will later expand to handle audio messages, video clips, image attachments, and document processing — parsing a voice note into a text summary, extracting action items from a video message, OCR-ing a photo of a whiteboard. These are roadmap capabilities that the architecture supports from day one, even though the initial release focuses on text-based communications.

---

## Security From Day Zero

Security is not a feature we add later. It is a foundational architectural constraint that shapes every decision from the first line of code. When a user gives Shikigami access to their email, their code repositories, their client communications, and their financial tools, they are extending an extraordinary degree of trust. That trust must be earned through engineering rigor, not marketing promises.

**Sole-owner access.** Each VPS is a single-tenant environment. Only the user who created the agent has access to the machine, the data, and the agent's memory. There is no shared infrastructure between users beyond the orchestration control plane. No other user, no Shikigami employee, and no other agent can reach into your environment. The VPS is yours. The data on it is yours. The agent serves you and only you.

**Authentication and access control.** The agent's VPS is accessible only through authenticated, encrypted channels. SSH access is locked to the owner's keys. The web dashboard is behind authentication with mandatory two-factor. API access to the agent requires token-based auth with scoped permissions. Every integration credential — OAuth tokens, API keys, platform passwords — is stored encrypted at rest on the VPS, never on our central infrastructure. If the user revokes access, the credentials are wiped immediately.

**Principle of least privilege for agent actions.** The agent operates under a tiered permission model. It can read freely — scanning emails, monitoring channels, gathering context — because that's how it understands your world. But it cannot act on sensitive channels without explicit approval. It cannot send messages, push code, make purchases, or modify production systems without the user's confirmation. The tiers are configurable: power users can loosen the reins on low-risk actions; cautious users can require approval for everything. The default is conservative.

**Audit trail and rollback.** Every action the agent takes is logged to an append-only audit trail on the VPS. What it read, what it drafted, what it executed, when, and why. The user can query this log at any time — "what did you do today?" — and get a complete, transparent accounting. The VPS supports filesystem snapshots and Docker container versioning, so if the agent makes a change that causes problems — a bad code deploy, a misconfigured cron job, a broken dashboard update — the user can roll back to a known good state in seconds.

**Credential isolation.** When the agent needs to log into Upwork, or access a Gmail account, or authenticate with GitHub, those credentials live in an encrypted vault on the user's VPS. They are never transmitted to our central servers, never shared across environments, never accessible to anyone but the user's own agent. If a user deletes their account, the VPS is destroyed and the credentials go with it. There is no data retention on our side.

**Network security.** The VPS runs in an isolated network segment with strict firewall rules. Inbound access is limited to the authenticated channels described above. Outbound access is unrestricted — the agent needs to reach external services — but all outbound traffic is logged and anomaly-detected. If the agent suddenly starts making requests to domains it has never contacted before, the monitoring layer flags it.

**The security contract is simple: your agent is an extension of you, and it is protected with the same rigor you would expect for your own machine.** We will never sacrifice security for convenience, and we will never ask users to trust us with data we don't need to hold.

---

## The Architecture — Designed for Expansion

The three worlds we serve at launch — freelance operations, developer orchestration, and client communications — are not three separate products. They are three configurations of the same underlying architecture. This is a deliberate design decision that shapes everything: how we build, how we scale, and how we add new capabilities without rearchitecting the system.

At the core, every Shikigami instance is the same: an OpenClaw-powered orchestrator agent running on a VPS, with a self-modifying web interface, a multi-channel communication layer, an encrypted credential vault, a local database, and a cron-based task scheduler. What differentiates one user's instance from another is not the infrastructure — it is the configuration. Which sub-agents are active. Which integrations are connected. Which automations are running. Which skills the agent has loaded.

This means adding a new vertical — say, e-commerce store management, or real estate pipeline tracking, or content creation workflow — is not a matter of building a new product. It is a matter of defining new sub-agent templates, new integration connectors, and new onboarding flows that configure the same underlying system. The freelancer's Upwork scraper and the developer's CI pipeline and the consultant's email triage all run on the same execution layer, scheduled by the same cron system, monitored by the same audit trail, and controlled through the same approval interface.

The skill system is how this extensibility manifests to the user. Skills are modular capability packages — recipes for connecting to specific platforms, performing specific workflows, or processing specific data types. Parsing audio messages into text. Extracting action items from video. OCR on images. Generating reports from structured data. Each skill can be developed independently, tested in isolation, and installed on any user's VPS by the agent itself. The initial launch ships with a focused set of skills covering the three core verticals. Over time, the skill library grows — built by us, by the community, and by the agents themselves as they solve new problems for their users and package those solutions for reuse.

The GitHub integration deserves special mention as a cross-cutting concern that benefits all three verticals. For developers, it is obviously central — code management, PR workflows, CI/CD. For freelancers and agencies, it is a project delivery mechanism — managing client repositories, tracking technical deliverables. For the communications layer, it can be a source of context — pulling project status from commit history and issue trackers to enrich client updates. A single integration, configured differently depending on the user's world, powering multiple value streams through the same architecture.

---

## Trust, Control, and the Approval Pattern

The single most important design principle in Shikigami is that the human is always in control. Every user we've studied, every spec we've analyzed, reveals the same non-negotiable demand: the agent must never act without permission on anything that matters. The word "approve" is the heartbeat of this product.

We implement this through a tiered action model. Low-risk actions — organizing files, fetching context, preparing summaries, scanning inboxes — happen autonomously and silently. Medium-risk actions — drafting emails, drafting proposals, scheduling meetings, creating tasks, updating the dashboard — are staged for review and one-tap approval. High-risk actions — sending messages to clients, pushing code, submitting proposals on Upwork, making financial transactions, modifying production systems — require explicit, deliberate confirmation with full context presented.

The approval interface is channel-native. If you're in Telegram, approvals come as inline messages with quick-reply buttons. If you're on the web dashboard, they appear in an approval queue with full context panels. If you're in WhatsApp, the agent adapts to that platform's interaction patterns. The goal is that approving an action should never take more than two taps and five seconds — fast enough that the human stays in the loop without it feeling like a bottleneck.

---

## The Business Model

Each Shikigami user runs on real infrastructure — a dedicated VPS, LLM API calls, persistent storage, and integration bandwidth. The pricing reflects this. We serve the high end of the market first: freelancers running multi-client practices, agencies that need operational leverage, developers who want an autonomous coding partner, and consultants drowning in client communications. These users will pay a meaningful monthly fee — $49 to $149 depending on compute needs and agent capabilities — because the value proposition is measured in hours reclaimed per week, not features per dollar.

The growth model is organic and viral. When your agent finds you a perfect Upwork gig and submits a proposal that wins while you were at lunch, you tell people. When it sends a follow-up email to a cold lead that converts into a five-figure project, you tell people. When a developer ships a feature from their phone while walking their dog, they tell people. The product sells itself through the visible competence it grants its users.

---

## Where We Start

The vision is expansive. The execution starts focused. We pick one of the three worlds — likely Client Communications, as it is the most universal pain, the quickest to demonstrate value, and the foundation that the other two verticals build upon — and we make it feel like magic. One agent. One VPS. One killer workflow: the agent monitors your email and messaging channels, triages incoming communications, drafts responses in your voice, maintains a living knowledge base of every contact, and delivers a daily briefing of what happened, what's pending, and what needs your attention.

Once Client Communications is airtight, we expand to Freelance Operations — adding the Upwork scraper, the CRM layer, the proposal drafter, and the project tracker. Then Developer Orchestration — the environment mirroring, the remote coding cockpit, the GitHub integration, the conversational code review. Each expansion is a new configuration of the same architecture, not a new product.

The foundation is OpenClaw. The product is Shikigami. The architecture is designed for the long game. And the promise remains simple: describe your world, and we'll build you a spirit that runs it.
