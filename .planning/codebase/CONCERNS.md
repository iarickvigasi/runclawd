# Codebase Concerns

**Analysis Date:** 2026-02-20

## Tech Debt

**openapi-fetch installed but unused in providers:**
- Issue: Both `tools/provisioner/package.json` and `tools/agent-client/package.json` declare `openapi-fetch` as a dependency, and the research documents planned for typed `openapi-fetch` clients built from Hetzner/DigitalOcean OpenAPI specs. The actual provider implementations use raw `fetch` calls with hand-typed local response types instead.
- Files: `tools/provisioner/src/providers/hetzner.ts`, `tools/provisioner/src/providers/digitalocean.ts`, `tools/provisioner/package.json`
- Impact: `openapi-fetch` is dead weight in the bundle. More importantly, provider API response types are manually declared inline per method (e.g., `type DOCreateResponse = { droplet: { id: number }; ... }`) rather than generated from official specs, meaning they can drift from the real API silently.
- Fix approach: Either generate types from the Hetzner OpenAPI spec via the `generate:types` script already in `package.json` and switch providers to `openapi-fetch`, or remove `openapi-fetch` from the dependencies if the raw-fetch approach is intentional.

**Hard-coded server size/type in both providers:**
- Issue: Hetzner provider hard-codes `server_type: 'cx23'` and DigitalOcean provider hard-codes `size: 's-2vcpu-4gb'`. These are not exposed in `ServerSpec` and cannot be configured by callers.
- Files: `tools/provisioner/src/providers/hetzner.ts` (line 109), `tools/provisioner/src/providers/digitalocean.ts` (line 106)
- Impact: All provisioned VMs have the same size regardless of use case. Impossible to offer tiers or resize without a code change and redeployment. Callers cannot specify resource requirements.
- Fix approach: Add an optional `serverType` field to `ServerSpec` in `tools/provisioner/src/providers/interface.ts` with a per-provider default fallback.

**`as never` type suppressions in vault context injection:**
- Issue: The vault's `src/index.ts` uses `c.set('db' as never, db as never)` and `c.set('masterKey' as never, masterKey as never)` to bypass Hono's generic context typing.
- Files: `tools/vault/src/index.ts` (lines 70-71)
- Impact: TypeScript provides no type safety for these context values at the injection site. If the variable name or type changes, the error surfaces at read time in route handlers rather than at the injection point.
- Fix approach: Type the Hono app with the `Variables` generic: `new Hono<{ Variables: { db: PostgresJsDatabase; masterKey: Buffer } }>()` and propagate that type to `credentialRoutes` via the `Env` type pattern already used in provisioner and agent-client.

**Vault database connection has no connection pool configuration:**
- Issue: `tools/vault/src/index.ts` initializes `postgres(env.DATABASE_URL)` with no pool size configuration. The default pool size for `postgres.js` is 10, which is untuned for production.
- Files: `tools/vault/src/index.ts` (line 26)
- Impact: Under high load, the vault could exhaust the PostgreSQL connection limit or experience pool starvation. The `migrate.ts` correctly uses `{ max: 1 }` for migrations, but the runtime pool is unconfigured.
- Fix approach: Add a `DATABASE_MAX_CONNECTIONS` env var (defaulting to a reasonable value like 10) and pass it as `postgres(env.DATABASE_URL, { max: env.DATABASE_MAX_CONNECTIONS })`.

**`services/` directory missing but referenced in build config:**
- Issue: `vitest.config.ts` lists `'services/*'` in the `projects` array, and `package.json` workspaces includes `services/*`. The `services/` directory does not exist.
- Files: `vitest.config.ts` (line 4), `package.json` (line 7)
- Impact: Vitest will silently skip the missing glob but the intent is to include the future `services/api` package. When `services/api` is created, it will automatically be picked up by Vitest and the workspace -- which is correct -- but the mismatch is confusing and could cause `bun install` behavior to diverge from expectations on some package managers.
- Fix approach: Create the `services/` directory with a `.gitkeep` or the stub `services/api` package that is already planned per the CONTEXT.md. Document that the directory is intentionally absent until Phase 2.

