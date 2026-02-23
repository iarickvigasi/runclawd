# Phase 2: Naming Ceremony and VPS Assignment - Research

**Researched:** 2026-02-23
**Domain:** Full-stack onboarding flow (Next.js frontend, Fastify API, DNS automation, email, analytics)
**Confidence:** HIGH

## Summary

Phase 2 transforms the existing scaffolded web service and API into a complete onboarding pipeline: a naming ceremony page where users name their Shikigami, authenticate via Clerk, get assigned a pre-warmed VPS with a generated subdomain, and are redirected to their live agent. The technical surface spans Next.js client components (naming UI, Clerk modal, SSE-driven provisioning loader), Fastify API endpoints (onboarding orchestration, SSE streaming, Cloudflare DNS creation), Drizzle schema extensions (shikigami table, subdomain tracking), and external integrations (Cloudflare API, Resend email, PostHog analytics).

The existing codebase from Phase 1 provides strong foundations: Clerk auth is wired in both web and API services, the VPS pool manager with `claimVps()` is ready, the WebSocket daemon connection registry can push configuration to claimed VPSes, and the Drizzle schema already has `users` and `vps_pool` tables. The primary new work is: (1) the naming ceremony frontend, (2) a `shikigami` table linking users to VPSes and subdomains, (3) an onboarding orchestration endpoint that claims a VPS + creates DNS + pushes config + streams status via SSE, (4) Cloudflare DNS record creation, (5) Resend welcome/queue emails, and (6) PostHog funnel tracking.

