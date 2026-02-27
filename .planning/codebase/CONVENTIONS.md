# Coding Conventions

**Analysis Date:** 2026-02-26

## Naming Patterns

**Files:**
- Service files: `{name}.service.ts` (e.g., `hetzner.service.ts`, `terminal.service.ts`)
- Route files: descriptive lowercase (e.g., `instances.ts`, `health.ts`, `billing.ts`)
- Job files: `{job-name}.job.ts` (e.g., `provision.job.ts`, `monitor.job.ts`)
- Database schema: `schema/index.ts` or specific tables in indexed exports
- React components: PascalCase with `.tsx` extension (e.g., `InstanceCard.tsx`, `StatusBadge.tsx`)
- Test files: mirror source structure with `.test.ts` or `.spec.ts` suffix (e.g., `src/lib/errors.ts` → `tests/lib/errors.test.ts`)
- Hook files: `use-{name}.ts` (e.g., `use-instances.ts`, `use-billing.ts`)

**Functions:**
- camelCase for all functions, methods, and exports
- Async functions explicitly return `Promise<T>`
- Worker functions suffixed with `Worker` or `Handler` (e.g., `provisionWorker`, `monitorHandler`)
- Service class methods use verb-noun pattern (e.g., `createServer`, `powerOnServer`, `getServerMetrics`)

**Variables:**
- camelCase for all variable names
- Constants use camelCase in modules, not UPPER_SNAKE_CASE (e.g., `const apiUrl = ...`)
- Unused parameters prefixed with underscore: `_param` (enforced by ESLint rule)
- Mock objects prefixed with `mock`: `mockUser`, `mockInstance`, `mockDb`

**Types:**
- Interfaces use PascalCase prefixed with `I` or plain PascalCase (e.g., `HetznerConfig`, `Services`, `ProvisionJobData`)
- Enum names use PascalCase (e.g., `instanceStatusEnum` from Drizzle, but type discriminants use lowercase like `'pending'`, `'running'`)
- Type imports explicitly marked with `type` keyword (e.g., `import type { Instance } from '@clawdbot/types'`)
- Discriminated unions use lowercase string literals (e.g., `status: 'pending' | 'running' | 'error'`)

## Code Style

**Formatting:**
- Tool: Prettier (configured in `.prettierrc`)
- Tab width: 2 spaces
- Semi-colons: required
- Quotes: single quotes (`'text'`)
- Trailing comma: ES5 style (objects and arrays only)
- Print width: 100 characters
- Always run `pnpm format` before committing

**Linting:**
- Tool: ESLint with TypeScript parser
- Config: `.eslintrc.json` at root, extended in `/apps/*/` and `/packages/*/`
- Key rules:
  - `@typescript-eslint/no-unused-vars`: error (with `^_` pattern exception)
  - `@typescript-eslint/explicit-function-return-type`: off (let TypeScript infer)
  - `@typescript-eslint/no-explicit-any`: warn only
  - `import/order`: enforced with groups and alphabetization
  - `no-console`: warn with exceptions for `console.warn` and `console.error`
- Ignore patterns: `dist`, `node_modules`, `.next`, `.turbo`, `*.js`, `*.mjs`

## Import Organization

**Order:**
1. Built-in Node.js modules (`import { resolve } from 'path'`)
2. External third-party packages (`import Fastify from 'fastify'`)
3. Internal absolute imports using path aliases (`import { instances } from '@clawdbot/db/schema'`)
4. Relative imports from parent directories (`import { buildApp } from '../app.js'`)
5. Relative imports from sibling/child directories (`import { NotFoundError } from './lib/errors.js'`)
6. Index imports (barrel files) at the end

**Path Aliases:**
- Backend (Fastify): No configured aliases, use relative paths
- Frontend (Next.js): `@` maps to `src/` (e.g., `@/lib/api/client`, `@/components/ui/card`)
- Shared packages: Use monorepo package names (e.g., `@clawdbot/types`, `@clawdbot/config`, `@clawdbot/db`)

**Import format:**
- Always use named imports: `import { something } from 'module'`
- Always use `.js` file extensions in backend TypeScript imports (ESM compatibility)
- Frontend imports may omit extensions: `import { api } from '@/lib/api/client'`
- Separate type imports from value imports: `import type { Instance } from '@clawdbot/types'`

