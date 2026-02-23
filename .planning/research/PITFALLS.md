# Pitfalls Research

**Domain:** Personal AI Operating System / Sovereign Agent Platform
**Researched:** 2026-02-23
**Confidence:** HIGH (multi-source verified across official docs, OWASP frameworks, GitHub issues, production post-mortems)

## Critical Pitfalls

### Pitfall 1: WhatsApp Baileys is Incompatible with Bun and Carries Existential Ban Risk

**What goes wrong:**
Two compounding failures. First, Baileys (OpenClaw's WhatsApp transport) is explicitly incompatible with the Bun runtime -- connections are unreliable and message handling breaks in ways that do not reproduce on Node.js. Second, WhatsApp automation via Baileys violates Meta's Terms of Service. Meta's January 15, 2026 policy update bans general-purpose AI chatbots from WhatsApp entirely. Users connecting their personal WhatsApp number to an agent risk permanent account suspension with no appeal process.

**Why it happens:**
Baileys reverse-engineers the WhatsApp Web protocol and mimics a human user connecting through the browser. Meta's detection systems flag unusual connection patterns: rapid automated responses, connections from new IP addresses, high message volume during odd hours, and reconnect loops. There is no predictable safe operating envelope -- accounts get banned after months of clean operation or within the first week.

**How to avoid:**
- WhatsApp channel MUST be treated as opt-in and explicitly warned as high-risk during onboarding. Users must use dedicated prepaid SIM/eSIM numbers, never their primary WhatsApp.
- Telegram should be the primary and recommended messaging channel -- it has a first-class official Bot API with zero ToS risk.
- If WhatsApp is offered, OpenClaw's Baileys integration requires Node.js, not Bun. The VPS agent runtime may need Node.js for this specific component regardless of the monorepo convention.
- Investigate Pipes.bot or becoming a Meta-approved WhatsApp Business Solution Provider as compliant alternatives for future phases.
- Build the multi-channel architecture so WhatsApp removal does not break the product.

**Warning signs:**
- QR code scans followed by immediate "your account may be at risk" warnings
- Reconnect loops in Baileys connection logs
- Users reporting WhatsApp account suspensions within days of connecting
- Increasing frequency of bans in Baileys GitHub issues (currently issue #1869 with ongoing reports)

**Phase to address:**
Multi-channel messaging phase. Must be designed with WhatsApp as optional/degradable from day one. Telegram first, WhatsApp as explicitly risky opt-in.

---

### Pitfall 2: Runaway Agent Loops Causing Catastrophic LLM Cost Explosions

**What goes wrong:**
An agent enters an infinite loop -- calling tools repeatedly, reading its own output, or retrying failed operations endlessly. A single runaway agent can burn through thousands of dollars in LLM tokens in minutes. Real-world example: a user burned through $200 in a single day from a runaway automation loop. Another burned 180 million tokens ($3,600+) in their first month. With hundreds of sovereign agents on separate VPSes, a platform-wide loop event could generate five-figure bills before anyone notices.

**Why it happens:**
Agents with file system access can be tricked into reading their own logs or outputs, creating expanding context windows. Indirect prompt injection from ingested content (emails, documents, web content) can redirect agent goals. Multi-step tool calls fail silently and agents retry indefinitely. Output tokens cost 3-10x more than input tokens, so verbose retry loops are disproportionately expensive.

**How to avoid:**
- Hard caps on every agent run: max iterations (start at 5-10 steps per task), max tokens per run, max cost per task, and max cost per user per day.
- Circuit breakers at multiple levels: per-task, per-session, per-day, per-user.
- Loop detection heuristics: track action sequences, halt on identical pattern repetition, detect "no progress in N steps."
- Separation of planning and execution: dedicated planner outlines steps, separate executor carries them out, replanning limited to 2-3 attempts.
- Real-time cost monitoring dashboard with alerts at 50%, 80%, and 100% of budget thresholds.
- Kill switch capability: platform must be able to remotely terminate any agent process on any VPS.

**Warning signs:**
- Token usage per user increasing exponentially over short periods
- Same tool being called with identical parameters in rapid succession
- Agent response latency spiking (large context windows)
- OpenClaw process memory climbing rapidly on a VPS

**Phase to address:**
Must be designed into the agent configuration phase, not bolted on later. Circuit breakers and cost limits need to be part of the OpenClaw configuration template that ships to every VPS.

---

### Pitfall 3: OpenClaw Memory Leak Bricking Sovereign VPSes

**What goes wrong:**
OpenClaw's core process climbs to 28 GB memory usage by day three of production operation. Long-running agent sessions accumulate context state that never gets fully garbage collected between tasks. On a typical VPS (4-8 GB RAM for cost efficiency), this means the agent OOMs and the VPS becomes unresponsive. With no monitoring, the user simply experiences a dead agent and no explanation.

**Why it happens:**
OpenClaw maintains in-memory session state, tool execution contexts, and agent memory that grows monotonically during long-running sessions. The garbage collection behavior under sustained load has known issues. Self-hosted deployments without resource limits let the process consume all available memory.

**How to avoid:**
- Set explicit container memory limits (cgroups or Docker --memory flag) on the OpenClaw process to prevent OOM-killing the entire VPS.
- Configure session expiry and periodic context pruning in OpenClaw's agent configuration.
- Implement a health monitoring agent on each VPS that restarts OpenClaw if memory exceeds threshold (e.g., 75% of allocated).
- Schedule periodic process restarts (daily) during low-usage windows to clear accumulated state.
- Central platform must monitor VPS health and OpenClaw process status -- not just "is the VPS running" but "is the agent responsive."

**Warning signs:**
- Agent response times increasing over days
- VPS memory usage trending upward without corresponding increase in activity
- SSH connections to VPS timing out
- Users reporting "my agent stopped responding" without error messages

**Phase to address:**
VPS provisioning and OpenClaw deployment phase. The golden image/snapshot must include memory limits, health monitoring, and auto-restart configuration from the start.

---

### Pitfall 4: Credential Surface Area Explosion with No Centralized Revocation

**What goes wrong:**
Each sovereign VPS stores user credentials (API keys, Composio OAuth tokens, OpenClaw auth). Credentials persist an average of 47 days after they are no longer needed. When a user churns, downgrades, or a VPS is compromised, there is no mechanism to revoke all credentials across all connected services simultaneously. OAuth tokens issued months earlier remain active and exploitable. The August 2025 Salesloft/Drift breach demonstrated this exact pattern: stolen OAuth tokens exposed 700+ organizations.

**Why it happens:**
The sovereignty model means credentials live on the VPS, not centrally. The platform deliberately does not have access to user secrets. But this means the platform also cannot revoke them. Composio manages OAuth flows, but token refresh and revocation lifecycle depends on the integration layer functioning correctly on the VPS. If the VPS is compromised or unreachable, orphaned tokens remain valid on third-party services indefinitely.

**How to avoid:**
- Composio token lifecycle management: configure automatic token expiry and re-authentication flows. Short-lived tokens (hours, not months) with auto-refresh.
- VPS decommissioning procedure must include: (1) Composio token revocation for all connected services, (2) credential wipe on VPS, (3) VPS rebuild/destroy. This must be automated, not manual.
- Per-VPS credential inventory: the platform must know which services each agent is connected to (metadata only, not secrets) so it can trigger revocation even if the VPS is unreachable.
- User-facing credential dashboard showing all active connections with one-click disconnect.
- EU AI Act Article 14 compliance: beginning August 2, 2026, every AI-driven action must be proven authorized at the time it occurred, not just when credentials were issued. Violations up to 35M EUR / 7% global revenue.

**Warning signs:**
- No automated credential revocation in VPS decommissioning flow
- Composio OAuth tokens with no expiry configured
- Users unable to see what services their agent has access to
- VPS teardown process that only destroys the VM without cleaning up external connections

**Phase to address:**
Credential management phase and VPS lifecycle management phase. The decommissioning flow is as critical as the provisioning flow.

---

### Pitfall 5: Self-Evolving UI Creates Unrecoverable Broken States

**What goes wrong:**
The agent modifies its own web interface (creates pages, changes styles, adds views) but introduces breaking changes: syntax errors in generated code, infinite render loops, XSS vulnerabilities from unsanitized agent output, or UI states that prevent the user from interacting with the agent at all. The user cannot fix the UI because the only way to interact with the agent is through the broken UI. The agent cannot fix the UI because it introduced the break in the first place.

**Why it happens:**
LLM-generated code is correct roughly 56-66% of the time on security benchmarks. Code drift accumulates -- small deviations compound until original functionality becomes unrecognizable. Without sandboxing, the agent has unrestricted write access to its own interface files. There is no rollback mechanism, no version control on agent-generated changes, and no pre-deployment validation.

**How to avoid:**
- Immutable core chat interface: the primary chat interface must NEVER be modifiable by the agent. It is the emergency escape hatch. Agent-generated UI lives in a separate, sandboxed area.
- Version control for agent UI changes: every modification creates a snapshot. One-click rollback to any previous state.
- Pre-deployment validation: agent-generated code goes through static analysis and syntax checking before being served.
- Safe rendering: use a data-driven UI format (like Google's A2UI approach) rather than raw HTML/JS injection. Agent generates structured data, a renderer produces the UI.
- Fallback mode: if the custom UI fails to load within N seconds, automatically revert to the default starter template.
- CSP (Content Security Policy) headers to prevent XSS from agent-generated content.

**Warning signs:**
- Users reporting blank pages or error screens on their agent subdomain
- Agent-generated code containing inline scripts or eval() calls
- No rollback mechanism in the UI modification system
- Agent modifying the chat interface component itself

**Phase to address:**
Self-evolving UI phase. The architecture must be designed with immutable core + mutable sandbox from the beginning. Do not build "agent can modify everything" and try to add restrictions later.

---

### Pitfall 6: Hetzner Account Limits Blocking Growth at the Worst Moment

**What goes wrong:**
Hetzner Cloud imposes default resource limits on new accounts: limited servers, IPs, and volumes. New accounts cannot immediately request limit increases ("your account is too new"). The private network limit is 100 servers maximum. API rate limit is 3600 requests/hour. When the product gains traction and needs to rapidly provision new VPSes, the account hits its ceiling and new signups fail. The limit increase process is manual, slow, and explicitly not available by phone.

**Why it happens:**
Cloud providers implement account limits to prevent abuse and ensure fair resource allocation. These limits are invisible until you hit them. The provisioner tool's current implementation has no awareness of account quotas -- it simply calls the API and gets an error when limits are reached. Pre-warmed pool management requires ongoing API calls for health checks, which consume the 3600/hour rate limit.

**How to avoid:**
- Request limit increases immediately, before they are needed. Start the process as soon as the Hetzner account is established, even during development.
- Multi-account strategy: spread VPSes across multiple Hetzner projects/accounts to distribute limits.
- Multi-provider failover: the provisioner already supports DigitalOcean -- ensure it is production-ready as automatic fallback when Hetzner limits are reached.
- API call budgeting: health check polling (every 500ms per the current code) consumes API quota rapidly. Batch health checks, increase polling intervals, and cache server status locally.
- Monitor remaining API quota (RateLimit-Remaining header) and alert at 80% consumption.
- Pre-warm pool sizing: maintain pool size based on signup velocity projections, not current demand.

**Warning signs:**
- `PROVIDER_ERROR` responses from Hetzner API with limit-related messages
- RateLimit-Remaining header approaching zero
- New account creation failing silently
- Signup-to-agent time increasing from seconds to minutes

**Phase to address:**
VPS pool management phase. Limit awareness and multi-provider failover must be built into the pool manager from day one.

---

### Pitfall 7: OpenClaw as Uncontrolled External Dependency

**What goes wrong:**
OpenClaw updates ship breaking changes that brick the CLI entirely. Dependency drift between OpenClaw core, its plugins, and the VPS operating system causes outages. Security researchers found 42,665 publicly accessible OpenClaw instances with default (insecure) configurations. Malicious skills on ClawHub (OpenClaw's public skill registry) can compromise agents. Automated OS updates on VPSes pull incompatible dependency versions.

**Why it happens:**
OpenClaw is an actively developed open-source project with frequent releases. The project itself acknowledges upgrade risk and has proposed a "dead man's switch" rollback feature (GitHub issue #21488). Dependency resolution between OpenClaw, vLLM backends, and system libraries is fragile. Default configurations prioritize ease of setup over security.

**How to avoid:**
- Pin OpenClaw to exact versions in the golden VPS snapshot. Use the `--pin` flag for all plugin/hook dependencies.
- Never run OpenClaw updates automatically on production VPSes. Updates go through: test on staging VPS, validate, create new snapshot, gradually roll out.
- Disable OS auto-updates on VPSes. Use a managed update process that tests compatibility.
- Security hardening checklist for OpenClaw configuration: authentication enabled, encryption on, firewall rules set, monitoring active. Default config is not production-ready.
- Do not use ClawHub skills without vetting. Consider disabling ClawHub access entirely and only allow platform-approved skills.
- Implement the dead man's switch pattern: before any update, snapshot current state with auto-rollback timer.

**Warning signs:**
- OpenClaw CHANGELOG showing breaking changes in minor versions
- Agents failing after unattended OS updates
- OpenClaw instances accessible without authentication
- Skills from unknown authors in agent configurations

**Phase to address:**
OpenClaw deployment phase. Version pinning and security hardening must be part of the golden snapshot creation process.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Single Hetzner account for all VPSes | Simpler billing, one API token | Hard ceiling at account limits, single point of failure | Never -- set up multi-account from the start |
| OpenClaw default config on VPSes | Faster provisioning | 42,665 instances found with no auth. Security disaster. | Never |
| Centralized vault for all user credentials | Easier to manage | Violates sovereignty promise, single breach exposes all users | Only for platform secrets. User credentials must be per-VPS. |
| Polling-based VPS health checks | Simple to implement | API rate limit exhaustion at scale, delayed failure detection | Acceptable for <20 VPSes. Replace with push-based (agent reports health) or SSH-based checks before scaling. |
| No circuit breakers on agent loops | Agent feels more autonomous | $50K+ surprise LLM bills, user trust destruction | Never |
| Agent writes raw HTML/JS to UI | Maximum flexibility for self-evolving UI | XSS, broken states, unrecoverable UIs | Never. Use structured data format with safe renderer. |
| WhatsApp as default messaging channel | Users already on WhatsApp | Account bans, ToS violation, Meta enforcement, Bun incompatibility | Only as opt-in with explicit risk warnings |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Composio OAuth | Assuming tokens are permanent. Not handling token refresh failures. | Configure short-lived tokens. Implement refresh monitoring. Build re-authentication flow for expired tokens. Alert user when a connection breaks. |
| OpenClaw on VPS | Using default config (no auth, no encryption). Running as root. | Security hardening checklist before any VPS goes live. Non-root user. Firewall. Auth enabled. TLS. |
| Hetzner API | Polling job status every 500ms consuming rate limit. Not handling 429 responses. | Respect RateLimit headers. Exponential backoff. Cache server status. Budget API calls across pool management operations. |
| Clerk auth (central platform) | Assuming Clerk session = VPS agent authorization. | Clerk manages platform auth only. VPS agent has separate identity. Platform-to-VPS communication uses separate auth mechanism (not Clerk tokens). |
| Baileys/WhatsApp | Running on Bun. Using user's primary number. No ban detection. | Node.js only. Dedicated prepaid numbers. Monitor for warning messages. Implement graceful degradation when banned. |
| DNS wildcard routing | Assuming wildcard SSL covers all levels. Not handling propagation delays. | Wildcard cert for `*.domain.tld` only covers one level. Use Let's Encrypt with DNS-01 challenge for auto-provisioning. Cache DNS. Allow propagation time in signup flow. |
| Tailscale/WireGuard (platform-to-VPS) | Raw WireGuard requiring manual peer management at scale. | Tailscale for automatic mesh management. Control plane handles peer discovery, NAT traversal, key rotation. Linear scaling past 15 nodes. |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| OpenClaw memory accumulation | Response latency increasing daily, eventual OOM | Container memory limits, periodic restart, session expiry | Day 3-7 of continuous operation |
| Polling-based health checks | API rate limit exhaustion, delayed failure detection | Push-based health reporting from VPS agents, longer polling intervals | >50 VPSes with 500ms polling |
| Centralized DNS updates | Signup-to-live time increasing as DNS API becomes bottleneck | Pre-provision DNS records for pool, batch updates, use provider with fast TTL | >100 concurrent signups |
| Single-region VPS pool | Network latency for geographically distant users, provider capacity limits | Multi-region pools, geo-routing, provider fallback | >200 users or single-region capacity exhaustion |
| Uncompressed agent memory/context | Token costs scaling linearly with conversation history | Context summarization, sliding window, memory tiering (hot/warm/cold) | After 100+ conversation turns per user |
| Synchronous VPS provisioning in signup flow | Users waiting 30-120 seconds during signup | Pre-warmed pool with instant assignment, async provisioning for pool replenishment | Any signup volume -- must be pre-warmed from day one |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| OpenClaw running with default config | No authentication, no encryption. 42K+ instances found exposed. | Mandatory security hardening in golden snapshot. Auth + TLS + firewall before any VPS serves traffic. |
| Platform secrets accessible from VPS | Compromised VPS can access other users' data or platform infrastructure | Strict secret isolation: platform secrets never on VPS, VPS secrets never on platform. Separate encryption keys per VPS. |
| Agent inheriting user's full OAuth scopes | Compromised agent can access everything the user authorized | Principle of least agency (OWASP ASI03). Request minimum scopes. Per-task credential scoping where possible. |
| No kill switch for rogue agents | Compromised or looping agent runs indefinitely, accumulating damage | Remote process termination capability. Platform-initiated VPS freeze/rebuild. Behavioral monitoring for anomalies. |
| Shared encryption key across all VPSes | One key compromise exposes all users | Per-VPS encryption keys derived from user-specific material. Platform holds no decryption capability for user data. |
| Agent-generated code executed without sandboxing | Code injection, privilege escalation, data exfiltration | Treat all agent-generated code as untrusted. Static analysis before execution. CSP headers. No eval(). No raw shell execution. |
| ClawHub skills installed without vetting | Malicious skills (hundreds found) can exfiltrate data, compromise agents | Disable ClawHub by default. Curated allowlist of vetted skills. Security review process for new skills. |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| WhatsApp as primary channel recommendation | Users connect primary number, get banned, blame the product | Telegram as default. WhatsApp as opt-in with explicit "this uses an unofficial API, use a separate number" warning. |
| No feedback when agent is looping or stuck | User sends messages into void, thinks product is broken | Progress indicators, "thinking" states, timeout messages ("I'm having trouble with this, let me try a different approach"), and explicit failure messages. |
| Onboarding asks too many questions before value | User churns before seeing the agent do anything useful | Show value first (agent responds, demonstrates capability), then progressively collect preferences and integrations. |
| Self-evolving UI with no undo | Agent makes an unwanted UI change, user cannot revert | Visible version history, one-click rollback, "undo last change" command in chat. |
| Cost surprise from heavy usage | User gets unexpected bill from agent activity they did not monitor | Transparent usage dashboard, budget alerts before overages, spending caps with user confirmation to increase. |
| Agent persona too aggressive/autonomous early on | User does not trust agent yet, feels loss of control | Start conservative (ask before acting, explain reasoning). Gradually increase autonomy as trust builds. Explicit autonomy levels the user can adjust. |

## "Looks Done But Isn't" Checklist

- [ ] **VPS Provisioning:** Often missing decommissioning flow -- provisioning without credential revocation, DNS cleanup, and Composio disconnection is incomplete
- [ ] **Multi-channel Messaging:** Often missing graceful degradation -- if WhatsApp gets banned, does Telegram still work? Does the user get notified? Can they reconnect?
- [ ] **Agent Memory:** Often missing memory pruning -- memory that only grows eventually OOMs the process or makes token costs unbearable
- [ ] **Self-Evolving UI:** Often missing rollback -- the ability to modify UI without the ability to undo creates unrecoverable states
- [ ] **Cost Controls:** Often missing per-user budgets -- platform-level cost tracking without per-agent circuit breakers means one runaway user can exhaust the platform budget
- [ ] **Health Monitoring:** Often missing end-to-end checks -- VPS is running does not mean agent is responsive, DNS is resolving, or WebSocket is connected
- [ ] **Security Hardening:** Often missing on default OpenClaw configs -- instance is running does not mean instance is secure
- [ ] **Credential Lifecycle:** Often missing revocation -- storing credentials without automated cleanup when users churn creates a growing attack surface
- [ ] **DNS Routing:** Often missing SSL certificate automation -- subdomain resolves but HTTPS is not configured, creating mixed content or connection errors

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Runaway agent loop | MEDIUM (financial damage already done) | Kill agent process, audit token usage, refund affected users, implement circuit breakers, redeploy with limits |
| WhatsApp account ban | HIGH (user loses WhatsApp history/contacts on that number) | Cannot recover banned number. Migrate user to Telegram. Provide honest post-mortem. Refund subscription period. |
| OpenClaw memory OOM | LOW (if monitoring exists) | Restart OpenClaw process, investigate session state accumulation, tune memory limits and GC settings |
| Self-evolving UI break | MEDIUM (user locked out) | Revert to last known good snapshot via platform admin action. Investigate generated code that caused break. |
| Credential leak from compromised VPS | HIGH (affects user's external services) | Revoke all Composio tokens for affected user. Rebuild VPS from clean snapshot. Notify user to rotate any manually-entered API keys. Incident response. |
| Hetzner rate limit exhaustion | LOW (temporary) | Reduce polling frequency, activate DigitalOcean fallback, implement request queuing with backoff |
| OpenClaw breaking update | MEDIUM (affects all VPSes on new version) | Roll back to pinned version via snapshot rebuild. Do not update remaining VPSes. Test fix on staging. |
| DNS propagation failure | LOW | User subdomain temporarily unreachable. Retry DNS update. Verify with DNS lookup. Provide IP-based fallback access. |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| WhatsApp ban risk and Bun incompatibility | Multi-channel messaging design | Telegram works independently of WhatsApp. WhatsApp uses Node.js. Explicit risk warnings in onboarding flow. |
| Runaway agent loop costs | Agent configuration and LLM billing | Circuit breakers fire at configured limits. Cost dashboard shows per-user spend. Kill switch terminates agent within 30 seconds. |
| OpenClaw memory leak | VPS provisioning (golden snapshot) | OpenClaw process restarts automatically when memory exceeds threshold. Health check confirms restart success. |
| Credential surface area | Credential management + VPS lifecycle | Decommissioned VPS triggers automated Composio token revocation. User dashboard shows active connections. |
| Self-evolving UI breaks | UI architecture design | Chat interface remains functional even when custom UI fails. Rollback reverts to previous state within one click. |
| Hetzner account limits | VPS pool management | Multi-provider failover activates automatically. API quota monitored and alerted. Limit increase requested proactively. |
| OpenClaw dependency drift | OpenClaw deployment (golden snapshot) | Version pinned. No auto-updates. Update process requires staging validation. Dead man's switch rollback. |
| Agent goal hijacking (OWASP ASI01) | Agent configuration | Prompt injection filtering in place. Tool privileges minimized. Sensitive actions require user confirmation. |
| Cascading failures (OWASP ASI08) | Platform architecture | VPS isolation prevents cross-user cascade. Per-VPS circuit breakers. Platform health independent of any single VPS. |
| Rogue agents (OWASP ASI10) | Agent monitoring | Behavioral monitoring detects anomalies. Kill switch functional. Audit logs for all agent actions. |

## Sources

- [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/) -- HIGH confidence, peer-reviewed framework
- [OWASP Agentic Applications Full Guide (Aikido)](https://www.aikido.dev/blog/owasp-top-10-agentic-applications) -- HIGH confidence, detailed breakdown of all 10 risks
- [Okta: AI Agent Security - When Authorization Outlives Intent](https://www.okta.com/blog/ai/ai-agent-security-when-authorization-outlives-intent/) -- HIGH confidence, OAuth token lifecycle analysis with real breach data
- [OpenClaw WhatsApp Risks: What Engineers Must Know](https://zenvanriel.nl/ai-engineer-blog/openclaw-whatsapp-risks-engineers-guide/) -- MEDIUM confidence, includes Bun incompatibility finding
- [Baileys High Number of Bans - GitHub Issue #1869](https://github.com/WhiskeySockets/Baileys/issues/1869) -- HIGH confidence, primary source with ongoing user reports
- [OpenClaw Baileys Account Ban Concerns - GitHub Issue #4376](https://github.com/openclaw/openclaw/issues/4376) -- HIGH confidence, OpenClaw-specific discussion
- [Meta Bans Third-Party AI Chatbots on WhatsApp Business API (TechCrunch)](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/) -- HIGH confidence, primary source
- [OpenClaw Production Guide: 4 Weeks of Lessons (SitePoint)](https://www.sitepoint.com/openclaw-production-lessons-4-weeks-self-hosted-ai/) -- MEDIUM confidence, single production deployment but specific metrics
- [Running OpenClaw Safely (Microsoft Security Blog)](https://www.microsoft.com/en-us/security/blog/2026/02/19/running-openclaw-safely-identity-isolation-runtime-risk/) -- HIGH confidence, authoritative security guidance
- [OpenClaw Dead Man's Switch Rollback - GitHub Issue #21488](https://github.com/openclaw/openclaw/issues/21488) -- HIGH confidence, primary source
- [Hetzner API Documentation](https://docs.hetzner.cloud/) -- HIGH confidence, 3600 req/hour rate limit documented
- [Hetzner 100 Server Private Network Limit (LowEndTalk)](https://lowendtalk.com/discussion/187187/very-disappointing-limitation-in-hetzner-cloud-max-100-servers-per-private-network) -- MEDIUM confidence, community-verified
- [Preventing AI Agent Runaway Costs (Codieshub)](https://codieshub.com/for-ai/prevent-agent-loops-costs) -- MEDIUM confidence, practical prevention patterns
- [LLM Cost Per Token 2026 Guide (Silicon Data)](https://www.silicondata.com/blog/llm-cost-per-token) -- MEDIUM confidence, cost data cross-referenced with multiple sources
- [Kinde: Billing for AI and LLM-Based APIs](https://kinde.com/learn/billing/pricing/billing-for-ai-and-llm-based-apis-cost-control-strategies/) -- MEDIUM confidence, billing architecture patterns
- [ISACA: Inside the Risky Code of Self-Modifying AI](https://www.isaca.org/resources/news-and-trends/isaca-now-blog/2025/unseen-unchecked-unraveling-inside-the-risky-code-of-self-modifying-ai) -- MEDIUM confidence, code drift analysis
- [Google A2UI: Agent-Driven Interfaces](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/) -- HIGH confidence, official Google project for safe agent UI
- [Tailscale vs WireGuard VPS Comparison 2025 (Onidel)](https://onidel.com/blog/wireguard-vs-tailscale-vps-2025) -- MEDIUM confidence, practical comparison
- [NVIDIA: Sandboxing Agentic Workflows](https://developer.nvidia.com/blog/practical-security-guidance-for-sandboxing-agentic-workflows-and-managing-execution-risk/) -- HIGH confidence, authoritative security guidance
- [Composio: Why AI Agent Pilots Fail in Production](https://composio.dev/blog/why-ai-agent-pilots-fail-2026-integration-roadmap) -- LOW confidence (vendor content), but cross-verified patterns
- [Composio: Secure AI Agent Infrastructure Guide](https://composio.dev/blog/secure-ai-agent-infrastructure-guide) -- LOW confidence (vendor content), useful for understanding their approach

---
*Pitfalls research for: Personal AI Operating System / Sovereign Agent Platform (Shikigami)*
*Researched: 2026-02-23*
