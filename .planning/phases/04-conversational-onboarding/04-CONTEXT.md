# Phase 4: Conversational Onboarding - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

A guided first conversation where the Shikigami spirit introduces itself, learns who the user is, and builds context for future assistance. The agent has a playful personality, asks adaptive questions, stores responses in persistent memory, and transitions into normal operation. Configuring the VM, setting up tools, or executing workflows are separate phases — this phase only gathers context through conversation.

</domain>

<decisions>
## Implementation Decisions

### Agent personality & first impression
- Playful & curious tone — light energy, genuine interest in learning about the user
- Named spirit — the agent introduces itself with a specific name (not "your Shikigami")
- Full capability overview upfront — explain clearly what it can do: VM access, tool configuration, workflow automation
- Brief introduction (1-2 messages) — quick hello, who I am, what I can do, then transition to learning about the user

### Conversation style & flow
- Guided but flexible structure — agent has topics to cover but adapts order/depth based on responses
- One question at a time — single focused question per message, builds on each answer
- Mixed reactions — personality reactions for interesting answers ("Oh, a developer! That changes things..."), quick acknowledgment for routine ones
- Core questions required — a few essentials (name, what you do) can't be skipped, rest are optional and skippable

### What the agent learns
- Topics: identity, profession, tools they use daily, workflows, daily routines, pain points, what they'd automate
- Depth: follow the thread — go as deep as the user's answers invite; if they're enthusiastic about a topic, explore it
- Always explain WHY it's asking — transparent intent ("I'm asking because knowing your tools helps me configure your workspace")
- Quick recap at end — brief 2-3 line summary of highlights, no detailed correction step

### Onboarding-to-normal transition
- Explicit completion moment — clear statement that onboarding is done, user knows the shift happened
- Suggest first task — agent proposes something useful based on what it learned ("Based on your workflow, want me to set up X?")
- Never re-onboard — once done, it's done; agent uses stored memory and learns more organically over time
- Resumable — if user leaves mid-conversation, agent picks up where it left off on next visit

### Claude's Discretion
- The specific spirit name
- Exact phrasing of the introduction messages
- Order of onboarding topics based on conversation flow
- How to store and structure the user profile in persistent memory
- Loading/error states during onboarding

</decisions>

<specifics>
## Specific Ideas

- The spirit should feel like a curious companion excited to learn about you, not an interviewer running through a checklist
- Capability overview should be concrete — mention VM, tools, workflows — not vague "I can help with many things"
- The "suggest first task" after onboarding should feel like a natural continuation, not a sales pitch

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-conversational-onboarding*
*Context gathered: 2026-02-24*
