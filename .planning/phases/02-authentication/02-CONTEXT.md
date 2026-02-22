# Phase 2: Authentication - Context

**Gathered:** 2026-02-22
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can create accounts (email + password), verify their email, log in, and land on a stub home page. Auth is a self-contained, reusable module — no provisioning logic, no chat routing, no post-login orchestration. The auth module is independent and easy to use across different services.

</domain>

<decisions>
## Implementation Decisions

### Auth provider
- Use Clerk as the auth provider, wrapped behind an abstraction layer for future migration
- Shared package `@shikigami/auth` in `shared/` — exports middleware and helpers
- Matches existing `@shikigami/types` and `@shikigami/config` patterns
- Email + password only — no social login for now

### Signup & verification flow
- Clerk's hosted `<SignIn/>` and `<SignUp/>` components — no custom forms
- Email verification required — wall access until verified ("check your email" page, no features)
- Password reset available via Clerk's built-in flow

### Web application
- Minimal Next.js web app in `services/web`
- Simple landing page at `/` with project name + sign-in / sign-up buttons (for unauthenticated visitors)
- After login: stub home page showing "Welcome, {name}" with user email — proves auth works end-to-end
- Unauthenticated users hitting protected pages see a "not authorized" page (not silent redirect)
- Logout returns user to the landing page

### Session & multi-device
- Unlimited concurrent device sessions
- Session lifetime: Clerk defaults (long-lived with token rotation)

### User identity flow
- Both Next.js frontend and Fastify API service validate Clerk JWTs
- `@shikigami/auth` provides middleware for both frameworks
- Internal tool-to-tool communication stays on shared secret Bearer tokens — unchanged
- Clerk webhook syncs user creation to local Postgres `users` table with own UUIDs
- Local user IDs used as foreign keys (vendor-independent)

### Error handling
- Auth API errors follow existing Result pattern: `{ ok: false, error: { code: 'AUTH_EXPIRED', message: 'Session expired...' } }`
- Rate limiting handled by Clerk's built-in brute force protection — no custom rate limiting
- Error codes + human-readable messages on all auth failures

### Claude's Discretion
- Next.js project structure and routing approach
- Clerk SDK configuration details
- Webhook handler implementation specifics
- Database migration approach for users table
- Exact middleware API design for `@shikigami/auth`

</decisions>

<specifics>
## Specific Ideas

- Auth module should be independent and easy to use across different services — the package is the product, the web app just demonstrates it works
- Keep the stub home page dead simple — it's a verification that auth works, not the real UI

</specifics>

<deferred>
## Deferred Ideas

- VPS provisioning trigger after signup — separate phase orchestration concern
- Social login (Google, GitHub) — add when needed
- Custom-branded auth forms replacing Clerk components — future polish
- Active session management UI (view/revoke sessions) — future phase

</deferred>

---

*Phase: 02-authentication*
*Context gathered: 2026-02-22*
