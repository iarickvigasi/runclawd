# Codebase Structure

**Analysis Date:** 2026-02-26

## Directory Layout

```
hetzner-refine-1lv/
├── apps/
│   ├── api/                    # Fastify backend server
│   │   ├── src/
│   │   │   ├── index.ts        # Server entry point
│   │   │   ├── app.ts          # Fastify app factory
│   │   │   ├── plugins/        # Decorators: database, redis, auth, services
│   │   │   ├── routes/         # HTTP route handlers
│   │   │   ├── services/       # Business logic for external integrations
│   │   │   ├── jobs/           # BullMQ job workers
│   │   │   └── lib/            # Utilities: errors, ssh-keys, cloud-init
│   │   ├── tests/              # Vitest test files
│   │   └── package.json
│   │
│   └── web/                    # Next.js frontend dashboard
│       ├── src/
│       │   ├── app/            # Next.js App Router routes
│       │   │   ├── (auth)/     # Clerk sign-in/sign-up pages
│       │   │   ├── dashboard/  # Protected dashboard pages
│       │   │   ├── deploy/     # Instance deployment progress pages
│       │   │   ├── layout.tsx  # Root layout with providers
│       │   │   └── page.tsx    # Landing page
│       │   ├── components/     # React components
│       │   │   ├── ui/         # shadcn/ui components
│       │   │   ├── layout/     # Dashboard header/sidebar
│       │   │   ├── features/   # Feature-specific components
│       │   │   ├── landing/    # Landing page sections
│       │   │   ├── providers/  # Context/provider wrappers
│       │   │   └── shared/     # Reusable UI components
│       │   ├── lib/
│       │   │   ├── api/        # TanStack Query API client
│       │   │   └── hooks/      # Custom React hooks
│       │   ├── middleware.ts   # Clerk route protection
│       │   └── globals.css     # Tailwind styles
│       ├── tests/              # Vitest test files
│       ├── public/             # Static assets
│       └── package.json
│
├── packages/
│   ├── types/                  # Shared TypeScript types
│   │   ├── src/
│   │   │   └── index.ts        # Exported types
│   │   └── package.json
│   │
│   ├── config/                 # Plans and constants
│   │   ├── src/
│   │   │   └── index.ts        # Plan definitions, Hetzner specs
│   │   ├── tests/              # Plan validation tests
│   │   └── package.json
│   │
│   └── db/                     # Drizzle ORM schema
│       ├── src/
│       │   ├── schema/         # Drizzle table definitions
│       │   ├── index.ts        # Database client factory
│       │   └── migrations/     # SQL migration files
│       ├── drizzle/            # Generated Drizzle files
│       ├── tests/              # Schema tests
│       ├── drizzle.config.ts   # Drizzle CLI config
│       └── package.json
│
├── .planning/
│   └── codebase/               # GSD codebase documentation
│
├── docker/                     # Docker compose configs
├── deploy/                     # Deployment scripts
├── scripts/                    # Utility scripts (env-setup, etc)
├── docs/                       # Project documentation
├── package.json                # Monorepo root
├── pnpm-workspace.yaml         # pnpm monorepo config
├── tsconfig.json               # Shared TypeScript config
├── prettier.config.json        # Code formatting
├── .eslintrc.json              # Linting rules
└── CLAUDE.md                   # Project instructions for Claude
```

## Directory Purposes

**`apps/api/`:**
- Purpose: Fastify backend server with REST API, WebSocket, and job queue
- Contains: HTTP routes, plugins, services, background jobs, utilities
- Key files: `src/index.ts`, `src/app.ts`

**`apps/api/src/plugins/`:**
- Purpose: Fastify plugin modules that decorate app instance with utilities
- Contains: Database, Redis, Auth, Services plugins
- Key files: `database.ts`, `auth.ts`, `redis.ts`, `services.ts`

**`apps/api/src/routes/`:**
- Purpose: HTTP endpoint handlers organized by domain
- Contains: instances (CRUD), terminal (WebSocket), billing, webhooks, health, admin
- Key files: `instances.ts` (16KB), `billing.ts`, `webhooks.ts`

**`apps/api/src/services/`:**
- Purpose: Business logic for external API integrations
- Contains: Hetzner Cloud, Stripe, Resend email, Terminal/SSH
- Key files: `hetzner.service.ts`, `stripe.service.ts`, `terminal.service.ts`

