# Shikigami

A personal AI operating system where users talk to an agent and it configures itself into their personalized operations layer.

## Architecture

```
                          +-------------------+
                          |     Web Client    |
                          |    (Next.js)      |
                          +--------+----------+
                                   |
                                   v
                          +-------------------+
                          |   API Service     |
                          |   (Fastify)       |
                          |   [Hub]           |
                          +---+-----+-----+---+
                              |     |     |
                    +---------+     |     +---------+
                    |               |               |
                    v               v               v
          +-----------------+ +-----------+ +----------------+
          |   Provisioner   | |   Vault   | |  Agent Client  |
          |   (Hono)        | |   (Hono)  | |  (Hono)        |
          |                 | |           | |                |
          | - Create VPS    | | - Encrypt | | - Chat API     |
          | - Resize/Delete | | - Decrypt | | - Health Check |
          | - Snapshot      | | - Store   | | - Version Pin  |
          +---------+-------+ +-----+-----+ +-------+--------+
                    |               |               |
                    v               v               v
          +-----------------+ +-----------+ +----------------+
          | Hetzner Cloud   | | PostgreSQL| | OpenClaw       |
          | DigitalOcean    | |           | | Gateway        |
          +-----------------+ +-----------+ +----------------+

  Shared Packages:
  +-----------------------------------------------------------+
  |  @shikigami/types   |  @shikigami/config                  |
  |  Result<T>, ok/err  |  Typed env reader (Zod)             |
  |  ApiResponse<T>     |  12-factor config validation         |
  +-----------------------------------------------------------+
```

**Hub-and-Spoke Pattern:** The API service is the central hub that orchestrates all tool calls. Tools never communicate with each other directly.

## Quick Start

```bash
# Install dependencies
bun install

# Run all tests
bun run test

# Lint all packages
bun run lint

# Type check
bun run typecheck
```

## Packages

### Tools (`tools/`)

| Package | Purpose |
|---------|---------|
| `provisioner` | Multi-provider VPS lifecycle management (Hetzner, DigitalOcean) |
| `vault` | AES-256-GCM encrypted credential storage in PostgreSQL |
| `agent-client` | OpenClaw Gateway abstraction with version pinning and health checks |

### Services (`services/`)

| Package | Purpose |
|---------|---------|
| `api` | Central API gateway (Fastify) -- orchestrates tool calls |
| `web` | User-facing web interface (Next.js) |

### Shared (`shared/`)

| Package | Purpose |
|---------|---------|
| `@shikigami/types` | Result pattern, API response envelope, shared type definitions |
| `@shikigami/config` | Typed environment variable reader with Zod validation |

## Documentation

- [Architecture Decision Records](./docs/adr/) -- ADRs documenting key technical choices
- [CLAUDE.md](./CLAUDE.md) -- Global conventions for Claude agents working on this project

## Tech Stack

- **Runtime:** Bun
- **Language:** TypeScript (strict mode)
- **Tools HTTP:** Hono
- **API HTTP:** Fastify
- **Frontend:** Next.js
- **Database:** PostgreSQL with Drizzle ORM
- **Testing:** Vitest
- **Linting:** Biome
- **Deployment:** Docker + Docker Compose
