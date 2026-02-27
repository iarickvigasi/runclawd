# Architecture

**Analysis Date:** 2026-02-26

## Pattern Overview

**Overall:** Tiered microservices with monorepo structure

**Key Characteristics:**
- Separate frontend (Next.js) and backend (Fastify) applications
- Shared packages for types, database schema, and configuration
- Background job queue (BullMQ) for async provisioning workflows
- Real-time WebSocket bridges for terminal access
- Plugin-based Fastify architecture for cross-cutting concerns

## Layers

**Frontend (Client):**
- Purpose: User-facing dashboard and authentication UI for managing VM instances
- Location: `apps/web/src/`
- Contains: Next.js App Router pages, React components, hooks, API client
- Depends on: Clerk (auth), TanStack Query (data fetching), Stripe (billing UI)
- Used by: End users accessing dashboard via browser

**API Gateway (Fastify HTTP/WebSocket):**
- Purpose: Central request handler, route dispatcher, and WebSocket proxy for terminal
- Location: `apps/api/src/app.ts`
- Contains: Route registration, middleware setup, error handling, CORS/rate-limiting
- Depends on: Plugins (database, Redis, auth, services)
- Used by: Frontend, webhooks, background jobs

**Plugins (Fastify Decorators):**
- Purpose: Shared infrastructure configuration and dependency injection
- Location: `apps/api/src/plugins/`
- Contains: Database, Redis, Auth, Services plugin modules
- Depends on: External services (Clerk, Hetzner, Stripe, Resend)
- Used by: Routes and job workers

**Routes (HTTP Endpoints):**
- Purpose: Handle user requests and return responses
- Location: `apps/api/src/routes/`
- Contains: GET/POST/DELETE endpoints for instances, billing, terminal, webhooks
- Depends on: Services, database, auth plugin
- Used by: Frontend API calls, webhook providers

**Services (Business Logic):**
- Purpose: Encapsulate domain logic for external integrations
- Location: `apps/api/src/services/`
- Contains: HetznerService, StripeService, EmailService, TerminalService
- Depends on: HTTP clients (fetch), external APIs
- Used by: Routes, job workers

**Jobs (Background Workers):**
- Purpose: Async task processing via BullMQ for long-running operations
- Location: `apps/api/src/jobs/`
- Contains: Provision, deprovision, backup, monitor job handlers
- Depends on: Services, database, Redis pubsub
- Used by: Routes (enqueue jobs), job scheduler (dequeue and execute)

**Shared Packages:**
- **`@clawdbot/types`** - TypeScript interfaces (PlanType, ProvisioningProgress, User, Instance)
- **`@clawdbot/db`** - Drizzle ORM schema and database client factory
- **`@clawdbot/config`** - Plan configurations ($29/$79/$199), Hetzner specs, constants

**Data Layer (PostgreSQL + Drizzle ORM):**
- Purpose: Persistent storage for users, instances, subscriptions, activity logs
- Location: `packages/db/src/schema/index.ts`
- Contains: 4 main tables with TypeScript-first schema
- Depends on: PostgreSQL 16 connection
- Used by: All application code via Drizzle client

## Data Flow

**Instance Creation Flow:**

1. User submits form on dashboard → Frontend POST to `/api/instances` with plan
2. Authentication plugin verifies Clerk token and loads user from database
3. Instances route creates database record with status `pending`
4. Route enqueues BullMQ provision job
5. Job worker (provision.job.ts) polls Redis pubsub for progress updates
6. Frontend uses `use-provision-stream.ts` hook to listen via EventSource (SSE)
7. Job steps: create Hetzner server → attach volume → generate SSH keys → update DB → notify subscribers
8. Instance status transitions: pending → provisioning → starting → running
9. Job stores progress in Redis hash (TTL 1 hour) + publishes to Redis channel `provision:events:{instanceId}`

**Terminal Access Flow:**

1. User navigates to terminal page in dashboard
2. Frontend loads instance details via TanStack Query
3. User clicks "Open Terminal"
4. Frontend WebSocket connects to `/api/terminal/:id` endpoint
5. Terminal route handler establishes WebSocket upgrade
6. Terminal service uses ssh2 library to connect to customer VM (public IP:22)
7. WebSocket ↔ SSH tunnel bridges user terminal input/output
8. Activity log records `terminal.connected` and `terminal.disconnected` events

**Billing Flow:**