**`apps/api/src/jobs/`:**
- Purpose: Background job workers for async operations
- Contains: Provision, deprovision, backup, monitor job handlers
- Key files: `provision.job.ts` (10KB), `index.ts` (job queue setup)

**`apps/api/src/lib/`:**
- Purpose: Utility functions and helpers
- Contains: Error classes, SSH key generation, cloud-init script builder
- Key files: `errors.ts`, `ssh-keys.ts`, `cloud-init.ts`

**`apps/web/src/app/`:**
- Purpose: Next.js pages and layouts using App Router
- Contains: Routes for auth, dashboard, deployment progress
- Key files: `layout.tsx`, `middleware.ts`

**`apps/web/src/app/(auth)/`:**
- Purpose: Clerk authentication pages
- Contains: Sign-in and sign-up page wrappers
- Key files: `sign-in/[[...sign-in]]/page.tsx`, `sign-up/[[...sign-up]]/page.tsx`

**`apps/web/src/app/dashboard/`:**
- Purpose: Protected user dashboard pages
- Contains: Instance management, billing, terminal, settings, admin
- Key pages: `instance/page.tsx`, `billing/page.tsx`, `terminal/page.tsx`

**`apps/web/src/app/deploy/`:**
- Purpose: Instance provisioning progress UI
- Contains: Progress tracking page and success confirmation
- Key pages: `progress/page.tsx`, `success/page.tsx`

**`apps/web/src/components/`:**
- Purpose: React UI component library
- Contains: shadcn/ui, layout, feature-specific, and shared components

**`apps/web/src/components/features/`:**
- Purpose: Domain-specific feature components
- Contains: Instance management, terminal, deploy progress components
- Subdirs: `instance/`, `terminal/`, `deploy/`

**`apps/web/src/lib/`:**
- Purpose: Frontend utilities and hooks
- Contains: TanStack Query API client, custom React hooks
- Key files: `api/client.ts`, `hooks/use-instances.ts`, `hooks/use-provision-stream.ts`

**`packages/types/`:**
- Purpose: Shared TypeScript interfaces
- Contains: Exported types for PlanType, ProvisioningProgress, User, Instance, etc
- Key file: `src/index.ts`

**`packages/config/`:**
- Purpose: Application configuration and constants
- Contains: Plan definitions ($29/$79/$199), Hetzner specs, plan configs
- Key file: `src/index.ts`

**`packages/db/`:**
- Purpose: Drizzle ORM database layer
- Contains: Schema definitions, database client factory, migrations
- Key files: `src/schema/index.ts`, `src/index.ts`, `drizzle.config.ts`

## Key File Locations

**Entry Points:**
- `apps/api/src/index.ts`: Backend entry point, loads env, starts server and job workers
- `apps/web/src/app/layout.tsx`: Frontend root layout with Clerk and TanStack Query providers
- `apps/web/src/middleware.ts`: Clerk route protection middleware for `/dashboard` and `/deploy`

**Configuration:**
- `packages/db/src/schema/index.ts`: 4 main tables (users, instances, subscriptions, activityLogs)
- `packages/config/src/index.ts`: Plan configurations, Hetzner specs, constants
- `packages/types/src/index.ts`: Shared TypeScript interfaces

**Core Logic:**
- `apps/api/src/routes/instances.ts`: Instance CRUD endpoints
- `apps/api/src/routes/terminal.ts`: WebSocket terminal proxy
- `apps/api/src/services/hetzner.service.ts`: Hetzner Cloud API client
- `apps/api/src/jobs/provision.job.ts`: VM provisioning worker (10KB, most complex job)
- `apps/api/src/plugins/auth.ts`: Clerk authentication and user auto-creation

**Frontend Pages:**
- `apps/web/src/app/page.tsx`: Landing page
- `apps/web/src/app/dashboard/instance/page.tsx`: Instance list/management
- `apps/web/src/app/dashboard/terminal/page.tsx`: Terminal UI wrapper
- `apps/web/src/app/dashboard/billing/page.tsx`: Subscription and billing UI
- `apps/web/src/app/deploy/progress/page.tsx`: Real-time provisioning progress

**Frontend Components:**
- `apps/web/src/components/features/instance/instance-card.tsx`: Instance display card
- `apps/web/src/components/features/terminal/xterm-terminal.tsx`: xterm.js wrapper
- `apps/web/src/components/layout/dashboard-sidebar.tsx`: Dashboard navigation
- `apps/web/src/components/providers/query-provider.tsx`: TanStack Query setup

