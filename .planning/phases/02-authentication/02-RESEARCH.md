# Phase 2: Authentication - Research

**Researched:** 2026-02-22
**Domain:** Authentication (Clerk + Next.js + Fastify JWT validation + webhook user sync)
**Confidence:** HIGH

## Summary

Phase 2 adds user authentication to Shikigami using Clerk as the auth provider. The user decided on Clerk with email/password only, hosted `<SignIn/>` and `<SignUp/>` components, email verification required before access, a shared `@shikigami/auth` package wrapping Clerk for both Next.js and Fastify, and a Clerk webhook syncing user creation to a local Postgres `users` table with own UUIDs.

The standard stack is `@clerk/nextjs` (v6.38.x) for the web frontend, `@clerk/fastify` (v2.6.x) for the API service, and Drizzle ORM (v0.45.x) with `postgres` (postgres.js) for the users table -- matching the existing vault pattern. The web app is a minimal Next.js App Router application in `services/web/` with Clerk's hosted components. The API service in `services/api/` (Fastify 5.x) validates Clerk JWTs and receives webhooks. The `@shikigami/auth` shared package in `shared/auth/` provides middleware and helpers for both frameworks.

**Primary recommendation:** Use Clerk's prebuilt `<SignIn/>` and `<SignUp/>` components and SDK middleware -- no custom auth forms, no custom JWT parsing. The `@shikigami/auth` package wraps Clerk SDK calls behind an abstraction layer, so a future Clerk migration only changes one package.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Use Clerk as the auth provider, wrapped behind an abstraction layer for future migration
- Shared package `@shikigami/auth` in `shared/` -- exports middleware and helpers
- Matches existing `@shikigami/types` and `@shikigami/config` patterns
- Email + password only -- no social login for now
- Clerk's hosted `<SignIn/>` and `<SignUp/>` components -- no custom forms
- Email verification required -- wall access until verified ("check your email" page, no features)
- Password reset available via Clerk's built-in flow
- Minimal Next.js web app in `services/web`
- Simple landing page at `/` with project name + sign-in / sign-up buttons (for unauthenticated visitors)
- After login: stub home page showing "Welcome, {name}" with user email -- proves auth works end-to-end
- Unauthenticated users hitting protected pages see a "not authorized" page (not silent redirect)
- Logout returns user to the landing page
- Unlimited concurrent device sessions
- Session lifetime: Clerk defaults (long-lived with token rotation)
- Both Next.js frontend and Fastify API service validate Clerk JWTs
- `@shikigami/auth` provides middleware for both frameworks
- Internal tool-to-tool communication stays on shared secret Bearer tokens -- unchanged
- Clerk webhook syncs user creation to local Postgres `users` table with own UUIDs
- Local user IDs used as foreign keys (vendor-independent)
- Auth API errors follow existing Result pattern: `{ ok: false, error: { code: 'AUTH_EXPIRED', message: '...' } }`
- Rate limiting handled by Clerk's built-in brute force protection -- no custom rate limiting
- Error codes + human-readable messages on all auth failures

### Claude's Discretion
- Next.js project structure and routing approach
- Clerk SDK configuration details
- Webhook handler implementation specifics
- Database migration approach for users table
- Exact middleware API design for `@shikigami/auth`