1. User selects plan and pays via Stripe Checkout
2. Stripe webhook POSTs to `/api/webhooks/stripe` with invoice/subscription event
3. Webhook route validates signature and updates subscription record
4. BullMQ monitor job periodically checks subscription status
5. Instance can only run if subscription is active

**State Management:**

- **Persistent State:** PostgreSQL database (users, instances, subscriptions, activity logs)
- **Session State:** Clerk authentication tokens in cookies/headers
- **Async State:** BullMQ job queue with job progress stored in Redis
- **Real-time State:** Redis pubsub channels for SSE/WebSocket event distribution
- **UI State:** TanStack Query cache on frontend for instances, billing, subscription

## Key Abstractions

**Instance:**
- Purpose: Represents a dedicated Hetzner VM instance with lifecycle management
- Examples: `packages/db/src/schema/index.ts`, `apps/api/src/routes/instances.ts`
- Pattern: Entity with status enum (pending, provisioning, running, stopped, error, deprovisioning)

**Plan:**
- Purpose: Encapsulates VM specification (CPU, RAM, storage, price)
- Examples: `packages/config/src/` (plan definitions)
- Pattern: Immutable configuration object referenced by plan type enum

**ProvisioningProgress:**
- Purpose: Real-time status updates during background job execution
- Examples: `apps/api/src/jobs/provision.job.ts`
- Pattern: Immutable data structure published to Redis pubsub at each step

**Service Layer:**
- Purpose: Isolates external API interactions from business logic
- Examples: `apps/api/src/services/hetzner.service.ts`, `apps/api/src/services/stripe.service.ts`
- Pattern: Class-based services with private request methods, typed responses

**SSH Key Pair:**
- Purpose: Per-instance ed25519 key pair for secure terminal access
- Examples: `apps/api/src/lib/ssh-keys.ts`
- Pattern: Generated during provisioning, private key encrypted (AES-256-GCM) in DB

## Entry Points

**Backend Entry Point:**
- Location: `apps/api/src/index.ts`
- Triggers: `pnpm dev` or production container startup
- Responsibilities: Load environment, build Fastify app, start job workers, listen on port 6001

**Frontend Entry Point:**
- Location: `apps/web/src/app/layout.tsx`
- Triggers: Browser request to `/` or any route
- Responsibilities: Setup Clerk provider, TanStack Query provider, global styles, route protection via middleware

**Job Entry Point:**
- Location: `apps/api/src/jobs/index.ts`
- Triggers: Called by `apps/api/src/index.ts` during startup
- Responsibilities: Initialize BullMQ queues (provision, deprovision, monitor), register worker handlers

## Error Handling

**Strategy:** Hierarchical error classification with HTTP status codes and error codes

**Patterns:**

- **AppError** - Base class with statusCode and code properties
  - NotFoundError (404, NOT_FOUND)
  - UnauthorizedError (401, UNAUTHORIZED)
  - ForbiddenError (403, FORBIDDEN)
  - BadRequestError (400, BAD_REQUEST)
  - ConflictError (409, CONFLICT)
  - ServiceUnavailableError (503, SERVICE_UNAVAILABLE)

- **Fastify Global Error Handler:** Catches all route errors, logs with request context, returns JSON error response with requestId

- **Job Error Handling:** Errors in provision/deprovision/monitor jobs update instance `errorMessage` field and set status to `error`

- **Frontend Error Boundaries:** Not currently enforced; errors surface via TanStack Query error state

## Cross-Cutting Concerns

**Logging:**
- Backend uses Pino (via Fastify logger) with request/response hooks
- Logs include: method, URL, statusCode, responseTime, userId (if authenticated)
- Log level controlled by `LOG_LEVEL` env var (default: `info`)
- Development mode uses pretty-printed output; production uses JSON

**Validation:**
- Route body validation via Zod schemas (e.g., `createInstanceSchema`)
- Database constraints via Drizzle enum types and NOT NULL flags
- Frontend form validation via HTML5 + shadcn/ui form components

**Authentication:**
- Clerk provides session token in Authorization header
- Auth plugin loads user from database on first request, creates if missing (first-time signup)
- Protected routes use `fastify.authenticate` prehandler
- SSE endpoints support `?token=` query param (EventSource can't set headers)

**Authorization:**
- Instance access gated by userId check: instances belong to users via `instances.userId` FK
- Terminal access restricted to instance owner only
- Billing operations scoped to authenticated user

---

*Architecture analysis: 2026-02-26*
