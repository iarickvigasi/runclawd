# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ClawdBot Managed Hosting - a platform that provisions dedicated Hetzner Cloud VMs with pre-configured ClawdBot AI assistant instances for non-technical users. Each customer gets an isolated VM with web terminal access via SSH (ssh2 library bridges WebSocket to sshd on the VM).

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS, shadcn/ui, xterm.js, TanStack Query
- **Backend**: Node.js 20, Fastify 5.1, PostgreSQL 16, Drizzle ORM, Redis 7, BullMQ
- **Auth**: Clerk
- **Billing**: Stripe
- **Email**: Resend
- **Infrastructure**: Hetzner Cloud API, ssh2, Docker

## Monorepo Structure

```
apps/
├── web/                 # Next.js frontend
└── api/                 # Fastify backend

packages/
├── types/               # Shared TypeScript interfaces
├── db/                  # Drizzle ORM schema & migrations
└── config/              # Plans ($29/$79/$199), constants, Hetzner specs
```

## Architecture

```
User → Dashboard (Next.js) → Backend API (ssh2) → sshd on Customer VM (Hetzner, public IP:22)
                                   ↓
                            PostgreSQL + Redis + BullMQ (job queue)
```

Key components:

- **Provisioner**: Creates Hetzner VMs from stock Ubuntu image via cloud-init (installs dev tools), generates per-instance SSH key pair
- **Terminal Bridge**: ssh2 library bridges WebSocket ↔ SSH shell session on customer VMs
- **Job Queue**: BullMQ for provisioning, deprovisioning, backups, monitoring

## Development Commands

```bash
# Install dependencies
pnpm install

# Start local services (Postgres, Redis)
docker compose -f docker/docker-compose.yml --env-file .env up -d

# Production (all services)
# docker compose -f docker/docker-compose.yml --env-file docker/.env --profile prod up -d

# Run database migrations
pnpm db:migrate

# Start dev servers (frontend + backend)
pnpm dev

# Run tests
pnpm test

# Open Drizzle Studio (DB GUI)
pnpm db:studio

# Lint & format
pnpm lint
pnpm format
```

## Backend Structure (apps/api/src/)

```
├── index.ts             # Entry point
├── app.ts               # Fastify app setup
├── plugins/             # Auth, database, redis, services
├── routes/              # health, instances, billing, terminal, webhooks
├── services/            # hetzner, stripe, terminal, email
├── jobs/                # provision, deprovision, backup, monitor
└── lib/                 # cloud-init, errors, ssh-keys
```

## Frontend Structure (apps/web/src/)

```
├── app/                 # Next.js App Router pages
│   ├── (auth)/          # sign-in, sign-up
│   └── dashboard/       # billing, instance, settings, terminal
├── components/
│   ├── ui/              # shadcn/ui (button, card, dialog, toast)
│   ├── layout/          # dashboard-header, dashboard-sidebar
│   ├── features/        # instance/, terminal/
│   ├── providers/       # query-provider
│   └── shared/          # empty-state, loading-spinner
├── lib/
│   ├── api/             # API client
│   └── hooks/           # use-instances, use-billing
└── middleware.ts        # Clerk route protection
```

## Key API Endpoints

### Instances

```
GET    /api/instances                        # List user's instances
GET    /api/instances/:id                    # Get instance details
POST   /api/instances                        # Create instance (triggers provision job)
DELETE /api/instances/:id                    # Delete instance (triggers deprovision job)
POST   /api/instances/:id/start|stop|restart # Control actions
GET    /api/instances/:id/metrics            # CPU, disk metrics from Hetzner
GET    /api/instances/:id/activity           # Activity log
```

### Terminal

```
GET    /api/terminal/:id                     # WebSocket upgrade for terminal proxy
GET    /api/terminal/:id/status              # Terminal availability check
```

### Billing

```
POST   /api/billing/checkout                 # Create Stripe checkout session
POST   /api/billing/portal                   # Create Stripe billing portal session
GET    /api/billing/subscriptions
GET    /api/billing/overview
```

### Webhooks

```
POST   /api/webhooks/stripe                  # Stripe webhook handler
```

## Environment Variables

See `.env.example` for full list. Key variables:

- `DATABASE_URL`, `REDIS_URL`
- `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `HETZNER_API_TOKEN`, `HETZNER_IMAGE_ID`
- `SSH_ENCRYPTION_KEY` (AES-256 key for encrypting per-instance SSH private keys)
- `RESEND_API_KEY`

## Database Schema

4 tables in `packages/db/src/schema/`:

- **users**: Clerk user profiles with Stripe customer ID
- **instances**: VM instances with Hetzner server/volume IDs, encrypted SSH private key, and status enum (pending, provisioning, starting, running, stopping, stopped, error, deprovisioning)
- **subscriptions**: Stripe subscription records with status tracking
- **activityLogs**: Audit trail with action enums and JSONB details

## Background Jobs (BullMQ)

- **provision**: Creates Hetzner VM from stock Ubuntu + volume, generates per-instance SSH key pair, injects public key via cloud-init, waits for SSH readiness
- **deprovision**: Cleanup with 7-day grace period
- **backup**: (TODO) SSH + restic to Hetzner Storage Box
- **monitor**: Health checks every 5 min, syncs instance status

## Testing

- Framework: Vitest
- Run: `pnpm test` (all) or `pnpm --filter @clawdbot/api test` (api only)
- Test files in: `apps/api/tests/`, `packages/config/tests/`

## Security Model

- Per-instance SSH key pairs: each VM gets a unique ed25519 key pair, private key encrypted (AES-256-GCM) in DB
- Terminal access proxied through backend via ssh2 (WebSocket ↔ SSH bridge)
- Customer API keys stored only on their own VM, not in central DB

## Allowed Commands

The following commands are pre-approved and should always be run without asking for confirmation:

- **Git**: `git pull`, `git push`, `git fetch`, `git status`, `git diff`, `git log`, `git branch`, `git stash`, `git checkout`, `git merge`, `git rebase`
- **Investigation**: `find`, `tree`, `ls`, `wc`, `du`, `file`, `which`, `whoami`, `pwd`, `env`
- **Package management**: `pnpm install`, `pnpm add`, `pnpm remove`
- **Dev workflow**: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm format`, `pnpm db:migrate`, `pnpm db:studio`
- **Docker**: `docker compose up`, `docker compose down`, `docker compose ps`, `docker compose logs`
- **Network/debug**: `curl`, `ping`, `dig`, `nslookup`