**Testing:**
- `apps/api/tests/`: Vitest tests for API routes and services
- `apps/web/tests/`: Vitest tests for pages, components, hooks
- `packages/config/tests/`: Plan and config validation tests

## Naming Conventions

**Files:**
- Services: `*.service.ts` (e.g., `hetzner.service.ts`)
- Jobs: `*.job.ts` (e.g., `provision.job.ts`)
- Routes: Named by domain (e.g., `instances.ts`, `billing.ts`)
- Components: PascalCase filename matching export (e.g., `InstanceCard.tsx`)
- Hooks: `use-*.ts` (e.g., `use-instances.ts`)
- Tests: `*.test.ts`, `*.spec.ts`
- Types: Exported from `src/index.ts` in type packages

**Directories:**
- Feature components grouped by feature: `features/instance/`, `features/terminal/`
- Utilities grouped by purpose: `lib/`, `services/`, `jobs/`
- Pages follow Next.js App Router conventions: `app/dashboard/instance/page.tsx`

**TypeScript:**
- Database types suffixed with entity type: `User`, `Instance`, `Subscription`
- Insert types prefixed with `New`: `NewUser`, `NewInstance`
- Service classes PascalCase: `HetznerService`, `StripeService`
- Enums PascalCase: `PlanType`, `InstanceStatus`
- Zod schemas camelCase: `createInstanceSchema`

## Where to Add New Code

**New API Endpoint:**
- Primary code: `apps/api/src/routes/[domain].ts`
- Business logic: `apps/api/src/services/[name].service.ts` (if integrating external API)
- Database queries: Use existing Drizzle client in route handler
- Tests: `apps/api/tests/routes/[domain].test.ts`

**New Background Job:**
- Implementation: `apps/api/src/jobs/[jobname].job.ts`
- Queue registration: Add to `apps/api/src/jobs/index.ts` in job queue setup
- Progress tracking: Use Redis pubsub pattern from `provision.job.ts`
- Tests: `apps/api/tests/jobs/[jobname].test.ts`

**New Frontend Page:**
- Route: `apps/web/src/app/dashboard/[feature]/page.tsx`
- Layout: Use existing `DashboardLayout` from `apps/web/src/app/dashboard/layout.tsx`
- Data fetching: Use TanStack Query hooks from `apps/web/src/lib/hooks/`
- Tests: `apps/web/tests/app/dashboard/[feature]/page.test.tsx`

**New React Component:**
- Shared UI: `apps/web/src/components/ui/[name].tsx` (shadcn/ui or custom)
- Feature component: `apps/web/src/components/features/[feature]/[name].tsx`
- Layout component: `apps/web/src/components/layout/[name].tsx`
- Tests: `apps/web/tests/components/[category]/[name].test.tsx`

**New Custom Hook:**
- Implementation: `apps/web/src/lib/hooks/use-[feature].ts`
- Pattern: Use TanStack Query for server state, useState for UI state
- Tests: `apps/web/tests/lib/hooks/use-[feature].test.ts`

**New Shared Type:**
- Definition: `packages/types/src/index.ts` (add export)
- Usage: Import in any app via `@clawdbot/types`

**New Configuration:**
- Plans: `packages/config/src/index.ts`
- Constants: Add to config package or create new `packages/[domain]/`
- Tests: `packages/config/tests/` for plan validation

## Special Directories

**`.planning/codebase/`:**
- Purpose: GSD codebase analysis documents
- Generated: Yes, by `/gsd:map-codebase`
- Committed: Yes

**`docker/`:**
- Purpose: Docker Compose configs for local development and production
- Generated: No
- Committed: Yes

**`deploy/`:**
- Purpose: Deployment scripts and configurations
- Generated: No
- Committed: Yes

**`packages/db/drizzle/`:**
- Purpose: Drizzle ORM migration metadata
- Generated: Yes, by `pnpm db:generate`
- Committed: Yes

**`.github/workflows/`:**
- Purpose: GitHub Actions CI/CD pipelines
- Generated: No
- Committed: Yes

**`node_modules/`:**
- Purpose: Dependencies (pnpm)
- Generated: Yes
- Committed: No

**`.next/`:**
- Purpose: Next.js build output
- Generated: Yes
- Committed: No

**`dist/` or `build/`:**
- Purpose: TypeScript build outputs
- Generated: Yes
- Committed: No

---

*Structure analysis: 2026-02-26*
