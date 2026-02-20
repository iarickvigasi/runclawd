# Phase 1: Platform Foundation - Context

**Gathered:** 2026-02-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Auto-provision a secured, monitored Hetzner VPS per user, running OpenClaw behind an abstraction layer with encrypted credential storage. This phase establishes the monorepo structure, tooling conventions, and foundational infrastructure tools that all subsequent phases build on.

</domain>

<decisions>
## Implementation Decisions

### Monorepo Layout
- `tools/` + `services/` + `shared/` top-level structure
  - `tools/` — single-purpose utilities (provisioner, vault, agent-client)
  - `services/` — deployable processes (api, web)
  - `shared/` — common types and config
- TypeScript + Bun runtime throughout
- Bun workspaces for cross-package references
- Vitest for testing across all packages
- Biome for linting and formatting
- CLAUDE.md at both root level (global conventions) and per-package (local context)
- Environment variables only for configuration — no config files, 12-factor style
- Typed result pattern for error handling — functions return `{ ok, data, error }`, no thrown exceptions
- Structured JSON logs across all tools and services
- Infra-as-code lives in the repo (infra/ directory)

### Tech Stack
- **Frontend:** Next.js
- **Backend API:** Fastify
- **Database:** PostgreSQL
- **ORM:** Claude's discretion (likely Drizzle for SQL-first approach with Bun)
- **CI/CD:** GitHub Actions
- **Deployment:** Docker everywhere, Docker Compose orchestration
- **Dev mode:** Both Docker Compose and standalone `bun dev` per tool

### Provisioning Tool Scope
- Full lifecycle management: create, resize, snapshot, destroy, rebuild
- Multi-provider from day one — Hetzner (primary) + DigitalOcean (validates abstraction)
- Provider interface abstraction — both providers implement the same contract
- Pre-built snapshot for server images (everything pre-installed)
- Fire-and-callback async model — returns job ID immediately, caller polls or gets callback
- Stateless — no local state, queries provider API for current status
- Clean rollback on failure — destroy partial resources, no orphaned servers
- Fixed server spec for v1 — one size for all users
- Region as parameter — caller specifies, sensible defaults per provider
- SSH keys provided by caller — provisioner just injects them
- Caller decides tags — provisioner accepts arbitrary tags, no enforced defaults
- Caller handles concurrency and rate limiting
- DNS is a separate concern — provisioner only manages compute
- OpenClaw verification is agent-client's job — provisioner stops at "server is running"

### Tool Composition Model
- Internal HTTP APIs — each tool runs as its own microservice
- Shared OpenAPI specs — every tool defines an OpenAPI schema
- Generated typed clients from OpenAPI specs for type-safe inter-service calls
- Shared secret / API key for internal authentication
- Environment variables for service discovery (each service reads other URLs from env)
- Unified response envelope: `{ ok: boolean, data?: T, error?: { code, message } }`
- Hub-and-spoke call graph — only the API service calls tools, tools never call each other
- Caller handles retries — tools return errors immediately
- No API versioning for now — tools move in lockstep, all deployed together
- OpenAPI-first validation — validate requests against the spec
- Standard `/health` endpoint on every tool
- Each tool manages its own startup/shutdown lifecycle
- Separate Dockerfiles per tool — independent builds and deploys

### Claude's Discretion
- ORM choice for PostgreSQL (Drizzle recommended)
- HTTP framework for tools (lighter than Fastify is fine)
- Observability/event emission approach for provisioner
- Exact response envelope field naming
- Logging library choice
- Compression algorithm for snapshots
- Graceful shutdown implementation details

</decisions>

<specifics>
## Specific Ideas

- "I want for our tool to be really modular. Manageable, well documented tools, that do one job really well, that will be used by API or agents later"
- Unix philosophy: small tools, clear boundaries, composed by orchestrators
- The provisioner should be provider-agnostic enough that swapping providers is a config change, not a rewrite
- Hub-and-spoke: API is the brain, tools are the hands — tools don't need to know about each other

</specifics>

### Tool Documentation Style
- README per package: full docs including purpose, architecture decisions, API reference, examples, error catalog, and operational notes
- Central `docs/` folder: cross-cutting guides (architecture overview, deployment, onboarding) + ADRs (Architecture Decision Records)
- Generated docs where possible — OpenAPI generates API docs, hand-write architecture and guides only
- Detailed CLAUDE.md per tool — explains boundaries, patterns, what NOT to change, testing approach (agent guardrails)
- Per-tool error documentation in each tool's README (no centralized error catalog)
- Spec-first OpenAPI — write the YAML/JSON spec first, generate server stubs and clients from it
- Runnable example scripts per tool + integration tests for verification
- Root README includes ASCII architecture diagram showing tools, services, and connections

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-platform-foundation*
*Context gathered: 2026-02-20*