**Primary recommendation:** Build the onboarding as a single `/summon` route in Next.js with progressive reveal, backed by a Fastify `POST /api/onboarding/start` that returns an onboarding session ID, then `GET /api/onboarding/status/:id` as an SSE stream. Use `random-word-slugs` for subdomain generation (the "joyful library" mentioned in decisions -- no npm package named "joyful" exists), the official `cloudflare` TypeScript SDK for DNS, `resend` for email, and `posthog-js`/`posthog-node` for analytics.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Clean and focused aesthetic, not mystical or playful
- Light mode (ink on paper) color palette
- Serif font for headings, sans-serif for body text
- Hero-sized input centered on page (Google search bar energy)
- Shikigami logo + subtle background texture
- Subtle glow/pulse animation when name is confirmed valid
- Minimal header + input only (e.g., "Name your Shikigami" + subtitle)
- Name first, then auth (name is the hook, user is invested before creating account)
- Single page with progressive reveal (sections fade/slide in as you complete each step)
- Clerk auth appears as a modal overlay (not inline reveal -- separates the third-party UI)
- Clerk embedded `<SignUp/>` component styled to match theme
- Auth methods: Google + email/password
- Email verification required for email signups only (trust Google OAuth)
- After auth completes, provisioning starts automatically (no confirm step)
- Dedicated route (e.g., /new or /summon), not the root domain
- Mobile-responsive from day one
- One Shikigami per account (data model supports multiple later)
- Returning users (already have a Shikigami) see a dashboard/status card, not re-onboarding
- Built in Next.js (services/web), extending the existing web service
- Display name is truly freeform -- any non-empty string, no profanity filter, no format validation
- Max length: 30 characters
- Name is NOT the subdomain (decoupled)
- Renameable anytime (it's just a display name)
- Evocative placeholder text in the input (e.g., "Kuro", "Atlas", "Ember")
- Proceed button disabled when input is empty
- Auto-generated memorable slug using joyful library (adjective-noun format, e.g., "amber-fox", "swift-moon")
- Generate + check DB for uniqueness; on collision, regenerate entirely (no numbers or suffixes)
- Slug is auto-assigned and not changeable by the user
- Base domain configurable via environment variable (no domain purchased yet)
- Cloudflare as DNS provider (DNS-only / gray cloud -- no proxy)
- Caddy direct with On-Demand TLS on each VPS (works with existing golden snapshot as-is)
- TLS-ALPN-01 challenge on port 443 (port 80 not needed)
- No Cloudflare proxy for anything -- everything direct
- DNS A record created via Cloudflare API before/during VPS provisioning
- Single elegant loader with one message (e.g., "Summoning [Name]...")
- 60-second timeout -- if provisioning takes longer, switch to queue + email notification fallback
- Success screen shows Shikigami name prominently + "Visit" button
- Provisioning continues server-side if user closes browser
- Status card showing: Shikigami name, subdomain URL, online/offline status, visit button
- View-only dashboard -- all management happens through the agent on the subdomain
- Offline state shows support hint
- Stays put until user clicks visit (no auto-redirect)
- Resend as the email service
- Welcome email on successful provisioning (name, URL, visit link)
- Queue notification email with link + brief intro when provisioning is deferred
- Email verification for email/password signups only (Clerk handles this)
- PostgreSQL, self-hosted on Hetzner (same server as API service for now)
- Drizzle ORM for type-safe schema and migrations
- Own users table with UUID primary key + Clerk ID as reference column
- Shikigami display name stored in own DB only (not in Clerk metadata)
- Configuration pushed via Phase 1's phone-home WebSocket daemon (existing infrastructure)
- VPS sends acknowledgment back via WebSocket when configuration is complete
- Branded placeholder page served on subdomain until user visits for the first time
- Clerk webhooks (via Svix) sent to Fastify API service for user.created events
- Rely on Clerk's built-in webhook retries for reliability
- Clerk handles duplicate account prevention
- Hybrid pattern: Direct client-to-Fastify calls for interactive flows and SSE, Server Components for initial page data loading
- SSE from Fastify for real-time provisioning status (direct stream, no Next.js proxy)
- Shared typed API client handles `useAuth().getToken()` + Bearer token + `ApiResponse<T>` parsing
- CORS configured on Fastify to allow requests from the web service domain
- Next.js API routes NOT used as a proxy layer
- Empty VPS pool: queue the request + email notification when ready
- No signup rate limiting (trust Clerk for abuse prevention)
- Provisioning timeout: 60 seconds, then switch to queue + email fallback
- PostHog for full analytics and tracking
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

### Deferred Ideas (OUT OF SCOPE)
- Custom domain support (user picks their own subdomain or brings a domain) -- future phase or feature
- Multiple Shikigami per account -- data model supports it, enforce one for now
- Cloudflare proxy for DDoS protection -- add later if needed
- Slug regeneration/changing by the user -- not needed now, custom domains solve this later
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ONBD-01 | User names their Shikigami through a naming ceremony flow (name validation, availability check) | Naming ceremony frontend with freeform input (max 30 chars, non-empty). No availability check needed -- name is display-only and decoupled from subdomain. Subdomain is auto-generated. |
| ONBD-02 | User creates account via Clerk (Google or email) during the onboarding flow | Clerk `<SignUpButton mode="modal">` triggers modal overlay. Existing `@shikigami/auth/nextjs` re-exports `SignUp` component. `appearance` prop for theming. Webhook handler already creates user record. |
| ONBD-03 | Named Shikigami is assigned a pre-warmed VPS from the pool within seconds of completing signup | Existing `PoolManager.claimVps()` handles VPS claiming. New orchestration endpoint chains: claim VPS -> generate slug -> create DNS A record -> push config via WebSocket -> stream status via SSE. 60s timeout with queue fallback. |
| ONBD-04 | User is immediately routed to their live agent at `name.domain.tld` after VPS assignment | SSE stream notifies frontend of completion. Frontend shows success screen with "Visit" button linking to `https://{slug}.{BASE_DOMAIN}`. Caddy on VPS handles TLS via ALPN-01. |
| INFRA-04 | User's named subdomain routes to their assigned VPS via automated DNS record creation (Cloudflare API) | Official `cloudflare` TypeScript SDK (`client.dns.records.create()`) with `proxied: false` (DNS-only / gray cloud). Zone ID + API token from env vars. TTL=60 for fast propagation. |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | ^15.0.0 | Frontend framework (already installed) | Already in use in `services/web` |
| react | ^19.0.0 | UI library (already installed) | Already in use in `services/web` |
| fastify | ^5.2.0 | API framework (already installed) | Already in use in `services/api` |
| drizzle-orm | ^0.38.0 | Database ORM (already installed) | Already in use in `services/api` |
| @clerk/nextjs | ^6.38.0 | Auth frontend (already installed via `@shikigami/auth`) | Already configured with ClerkProvider, middleware, SignUp component |
| cloudflare | ^4.0.0 | Cloudflare API SDK for DNS record management | Official TypeScript SDK from Cloudflare. Typed DNS record creation with `client.dns.records.create()`. |
| resend | ^6.9.0 | Transactional email API | Simple TypeScript SDK. `resend.emails.send()` with HTML/text support. |
| posthog-js | ^1.200.0 | Client-side analytics | Official PostHog JavaScript SDK. Auto-capture + custom events. |
| posthog-node | ^5.17.0 | Server-side analytics | Official PostHog Node.js SDK. Batched event capture for Fastify. |
| random-word-slugs | ^0.1.7 | Memorable subdomain slug generation | The "joyful library" from CONTEXT.md -- no npm package named "joyful" exists. `random-word-slugs` generates adjective-noun kebab-case slugs (e.g., "amber-fox", "swift-moon") with 30M+ unique combinations. Supports category filtering and format options. |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @fastify/cors | ^11.0.0 | CORS middleware for Fastify | Required for cross-origin requests from Next.js web service to Fastify API (SSE, API calls) |
| @fastify/sse | ^1.0.0 | Server-Sent Events plugin for Fastify | Clean SSE API with `reply.sse.send()`. Alternative: use `reply.raw.write()` directly if plugin is immature. |
| eventsource | ^3.0.0 | EventSource polyfill with header support | If needed: native browser `EventSource` cannot send Authorization headers. Workaround: pass short-lived token as query param, or use `fetch()` with `ReadableStream` instead. |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| random-word-slugs | adj-noun, @dashpilot/meaningful-slug-generator | random-word-slugs has most combinations (30M+), best TypeScript support, most configurable. adj-noun is simpler but fewer options. |
| @fastify/sse | reply.raw.write() manual SSE | Manual approach avoids plugin dependency but loses backpressure handling and keep-alive. If `@fastify/sse` is not Fastify 5 compatible, fall back to manual. |
| cloudflare SDK | Direct HTTP fetch to Cloudflare API | SDK provides types and error handling. Raw fetch is simpler but loses type safety. SDK is official and maintained. |
| resend | nodemailer, sendgrid | Resend is user's locked decision. Simple API, good TypeScript SDK, generous free tier. |

**Installation (new packages for services/api):**
```bash
cd services/api && bun add cloudflare resend posthog-node @fastify/cors
```

**Installation (new packages for services/web):**
```bash
cd services/web && bun add posthog-js random-word-slugs
```

## Architecture Patterns

### Recommended Project Structure

**New files in `services/api/src/`:**
```
services/api/src/
  db/schema.ts              # EXTEND: add shikigami table, onboarding_queue table
  env.ts                    # EXTEND: add CLOUDFLARE_*, RESEND_*, POSTHOG_*, BASE_DOMAIN
  routes/
    onboarding.ts           # NEW: POST /api/onboarding/start, GET /api/onboarding/status/:id (SSE)
  services/
    dns.ts                  # NEW: Cloudflare DNS record creation
    email.ts                # NEW: Resend email sending (welcome + queue notification)
    slug-generator.ts       # NEW: random-word-slugs wrapper with uniqueness check
    onboarding-orchestrator.ts  # NEW: orchestrates claim -> slug -> DNS -> config push -> email
  analytics/
    posthog.ts              # NEW: PostHog server-side client singleton
```

**New files in `services/web/src/`:**
```
services/web/src/
  app/summon/
    page.tsx                # NEW: naming ceremony page (server component shell)
    naming-form.tsx         # NEW: client component - name input + validation
    auth-modal.tsx          # NEW: client component - Clerk SignUpButton modal trigger
    provisioning-loader.tsx # NEW: client component - SSE listener + loading UI
    success-screen.tsx      # NEW: client component - name + visit button
  app/dashboard/
    page.tsx                # REPLACE: returning user dashboard with Shikigami status card
  lib/
    api-client.ts           # NEW: shared typed API client (getToken + Bearer + ApiResponse<T>)
    posthog-provider.tsx    # NEW: PostHog client-side provider
  middleware.ts             # EXTEND: add /summon to public routes
```

### Pattern 1: Onboarding Orchestration (Server-Side)
**What:** A Fastify endpoint that orchestrates the entire VPS claim -> personalize -> DNS -> notify pipeline, streaming progress via SSE.
**When to use:** After Clerk auth completes, the frontend calls `POST /api/onboarding/start` which creates an onboarding session, then connects to `GET /api/onboarding/status/:id` via SSE.

```typescript
// services/api/src/services/onboarding-orchestrator.ts
// Source: Custom pattern based on existing PoolManager + ConnectionRegistry

interface OnboardingSession {
  id: string;
  userId: string;
  shikigamiName: string;
  status: 'claiming' | 'dns_creating' | 'configuring' | 'ready' | 'queued' | 'failed';
  slug?: string;
  subdomain?: string;
  error?: string;
}

// In-memory map of active onboarding sessions
// (Survives browser close -- provisioning continues server-side per user decision)
const sessions = new Map<string, OnboardingSession>();

async function startOnboarding(userId: string, shikigamiName: string): Promise<string> {
  const sessionId = crypto.randomUUID();
  sessions.set(sessionId, { id: sessionId, userId, shikigamiName, status: 'claiming' });

  // Fire-and-forget the orchestration pipeline
  orchestrate(sessionId).catch((e) => {
    log.error(e, 'Onboarding orchestration failed');
    const session = sessions.get(sessionId);
    if (session) session.status = 'failed';
  });

  return sessionId;
}

async function orchestrate(sessionId: string): Promise<void> {
  const session = sessions.get(sessionId)!;

  // Step 1: Claim VPS from pool
  session.status = 'claiming';
  const claimResult = await poolManager.claimVps(session.userId);
  if (!claimResult.ok) {
    // No VPS available -- queue and notify
    session.status = 'queued';
    await queueOnboarding(session);
    return;
  }

  // Step 2: Generate unique subdomain slug
  session.status = 'dns_creating';
  const slug = await generateUniqueSlug(db);
  session.slug = slug;
  session.subdomain = `${slug}.${BASE_DOMAIN}`;

  // Step 3: Create Cloudflare DNS A record
  await createDnsRecord(slug, claimResult.data.ipv4);

  // Step 4: Push configuration to VPS via WebSocket daemon
  session.status = 'configuring';
  const configResult = registry.sendCommand(claimResult.data.serverId, {
    type: 'configure',
    commandId: crypto.randomUUID(),
    config: {
      shikigamiName: session.shikigamiName,
      subdomain: session.subdomain,
      userId: session.userId,
    },
  });

  // Step 5: Wait for daemon acknowledgment (with timeout)
  // ... await command_result from WebSocket ...

  session.status = 'ready';

  // Step 6: Send welcome email
  await sendWelcomeEmail(session);
}
```

### Pattern 2: SSE Streaming for Provisioning Status
**What:** A Fastify GET endpoint that streams onboarding progress events to the frontend using Server-Sent Events.
**When to use:** Frontend connects after `POST /api/onboarding/start` returns the session ID.

```typescript
// services/api/src/routes/onboarding.ts
// SSE endpoint pattern for Fastify

fastify.get('/api/onboarding/status/:sessionId', async (request, reply) => {
  const { sessionId } = request.params as { sessionId: string };

  // Set SSE headers
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no', // Disable nginx buffering if behind proxy
  });

  // Poll session status and emit events
  const interval = setInterval(() => {
    const session = sessions.get(sessionId);
    if (!session) {
      reply.raw.write(`data: ${JSON.stringify({ status: 'not_found' })}\n\n`);
      clearInterval(interval);
      reply.raw.end();
      return;
    }

    reply.raw.write(`data: ${JSON.stringify({
      status: session.status,
      slug: session.slug,
      subdomain: session.subdomain,
    })}\n\n`);

    if (session.status === 'ready' || session.status === 'failed' || session.status === 'queued') {
      clearInterval(interval);
      reply.raw.end();
    }
  }, 1000);

  // Cleanup on client disconnect
  request.raw.on('close', () => {
    clearInterval(interval);
  });
});
```

### Pattern 3: Typed API Client for Frontend-to-API Communication
**What:** A shared client that handles Clerk token retrieval, Bearer auth, and typed response parsing.
**When to use:** Every client-side API call from Next.js to Fastify.

```typescript
// services/web/src/lib/api-client.ts
'use client';

import type { ApiResponse } from '@shikigami/types';
import { useAuth } from '@clerk/nextjs';

const API_BASE = process.env.NEXT_PUBLIC_API_URL!;

export function useApiClient() {
  const { getToken } = useAuth();

  async function apiFetch<T>(path: string, options?: RequestInit): Promise<ApiResponse<T>> {
    const token = await getToken();
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options?.headers,
      },
    });
    return res.json() as Promise<ApiResponse<T>>;
  }

  return { apiFetch };
}
```

### Pattern 4: Progressive Reveal UI
**What:** The naming ceremony page reveals steps sequentially as the user progresses through the flow.
**When to use:** The `/summon` page uses React state to track the current step and renders components accordingly.

```typescript
// services/web/src/app/summon/page.tsx (conceptual)
// Steps: 'naming' -> 'auth' -> 'provisioning' -> 'success'

type OnboardingStep = 'naming' | 'auth' | 'provisioning' | 'success' | 'queued';

// Each step component fades/slides in when its turn comes
// State transitions:
// 1. User enters name + clicks proceed -> step = 'auth'
// 2. Clerk modal completes signup -> step = 'provisioning'
// 3. SSE stream reports 'ready' -> step = 'success'
// 3a. SSE stream reports 'queued' -> step = 'queued'
```

### Pattern 5: Subdomain Slug Generation with Uniqueness
**What:** Generate adjective-noun slugs and verify against DB before committing.
**When to use:** During onboarding orchestration, after VPS claim succeeds.

```typescript
// services/api/src/services/slug-generator.ts
import { generateSlug } from 'random-word-slugs';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { shikigami } from '../db/schema.js';

const MAX_RETRIES = 10;

export async function generateUniqueSlug(db: PostgresJsDatabase): Promise<string> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const slug = generateSlug(2, {
      format: 'kebab',
      partsOfSpeech: ['adjective', 'noun'],
      categories: {
        adjective: ['color', 'appearance', 'personality', 'condition'],
        noun: ['animals', 'food', 'nature', 'science'],
      },
    });

    const existing = await db
      .select({ id: shikigami.id })
      .from(shikigami)
      .where(eq(shikigami.subdomain, slug))
      .limit(1);

    if (existing.length === 0) {
      return slug;
    }
  }

  throw new Error('Failed to generate unique slug after max retries');
}
```

### Anti-Patterns to Avoid
- **Proxying SSE through Next.js API routes:** Next.js middleware and API routes buffer responses, breaking SSE. The user decision explicitly forbids this -- SSE must go direct from browser to Fastify.
- **Storing Shikigami name in Clerk metadata:** User decision says "Shikigami display name stored in own DB only (not in Clerk metadata)." Keep Clerk as auth-only.
- **Using EventSource with Bearer tokens:** The native `EventSource` API cannot set custom headers. Use a short-lived session token in the query string for the SSE endpoint, or use `fetch()` with a `ReadableStream` reader instead of `EventSource`.
- **Synchronous orchestration in a single request:** The claim -> DNS -> config pipeline can take 5-30 seconds. Never block a single HTTP request for this -- use the fire-and-forget + SSE polling pattern.
- **Deriving subdomain from name:** The name is decoupled from the subdomain. Never use the Shikigami name to generate the subdomain slug.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Memorable slug generation | Custom word lists + randomizer | `random-word-slugs` | 30M+ combinations, category filtering, TypeScript types. Maintaining word lists is a maintenance burden. |
| DNS record creation | Raw HTTP fetch to Cloudflare API | `cloudflare` TypeScript SDK | Official SDK with typed params, error handling, retry logic. API changes handled by SDK updates. |
| Transactional email | SMTP integration or raw API calls | `resend` SDK | One-liner send with HTML templates. Delivery tracking, bounce handling built in. |
| Analytics event capture | Custom event logging | `posthog-js` + `posthog-node` | Auto-capture, session recording, funnel analysis. Server-side batching for backend events. |
| CORS middleware | Manual header setting | `@fastify/cors` | Handles preflight, origin validation, credential headers. Edge cases in CORS spec are tricky. |
| Webhook signature verification | Manual HMAC verification | `svix` (already installed) | Clerk webhooks use Svix. Already in use in the existing webhook handler. |

**Key insight:** Every external integration in this phase has a well-maintained official SDK. The complexity is in orchestrating them correctly, not in the individual integrations.

## Common Pitfalls

### Pitfall 1: SSE Authentication Without Custom Headers
**What goes wrong:** Browser's native `EventSource` API does not support setting `Authorization` headers. The SSE endpoint for provisioning status needs to be authenticated to prevent unauthorized access to onboarding sessions.
**Why it happens:** SSE was designed as a simple browser API. Custom headers were never added to the spec.
**How to avoid:** Two options: (a) Pass the Clerk session token as a query parameter on the SSE URL (e.g., `GET /api/onboarding/status/:id?token=...`). The token is short-lived and the URL is not cached. (b) Use `fetch()` with `ReadableStream` reader instead of `EventSource` -- this supports custom headers but loses automatic reconnection. Option (a) is simpler and sufficient given the short-lived nature of the provisioning stream.
**Warning signs:** 401 errors on SSE connections when using `EventSource` with no headers.

### Pitfall 2: Race Between Webhook and Direct API Call
**What goes wrong:** After Clerk signup, the frontend immediately calls `POST /api/onboarding/start`. But the Clerk `user.created` webhook may not have arrived yet, so the user record might not exist in the DB.
**Why it happens:** Webhooks are asynchronous and can be delayed by seconds. The existing `users.ts` route already handles this with on-demand user creation.
**How to avoid:** The onboarding endpoint must also handle the race condition -- if no user record exists for the Clerk ID, create one on-demand (same pattern as the existing `/api/users/me` route). Alternatively, the onboarding endpoint should call `/api/users/me` first to ensure the user record exists.
**Warning signs:** "User not found" errors during onboarding despite successful Clerk signup.

### Pitfall 3: DNS Propagation Delay
**What goes wrong:** DNS A record is created but the subdomain doesn't resolve immediately. User clicks "Visit" and gets a DNS error.
**Why it happens:** DNS propagation takes time, even with low TTL. Cloudflare's authoritative servers update near-instantly, but the user's local DNS resolver may cache the previous NXDOMAIN response.
**How to avoid:** (1) Set TTL to 60 seconds (minimum for non-proxied Cloudflare records). (2) On the success screen, add a brief "Your agent is being prepared..." delay before enabling the Visit button. (3) The VPS placeholder page (served by Caddy) should show a loading state if the agent isn't fully configured yet. (4) Consider using Cloudflare API to verify the record was created before marking as "ready."
**Warning signs:** Intermittent "site can't be reached" errors when visiting the subdomain immediately after creation.

### Pitfall 4: WebSocket Command Acknowledgment Timeout
**What goes wrong:** The orchestrator sends a `configure` command to the VPS daemon but never receives the `command_result` acknowledgment. The onboarding hangs.
**Why it happens:** The daemon could be disconnected (just claimed VPS might still be booting), the command could fail silently, or the WebSocket connection could be interrupted.
**How to avoid:** (1) Implement a timeout (15-20 seconds) for the `command_result` response. (2) If the VPS is not connected to the WebSocket when the command is sent, queue the configuration and retry when the daemon connects. (3) The 60-second overall timeout catches this -- if configuration isn't confirmed within 60s, fall back to queue + email.
**Warning signs:** Onboarding sessions stuck in 'configuring' status indefinitely.

### Pitfall 5: Multiple Onboarding Attempts for Same User
**What goes wrong:** User refreshes during provisioning, or their browser disconnects and they restart. Multiple VPSes get claimed for the same user.
**Why it happens:** No idempotency check on the onboarding start endpoint.
**How to avoid:** Before starting a new onboarding, check if the user already has an active onboarding session or an existing Shikigami. If a session exists and is in progress, return the existing session ID. If a Shikigami already exists, redirect to dashboard.
**Warning signs:** Multiple VPSes assigned to the same user in the `vps_pool` table.

### Pitfall 6: Cloudflare Zone ID Discovery
**What goes wrong:** Developer hardcodes a zone ID or uses the wrong one, causing DNS creation to fail in different environments.
**Why it happens:** Zone IDs differ between dev/staging/production domains.
**How to avoid:** Store `CLOUDFLARE_ZONE_ID` as an environment variable alongside `CLOUDFLARE_API_TOKEN` and `BASE_DOMAIN`. Validate all three are present at startup via the Zod env schema.
**Warning signs:** 403 or 404 errors from Cloudflare API during DNS creation.

## Code Examples

### Cloudflare DNS A Record Creation
```typescript
// services/api/src/services/dns.ts
// Source: https://developers.cloudflare.com/api/node/resources/dns/subresources/records/methods/create/

import Cloudflare from 'cloudflare';
import { type Result, err, ok } from '@shikigami/types';

let client: Cloudflare | null = null;

function getClient(apiToken: string): Cloudflare {
  if (!client) {
    client = new Cloudflare({ apiToken });
  }
  return client;
}

export async function createDnsARecord(
  apiToken: string,
  zoneId: string,
  subdomain: string,
  ipv4: string,
  baseDomain: string,
): Promise<Result<{ recordId: string }>> {
  try {
    const cf = getClient(apiToken);
    const record = await cf.dns.records.create({
      zone_id: zoneId,
      type: 'A',
      name: `${subdomain}.${baseDomain}`,
      content: ipv4,
      ttl: 60, // Minimum TTL for fast propagation
      proxied: false, // DNS-only (gray cloud) per user decision
      comment: `Shikigami VPS for ${subdomain}`,
    });

    return ok({ recordId: record.id });
  } catch (e) {
    return err('DNS_CREATE_FAILED', `Failed to create DNS record: ${(e as Error).message}`);
  }
}
```

### Resend Welcome Email
```typescript
// services/api/src/services/email.ts
// Source: https://resend.com/docs/api-reference/emails/send-email

import { Resend } from 'resend';
import { type Result, err, ok } from '@shikigami/types';

let resendClient: Resend | null = null;

function getResend(apiKey: string): Resend {
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export async function sendWelcomeEmail(
  apiKey: string,
  to: string,
  shikigamiName: string,
  subdomainUrl: string,
): Promise<Result<{ emailId: string }>> {
  try {
    const resend = getResend(apiKey);
    const { data, error } = await resend.emails.send({
      from: 'Shikigami <noreply@shikigami.dev>',
      to: [to],
      subject: `${shikigamiName} is ready for you`,
      html: `
        <h1>Your Shikigami is alive</h1>
        <p><strong>${shikigamiName}</strong> is ready and waiting at:</p>
        <p><a href="${subdomainUrl}">${subdomainUrl}</a></p>
        <p>Click the link above to meet your Shikigami.</p>
      `,
    });

    if (error) {
      return err('EMAIL_SEND_FAILED', error.message);
    }

    return ok({ emailId: data!.id });
  } catch (e) {
    return err('EMAIL_SEND_FAILED', `Failed to send email: ${(e as Error).message}`);
  }
}
```

### Drizzle Schema Extension
```typescript
// services/api/src/db/schema.ts -- additions
// Source: https://orm.drizzle.team/docs/sql-schema-declaration

import { pgEnum, pgTable, text, timestamp, uuid, boolean } from 'drizzle-orm/pg-core';

/**
 * Shikigami table -- one per user (enforced at app level, not DB constraint).
 * Links a user to their named agent, subdomain, and VPS.
 */
export const shikigami = pgTable('shikigami', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  name: text('name').notNull(), // Display name, freeform, max 30 chars enforced at app level
  subdomain: text('subdomain').notNull().unique(), // Auto-generated slug (e.g., "amber-fox")
  vpsId: uuid('vps_id').references(() => vpsPool.id),
  status: text('status').notNull().default('provisioning'), // provisioning | ready | queued | failed
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Onboarding queue -- for users whose VPS wasn't immediately available.
 */
export const onboardingQueue = pgTable('onboarding_queue', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  shikigamiId: uuid('shikigami_id').references(() => shikigami.id).notNull(),
  status: text('status').notNull().default('pending'), // pending | processing | completed | failed
  notifiedAt: timestamp('notified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```

### PostHog Client-Side Provider
```typescript
// services/web/src/lib/posthog-provider.tsx
// Source: https://posthog.com/docs/libraries/next-js
'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { useEffect } from 'react';

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      person_profiles: 'identified_only',
      capture_pageview: true,
      capture_pageleave: true,
    });
  }, []);

  return <PHProvider client={posthog}>{children}</PHProvider>;
}
```

### PostHog Server-Side Client
```typescript
// services/api/src/analytics/posthog.ts
// Source: https://posthog.com/docs/libraries/node

import { PostHog } from 'posthog-node';

let client: PostHog | null = null;

export function getPostHog(apiKey: string, host?: string): PostHog {
  if (!client) {
    client = new PostHog(apiKey, { host: host ?? 'https://us.i.posthog.com' });
  }
  return client;
}

// Event names for the onboarding funnel
export const EVENTS = {
  ONBOARDING_STARTED: 'onboarding_started',
  NAME_ENTERED: 'name_entered',
  AUTH_STARTED: 'auth_started',
  AUTH_COMPLETED: 'auth_completed',
  PROVISIONING_STARTED: 'provisioning_started',
  PROVISIONING_COMPLETE: 'provisioning_complete',
  PROVISIONING_QUEUED: 'provisioning_queued',
  PROVISIONING_FAILED: 'provisioning_failed',
  SUBDOMAIN_VISITED: 'subdomain_visited',
} as const;
```

### Clerk Modal Overlay Trigger
```typescript
// services/web/src/app/summon/auth-modal.tsx
// Source: https://clerk.com/docs/nextjs/reference/components/unstyled/sign-up-button
'use client';

import { SignUpButton } from '@clerk/nextjs';

interface AuthModalProps {
  onComplete: () => void;
  shikigamiName: string;
}

export function AuthModal({ onComplete, shikigamiName }: AuthModalProps) {
  return (
    <SignUpButton
      mode="modal"
      // forceRedirectUrl is NOT used -- we handle the redirect ourselves
      // after provisioning completes
    >
      <button
        className="summon-button"
        type="button"
      >
        Summon {shikigamiName}
      </button>
    </SignUpButton>
  );
}

// Note: Detecting auth completion requires listening to Clerk's auth state.
// Use useAuth().isSignedIn to detect when signup completes and trigger provisioning.
```

### SSE Client with Fetch (Bearer Token Support)
```typescript
// services/web/src/lib/sse-client.ts
// Source: Custom pattern -- native EventSource doesn't support headers
'use client';

export async function* streamSSE<T>(
  url: string,
  token: string,
): AsyncGenerator<T> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'text/event-stream',
    },
  });

  if (!response.ok || !response.body) {
    throw new Error(`SSE connection failed: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data) {
          yield JSON.parse(data) as T;
        }
      }
    }
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual Cloudflare API calls via fetch | Official `cloudflare` TypeScript SDK | 2024 | Full type safety, automatic error handling, SDK handles API versioning |
| `EventSource` for SSE | `fetch()` + `ReadableStream` | 2023+ | Supports custom headers (Authorization), works with streaming responses, no polyfill needed |
| Serial/integer IDs for Drizzle | UUID with `defaultRandom()` | Already in use | Consistent with existing schema pattern |
| `posthog-js` `capture_all_events` | `person_profiles: 'identified_only'` | 2025 | New default -- only creates person profiles for identified users, reduces noise |
| Next.js Pages Router analytics | App Router with `providers.tsx` 'use client' | 2024 | PostHog must be initialized client-side in a provider component wrapping the app |