## Error Handling

**Patterns:**
- Custom error classes extend from base `AppError` class (see `src/lib/errors.ts`)
- Each error type sets appropriate HTTP status code and error code:
  - `NotFoundError`: 404, `NOT_FOUND`
  - `UnauthorizedError`: 401, `UNAUTHORIZED`
  - `BadRequestError`: 400, `BAD_REQUEST`
  - `ForbiddenError`: 403, `FORBIDDEN`
  - `ConflictError`: 409, `CONFLICT`
  - `ServiceUnavailableError`: 503, `SERVICE_UNAVAILABLE`
- Throw errors explicitly rather than returning error objects
- API responses use standardized format: `{ success: boolean, data?: T, error?: { code, message, requestId } }`
- Global error handler in `src/app.ts` catches all errors and formats response consistently

## Logging

**Framework:** Pino (via Fastify's built-in logger)

**Patterns:**
- Use `app.log.info()`, `app.log.warn()`, `app.log.error()` throughout backend
- Never use bare `console.log()` - ESLint enforces this
- Console exceptions allowed only for `console.warn()` and `console.error()`
- Include context objects with logs for debugging:
  ```typescript
  request.log.info(
    { method: request.method, url: request.url, userId: request.user?.id },
    'Request completed'
  );
  ```
- All requests automatically include `requestId` for tracing
- Log level configured via `LOG_LEVEL` env var (default: `info`)
- Development: Pretty-printed logs via `pino-pretty`
- Production: JSON structured logs

## Comments

**When to Comment:**
- Explain **why**, not **what** - code shows what, comments explain reasoning
- Document non-obvious algorithm choices or workarounds
- Explain complex business logic (e.g., provisioning timeouts, retry strategies)
- Mark intentional shortcuts with comment (e.g., "// TODO: implement feature X")
- Do NOT comment obvious code: `const userId = request.user?.id; // Get user ID`

**JSDoc/TSDoc:**
- Optional for exported functions - type annotations often suffice
- Use JSDoc for public APIs and complex functions:
  ```typescript
  /**
   * Creates a Hetzner VM with storage volume.
   * @param options Configuration for server creation
   * @returns Hetzner server object with ID and IP
   * @throws ServiceUnavailableError if Hetzner API fails
   */
  async createServer(options: CreateServerOptions): Promise<HetznerServer>
  ```
- Do NOT over-comment: if function name and types are clear, skip JSDoc

## Function Design

**Size:** Keep functions under 30-40 lines when practical
- Route handlers acceptable up to 50 lines if handling single request
- Complex logic extracted to service classes
- Job handlers extracted to separate files in `src/jobs/`

**Parameters:**
- Use object destructuring for multiple params: `function({ id, status, userId }) {}`
- Limit to 3-4 positional parameters before using object param
- Always type function parameters explicitly

**Return Values:**
- Always specify explicit return type or let TypeScript infer: `async function (): Promise<T>`
- Async functions always return `Promise`
- Do not use implicit `any` returns
- Consistent return shape in single function (don't return different types in branches)

## Module Design

**Exports:**
- Named exports preferred over default exports
- One concept per file (Single Responsibility Principle)
- Service classes exported as named exports: `export class HetznerService {}`
- Route handlers exported as named exports: `export const instanceRoutes: FastifyPluginAsync = async (fastify) => {}`

**Barrel Files:**
- `src/lib/errors.ts` exports all error classes
- `src/jobs/index.ts` exports job queue creation and worker management
- `/packages/db/src/schema/index.ts` exports all table definitions
- Use barrel files to simplify imports within app, but avoid circular dependencies

**Service Classes:**
- Encapsulate external API clients (Hetzner, Stripe, etc.)
- Initialize with config object in constructor
- Public methods for domain actions, private methods for implementation details
- Throw custom errors, never raw fetch/API errors
- Example structure:
  ```typescript
  export class HetznerService {
    private baseUrl = 'https://api.hetzner.cloud/v1';
    private apiToken: string;

    constructor(config: HetznerConfig) { ... }

    private async request<T>(method: string, path: string, body?: unknown): Promise<T> { ... }

    public async createServer(options: CreateServerOptions): Promise<HetznerServer> { ... }
  }
  ```

---

*Convention analysis: 2026-02-26*