**No automatic migration on vault startup:**
- Issue: `tools/vault/src/index.ts` initializes Drizzle but does not call `runMigrations()` from `tools/vault/src/db/migrate.ts`. The migration must be run manually via `bun run db:migrate`.
- Files: `tools/vault/src/index.ts`, `tools/vault/src/db/migrate.ts`
- Impact: Fresh deployments will fail at runtime if the `credentials` table does not exist. There is no safeguard preventing the vault from accepting requests before the schema is ready.
- Fix approach: Either call `runMigrations()` during startup (before the server begins accepting requests) and fail fast on migration errors, or add explicit documentation and a Docker entrypoint script that runs migrations before starting the process.

**`@hono/zod-openapi` installed but unused:**
- Issue: All three tools declare `@hono/zod-openapi` as a dependency, but none of the route handlers use it. OpenAPI specs are hand-authored YAML files rather than being generated from Zod schemas.
- Files: `tools/provisioner/package.json`, `tools/vault/package.json`, `tools/agent-client/package.json`
- Impact: Dead dependency weight. The OpenAPI specs and the Zod validation in route handlers can drift silently since they are not tied together.
- Fix approach: Either migrate route handlers to use `@hono/zod-openapi` so specs are generated from code (eliminating drift), or remove the dependency and continue with hand-authored specs. Choose one approach and be consistent.

---

## Security Considerations

**Gateway `authToken` sent as plain query parameter in health check:**
- Risk: `GET /agents/:userId/health` in `tools/agent-client/src/routes/chat.ts` receives `authToken` as a URL query parameter. Query parameters appear in server access logs, browser history, and HTTP referer headers.
- Files: `tools/agent-client/src/routes/chat.ts` (lines 126-128)
- Current mitigation: None -- the token is read directly from `c.req.query('authToken')`.
- Recommendations: Accept the token in a request header (e.g., `X-Gateway-Auth-Token`) rather than a query parameter, or require the caller to POST the health check parameters in a request body. At minimum, add a note in the OpenAPI spec marking this parameter as sensitive.

**Provisioner auth bypass via route ordering:**
- Risk: The provisioner's auth middleware is registered with `app.use('*', ...)` but skips the `/health` path with an `if (c.req.path === '/health') return next()` check inside the middleware rather than mounting health before auth. This creates a subtle ordering dependency: if another unauthenticated route is ever needed, it requires a code change to the auth middleware rather than a mount ordering change.
- Files: `tools/provisioner/src/index.ts` (lines 49-52)
- Current mitigation: Currently only one unauthenticated path exists and it works correctly.
- Recommendations: Adopt the agent-client pattern of using `hono/bearer-auth` middleware applied only to the routes that require auth, or mount the health route outside the auth scope via separate `app.route()` before the `app.use('*', authMiddleware)` registration. The vault already does this correctly.

**No request size limits on any HTTP endpoint:**
- Risk: All tools accept arbitrary-sized JSON request bodies with no size cap. A malicious caller could send a very large payload to trigger memory pressure.
- Files: `tools/provisioner/src/index.ts`, `tools/vault/src/index.ts`, `tools/agent-client/src/index.ts`
- Current mitigation: None.
- Recommendations: Add Hono body size limit middleware (or configure `Bun.serve` with a `maxRequestBodySize`). A practical limit for all current endpoints is 64KB; the chat endpoint may need more (e.g., 1MB for long conversation histories).

**Single master encryption key with no rotation path:**
- Risk: The vault uses one `VAULT_MASTER_KEY` to encrypt all user credentials. There is no key version field in the schema, no key rotation logic, and no path to migrate encrypted values to a new key without decrypting and re-encrypting all rows.
- Files: `tools/vault/src/db/schema.ts`, `tools/vault/src/crypto/aes-gcm.ts`, `tools/vault/src/index.ts`
- Current mitigation: Key is validated at startup (64 hex chars), never logged.
- Recommendations: Add a `keyVersion` integer column to the `credentials` table. Store the current key version with each encrypted value so a rotation job can identify which rows use old keys and re-encrypt them incrementally. This is a schema change that requires a migration.