**Deprecated/outdated:**
- `@fastify/sse` v1 may not be fully compatible with Fastify 5 -- verify before using. Fall back to `reply.raw.write()` if needed.
- Cloudflare API `PATCH` to change record type is deprecated as of June 2026 -- use delete + recreate workflow instead (not relevant for initial creation, but good to know).

## Open Questions

1. **"joyful" library identity**
   - What we know: CONTEXT.md mentions "joyful library" for slug generation. No npm package named "joyful" exists.
   - What's unclear: Whether the user had a specific package in mind or was using "joyful" as a descriptor.
   - Recommendation: Use `random-word-slugs` which matches the described behavior (adjective-noun, e.g., "amber-fox", "swift-moon") and is the most feature-rich option. If the user meant a specific package, they can override during planning.

2. **@fastify/sse Compatibility with Fastify 5**
   - What we know: `@fastify/sse` exists but its Fastify 5 compatibility is not confirmed by official sources.
   - What's unclear: Whether the current version works with Fastify ^5.2.0 (already in use).
   - Recommendation: Try installing `@fastify/sse`. If incompatible, use the `reply.raw.write()` approach (well-documented, works with any Fastify version). The raw approach is simple enough for this use case.

3. **VPS Daemon Readiness at Claim Time**
   - What we know: A VPS in "available" status has registered via WebSocket and is connected. But claiming it immediately and pushing config assumes the daemon connection is still alive.
   - What's unclear: How long between a VPS becoming "available" and being claimed. Connection could drop in between.
   - Recommendation: The orchestrator should check `registry.isConnected(serverId)` before sending the configure command. If not connected, wait briefly (5s) for reconnection, then fall back to queuing.