### Deferred Ideas (OUT OF SCOPE)
- VPS provisioning trigger after signup -- separate phase orchestration concern
- Social login (Google, GitHub) -- add when needed
- Custom-branded auth forms replacing Clerk components -- future polish
- Active session management UI (view/revoke sessions) -- future phase
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AUTH-01 | User can sign up with email and password | Clerk `<SignUp/>` component with email+password strategy configured in Clerk Dashboard. `@clerk/nextjs` v6 provides the component, mounted at `/sign-up` route. |
| AUTH-02 | User receives email verification after signup | Clerk Dashboard setting: "Verify at sign-up" enabled. Clerk handles the verification email and flow automatically. Unverified users see a "check your email" interstitial. |
| AUTH-03 | User can log in and access their agent from browser | Clerk `<SignIn/>` component at `/sign-in`, `clerkMiddleware()` protects routes, authenticated users see stub home page. JWT validated by both Next.js middleware and Fastify `clerkPlugin()`. |
| AUTH-04 | User session persists across browser refresh | Clerk session tokens stored in cookies with automatic rotation. `clerkMiddleware()` handles token refresh transparently. Default Clerk session is long-lived (30 days inactive timeout). |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@clerk/nextjs` | ^6.38.0 | Next.js Clerk SDK -- middleware, components, server auth | Official Clerk SDK for Next.js App Router; provides `clerkMiddleware()`, `<SignIn/>`, `<SignUp/>`, `<SignedIn/>`, `<SignedOut/>`, `<UserButton/>` |
| `@clerk/fastify` | ^2.6.0 | Fastify Clerk SDK -- JWT validation plugin | Official Clerk SDK for Fastify 5.x; provides `clerkPlugin()` and `getAuth()` for backend JWT validation |
| `next` | ^15.0.0 | React framework for web frontend | Stable App Router, Bun-compatible as package manager and task runner. Next.js 15 is the current LTS-equivalent. |
| `react` | ^19.0.0 | UI library | Required by Next.js 15 App Router |
| `react-dom` | ^19.0.0 | React DOM renderer | Required by Next.js 15 |
| `fastify` | ^5.7.0 | HTTP framework for API service | Project convention (CLAUDE.md); `@clerk/fastify@^2.0` requires Fastify 5.x |
| `drizzle-orm` | ^0.45.0 | Type-safe ORM for users table | Already used by vault; consistent pattern across monorepo |
| `postgres` | ^3.4.0 | PostgreSQL driver (postgres.js) | Already used by vault; Drizzle ORM integration proven in codebase |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `drizzle-kit` | ^0.30.0 | Migration generation and runner | Dev dependency; generate migrations when schema changes |
| `pino` | ^9.0.0 | Structured JSON logging | Project convention; all services use pino |
| `zod` | ^3.24.0 | Schema validation | Env var validation via `@shikigami/config`; already in monorepo |
| `svix` | latest | Webhook signature verification (implicit via Clerk SDK) | Clerk's `verifyWebhook()` from `@clerk/fastify/webhooks` handles this internally; no direct svix dependency needed |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Clerk | Auth.js (NextAuth) | Self-hosted, more control, but requires building email verification, password hashing, session management from scratch. Clerk handles all of this out-of-box. User decided Clerk. |
| Clerk | Supabase Auth | Good alternative but introduces Supabase dependency. User decided Clerk. |
| Next.js 15 | Next.js 16 | Next.js 16 is available (released Oct 2025) but 15 has broader ecosystem support and proven Clerk integration. Recommend 15 for stability. |
| `postgres` (postgres.js) | `bun:sql` native | Bun's native SQL driver works with Drizzle (`drizzle-orm/bun-sql`) but vault already uses postgres.js; consistency matters more than marginal perf gain. |

**Installation:**

```bash
# services/web (Next.js)
bun add next react react-dom @clerk/nextjs

# services/api (Fastify)
bun add fastify @clerk/fastify pino drizzle-orm postgres zod
bun add -D drizzle-kit