**`userId` and `name` in credential URLs are unvalidated user input:**
- Risk: `PUT /credentials/:userId/:name` and other credential routes accept arbitrary `userId` and `name` path parameters with no validation. While PostgreSQL parameterization prevents SQL injection, malicious inputs (e.g., path traversal strings, excessively long strings) are stored and returned verbatim.
- Files: `tools/vault/src/routes/credentials.ts` (lines 20-21, 78-80, 123-124, 157)
- Current mitigation: Drizzle ORM uses parameterized queries.
- Recommendations: Validate `userId` and `name` against an allowlist pattern (e.g., alphanumeric, hyphens, underscores, max 128 characters) and return `400` on invalid input.

**`checkHealth` duplicated in `OpenClawClient` and `health.ts`:**
- Risk: The Gateway health check logic is implemented twice: once in `tools/agent-client/src/openclaw/client.ts` (`checkHealth` method) and again in `tools/agent-client/src/openclaw/health.ts` (`checkGatewayHealth` function). The two implementations are nearly identical but not identical. The `client.ts` version's `AbortController` timeout is not cleared after the /health path succeeds (no `clearTimeout` before the return inside the try block at the inner try level), creating a leaked timer.
- Files: `tools/agent-client/src/openclaw/client.ts` (lines 115-175), `tools/agent-client/src/openclaw/health.ts` (lines 10-69)
- Current mitigation: The duplicate exists but the route handlers only use the `health.ts` functions.
- Recommendations: Remove `checkHealth` from `OpenClawClient` (it is not in the `GatewayClient` interface anyway) and use `checkGatewayHealth` from `health.ts` everywhere. Fix the leaked timer in `client.ts` if the method is kept.

---

## Performance Bottlenecks

**No polling backoff for job status:**
- Problem: The provisioner exposes `GET /jobs/:jobId` for callers to poll provisioning job status, but imposes no rate limiting or backoff on the endpoint itself. The CLAUDE.md explicitly states "caller handles concurrency and rate limiting."
- Files: `tools/provisioner/src/routes/servers.ts` (lines 169-180)
- Cause: The provisioner is stateless; every poll becomes a real HTTP call to the cloud provider API, which has rate limits (Hetzner: 3600 requests/hour per project).
- Improvement path: Document the expected polling interval in the OpenAPI spec. The API service (not yet built) must implement exponential backoff. Consider adding a `Retry-After` header on the job status endpoint.

**DigitalOcean multi-label filter silently drops all but the first label:**
- Problem: `DigitalOceanProvider.listServers()` in `tools/provisioner/src/providers/digitalocean.ts` only sends the first label to the DO API because DO only supports filtering by a single tag. All other labels in the filter are silently ignored.
- Files: `tools/provisioner/src/providers/digitalocean.ts` (lines 233-237)
- Cause: DigitalOcean API limitation. The code documents it with a comment but callers get no error or warning.
- Improvement path: After fetching results with the single-tag filter, apply remaining label filters client-side in memory, or return an error if more than one label filter is provided on DO.

---

## Fragile Areas

**`createSimpleMockDb` delete clears ALL rows, not just the matched ones:**
- Files: `tools/vault/src/__tests__/credentials.test.ts` (lines 90-94)
- Why fragile: The mock DB's `delete()` implementation calls `storedRows = []`, wiping every row regardless of the `where` clause. This means tests that insert multiple credentials and then delete one will find the other credentials gone too. Tests pass currently only because each test initializes a fresh mock DB and the delete tests happen to only care about the deleted state.
- Safe modification: If a test ever checks that deleting credential A does not affect credential B, it will produce a false pass. The mock needs a `where` clause filter implementation.
- Test coverage: The gap means the DELETE route's selectivity (that it only deletes the targeted credential) is untested.

