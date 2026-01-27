# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ClawdBot Managed Hosting - a platform that provisions dedicated Hetzner Cloud VMs with pre-configured ClawdBot AI assistant instances for non-technical users. Each customer gets an isolated VM with web terminal access proxied through Tailscale.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), Tailwind CSS, shadcn/ui, xterm.js, TanStack Query
- **Backend**: Node.js 20, Fastify or Hono, PostgreSQL, Drizzle ORM, Redis, BullMQ
- **Auth**: Clerk
- **Billing**: Stripe
- **Infrastructure**: Hetzner Cloud API, Tailscale, Docker, ttyd

## Architecture

```
User → Dashboard (Next.js) → Backend API → Tailscale → Customer VM (Hetzner)
                                   ↓
                            PostgreSQL + Redis + BullMQ (job queue)
```

Key components:
- **Provisioner**: Creates Hetzner VMs from golden snapshot via cloud-init
- **Terminal Proxy**: WebSocket proxy to ttyd on customer VMs via Tailscale
- **Job Queue**: BullMQ for provisioning, deprovisioning, backups, monitoring

## Development Commands

```bash
# Install dependencies
pnpm install

# Start local services (Postgres, Redis)
docker-compose up -d

# Run database migrations
pnpm db:migrate

# Start dev servers (frontend + backend)
pnpm dev
```

## Project Structure (Planned)

```
backend/src/
├── routes/          # Auth, instances, billing, terminal endpoints
├── services/        # Hetzner, Tailscale, provisioner, terminal proxy
├── jobs/            # BullMQ workers (provision, deprovision, backup, monitor)
├── db/              # Drizzle schema and migrations
└── middleware/      # Auth (JWT), rate limiting, logging

frontend/
├── app/             # Next.js App Router pages
├── components/      # Dashboard, terminal (xterm.js), instance controls
└── lib/             # API client, auth hooks
```

## Key API Endpoints

- `GET/POST/DELETE /api/instances` - Instance CRUD
- `POST /api/instances/:id/start|stop|restart` - Instance control
- `GET /api/terminal/:id` - WebSocket upgrade for terminal proxy
- `POST /api/webhooks/stripe` - Stripe webhook handler

## Security Model

- Zero public ports on customer VMs (except SSH for provisioning)
- All terminal access proxied through backend via Tailscale
- Customer API keys stored only on their own VM, not in central DB
