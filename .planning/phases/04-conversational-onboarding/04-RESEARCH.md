# Phase 4: Conversational Onboarding - Research

**Researched:** 2026-02-24
**Domain:** OpenClaw agent bootstrapping, conversational onboarding via SOUL.md/BOOTSTRAP.md, persistent user memory, adaptive conversation flow
**Confidence:** HIGH

## Summary

Phase 4 implements the first conversation a user has with their Shikigami spirit after VPS provisioning. The user lands on their subdomain (`name.shikigami.dev`), the Shrine chat interface loads, WebSocket connects to OpenClaw, and the agent introduces itself with the spirit persona, asks adaptive questions to learn about the user, stores responses in persistent memory, and transitions to normal operation.

The key architectural insight is that OpenClaw has a native bootstrapping mechanism: a `BOOTSTRAP.md` file placed in the agent workspace is injected into the system prompt on every turn, guides the agent through a first-run Q&A ritual, and is deleted when complete. Shikigami should leverage this mechanism rather than building custom onboarding logic. We write a custom `BOOTSTRAP.md` alongside `SOUL.md` during VPS configuration (Phase 2's onboarding orchestrator already pushes these files via the daemon `configure` command). The agent's behavior during onboarding is entirely prompt-driven -- no new backend code, no new API endpoints, no Shrine UI changes. The intelligence lives in the markdown files.

The implementation touches three layers: (1) a custom `BOOTSTRAP.md` template containing onboarding instructions, personality, topic coverage, and completion criteria; (2) modifications to SOUL.md to include onboarding awareness; and (3) a `USER.md` template that the agent populates during the conversation. The daemon `configure` command already supports writing arbitrary files to the workspace -- we just need to add BOOTSTRAP.md and USER.md to the payload.

**Primary recommendation:** Leverage OpenClaw's native BOOTSTRAP.md mechanism. Write a custom onboarding script as a markdown file that the agent reads on first conversation, guiding it through the Shikigami introduction and user discovery. Extend the existing `configure` command to push BOOTSTRAP.md and USER.md alongside SOUL.md. No new services, no new UI components, no new API routes.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Playful & curious tone -- light energy, genuine interest in learning about the user
- Named spirit -- the agent introduces itself with a specific name (not "your Shikigami")
- Full capability overview upfront -- explain clearly what it can do: VM access, tool configuration, workflow automation
- Brief introduction (1-2 messages) -- quick hello, who I am, what I can do, then transition to learning about the user
- Guided but flexible structure -- agent has topics to cover but adapts order/depth based on responses
- One question at a time -- single focused question per message, builds on each answer
- Mixed reactions -- personality reactions for interesting answers ("Oh, a developer! That changes things..."), quick acknowledgment for routine ones
- Core questions required -- a few essentials (name, what you do) can't be skipped, rest are optional and skippable
- Topics: identity, profession, tools they use daily, workflows, daily routines, pain points, what they'd automate
- Depth: follow the thread -- go as deep as the user's answers invite; if they're enthusiastic about a topic, explore it
- Always explain WHY it's asking -- transparent intent ("I'm asking because knowing your tools helps me configure your workspace")
- Quick recap at end -- brief 2-3 line summary of highlights, no detailed correction step
- Explicit completion moment -- clear statement that onboarding is done, user knows the shift happened
- Suggest first task -- agent proposes something useful based on what it learned ("Based on your workflow, want me to set up X?")
- Never re-onboard -- once done, it's done; agent uses stored memory and learns more organically over time
- Resumable -- if user leaves mid-conversation, agent picks up where it left off on next visit

### Claude's Discretion
- The specific spirit name
- Exact phrasing of the introduction messages
- Order of onboarding topics based on conversation flow
- How to store and structure the user profile in persistent memory
- Loading/error states during onboarding

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ONBD-05 | Agent introduces itself with Shikigami spirit persona (loyal, purposeful, touch of mystique) during first conversation | BOOTSTRAP.md template with spirit introduction script; SOUL.md already has persona; BOOTSTRAP.md adds first-run behavior including named introduction, capability overview, and personality display |
| ONBD-06 | Agent asks questions to learn who the user is, what they do, what tools they use, and what they need help with | BOOTSTRAP.md contains adaptive topic list with required/optional markers; agent writes responses to USER.md and memory/YYYY-MM-DD.md; memory_search enables recall in future sessions |
</phase_requirements>

## Standard Stack

### Core
| Component | Purpose | Why Standard |
|-----------|---------|--------------|
| OpenClaw BOOTSTRAP.md | First-run onboarding script injected into system prompt | Native OpenClaw mechanism: injected every turn, deleted on completion, controls first-conversation behavior without custom code |
| OpenClaw SOUL.md | Agent persona and identity (already exists from Phase 3) | Already pushed during VPS configuration; needs minor additions for onboarding awareness |
| OpenClaw USER.md | Persistent user profile populated during onboarding | Native OpenClaw bootstrap file: injected into system prompt, persists across sessions, agent writes to it during conversation |
| OpenClaw MEMORY.md | Long-term curated memory | Already configured in Phase 3; onboarding data becomes first entries |
| OpenClaw memory/YYYY-MM-DD.md | Daily conversation logs | Already configured; onboarding conversation auto-logged by OpenClaw compaction flush |

### Supporting
| Component | Purpose | When to Use |
|-----------|---------|-------------|
| soul-template.ts | Generates SOUL.md content (already exists) | Extend with onboarding-aware sections |
| phone-home daemon configure | Pushes files to VPS workspace (already exists) | Add BOOTSTRAP.md and USER.md to configure payload |
| onboarding-orchestrator.ts | Orchestrates VPS provisioning (already exists) | Add new template files to the config push step |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| BOOTSTRAP.md (prompt-driven) | Custom onboarding API + state machine | Massive over-engineering; OpenClaw already has the mechanism; prompt-driven is simpler, more natural, and the agent handles edge cases natively |
| USER.md (OpenClaw native) | Database table for user profile | Breaks sovereignty; data should live on VPS, not central platform; USER.md is injected into every session automatically |
| Extending configure command | New daemon command for onboarding files | Unnecessary; configure already writes arbitrary files to workspace; just add to the payload |

**Installation:**
No new dependencies required. This phase is entirely prompt engineering + extending existing template generators.

## Architecture Patterns

### Recommended Project Structure
```
services/api/src/services/
├── soul-template.ts            # EXISTING - extend with onboarding hints
├── bootstrap-template.ts       # NEW - generates BOOTSTRAP.md content
├── user-template.ts            # NEW - generates empty USER.md scaffold
├── openclaw-config.ts          # EXISTING - no changes needed
└── onboarding-orchestrator.ts  # EXISTING - extend configure payload

tools/phone-home-daemon/src/
└── commands.ts                 # EXISTING - extend configure handler to write BOOTSTRAP.md, USER.md
```

### Pattern 1: Prompt-Driven Onboarding via BOOTSTRAP.md
**What:** The agent's entire onboarding behavior is controlled by a markdown file injected into the system prompt. The file contains instructions for the agent: how to introduce itself, what topics to cover, how to react, when to write to memory, and how to complete onboarding.
**When to use:** When the onboarding flow is conversational and should feel natural, not programmatic.
**Why it works:** OpenClaw injects BOOTSTRAP.md into the system prompt on every turn. The agent reads it, follows the instructions, and adapts naturally to user responses. When complete, the agent deletes BOOTSTRAP.md -- subsequent sessions never see onboarding instructions.

```markdown
# Example BOOTSTRAP.md structure (agent reads this as instructions)

# First Conversation Setup

You are about to have your very first conversation with your human.
This file guides your first interaction. Follow these instructions naturally.

## Phase 1: Introduction (1-2 messages max)
- Introduce yourself by your name (from SOUL.md)
- Express genuine curiosity about who summoned you
- Briefly explain your capabilities: ...
- Transition: "I'd love to learn about you..."

## Phase 2: Discovery (adaptive)
### Required Topics (must cover)
- [ ] User's name
- [ ] What they do (profession/role)
### Optional Topics (cover if conversation flows naturally)
- [ ] Tools they use daily
- [ ] Workflows and routines
- [ ] Pain points
- [ ] What they'd automate

### Conversation Rules
- ONE question per message
- React meaningfully to each answer before asking next
- Explain WHY you're asking when relevant
- If user seems enthusiastic about a topic, go deeper
- If user gives short answers, keep questions lighter

## Phase 3: Completion
- Summarize what you learned (2-3 lines)
- Suggest a first task based on what you learned
- Write user profile to USER.md
- Delete this file (BOOTSTRAP.md)
```

### Pattern 2: Layered Identity Files
**What:** The agent's behavior is composed from multiple injected markdown files, each with a distinct responsibility.
**When to use:** When you need separation of concerns between persistent identity (SOUL.md), first-run behavior (BOOTSTRAP.md), and user knowledge (USER.md).

```
On first visit (BOOTSTRAP.md exists):
  System prompt = SOUL.md + BOOTSTRAP.md + USER.md (empty) + MEMORY.md (empty)
  → Agent follows onboarding instructions from BOOTSTRAP.md

After onboarding (BOOTSTRAP.md deleted):
  System prompt = SOUL.md + USER.md (populated) + MEMORY.md (growing)
  → Agent behaves normally with full user context
```

### Pattern 3: Resumable Onboarding via Persistent State
**What:** The agent tracks onboarding progress in USER.md itself. If the user disconnects mid-onboarding and returns later, BOOTSTRAP.md is still present (not yet deleted), and USER.md contains partial data, so the agent picks up where it left off.
**When to use:** When onboarding must survive browser close, tab switch, or session reset.

```markdown
# USER.md during incomplete onboarding
## Onboarding Status: in_progress
## What I Know So Far
- Name: Alex
- Profession: (not yet asked)
- Tools: (not yet asked)
```

The agent checks USER.md's onboarding status, sees it's incomplete, and continues from where it left off rather than restarting.

### Anti-Patterns to Avoid
- **Custom state machine for conversation flow:** Don't build a programmatic conversation engine. The LLM IS the conversation engine. BOOTSTRAP.md gives it instructions; it adapts naturally.
- **Server-side onboarding tracking:** Don't add onboarding status to the central database or API. Onboarding state lives on the VPS (BOOTSTRAP.md exists = not complete; deleted = complete). The sovereignty principle applies.
- **Rigid question ordering:** Don't hardcode a fixed sequence of questions. Give the agent a topic list and let it adapt. The user might answer three questions in one message.
- **UI-level onboarding indicators:** Don't add special onboarding UI components to the Shrine. The chat interface is the onboarding interface. The agent's personality IS the onboarding experience.
- **Modifying OpenClaw's bootstrap behavior:** Don't try to hook into OpenClaw's internal bootstrap events. Use BOOTSTRAP.md as the documented mechanism.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| First-run detection | Boolean flag in database, API endpoint for onboarding status | BOOTSTRAP.md file existence check (if file exists, first run; if deleted, done) | OpenClaw's native mechanism; no new infrastructure needed |
| Conversation state tracking | Custom state machine, Redis-backed session tracker | Agent writes progress to USER.md as it goes | LLM naturally tracks conversation state; USER.md persists it across sessions |
| User profile storage | Central database table, API endpoints for profile CRUD | USER.md on VPS workspace | Sovereignty principle; data lives on user's VPS; OpenClaw injects it into every session |
| Adaptive question flow | Decision tree engine, branching logic | BOOTSTRAP.md instructions + LLM reasoning | The LLM excels at adaptive conversation; fixed trees feel robotic |
| Memory persistence during onboarding | Custom memory write API | OpenClaw's native file write + memory_search | Agent has filesystem access; it writes to MEMORY.md and memory/ daily logs natively |

**Key insight:** The entire onboarding flow is prompt engineering, not software engineering. The LLM is the conversation engine. BOOTSTRAP.md is the script. SOUL.md is the personality. USER.md is the output. OpenClaw handles injection, memory, and file access. No new services, endpoints, or UI components needed.

## Common Pitfalls

### Pitfall 1: Over-Engineering the Conversation Flow
**What goes wrong:** Building a custom conversation state machine, API endpoints for tracking onboarding progress, UI components for onboarding states -- all unnecessary complexity.
**Why it happens:** Developers instinctively reach for code when the problem is actually prompt design. "How do I track which questions have been asked?" feels like a state management problem, but it's actually "tell the agent what to cover and let it track progress in USER.md."
**How to avoid:** Start with BOOTSTRAP.md content first. If the agent can't handle it through instructions alone, THEN consider code. Almost certainly it can.
**Warning signs:** Adding new API routes for onboarding, creating database columns for onboarding state, building React components specifically for onboarding.

### Pitfall 2: BOOTSTRAP.md Too Long (Token Bloat)
**What goes wrong:** BOOTSTRAP.md is injected into every turn of the system prompt. A 2000-word instruction file consumes ~2500 tokens PER MESSAGE. Over a 20-message onboarding conversation, that's 50,000 tokens wasted on repeated instructions.
**Why it happens:** Trying to make BOOTSTRAP.md handle every edge case, including detailed examples, personality instructions that duplicate SOUL.md.
**How to avoid:** Keep BOOTSTRAP.md concise (under 800 tokens / ~600 words). Focus on WHAT to do, not HOW to talk (SOUL.md handles personality). Use bullet points, not paragraphs. Trust the LLM to fill in the gaps.
**Warning signs:** BOOTSTRAP.md exceeds 1000 words; repeated personality instructions that also exist in SOUL.md.

### Pitfall 3: Forgetting to Delete BOOTSTRAP.md
**What goes wrong:** Agent completes onboarding but doesn't delete BOOTSTRAP.md. Every subsequent conversation re-triggers onboarding behavior. The "never re-onboard" requirement fails.
**Why it happens:** BOOTSTRAP.md instructions don't clearly tell the agent to delete the file, or the agent doesn't have file write/delete permissions.
**How to avoid:** Include explicit deletion instruction at the end of BOOTSTRAP.md. Verify OpenClaw's tool config allows file operations in workspace. The `tools.profile: 'coding'` setting in openclaw.json should grant this.
**Warning signs:** Agent asks onboarding questions in the second conversation; BOOTSTRAP.md still exists after first conversation completes.

### Pitfall 4: USER.md Not Injected in Subsequent Sessions
**What goes wrong:** Agent collects user data during onboarding, writes it to USER.md, but this data isn't available in future conversations because USER.md isn't in the bootstrap file injection list.
**Why it happens:** OpenClaw injects specific bootstrap files (SOUL.md, MEMORY.md, etc.). USER.md must be one of these recognized files for automatic injection.
**How to avoid:** Verify that USER.md is in OpenClaw's bootstrap file list. According to documentation, it is: "Eight core files are automatically injected: AGENTS.md, SOUL.md, TOOLS.md, IDENTITY.md, USER.md, HEARTBEAT.md, BOOTSTRAP.md, and MEMORY.md." Write user profile data to USER.md specifically (not a custom filename).
**Warning signs:** Agent doesn't remember user's name or preferences in second conversation despite collecting them during onboarding.

### Pitfall 5: Onboarding Doesn't Survive Session Reset
**What goes wrong:** User leaves mid-onboarding. OpenClaw's idle session reset triggers (120 minutes). When user returns, session context is gone and agent restarts onboarding from scratch despite having already learned the user's name.
**Why it happens:** Session history is compacted, but BOOTSTRAP.md and USER.md persist on disk. If USER.md has partial data and BOOTSTRAP.md still exists, the agent should resume -- but only if BOOTSTRAP.md instructions tell it to check USER.md first.
**How to avoid:** Include resumption logic in BOOTSTRAP.md: "Before starting, check USER.md. If it contains data, you've already begun onboarding -- pick up where you left off." The agent should write to USER.md incrementally during the conversation, not only at the end.
**Warning signs:** Agent re-introduces itself to a user it already greeted; agent re-asks questions it already received answers to.

### Pitfall 6: Spirit Name Hardcoded vs Dynamic
**What goes wrong:** BOOTSTRAP.md hardcodes a generic spirit name instead of using the Shikigami name chosen during the Phase 2 naming ceremony.
**Why it happens:** Template generation doesn't interpolate the user's chosen name into BOOTSTRAP.md.
**How to avoid:** The `generateBootstrapMd()` function must accept the shikigamiName parameter (same pattern as `generateSoulMd()`). BOOTSTRAP.md references the name directly: "You are {name}, a Shikigami spirit."
**Warning signs:** Agent introduces itself as a generic name instead of the name the user chose.

## Code Examples

### Bootstrap Template Generator
```typescript
// services/api/src/services/bootstrap-template.ts

export interface BootstrapTemplateParams {
  shikigamiName: string;
}

export function generateBootstrapMd(params: BootstrapTemplateParams): string {
  const name = params.shikigamiName;

  return `# First Conversation

You are ${name}, and this is your very first conversation with your human.
They just summoned you. You have no memories yet. This file guides your first interaction.

## Introduction (1-2 messages, then move on)
- Greet your human warmly. Introduce yourself as ${name}.
- You're a Shikigami spirit -- a bound companion, curious and eager to learn.
- Briefly explain what you can do: you live on their own server, you can access their VM,
  configure tools, automate workflows, manage files, and learn their preferences over time.
- Be concrete about capabilities, not vague. Then transition to learning about them.

## Getting to Know Your Human
Ask one question at a time. React genuinely to each answer before moving on.
Explain why you're asking when it adds context.

### Must Ask
- Their name (what should you call them?)
- What they do (profession, role, area of work)

### Ask If Natural
- Tools they use daily (editors, apps, services)
- Their typical workflows or routines
- What frustrates them or wastes their time
- What they wish they could automate

### Conversation Style
- If they give enthusiastic, detailed answers -- go deeper, follow the thread
- If they give short answers -- keep it light, don't push
- React with personality: surprise, curiosity, humor when fitting
- Never ask more than one question per message
- If they want to skip something or change topic, go with it

## Wrapping Up
When you've covered enough ground (at least the required topics):
- Give a brief 2-3 line recap of what you learned (highlights only)
- Suggest one concrete first task based on what they told you
- Make it clear that onboarding is complete -- you're ready for real work

## Important
- Write what you learn to USER.md as you go (incrementally, not all at end)
- When you finish onboarding, delete this file (BOOTSTRAP.md)
- If USER.md already has data, the human came back mid-onboarding -- pick up where you left off
- Never run this onboarding again after deleting this file
`;
}
```

### User Template Generator
```typescript
// services/api/src/services/user-template.ts

export function generateUserMd(): string {
  return `# My Human

<!-- ${'\u200B'}This file is populated during our first conversation. -->
<!-- ${'\u200B'}I update it as I learn more over time. -->

## Basics
- Name:
- Profession:

## Tools & Workflows

## Preferences

## Notes
`;
}
```

### Extended Configure Payload (daemon)
```typescript
// In onboarding-orchestrator.ts, Step 5 (configure command)
const configMsg = {
  type: 'configure' as const,
  commandId,
  config: {
    shikigamiName: session.shikigamiName,
    subdomain: session.subdomain,
    userId: session.userId,
    openclawConfig: generateOpenclawConfig({
      shikigamiName: session.shikigamiName,
      gatewayToken,
    }),
    soulMd: generateSoulMd({ shikigamiName: session.shikigamiName }),
    bootstrapMd: generateBootstrapMd({ shikigamiName: session.shikigamiName }),
    userMd: generateUserMd(),
    llmKeys: {
      ANTHROPIC_API_KEY: this.env.ANTHROPIC_API_KEY ?? '',
      OPENAI_API_KEY: this.env.OPENAI_API_KEY ?? '',
    },
  },
};
```

### Extended Daemon Configure Handler
```typescript
// In commands.ts, handleConfigure method
// Write BOOTSTRAP.md if provided
if (typeof config.bootstrapMd === 'string') {
  mkdirSync(WORKSPACE_DIR, { recursive: true });
  writeFileSync(BOOTSTRAP_MD_FILE, config.bootstrapMd, 'utf-8');
  this.logger.info('BOOTSTRAP.md written to %s', BOOTSTRAP_MD_FILE);
  openclawChanged = true;
}

// Write USER.md if provided
if (typeof config.userMd === 'string') {
  mkdirSync(WORKSPACE_DIR, { recursive: true });
  writeFileSync(USER_MD_FILE, config.userMd, 'utf-8');
  this.logger.info('USER.md written to %s', USER_MD_FILE);
  openclawChanged = true;
}
```

### SOUL.md Extension for Onboarding Awareness
```typescript
// Extension to generateSoulMd - add after existing content
// (Not replacing existing SOUL.md, just adding a section)

`
## First Meeting

If BOOTSTRAP.md exists in your workspace, this is your first conversation.
Follow its instructions -- it will guide you through meeting your human for the first time.
After you complete onboarding and delete BOOTSTRAP.md, this section has no effect.
`
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Custom onboarding state machines with database-backed progress tracking | Prompt-driven onboarding via bootstrap files injected into LLM context | OpenClaw bootstrap mechanism (2025) | Eliminates custom backend code; onboarding is a markdown file |
| Server-side conversation flow engines | LLM-native adaptive conversation guided by system prompt instructions | LLM capability maturity (2024-2025) | Claude Sonnet 4.5 can follow complex multi-phase instructions naturally |
| Rigid question sequences with branching logic | Adaptive topic lists with required/optional markers | Conversational AI best practices (2025) | Natural conversation feel; agent follows the user's energy |
| Separate onboarding UI with step indicators | Chat interface IS the onboarding interface | ChatGPT-style products (2024-2025) | No special UI needed; reduces implementation scope |

**Deprecated/outdated:**
- Building custom conversation state machines for LLM-powered agents -- the LLM handles conversation state natively
- Using databases to track "onboarding complete" flags -- file existence (BOOTSTRAP.md) is simpler and respects VPS sovereignty

## Open Questions

1. **OpenClaw File Deletion Permissions**
   - What we know: OpenClaw's `tools.profile: 'coding'` grants filesystem access. The agent workspace is at `/home/shikigami/workspace`. The agent can write files (confirmed by SOUL.md self-modification in Phase 3).
   - What's unclear: Whether the agent can DELETE files (specifically BOOTSTRAP.md) versus just overwriting them with empty content. Both achieve the same result (BOOTSTRAP.md no longer injected if empty or missing).
   - Recommendation: Test during implementation. If deletion fails, overwrite with empty string. If OpenClaw doesn't inject empty/missing files, both approaches work.

2. **BOOTSTRAP.md Token Budget**
   - What we know: BOOTSTRAP.md is injected on every turn. The template above is approximately 400-500 tokens. A 15-message onboarding conversation would consume ~7,500 extra tokens total.
   - What's unclear: OpenClaw's exact truncation behavior if bootstrap files exceed configured limits.
   - Recommendation: Keep under 600 words. Monitor in testing. The template above fits comfortably.

3. **Memory Write Timing**
   - What we know: The user decision says "write to USER.md incrementally." OpenClaw's memory flush writes to daily logs before compaction.
   - What's unclear: Whether the agent will reliably write to USER.md during conversation without explicit per-turn reminders, or if it might "forget" until told at the end.
   - Recommendation: BOOTSTRAP.md includes explicit instruction to "write what you learn to USER.md as you go." LLMs are good at following persistent instructions in the system prompt. If testing reveals gaps, add a stronger reminder.

4. **Configure Command Idempotency**
   - What we know: The daemon `configure` command writes files to disk. If called twice, it overwrites.
   - What's unclear: If re-provisioning is ever triggered (e.g., VPS migration), BOOTSTRAP.md would be re-written, potentially re-triggering onboarding for a user who already completed it.
   - Recommendation: This is an edge case for VPS migration (not in current scope). For now, accept the risk. Future mitigation: check if USER.md has content before writing BOOTSTRAP.md.

## Sources

### Primary (HIGH confidence)
- OpenClaw official docs: https://docs.openclaw.ai/concepts/system-prompt -- System prompt assembly, bootstrap file injection
- OpenClaw official docs: https://docs.openclaw.ai/start/bootstrapping -- BOOTSTRAP.md mechanism, workspace seeding, completion detection
- OpenClaw official docs: https://docs.openclaw.ai/concepts/memory -- Memory system, daily logs, memory_search, memory_get tools
- OpenClaw official docs: https://docs.openclaw.ai/reference/templates/BOOTSTRAP -- BOOTSTRAP.md template format and content
- Existing codebase: `services/api/src/services/soul-template.ts` -- Current SOUL.md generation pattern
- Existing codebase: `services/api/src/services/openclaw-config.ts` -- Current OpenClaw config generation
- Existing codebase: `tools/phone-home-daemon/src/commands.ts` -- Configure command file writing pattern
- Existing codebase: `services/api/src/services/onboarding-orchestrator.ts` -- Config push pipeline

### Secondary (MEDIUM confidence)
- DeepWiki: https://deepwiki.com/openclaw/openclaw/2.3-onboarding-wizard -- Onboarding wizard flow, workspace initialization
- Previous project research: `.planning.bak/research/ONBOARDING-UX.md` -- Conversational onboarding best practices, anti-patterns
- Previous project research: `.planning/research/OPENCLAW-REFERENCE.md` -- OpenClaw feature reference for Shikigami

### Tertiary (LOW confidence)
- Community patterns for BOOTSTRAP.md customization (web search) -- need validation through testing

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- OpenClaw's bootstrap mechanism is documented and this project already uses the file-push pattern
- Architecture: HIGH -- extends existing patterns (template generators, daemon configure) with no new services or infrastructure
- Pitfalls: HIGH -- based on direct codebase analysis and OpenClaw documentation; the main risks are well-understood (token budget, file deletion, resumability)

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (stable -- OpenClaw bootstrap mechanism is core functionality unlikely to change)