**DigitalOcean `createSnapshot` returns the action ID, not the snapshot ID:**
- Files: `tools/provisioner/src/providers/digitalocean.ts` (lines 309-336)
- Why fragile: DO snapshot creation is asynchronous. The method returns `SnapshotInfo` with `id: String(actionResult.data.action.id)` and `imageSize: 0`. This `id` is the action ID, not the eventual snapshot ID. Callers using this ID to call `deleteSnapshot` will fail because `DELETE /snapshots/:snapshotId` expects a real snapshot ID.
- Safe modification: Do not call `deleteSnapshot` with an ID returned from `createSnapshot` on DigitalOcean without first polling the action to completion and retrieving the real snapshot ID from the action result.
- Test coverage: No test verifies that a snapshot ID from `createSnapshot` works in `deleteSnapshot`. The test at line 241 in `providers.test.ts` only checks the returned action ID.

**Provisioner `SERVER_NOT_FOUND` error code is checked in route but never produced by providers:**
- Files: `tools/provisioner/src/routes/servers.ts` (line 107), `tools/provisioner/src/providers/hetzner.ts`, `tools/provisioner/src/providers/digitalocean.ts`
- Why fragile: The `GET /servers/:serverId` route handler checks `result.error.code === 'SERVER_NOT_FOUND'` to return a 404, but neither provider implementation ever produces that specific error code. Both return `PROVIDER_ERROR` for all API errors. A missing server returns a generic 500 instead of 404.
- Safe modification: Provider implementations should map 404 responses from the cloud API to `err('SERVER_NOT_FOUND', ...)` explicitly.
- Test coverage: No test exercises a 404 scenario for `getServer`.

**Vault `select` mock does not correctly filter by `userId` in list endpoint:**
- Files: `tools/vault/src/__tests__/credentials.test.ts` (lines 62-87)
- Why fragile: The mock `select` ignores the `where` clause entirely and returns all stored rows (filtered only by selected columns). The list endpoint test at line 184 only stores rows for `user-1`, so the test passes. If rows for multiple users were present, the list endpoint would appear to return cross-user data in tests when the real database would not.
- Safe modification: Do not rely on the test setup accident. The mock needs a real where-clause filter to be a meaningful test of the route's user isolation.
- Test coverage: User isolation for the list endpoint is not tested.

---

## Scaling Limits

**Single cloud provider at runtime:**
- Current capacity: One provider is selected at startup via `DEFAULT_PROVIDER` env var. The abstraction exists but there is no multi-tenancy routing (e.g., user A's VMs on Hetzner, user B's on DO).
- Limit: All users must use the same provider. If the provider has a regional outage or a project-level resource limit is hit, there is no fallback.
- Scaling path: The API service (not yet built) would need to store the provider preference per user and pass it to the provisioner, or the provisioner would need to accept a `provider` parameter per request.

**No VM lifecycle management:**
- Current capacity: All provisioned VMs run 24/7 with no idle detection, hibernation, or resume capability.
- Limit: At any scale beyond early alpha, idle VMs represent 90%+ resource waste (see PITFALLS.md analysis).
- Scaling path: Requires adding snapshot-based hibernate/resume flow, an idle detection mechanism in the API service, and cloud-init or agent startup scripts to restore state after resume.

---

## Dependencies at Risk

**OpenClaw Gateway HTTP health endpoint is unconfirmed:**
- Risk: The agent-client's health check falls back to probing `/v1/chat/completions` with a `/status` message when `GET /health` is not available. The research documents this as an open question (RESEARCH.md Open Question 1). If the fallback probe incurs real LLM inference costs per health check invocation, this is both a cost and a latency concern.
- Impact: Health checks at scale could generate unexpected inference costs. The `/status` content sent as a message may also produce unwanted agent responses stored in conversation history.
- Migration plan: Confirm whether OpenClaw Gateway exposes a `GET /health` endpoint. If yes, simplify `checkGatewayHealth` and `checkHealth` to use it exclusively. If not, use a minimal TCP probe or the Hetzner API server status instead.

