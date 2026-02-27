# External Integrations

**Analysis Date:** 2026-02-26

## APIs & External Services

**Cloud Infrastructure:**
- Hetzner Cloud - Virtual machine provisioning and management
  - SDK/Client: Native HTTP client (fetch-based) via `HetznerService` in `apps/api/src/services/hetzner.service.ts`
  - Auth: `HETZNER_API_TOKEN` environment variable (Bearer token)
  - Operations: Server lifecycle (create, delete, power on/off, reboot), volume management, metrics retrieval
  - Image: Ubuntu 24.04 (configurable via `HETZNER_IMAGE_ID`)
  - API Endpoint: `https://api.hetzner.cloud/v1`

**Payment Processing:**
- Stripe - Subscription billing and payment management
  - SDK/Client: `stripe` npm package v17.0.0 (API version 2025-02-24.acacia)
  - Auth: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` environment variables
  - Service Implementation: `apps/api/src/services/stripe.service.ts`
  - Operations: Customer creation, checkout sessions, billing portal, subscription management (get, cancel, reactivate)
  - Webhook Handler: `apps/api/src/routes/webhooks.ts` (POST `/api/webhooks/stripe`)
  - Price IDs: `STRIPE_STARTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID`, `STRIPE_ENTERPRISE_PRICE_ID` environment variables
  - Metadata: Subscriptions tagged with plan ID and customer source 'openclaw'

**Email Service:**
- Resend - Transactional email delivery
  - SDK/Client: `resend` npm package v4.0.0
  - Auth: `RESEND_API_KEY` environment variable
  - Service Implementation: `apps/api/src/services/email.service.ts`
  - From Email: `FROM_EMAIL` environment variable (default: noreply@runclaw.ai)
  - Emails Sent:
    - Welcome email (instance provisioning initiated)
    - Instance ready email (provisioning complete)
    - Instance error email (provisioning failed)
    - Subscription canceled email (subscription lifecycle)

**Analytics:**
- PostHog - Product analytics and event tracking
  - Frontend Client: `posthog-js` npm package v1.336.4
  - Backend Client: `posthog-node` npm package v5.24.7
  - Auth: `NEXT_PUBLIC_POSTHOG_KEY` (public key), `NEXT_PUBLIC_POSTHOG_HOST` environment variables
  - Host: `https://eu.i.posthog.com` (EU instance)
  - Events Tracked:
    - `hero_cta_clicked` - Landing page call-to-action
    - `pricing_cta_clicked` - Pricing section click
    - `billing_portal_opened` - User opens billing settings
    - `terminal_opened` - User opens terminal interface
    - `deployment_success_viewed` - Deployment completion page viewed
  - Implementation: Frontend captures events via `posthog.capture()` in `apps/web/src/` pages

## Data Storage