# shared/auth
bun add @clerk/backend zod
```

## Architecture Patterns

### Recommended Project Structure
```
shared/
├── auth/                       # @shikigami/auth -- Clerk abstraction
│   ├── src/
│   │   ├── index.ts           # Barrel export
│   │   ├── types.ts           # AuthUser, AuthSession types (vendor-agnostic)
│   │   ├── nextjs.ts          # Re-exports/wraps Clerk Next.js middleware + helpers
│   │   └── fastify.ts         # Re-exports/wraps Clerk Fastify plugin + helpers
│   └── package.json
services/
├── web/                        # Next.js App Router
│   ├── src/
│   │   └── app/
│   │       ├── layout.tsx     # ClerkProvider wrapper
│   │       ├── page.tsx       # Landing page (unauthenticated)
│   │       ├── sign-in/
│   │       │   └── [[...sign-in]]/
│   │       │       └── page.tsx  # Clerk <SignIn/> component
│   │       ├── sign-up/
│   │       │   └── [[...sign-up]]/
│   │       │       └── page.tsx  # Clerk <SignUp/> component
│   │       ├── dashboard/
│   │       │   └── page.tsx   # Protected stub home "Welcome, {name}"
│   │       └── unauthorized/
│   │           └── page.tsx   # "Not authorized" page
│   ├── middleware.ts          # clerkMiddleware() with route protection
│   ├── next.config.ts
│   ├── package.json
│   └── tsconfig.json
├── api/                        # Fastify API service
│   ├── src/
│   │   ├── index.ts           # Fastify entry, plugin registration
│   │   ├── env.ts             # Zod env schema
│   │   ├── db/
│   │   │   ├── schema.ts     # users table (Drizzle)
│   │   │   └── migrate.ts    # Migration runner
│   │   ├── routes/
│   │   │   ├── health.ts     # GET /health (unauthenticated)
│   │   │   ├── webhooks.ts   # POST /api/webhooks (Clerk webhook handler)
│   │   │   └── users.ts      # GET /api/users/me (protected, returns local user)
│   │   └── __tests__/
│   ├── drizzle/               # Generated migration files
│   ├── drizzle.config.ts
│   ├── Dockerfile
│   ├── openapi.yaml
│   ├── package.json
│   └── tsconfig.json
```

### Pattern 1: Clerk Middleware for Next.js Route Protection
**What:** Use `clerkMiddleware()` with `createRouteMatcher()` to protect routes at the edge
**When to use:** Every Next.js page that requires authentication
**Example:**
```typescript
// Source: https://clerk.com/docs/reference/nextjs/clerk-middleware
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/unauthorized',
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    const { isAuthenticated } = await auth();
    if (!isAuthenticated) {
      // Redirect to unauthorized page instead of silent redirect to sign-in
      return Response.redirect(new URL('/unauthorized', req.url));
    }
  }
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
```

### Pattern 2: Fastify Clerk Plugin for JWT Validation
**What:** Register `clerkPlugin()` on Fastify to validate Clerk JWTs on protected API routes
**When to use:** API routes that need the authenticated user's identity
**Example:**
```typescript
// Source: https://clerk.com/docs/reference/fastify/clerk-plugin
import Fastify from 'fastify';
import { clerkPlugin, getAuth } from '@clerk/fastify';

const fastify = Fastify({ logger: true });

// Register Clerk plugin -- validates JWT on all requests
fastify.register(clerkPlugin);

// Protected route
fastify.get('/api/users/me', async (request, reply) => {
  const { userId, isAuthenticated } = getAuth(request);
  if (!isAuthenticated) {
    return reply.code(401).send(errorResponse('AUTH_UNAUTHENTICATED', 'Not authenticated'));
  }
  // Look up local user by Clerk userId
  const localUser = await db.select().from(users).where(eq(users.clerkId, userId));
  return reply.send(successResponse(localUser[0]));
});
```

### Pattern 3: Webhook Handler for User Sync
**What:** Receive `user.created` webhooks from Clerk, verify signature, upsert into local `users` table
**When to use:** On the Fastify API service -- the webhook endpoint must be publicly accessible (no Clerk auth)
**Example:**
```typescript
// Source: https://clerk.com/docs/reference/backend/verify-webhook
import { verifyWebhook } from '@clerk/fastify/webhooks';

