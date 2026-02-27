# Technology Stack

**Analysis Date:** 2026-02-26

## Languages

**Primary:**
- TypeScript 5.7.0 - Used across all monorepo packages (frontend, backend, shared libraries)
- JavaScript - React/JSX for frontend components

**Secondary:**
- Bash - Scripts for build and deployment automation
- SQL - PostgreSQL database queries via Drizzle ORM

## Runtime

**Environment:**
- Node.js 20+ - Required (specified in `package.json` engines: `"node": ">=20.0.0"`)
- Package Manager: pnpm 9.15.0 (specified in `package.json`: `"packageManager": "pnpm@9.15.0"`)
- Lockfile: pnpm-lock.yaml (implicit, pnpm handles locking)

## Frameworks

**Core Frontend:**
- Next.js 16.1.6 (App Router) - React 19-based frontend framework at `apps/web`
- React 19.0.0 - UI library with hooks and server components
- Tailwind CSS 3.4.0 - Utility-first CSS framework
- shadcn/ui (via Radix UI) - Headless component library (`@radix-ui/*` dependencies)

**Core Backend:**
- Fastify 5.1.0 - Lightweight HTTP server framework at `apps/api`
- Node.js 20 - JavaScript runtime for backend

**Database:**
- Drizzle ORM 0.37.0 - Lightweight TypeScript ORM with type safety
- PostgreSQL 16 - Relational database (via Docker postgres:16-alpine)
- postgres 3.4.5 - Native PostgreSQL client library

**Terminal/SSH:**
- ssh2 1.17.0 - SSH client for terminal proxy bridge (WebSocket ↔ SSH)
- xterm.js 5.5.0 (@xterm/xterm) - Terminal emulator UI component
- WebSocket - @fastify/websocket 11.0.0, ws 8.18.0 for real-time terminal data

**Job Queue & Caching:**
- BullMQ 5.25.0 - Job queue for provisioning, deprovisioning, backups, monitoring
- Redis 7 - In-memory data store (via Docker redis:7-alpine)
- ioredis 5.4.0 - Redis client library

**Build & Dev Tools:**
- Turbo 2.3.0 - Monorepo task orchestration at root level
- TypeScript Compiler (tsc) 5.7.0 - Type checking and compilation
- tsx 4.19.0 - TypeScript execution for Node.js scripts
- Vite + Vitest 2.1.0 - Test runner framework
- ESLint 8.57.0 - Code linting with @typescript-eslint/parser and plugins
- Prettier 3.4.0 - Code formatting (configured in `.prettierrc`)
- Husky 9.0.0 + lint-staged 15.2.0 - Git hooks for pre-commit linting

## Key Dependencies

**Critical (Infrastructure):**
- `@clerk/fastify` 2.0.0 - Authentication middleware for backend
- `@clerk/nextjs` 6.5.0 - Authentication middleware for frontend
- `stripe` 17.0.0 - Stripe payment SDK (API version 2025-02-24.acacia)
- `resend` 4.0.0 - Email service SDK
- `posthog-js` 1.336.4 - Frontend analytics client
- `posthog-node` 5.24.7 - Backend analytics client

**Infrastructure:**
- `@fastify/cors` 10.0.0 - CORS middleware for Fastify
- `@fastify/rate-limit` 10.0.0 - Rate limiting (100 requests/min default)
- `fastify-raw-body` 5.0.0 - Raw body parser for webhooks
- `fastify-plugin` 5.0.0 - Plugin system for Fastify

**UI Components:**
- `@radix-ui/*` - Headless UI primitives (accordion, dialog, dropdown, label, slot, toast)
- `lucide-react` 0.460.0 - Icon library
- `class-variance-authority` 0.7.0 - Type-safe CSS class composition
- `clsx` 2.1.0 - Utility for conditional classNames
- `tailwind-merge` 2.6.0 - Merge Tailwind CSS classes
- `tailwindcss-animate` 1.0.7 - Animation utilities for Tailwind

**API/Query:**
- `@tanstack/react-query` 5.62.0 - Server state management and data fetching
- `zod` 3.24.0 - TypeScript-first schema validation

**Logging:**
- `pino` 9.5.0 - Fast JSON logger for backend
- `pino-pretty` 13.0.0 - Pretty-print pino logs in development

**Testing:**
- `vitest` 2.1.0 - Vitest test runner (configured via `vitest` config)
- `@vitest/coverage-v8` 2.1.0 - V8 coverage provider
- `@testing-library/react` 16.0.0 - React component testing utilities
- `@testing-library/jest-dom` 6.6.0 - Jest matchers for DOM
- `jsdom` 25.0.0 - DOM implementation for tests

**Type Definitions:**
- `@types/node` 20.17.0 - Node.js types
- `@types/react` 19.0.0 - React types
- `@types/react-dom` 19.0.0 - ReactDOM types
- `@types/ssh2` 1.15.5 - ssh2 types
- `@types/ws` 8.5.0 - WebSocket types

## Configuration

**Environment:**
- `.env` file at root (referenced via dotenv-cli in scripts) - Single source of truth for local development
- `.env.example` - Template with all required variables (no secrets committed)
- Environment variables injected into monorepo packages via `dotenv` CLI prefix in `pnpm` scripts
- Docker environment configuration in `docker/docker-compose.yml` for services

**Code Quality:**
- `.eslintrc.json` - ESLint configuration with TypeScript parser, import ordering, import/no-unresolved disabled
- `.prettierrc` - Prettier config: 2-space indents, single quotes, 100 char line width, ES5 trailing commas, semicolons
- `.gitignore` - Standard Node.js patterns (node_modules, dist, .next, .env, etc.)

**Monorepo:**
- `pnpm-workspace.yaml` - Defines workspace structure (apps/*, packages/*)
- `turbo.json` - Turbo task configuration for dev, build, test, lint, typecheck
- Root `tsconfig.json` - Base TypeScript configuration extended by app-level configs

**Build:**
- Next.js: `apps/web/next.config.js`
- API: TypeScript compiler (tsc) via `apps/api/tsconfig.json`
- Database: Drizzle Kit (`packages/db/`) for migrations via `drizzle.config.ts`

## Platform Requirements

**Development:**
- Node.js 20+
- pnpm 9.15.0 (or compatible)
- Docker + Docker Compose (for running PostgreSQL 16, Redis 7)
- UNIX-like shell (macOS, Linux) - scripts use bash

**Production:**
- Node.js 20+
- PostgreSQL 16 database (remote or containerized)
- Redis 7 (remote or containerized)
- Hetzner Cloud account (VM provisioning)
- Clerk account (authentication provider)
- Stripe account (payment processing)
- Resend account (email service)
- PostHog Cloud account (analytics)

**Deployment Target:**
- Docker containers (api, web, postgres, redis) coordinated via `docker-compose.yml`
- Next.js can deploy to Vercel, self-hosted Node.js, or Docker
- Fastify API can deploy to any Node.js-capable environment or Docker

---

*Stack analysis: 2026-02-26*