**No OpenAPI spec validation at runtime:**
- Risk: The three tools have hand-authored OpenAPI YAML specs (`tools/*/openapi.yaml`) and separately hand-written Zod validation in route handlers. These are not linked. If a route handler changes its validation logic, the spec does not update, and vice versa.
- Impact: Spec drift makes the OpenAPI files unreliable as contracts. Any generated client from these specs could be out of sync with actual behavior.
- Migration plan: Adopt `@hono/zod-openapi` (already installed but unused) to generate specs from Zod schemas, making them the single source of truth.

---

## Missing Critical Features

**No Docker Compose file for local development:**
- Problem: The research documents and CONTEXT.md reference Docker Compose for local dev orchestration, but no `docker-compose.yml` exists. The tools can only be run standalone with `bun run dev`.
- Blocks: Local end-to-end testing of tool interactions (provisioner + vault + agent-client together) and developer onboarding.

**No integration tests between tools:**
- Problem: All tests are unit tests with mocked dependencies. There are no integration tests verifying that tools work together correctly (e.g., vault stores and the provisioner queries it, or the API service orchestrates correctly).
- Blocks: Confidence in the system as a whole, not just individual components.

**No CI/CD pipeline:**
- Problem: The CONTEXT.md specifies GitHub Actions for CI/CD, but no `.github/workflows/` directory exists.
- Blocks: Automated test runs on pull requests, deployment automation, Docker image publishing.

**`services/api` not yet implemented:**
- Problem: The hub in the hub-and-spoke architecture does not exist. Tools cannot be orchestrated. There is no way for an external caller to interact with the system without calling tools directly.
- Blocks: Every subsequent phase of the product.

---

## Test Coverage Gaps

**No tests for provisioner route handlers:**
- What's not tested: HTTP layer of the provisioner -- request validation, auth middleware, error responses, 404 handling for missing servers.
- Files: `tools/provisioner/src/routes/servers.ts`, `tools/provisioner/src/index.ts`
- Risk: Input validation bugs (e.g., the `sshKeyIds` array type-cast at line 53 of `servers.ts`) and auth middleware bugs would only surface in production.
- Priority: High -- the route handlers contain business logic (spec assembly, error code mapping) that currently has zero test coverage.

**No tests for agent-client chat and tool invoke routes:**
- What's not tested: `POST /chat` and `POST /tools/invoke` HTTP endpoints in `tools/agent-client/src/routes/chat.ts`. The `OpenClawClient` methods are tested in `client.test.ts`, but the HTTP layer wrapping them is not.
- Files: `tools/agent-client/src/routes/chat.ts` (lines 20-118)
- Risk: Request validation, missing parameter handling, and error propagation from client to HTTP response are untested.
- Priority: High.

**No test for vault `GET /credentials/:userId` user isolation:**
- What's not tested: That a user cannot retrieve another user's credentials via the list endpoint.
- Files: `tools/vault/src/routes/credentials.ts` (lines 157-171), `tools/vault/src/__tests__/credentials.test.ts`
- Risk: If a query bug bypasses the `where eq(credentials.userId, userId)` clause, cross-user data exposure would not be caught by tests.
- Priority: High -- this is a security-critical invariant for a credential store.

**No tests for the `shared/config` loadEnv failure paths:**
- What's not tested: Behavior when individual required environment variables are missing vs. when multiple are missing simultaneously. The error message format is tested implicitly by other package tests but not directly.
- Files: `shared/config/src/env.ts`, `shared/config/src/__tests__/env.test.ts`
- Risk: Low -- the Zod validation handles this correctly, but the error message format is relied upon by operators for diagnosing startup failures.
- Priority: Low.

---

*Concerns audit: 2026-02-20*