4. **PostHog Reverse Proxy for Ad Blockers**
   - What we know: PostHog recommends a Next.js rewrite-based reverse proxy to avoid ad blockers intercepting analytics requests.
   - What's unclear: Whether this is needed for the initial implementation.
   - Recommendation: Skip the reverse proxy for Phase 2. Add it later if analytics data shows significant drop-off from ad blocker interference.

## Sources

### Primary (HIGH confidence)
- [Cloudflare TypeScript SDK - DNS Records Create](https://developers.cloudflare.com/api/node/resources/dns/subresources/records/methods/create/) - DNS A record creation API
- [Clerk SignUp Component Docs](https://clerk.com/docs/nextjs/reference/components/authentication/sign-up) - SignUp props, modal mode, appearance customization
- [Clerk SignUpButton Docs](https://clerk.com/docs/nextjs/reference/components/unstyled/sign-up-button) - `mode="modal"` for overlay
- [Clerk useAuth Docs](https://clerk.com/docs/nextjs/reference/hooks/use-auth) - `getToken()` for Bearer auth
- [Resend API Reference](https://resend.com/docs/api-reference/emails/send-email) - Email send API
- [Drizzle ORM Migrations](https://orm.drizzle.team/docs/migrations) - Schema generation and migration
- [Fastify CORS Plugin](https://github.com/fastify/fastify-cors) - CORS configuration

### Secondary (MEDIUM confidence)
- [PostHog Next.js Integration](https://posthog.com/docs/libraries/next-js) - PostHogProvider setup (docs didn't fully render but cross-referenced with multiple tutorials)
- [random-word-slugs GitHub](https://github.com/nas5w/random-word-slugs) - API docs and configuration options
- [Fastify SSE patterns](https://edisondevadoss.medium.com/fastify-server-sent-events-sse-93de994e013b) - Manual SSE with reply.raw
- [EventSource auth workarounds](https://github.com/whatwg/html/issues/2177) - SSE header limitation and solutions

### Tertiary (LOW confidence)
- [@fastify/sse npm](https://www.npmjs.com/package/@fastify/sse) - Plugin exists but Fastify 5 compatibility unverified. Needs validation during implementation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries are official SDKs or well-established packages. Existing codebase already uses Fastify, Drizzle, Clerk, and Next.js.
- Architecture: HIGH - Patterns build directly on existing Phase 1 infrastructure (PoolManager, ConnectionRegistry, webhook handler). The orchestration pattern is a standard async pipeline with SSE streaming.
- Pitfalls: HIGH - Identified from real-world SSE/DNS/webhook patterns. The EventSource header limitation and webhook race condition are well-documented issues.

**Research date:** 2026-02-23
**Valid until:** 2026-03-23 (30 days -- stable libraries, no fast-moving dependencies)
