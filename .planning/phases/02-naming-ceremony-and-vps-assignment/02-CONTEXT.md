# Phase 2: Naming Ceremony and VPS Assignment - Context

**Gathered:** 2026-02-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Signup flow from naming to live subdomain with assigned VPS. A user names their Shikigami, creates an account via Clerk, gets assigned a pre-warmed VPS from the pool, and is redirected to their live subdomain. This is the "magical moment" from signup to sovereign agent.

Requirements: ONBD-01, ONBD-02, ONBD-03, ONBD-04, INFRA-04

**Key architectural change from original roadmap:** The Shikigami name is display-only and decoupled from the subdomain. Subdomains are auto-generated memorable slugs, not derived from the name.

</domain>

<decisions>
## Implementation Decisions

### Naming Ceremony Feel
- Clean and focused aesthetic, not mystical or playful
- Light mode (ink on paper) color palette
- Serif font for headings, sans-serif for body text
- Hero-sized input centered on page (Google search bar energy)
- Shikigami logo + subtle background texture
- Subtle glow/pulse animation when name is confirmed valid
- Minimal header + input only (e.g., "Name your Shikigami" + subtitle)

### Flow Sequence
- Name first, then auth (name is the hook, user is invested before creating account)
- Single page with progressive reveal (sections fade/slide in as you complete each step)
- Clerk auth appears as a modal overlay (not inline reveal — separates the third-party UI)
- Clerk embedded `<SignUp/>` component styled to match theme
- Auth methods: Google + email/password
- Email verification required for email signups only (trust Google OAuth)
- After auth completes, provisioning starts automatically (no confirm step)
- Dedicated route (e.g., /new or /summon), not the root domain
- Mobile-responsive from day one
- One Shikigami per account (data model supports multiple later)
- Returning users (already have a Shikigami) see a dashboard/status card, not re-onboarding
- Built in Next.js (services/web), extending the existing web service

### Naming Rules
- Display name is truly freeform — any non-empty string, no profanity filter, no format validation
- Max length: 30 characters
- Name is NOT the subdomain (decoupled)
- Renameable anytime (it's just a display name)
- Evocative placeholder text in the input (e.g., "Kuro", "Atlas", "Ember")
- Proceed button disabled when input is empty

### Subdomain Generation
- Auto-generated memorable slug using joyful library (adjective-noun format, e.g., "amber-fox", "swift-moon")
- Generate + check DB for uniqueness; on collision, regenerate entirely (no numbers or suffixes)
- Slug is auto-assigned and not changeable by the user (custom domains can come later)
- Base domain configurable via environment variable (no domain purchased yet)

### TLS and DNS
- Cloudflare as DNS provider (DNS-only / gray cloud — no proxy)
- Caddy direct with On-Demand TLS on each VPS (works with existing golden snapshot as-is)
- TLS-ALPN-01 challenge on port 443 (port 80 not needed)
- No Cloudflare proxy for anything (central platform or VPSes) — everything direct
- DNS A record created via Cloudflare API before/during VPS provisioning

### Transition Experience
- Single elegant loader with one message (e.g., "Summoning [Name]...")
- 60-second timeout — if provisioning takes longer, switch to queue + email notification fallback
- Success screen shows Shikigami name prominently + "Visit" button (subdomain URL shown subtly, not hero)
- Provisioning continues server-side if user closes browser

### Dashboard for Returning Users
- Status card showing: Shikigami name, subdomain URL, online/offline status, visit button
- View-only — all management happens through the agent on the subdomain
- Offline state shows support hint ("Your Shikigami is temporarily unavailable. We're looking into it.")
- Stays put until user clicks visit (no auto-redirect)

### Email Notifications
- Resend as the email service
- Welcome email on successful provisioning (name, URL, visit link)
- Queue notification email with link + brief intro when provisioning is deferred
- Email verification for email/password signups only (Clerk handles this)

### Database and Persistence
- PostgreSQL, self-hosted on Hetzner (same server as API service for now)
- Drizzle ORM for type-safe schema and migrations
- Own users table with UUID primary key + Clerk ID as reference column (Clerk is not the user store)
- Shikigami display name stored in own DB only (not in Clerk metadata)

### VPS Personalization
- Configuration pushed via Phase 1's phone-home WebSocket daemon (existing infrastructure)
- VPS sends an acknowledgment back via WebSocket when configuration is complete
- Branded placeholder page served on subdomain until user visits for the first time

### Clerk Integration
- Clerk webhooks (via Svix) sent to Fastify API service for user.created events
- Rely on Clerk's built-in webhook retries for reliability
- Clerk handles duplicate account prevention (same email = existing account)

### Frontend-to-API Communication
- Hybrid pattern: Direct client-to-Fastify calls (Approach B) for interactive flows and SSE, Server Components (Approach C) for initial page data loading
- SSE from Fastify for real-time provisioning status (direct stream, no Next.js proxy)
- Shared typed API client handles `useAuth().getToken()` + Bearer token + `ApiResponse<T>` parsing
- CORS configured on Fastify to allow requests from the web service domain
- Next.js API routes NOT used as a proxy layer (avoids SSE buffering issues and boilerplate)

### Error and Edge Cases
- Empty VPS pool: queue the request + email notification when ready
- No signup rate limiting (trust Clerk for abuse prevention)
- Provisioning timeout: 60 seconds, then switch to queue + email fallback

### Observability
- PostHog for full analytics and tracking — user funnel (page_view, name_entered, auth_started, auth_completed, provisioning_started, provisioning_complete) AND operational metrics
- Pino structured JSON logs for all backend events
- PostHog dashboards for signup rate, provisioning time, failure rate
- Email alerts for: pool size below threshold, provisioning failures, VPS unreachable after assignment

### Claude's Discretion
- Exact VPS personalization payload (what gets pushed beyond name + user ID)
- Exact loading animation design
- Exact placeholder page design on VPS
- Subdomain validation wrapper around joyful library
- CORS configuration details
- Shared API client implementation
- Drizzle schema design (tables, columns, indexes)
- SSE endpoint design and event format
- PostHog event naming conventions and dashboard layout

</decisions>

<specifics>
## Specific Ideas

- Hero-sized name input with Google-search-bar energy — the name IS the page
- Ink-on-paper aesthetic: light background, serif headings, subtle texture
- "Summoning [Name]..." as the loading message
- joyful library for beautiful subdomain slugs (adjective-noun, e.g., "amber-fox")
- Evocative name placeholders: "Kuro", "Atlas", "Ember"

</specifics>

<deferred>
## Deferred Ideas

- Custom domain support (user picks their own subdomain or brings a domain) — future phase or feature
- Multiple Shikigami per account — data model supports it, enforce one for now
- Cloudflare proxy for DDoS protection — add later if needed
- Slug regeneration/changing by the user — not needed now, custom domains solve this later

</deferred>

---

*Phase: 02-naming-ceremony-and-vps-assignment*
*Context gathered: 2026-02-23*