fastify.post('/api/webhooks', async (request, reply) => {
  try {
    const evt = await verifyWebhook(request);

    if (evt.type === 'user.created') {
      await db.insert(users).values({
        clerkId: evt.data.id,
        email: evt.data.email_addresses[0]?.email_address ?? '',
        name: `${evt.data.first_name ?? ''} ${evt.data.last_name ?? ''}`.trim(),
      }).onConflictDoUpdate({
        target: users.clerkId,
        set: {
          email: evt.data.email_addresses[0]?.email_address ?? '',
          name: `${evt.data.first_name ?? ''} ${evt.data.last_name ?? ''}`.trim(),
          updatedAt: new Date(),
        },
      });
    }

    return reply.send({ ok: true });
  } catch (err) {
    return reply.code(400).send(errorResponse('WEBHOOK_INVALID', 'Webhook verification failed'));
  }
});
```

### Pattern 4: @shikigami/auth Abstraction Layer
**What:** Thin wrapper over Clerk SDKs that exports vendor-agnostic types and re-exports framework-specific middleware
**When to use:** Every service that needs auth -- import from `@shikigami/auth` not directly from `@clerk/*`
**Example:**
```typescript
// shared/auth/src/types.ts
export interface AuthUser {
  id: string;         // Local UUID from users table
  clerkId: string;    // Clerk's user ID
  email: string;
  name: string | null;
}

// shared/auth/src/nextjs.ts -- re-export Clerk Next.js SDK
export {
  clerkMiddleware,
  createRouteMatcher,
} from '@clerk/nextjs/server';
export {
  ClerkProvider,
  SignIn,
  SignUp,
  SignedIn,
  SignedOut,
  UserButton,
} from '@clerk/nextjs';

// shared/auth/src/fastify.ts -- re-export Clerk Fastify SDK
export { clerkPlugin, getAuth } from '@clerk/fastify';
export { verifyWebhook } from '@clerk/fastify/webhooks';
```

### Anti-Patterns to Avoid
- **Direct `@clerk/*` imports in services:** Always go through `@shikigami/auth`. This is the abstraction layer for future migration.
- **Custom JWT parsing:** Never manually decode Clerk JWTs with `jsonwebtoken` or similar. Use Clerk's SDK middleware which handles token rotation, clock skew, and key rotation.
- **Storing Clerk user ID as the primary key:** Use a local UUID (`id`) as the primary key, with `clerkId` as an indexed unique column. This makes the system vendor-independent.
- **Webhooks behind Clerk auth middleware:** The webhook endpoint must be publicly accessible. Clerk sends webhooks without session tokens. Exclude webhook routes from `clerkPlugin()` scope.
- **Custom rate limiting on auth endpoints:** Clerk handles brute force protection. Adding custom rate limiting on top can cause conflicts and user lockouts.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Email verification | Custom verification email flow with OTP codes and expiry | Clerk's built-in email verification (Dashboard setting: "Verify at sign-up") | Email deliverability, verification code expiry, retry logic, abuse prevention -- all handled |
| Password hashing | bcrypt/argon2 password storage | Clerk manages password storage and hashing | bcrypt tuning, timing attack prevention, credential stuffing protection |
| Session management | Custom JWT issuance, cookie handling, refresh tokens | Clerk session tokens (auto-rotation, cookie-based, long-lived) | Token rotation, cross-device sessions, secure cookie flags, CSRF protection |
| Webhook signature verification | Manual HMAC-SHA256 verification of svix headers | `verifyWebhook()` from `@clerk/fastify/webhooks` | Timing-safe comparison, signature format parsing, replay attack prevention |
| Password reset flow | Custom "forgot password" email, reset tokens, expiry | Clerk's built-in password reset flow | Token expiry, single-use enforcement, rate limiting |
| Brute force protection | Custom rate limiting per IP/email on login | Clerk's built-in bot detection and rate limiting | IP reputation, progressive delays, CAPTCHA challenges |

**Key insight:** Clerk is being used specifically because it handles the security-critical parts of auth. Every hand-rolled replacement is a security risk and maintenance burden. The only custom code needed is the thin abstraction layer (`@shikigami/auth`) and the webhook handler for local user sync.

## Common Pitfalls

### Pitfall 1: Middleware File Location in Next.js
**What goes wrong:** `clerkMiddleware()` is placed in the wrong file and silently never runs. In Next.js 15, the file must be `middleware.ts` at the project root (or `src/middleware.ts` if using `src/` directory).
**Why it happens:** Next.js 16 renamed it to `proxy.ts`. Clerk docs mention both names depending on version.
**How to avoid:** For Next.js 15, use `middleware.ts` at the root of the `services/web/` package (or `services/web/src/middleware.ts` if using `src/`). Verify middleware runs by checking for Clerk's auth cookies in browser dev tools.
**Warning signs:** All routes are accessible without authentication; no `__session` cookie appears in the browser.

### Pitfall 2: Webhook Endpoint Behind Clerk Auth
**What goes wrong:** The webhook endpoint returns 401 because `clerkPlugin()` validates JWT on all routes including webhooks. Clerk sends webhooks without session tokens.
**Why it happens:** Registering `clerkPlugin()` globally on the Fastify instance applies to all routes.
**How to avoid:** Register `clerkPlugin()` on a scoped Fastify instance using Fastify's plugin encapsulation -- register protected routes in one scope and webhook routes outside that scope. Or use Fastify's `preHandler` hook only on routes that need auth.
**Warning signs:** Webhook deliveries show 401 in the Clerk Dashboard webhook logs.

### Pitfall 3: Missing CLERK_WEBHOOK_SIGNING_SECRET
**What goes wrong:** `verifyWebhook()` throws at startup or silently rejects all webhooks because the signing secret is not configured.
**Why it happens:** The signing secret is separate from `CLERK_SECRET_KEY` -- it comes from the specific webhook endpoint configuration in the Clerk Dashboard.
**How to avoid:** Add `CLERK_WEBHOOK_SIGNING_SECRET` to the API service's Zod env schema. Validate on startup.
**Warning signs:** All webhook attempts fail with 400 status in Clerk Dashboard.

### Pitfall 4: Cookie Size Exceeded with Custom Session Claims
**What goes wrong:** Clerk session token stored in cookie exceeds 4KB browser limit, causing the cookie to not be set and breaking auth silently.
**Why it happens:** Adding too many custom claims (public_metadata, org data) to the session token.
**How to avoid:** Keep default Clerk session claims. Store extra user data in the local `users` table, not in Clerk session tokens. Do not add custom JWT template claims unless absolutely needed.
**Warning signs:** Authentication works inconsistently; cookies appear then disappear.

### Pitfall 5: Race Condition Between Webhook and First Login
**What goes wrong:** User signs up, gets verified, and immediately logs in. The first API request arrives before the `user.created` webhook has been processed, so the local `users` table has no record.
**Why it happens:** Webhook delivery is asynchronous and not guaranteed to arrive before the user's first request.
**How to avoid:** The API service's protected routes should handle a missing local user gracefully -- either create the local user record on-demand from the Clerk session claims (using `userId` from `getAuth()`), or return a "setup in progress" response and retry. Use upsert (`onConflictDoUpdate`) in the webhook handler to handle duplicate deliveries.
**Warning signs:** New users see "user not found" errors immediately after signup.

### Pitfall 6: Next.js with Bun Runtime Limitations
**What goes wrong:** Using `bun --bun` flag with Next.js causes incompatibilities because Next.js relies on Node.js APIs not fully supported by Bun runtime.
**Why it happens:** Bun as a package manager and task runner works fine, but as the runtime execution engine, some Node.js APIs are not fully compatible.
**How to avoid:** Use Bun as the package manager (`bun install`, `bun add`) and task runner (`bun run dev`, `bun run build`), but let Next.js use Node.js as the runtime. Do NOT use `bun --bun` flag for Next.js dev/build/start. This is consistent with project convention: "bun run <script>" not "bun <script>".
**Warning signs:** Cryptic errors about missing Node.js APIs, `crypto` module issues, or server-side rendering failures.

## Code Examples

Verified patterns from official sources:

### ClerkProvider Layout Wrapper
```typescript
// Source: https://clerk.com/docs/quickstarts/nextjs
// services/web/src/app/layout.tsx
import { ClerkProvider } from '@shikigami/auth/nextjs';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shikigami',
  description: 'Your personal AI operating system',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

### Sign-In Page with Catch-All Route
```typescript
// Source: https://clerk.com/docs/nextjs/guides/development/custom-sign-in-or-up-page
// services/web/src/app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@shikigami/auth/nextjs';

export default function SignInPage() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
      <SignIn />
    </div>
  );
}
```

### Sign-Up Page with Catch-All Route
```typescript
// services/web/src/app/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@shikigami/auth/nextjs';

export default function SignUpPage() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
      <SignUp />
    </div>
  );
}
```

### Protected Dashboard Page
```typescript
// services/web/src/app/dashboard/page.tsx
import { currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect('/unauthorized');

  return (
    <main>
      <h1>Welcome, {user.firstName ?? user.emailAddresses[0]?.emailAddress}</h1>
      <p>Email: {user.emailAddresses[0]?.emailAddress}</p>
    </main>
  );
}
```

### Users Table Schema (Drizzle)
```typescript
// services/api/src/db/schema.ts
import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  clerkId: text('clerk_id').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
```

### Fastify API Service Entry Point
```typescript
// services/api/src/index.ts
import Fastify from 'fastify';
import { clerkPlugin } from '@shikigami/auth/fastify';
import { loadEnv, createEnvSchema } from '@shikigami/config';
import pino from 'pino';

const env = loadEnv(apiEnvSchema);
const fastify = Fastify({
  logger: pino({ level: env.LOG_LEVEL }),
});

// Register Clerk plugin on protected scope only
fastify.register(async (protectedScope) => {
  protectedScope.register(clerkPlugin);
  protectedScope.register(userRoutes, { prefix: '/api/users' });
}, { prefix: '' });

// Webhook routes -- NO Clerk auth (webhooks don't carry session tokens)
fastify.register(webhookRoutes, { prefix: '/api/webhooks' });

// Health endpoint -- no auth
fastify.register(healthRoutes);

await fastify.listen({ port: env.PORT, host: '0.0.0.0' });
```

### Environment Variables
```bash
# services/web/.env.local
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard

# services/api/.env
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SIGNING_SECRET=whsec_...
DATABASE_URL=postgresql://...
PORT=4010
LOG_LEVEL=info
INTERNAL_AUTH_SECRET=... (for tool-to-tool auth, unchanged)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `authMiddleware()` from `@clerk/nextjs` | `clerkMiddleware()` from `@clerk/nextjs/server` | Clerk Core 2 / @clerk/nextjs v5+ | `authMiddleware()` is deprecated. Must use `clerkMiddleware()`. |
| Manual svix webhook verification | `verifyWebhook()` from `@clerk/fastify/webhooks` | @clerk/fastify 2.4.4+ (2025) | Built-in helper handles signature verification; security patch in 2.4.4 fixed parsing vulnerability. |
| Clerk Session Token v1 | Session Token v2 | April 2025 | New `v` claim, `fva` (factor verification age), `sts` (session status). v1 deprecated. |
| `@clerk/fastify` v1 (Fastify 4) | `@clerk/fastify` v2 (Fastify 5) | October 2024 | v2 requires Fastify 5.x. Do not use `@clerk/fastify@^1` with Fastify 5. |
| Next.js Pages Router | Next.js App Router | Next.js 13+ (stable in 15) | Clerk components and middleware target App Router. Pages Router still works but is legacy. |

**Deprecated/outdated:**
- `authMiddleware()`: Replaced by `clerkMiddleware()` -- do not use
- Clerk Session Token v1: Deprecated April 2025, use v2
- `@clerk/fastify@^1`: Only for Fastify 4.x, not compatible with Fastify 5.x
- Manual `svix` package for webhook verification: Clerk SDKs now include `verifyWebhook()` built-in

## Open Questions

1. **Clerk Dashboard Configuration Scope**
   - What we know: Email/password auth strategy and email verification must be enabled in the Clerk Dashboard. This is a manual setup step, not code.
   - What's unclear: The exact Dashboard navigation path may change between Clerk versions.
   - Recommendation: Document the Dashboard setup as a manual prerequisite in the plan. Include the specific settings to enable: email+password sign-up, "Verify at sign-up" enabled, email verification code method.

2. **Local User Creation on Race Condition**
   - What we know: Webhooks are asynchronous (at-least-once delivery). A user's first authenticated request may arrive before the webhook.
   - What's unclear: Whether to create the local user on-demand from Clerk session data or to block until webhook arrives.
   - Recommendation: Create on-demand. When a protected route gets a valid Clerk JWT but finds no local user, create a minimal user record from `getAuth()` data. The webhook will upsert (update if exists) when it arrives. This avoids blocking the user experience.

3. **Next.js Version: 15 vs 16**
   - What we know: Next.js 16 is available (released October 2025). Next.js 15 is well-established with proven Clerk support. Clerk `@clerk/nextjs@6.38` supports both.
   - What's unclear: Whether Next.js 16 introduces breaking changes affecting Clerk middleware file naming (middleware.ts vs proxy.ts).
   - Recommendation: Use Next.js 15 for stability. The middleware file is `middleware.ts` in Next.js 15. This can be upgraded to 16 later.

4. **Database: Shared vs Separate for API Service**
   - What we know: Vault already has its own Postgres database with Drizzle. The API service needs a `users` table.
   - What's unclear: Whether the API service should share the same Postgres instance as vault (different schema/database) or have its own.
   - Recommendation: Separate database for the API service. Each service owns its data (microservice pattern). The API service gets its own `DATABASE_URL` env var. In local dev, these can be different databases on the same Postgres instance.

## Sources

### Primary (HIGH confidence)
- [Clerk Next.js Quickstart](https://clerk.com/docs/quickstarts/nextjs) - Component setup, middleware, ClerkProvider
- [Clerk Fastify Quickstart](https://clerk.com/docs/quickstarts/fastify) - clerkPlugin(), getAuth(), route protection
- [clerkMiddleware() Reference](https://clerk.com/docs/reference/nextjs/clerk-middleware) - All options, createRouteMatcher(), route protection patterns
- [clerkPlugin() Reference](https://clerk.com/docs/reference/fastify/clerk-plugin) - Configuration options, hookName, scoped registration
- [getAuth() Fastify Reference](https://clerk.com/docs/reference/fastify/get-auth) - Return type, Auth object properties
- [verifyWebhook() Reference](https://clerk.com/docs/reference/backend/verify-webhook) - Function signature, usage with Fastify
- [Sync Clerk Data with Webhooks](https://clerk.com/docs/guides/development/webhooks/syncing) - Webhook handler implementation, svix verification, user.created event
- [Clerk Session Tokens](https://clerk.com/docs/guides/sessions/session-tokens) - Default claims v2, cookie constraints, token structure
- [Drizzle ORM PostgreSQL Setup](https://orm.drizzle.team/docs/get-started/postgresql-new) - Schema definition, migration, connection
- [Drizzle ORM Bun SQL](https://orm.drizzle.team/docs/connect-bun-sql) - Bun-native Postgres connection
- [Bun + Next.js Guide](https://bun.com/docs/guides/ecosystem/nextjs) - Bun as package manager for Next.js

### Secondary (MEDIUM confidence)
- [npm @clerk/nextjs](https://www.npmjs.com/package/@clerk/nextjs) - Version 6.38.0 confirmed
- [npm @clerk/fastify](https://www.npmjs.com/package/@clerk/fastify) - Version 2.6.21 confirmed, requires Fastify 5
- [npm fastify](https://www.npmjs.com/package/fastify) - Version 5.7.4 confirmed
- [npm drizzle-orm](https://www.npmjs.com/package/drizzle-orm) - Version 0.45.1 confirmed
- [Clerk Sign-up and Sign-in Options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options) - Email+password configuration
- [Clerk Session Token JWT v2 Changelog](https://clerk.com/changelog/2025-04-14-session-token-jwt-v2) - v1 deprecation, v2 claims

### Tertiary (LOW confidence)
- Next.js 16 middleware file rename to `proxy.ts` -- referenced in Clerk docs but not independently confirmed as mandatory. Sticking with Next.js 15 avoids this question.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All library versions confirmed via npm, all Clerk SDK integrations verified via official docs
- Architecture: HIGH - Patterns directly from Clerk official quickstarts and reference docs; Drizzle pattern already proven in vault
- Pitfalls: HIGH - Middleware file location, webhook auth scope, race condition documented in official Clerk guides and community reports

**Research date:** 2026-02-22
**Valid until:** 2026-03-22 (30 days -- Clerk SDK is actively updated but core patterns are stable)