**Databases:**
- PostgreSQL 16 - Primary relational database
  - Connection: `DATABASE_URL` environment variable (postgresql://user:password@host:port/database)
  - Docker: `postgres:16-alpine` service in `docker/docker-compose.yml`
  - Client Library: `postgres` npm package v3.4.5 (native PostgreSQL client)
  - ORM: Drizzle ORM v0.37.0 (type-safe query builder)
  - Schema Definition: `packages/db/src/schema/index.ts`
  - Tables:
    - `users` - User profiles with Clerk integration, Stripe customer reference
    - `instances` - VM instances with Hetzner IDs, encrypted SSH private keys, status tracking
    - `subscriptions` - Stripe subscription records with billing period and cancellation tracking
    - `activity_logs` - Audit trail with actions and JSONB details
  - Port: 6432 (local development)

**Cache & Session Store:**
- Redis 7 - In-memory data store for job queue and caching
  - Connection: `REDIS_URL` environment variable (redis://:password@host:port)
  - Docker: `redis:7-alpine` service in `docker/docker-compose.yml`
  - Client Library: `ioredis` npm package v5.4.0
  - Port: 6379 (local development)
  - Usage:
    - BullMQ job queue backing store (provisioning, deprovisioning, backups, monitoring)
    - Password-protected (via `REDIS_PASSWORD` env var)

**File Storage:**
- None configured - SSH private keys encrypted and stored in PostgreSQL blob field `instances.ssh_private_key`
- Hetzner Volumes - Block storage for VM instances (managed via Hetzner API, not direct storage backend)

## Authentication & Identity

**Auth Provider:**
- Clerk - Modern authentication and user management
  - Frontend SDK: `@clerk/nextjs` v6.5.0
  - Backend SDK: `@clerk/fastify` v2.0.0
  - Implementation:
    - Frontend: Clerk middleware in `apps/web/src/middleware.ts` (route protection)
    - Backend: Auth plugin in `apps/api/src/plugins/auth.ts` (request decoration with `request.user`)
  - Keys:
    - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - Public key for frontend
    - `CLERK_SECRET_KEY` - Secret key for backend verification
  - Routes (Next.js):
    - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
    - `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
    - `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard`
    - `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard`
  - User Flow:
    1. User authenticates via Clerk sign-in/sign-up
    2. Clerk token sent to backend API
    3. Backend plugin verifies token and loads user from PostgreSQL `users` table by `clerkId`
    4. First-time users auto-created in database
    5. Request-scoped user object available to routes

**Per-Instance SSH Keys:**
- Encryption: AES-256-GCM (symmetrical)
- Secret Key: `SSH_ENCRYPTION_KEY` environment variable (32-byte hex string)
- Storage: Encrypted private keys stored in PostgreSQL `instances.ssh_private_key` field
- Decryption: Handled by `apps/api/src/lib/ssh-keys.ts` functions
- Terminal Access: Decryption happens in-memory when user opens terminal, no keys exposed

## Monitoring & Observability

**Error Tracking:**
- None configured - Errors logged to stdout via Pino logger

**Logs:**
- Pino JSON logger - Structured logging for backend
  - Configuration: `apps/api/src/app.ts` (log level from `LOG_LEVEL` env var, default: 'info')
  - Pretty-print in development: `pino-pretty` plugin
  - Request tracking: X-Request-ID header (auto-generated UUID or provided)
  - Response timing: Request/response hooks log method, URL, status code, response time
  - Error context: Error handler logs error stack, user ID, request context
- Console logging - Frontend development logging (xterm.js terminal output visible in browser)

**Health Checks:**
- Docker Compose Health Checks:
  - PostgreSQL: `pg_isready` every 10s (5s timeout, 5 retries)
  - Redis: `redis-cli ping` every 10s (5s timeout, 5 retries)
- API Health Endpoint: `GET /health` (simple JSON response, no authentication required)
- Terminal Availability: `GET /api/terminal/:id/status` (check if user can connect)

**Metrics:**
- Hetzner Metrics API:
  - Implementation: `apps/api/src/services/hetzner.service.ts` `getServerMetrics()` method
  - Available Types: 'cpu', 'disk', 'network'
  - Time Range: Last hour (configurable)
  - Usage: Via `GET /api/instances/:id/metrics` endpoint

## CI/CD & Deployment

**Hosting:**
- Self-hosted or containerized deployment (Docker Compose)
- Intended for: VPS, Kubernetes, or bare metal with Docker runtime
- Multi-stage deployment:
  - Development: `pnpm dev` runs local services via Turbo
  - Production: Docker images built from `apps/api/Dockerfile`, `apps/web/Dockerfile`
  - Production Services: Coordinated via `docker-compose.yml` with `profiles: [prod]`

**CI Pipeline:**
- Not detected - No GitHub Actions workflows in `.github/` directory
- Local testing: `pnpm test` (Vitest across all packages)
- Linting: `pnpm lint` (ESLint on TS/TSX files)
- Type Checking: `pnpm typecheck` (TypeScript compiler)
- Build: `pnpm build` (Turbo orchestration)

**Deployment:**
- Docker images for `api` and `web` services (Dockerfiles present)
- Environment configuration injected at runtime from `.env` or Docker Compose
- Database migrations: `pnpm db:migrate` (Drizzle Kit)
- Build args for Next.js (Clerk, Stripe, PostHog keys via Docker build args)

## Environment Configuration

**Required env vars:**

**Authentication:**
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - Clerk public key (browser visible)
- `CLERK_SECRET_KEY` - Clerk secret key (server-side only)

**Database:**
- `DATABASE_URL` - PostgreSQL connection string (postgresql://user:password@host:port/db)
- `REDIS_URL` - Redis connection string (redis://:password@host:port)
- `REDIS_PASSWORD` - Redis password for authentication

**Payment:**
- `STRIPE_SECRET_KEY` - Stripe API secret key
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook signing secret
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` - Stripe public key (browser visible)
- `STRIPE_STARTER_PRICE_ID` - Stripe price ID for Starter plan
- `STRIPE_PRO_PRICE_ID` - Stripe price ID for Pro plan
- `STRIPE_ENTERPRISE_PRICE_ID` - Stripe price ID for Enterprise plan

**Infrastructure:**
- `HETZNER_API_TOKEN` - Hetzner Cloud API token
- `HETZNER_IMAGE_ID` - VM image ID (default: ubuntu-24.04)
- `SSH_ENCRYPTION_KEY` - AES-256 key for SSH private key encryption (hex string, 32 bytes = 64 hex chars)

**Email:**
- `RESEND_API_KEY` - Resend API key
- `FROM_EMAIL` - Sender email address (default: noreply@runclaw.ai)

**Analytics:**
- `NEXT_PUBLIC_POSTHOG_KEY` - PostHog public key (browser visible)
- `NEXT_PUBLIC_POSTHOG_HOST` - PostHog instance URL (default: https://eu.i.posthog.com)

**URLs & CORS:**
- `NEXT_PUBLIC_APP_URL` - Frontend URL for client-side navigation (default: http://localhost:6100)
- `NEXT_PUBLIC_API_URL` - Backend API URL for client-side API calls (no default, must be set)
- `API_URL` - Backend API URL for server-side operations (default: http://localhost:6001)
- `CORS_ORIGIN` - CORS allowed origin for API (default: http://localhost:6100)

**Server:**
- `PORT` - API port (default: 6001, Docker: 3001)
- `HOST` - API host bind address (default: 0.0.0.0)
- `NODE_ENV` - environment (development|production)
- `LOG_LEVEL` - Pino log level (default: info)

**Secrets location:**
- `.env` file at repository root (git-ignored, never committed)
- Docker: Environment variables passed via `-e` flag or `.env` file to `docker compose`
- Never store secrets in code, committed configs, or Docker image layers

## Webhooks & Callbacks

**Incoming:**
- Stripe: `POST /api/webhooks/stripe`
  - Handler: `apps/api/src/routes/webhooks.ts`
  - Signature Verification: Via `StripeService.constructWebhookEvent()`
  - Raw Body Required: Enabled via `fastify-raw-body` plugin
  - Events Handled:
    - `customer.subscription.created` - New subscription initiated
    - `customer.subscription.updated` - Subscription status changed
    - `customer.subscription.deleted` - Subscription canceled
    - `charge.failed` - Payment failed
    - `charge.refunded` - Refund issued

**Outgoing:**
- Email Webhooks: Not configured (Resend uses HTTP polling, not webhooks)
- Hetzner Webhooks: Not configured (polling-based monitoring)
- Clerk Webhooks: Not detected in codebase

---

*Integration audit: 2026-02-26*
