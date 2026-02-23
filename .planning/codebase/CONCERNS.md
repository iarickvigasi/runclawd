# Codebase Concerns

**Analysis Date:** 2026-02-23

## Tech Debt

**Server size is hardcoded in provider implementations:**
- Issue: VM sizing is compiled into the two cloud provider classes, not configurable at runtime
- Files: `tools/provisioner/src/providers/digitalocean.ts` (line 106: `size: 's-2vcpu-4gb'`), `tools/provisioner/src/providers/hetzner.ts` (line 109: `server_type: 'cx23'`)
- Impact: Scaling up or offering different tiers requires code changes and redeployment. `ServerSpec` interface has no `size` field, so callers cannot request a different instance size.
- Fix approach: Add `size?: string` to `ServerSpec` interface in `tools/provisioner/src/providers/interface.ts`, pass through to provider implementations, and provide sensible defaults.

**DigitalOcean snapshot creation returns a placeholder ID:**
- Issue: `createSnapshot` on the DigitalOcean provider returns the *action* ID as the snapshot ID, not the actual snapshot ID. The real snapshot ID is only available after the action completes.
- Files: `tools/provisioner/src/providers/digitalocean.ts` (lines 329-335, comment: "The actual snapshot ID is available after the action completes")
- Impact: Callers that store the returned `SnapshotInfo.id` and later pass it as `snapshotId` to `createServer` or `rebuildServer` will fail. The ID returned is unusable for its stated purpose until resolved.
- Fix approach: Expose a `getSnapshotForAction(actionId)` helper, or poll until complete and return the real snapshot ID. Alternatively document clearly that the returned `id` is an action ID requiring resolution.

**DigitalOcean label filtering only uses the first label:**
- Issue: `listServers` with multiple labels only forwards the first key/value pair to the API. DigitalOcean only supports single-tag filtering natively.
- Files: `tools/provisioner/src/providers/digitalocean.ts` (lines 234-237, comment: "DO only supports filtering by a single tag at a time")
- Impact: Callers expecting AND-logic across multiple labels will receive over-broad results and must filter client-side.
- Fix approach: Document limitation in `CloudProvider` interface, or perform client-side post-filter after fetching by first tag.

**Vault Hono context injection uses `as never` type casts:**
- Issue: The vault's index.ts injects `db` and `masterKey` into Hono context via `c.set('db' as never, db as never)`. This bypasses TypeScript's context typing for the Hono app.
- Files: `tools/vault/src/index.ts` (lines 70-71), `tools/vault/src/__tests__/credentials.test.ts` (lines 16-17)
- Impact: No type safety on context variables in route handlers; a typo in variable name will silently fail at runtime rather than at compile time.
- Fix approach: Define a typed `Env` type with `Variables` at the Hono app level, matching the `Env` type already defined in `tools/vault/src/routes/credentials.ts`.

**`createEnvSchema` is a no-op wrapper:**
- Issue: `createEnvSchema()` in `shared/config/src/env.ts` simply returns its argument unchanged. It adds no validation, transformation, or documentation value.
- Files: `shared/config/src/env.ts` (lines 24-28)
- Impact: Developer confusion; callers import and call a function that does nothing. Could be removed entirely, or given a meaningful purpose.
- Fix approach: Either remove `createEnvSchema` and have callers pass the Zod schema directly to `loadEnv`, or give it a real purpose (e.g., adding base validation rules to every env schema).

**Vault has no `drizzle.config.ts`:**
- Issue: The API service has `services/api/drizzle.config.ts`, but the vault has no equivalent. The vault's `package.json` lists `db:generate`, `db:migrate`, and `db:push` scripts but there is no `drizzle.config.ts` to drive them.
- Files: `tools/vault/package.json` (lines 11-13), `tools/vault/src/db/migrate.ts`
- Impact: Running `drizzle-kit generate` or `drizzle-kit push` from the vault directory will fail. Migrations cannot be generated without a config file.
- Fix approach: Add `tools/vault/drizzle.config.ts` pointing at `src/db/schema.ts`.

**OpenAPI specs exist but generated types are never used:**
- Issue: All three tools have `openapi.yaml` spec files, and `tools/provisioner/package.json` has a `generate:types` script pointing at a `src/generated/types.d.ts` path. However, the `src/generated/` directory does not exist and the generated types are not imported anywhere. `agent-client` and `vault` have `openapi-fetch` and `@hono/zod-openapi` as dependencies but neither is used in any source file.
- Files: `tools/provisioner/package.json` (line 12), `tools/agent-client/package.json` (line 18), `tools/vault/package.json` (line 20)
- Impact: Dead dependencies increase bundle size and maintenance surface. The typed-client pattern promised by `openapi-fetch` is absent; services call each other with untyped HTTP.
- Fix approach: Either generate and use the types, or remove `openapi-fetch` and `@hono/zod-openapi` from dependencies that don't use them.

---

## Known Bugs

**`user.deleted` webhook event is silently ignored:**
- Symptoms: When Clerk fires `user.deleted`, the webhook handler reaches the `else` branch and logs "Unhandled webhook event type". No user record is deleted from the database.
- Files: `services/api/src/routes/webhooks.ts` (lines 77-79)
- Trigger: A user deletes their Clerk account.
- Workaround: None. Data accumulates in the `users` table indefinitely.

**`getServer` returns `PROVIDER_ERROR` for 404, not `SERVER_NOT_FOUND`:**
- Symptoms: Provider implementations return `err('PROVIDER_ERROR', ...)` for all non-OK HTTP responses. The route handler at `servers.ts:107` checks `result.error.code === 'SERVER_NOT_FOUND'` to produce a 404 response, but providers never emit `SERVER_NOT_FOUND`.
- Files: `tools/provisioner/src/routes/servers.ts` (lines 106-109), `tools/provisioner/src/providers/hetzner.ts` (line 88), `tools/provisioner/src/providers/digitalocean.ts` (line 81)
- Trigger: Any `GET /servers/:serverId` call where the server doesn't exist returns 500 instead of 404.
- Workaround: None implemented. Callers cannot distinguish "server not found" from "provider error".

**On-demand user creation uses a sentinel email:**
- Symptoms: When a user hits `/api/users/me` before their Clerk webhook arrives, the API inserts a record with `email: 'pending@webhook'`. If the webhook never arrives (e.g., misconfigured signing secret), the user record remains permanently with a non-real email.
- Files: `services/api/src/routes/users.ts` (line 47)
- Trigger: Clerk webhook delivery failure or timing issue.
- Workaround: The webhook upserts on conflict, so a late webhook will correct the email. But if delivery fails entirely, the sentinel email persists.

---

## Security Considerations

**Auth tokens passed as query parameters in agent health endpoint:**
- Risk: `authToken` (the OpenClaw Gateway auth token) is accepted as a URL query parameter on `GET /agents/:userId/health`. Query parameters appear in server logs, browser history, referrer headers, and proxy access logs.
- Files: `tools/agent-client/src/routes/chat.ts` (lines 126-133)
- Current mitigation: Only accessible internally behind shared secret bearer auth.
- Recommendations: Accept `authToken` in the request body (POST) or as an Authorization header. At minimum, document that this endpoint must never be exposed externally.

**Shared secret bearer auth is timing-attack vulnerable:**
- Risk: Internal auth uses `token !== env.AUTH_SECRET` string comparison, which is not constant-time.
- Files: `tools/provisioner/src/index.ts` (line 64), `tools/vault/src/index.ts` (line 55)
- Current mitigation: Services are not publicly exposed; attacker must be on the internal network.
- Recommendations: Use `crypto.timingSafeEqual` for secret comparison when services are hardened.

**`authToken` (per-user Gateway token) is forwarded from caller without validation:**
- Risk: The agent-client takes `authToken` from the request body and forwards it directly to OpenClaw. No validation or sanitization occurs.
- Files: `tools/agent-client/src/routes/chat.ts` (lines 27-51)
- Current mitigation: Route is behind internal bearer auth; only the API service should call it.
- Recommendations: Validate token format; consider having the vault own token storage rather than passing tokens through the request body.

---

## Performance Bottlenecks

**No connection pool configuration on PostgreSQL clients:**
- Problem: Both the API and vault create `postgres()` connections with default settings (no `max`, `idle_timeout`, etc.).
- Files: `services/api/src/db/client.ts` (line 10), `tools/vault/src/index.ts` (line 26)
- Cause: Default `postgres.js` pool is unlimited connections, which can exhaust PostgreSQL's `max_connections` under load.
- Improvement path: Add `{ max: 10, idle_timeout: 30 }` or similar pool limits to each `postgres()` call.

**Health check sends a real chat completion request as a probe:**
- Problem: When the OpenClaw `/health` endpoint returns non-200, the fallback probe sends a full `/v1/chat/completions` request with `model: 'openclaw'` to determine reachability.
- Files: `tools/agent-client/src/openclaw/client.ts` (lines 146-158), `tools/agent-client/src/openclaw/health.ts` (lines 44-56)
- Cause: OpenClaw's health endpoint API is unknown at build time.
- Improvement path: Once the actual OpenClaw health endpoint is confirmed, remove the chat completion fallback probe.

**`listServers` returns unbounded results:**
- Problem: `GET /servers` fetches all servers from the provider API with no pagination. At scale, this could return thousands of results and overwhelm memory.
- Files: `tools/provisioner/src/routes/servers.ts` (lines 71-95), `tools/provisioner/src/providers/hetzner.ts` (lines 231-273), `tools/provisioner/src/providers/digitalocean.ts` (lines 228-278)
- Cause: Provider APIs support pagination but it is not implemented.
- Improvement path: Add `page`/`per_page` parameters to `listServers` interface and provider implementations.

---

## Fragile Areas

**Mock Drizzle DB chaining in tests is brittle:**
- Files: `services/api/src/__tests__/users.test.ts` (lines 21-49), `services/api/src/__tests__/webhooks.test.ts` (lines 17-54), `tools/vault/src/__tests__/credentials.test.ts` (lines 30-100)
- Why fragile: Tests simulate Drizzle's query builder by manually chaining mock functions (`select().from().where().limit()`). Any change to query structure in production code (e.g., adding `.orderBy()`) will silently break the mock without a type error.
- Safe modification: When adding new Drizzle query methods, update all mock chains in tests. Consider extracting DB queries into repository functions that can be mocked at a higher level.
- Test coverage: The mock simulates behavior but cannot catch query shape mistakes.

**Provider auth middleware runs on all routes including `/health`:**
- Files: `tools/provisioner/src/index.ts` (lines 48-72)
- Why fragile: The auth middleware at line 49 uses `app.use('*', ...)` with a manual path exclusion check (`if (c.req.path === '/health') return next()`). This pattern requires manual maintenance whenever new public routes are added. The health route is mounted first at line 46, but the `*` middleware still runs for all routes including health.
- Safe modification: Keep health at `app.route('/')` before auth middleware. Verify new public routes are explicitly excluded.
- Test coverage: No test verifies that `/health` is accessible without auth.

**OpenClaw Gateway integration is entirely speculative:**
- Files: `tools/agent-client/src/openclaw/client.ts`, `tools/agent-client/src/openclaw/health.ts`, `tools/agent-client/src/openclaw/interface.ts`
- Why fragile: The OpenClaw API endpoints (`/v1/chat/completions`, `/tools/invoke`, `/health`) are assumed based on OpenAI-compatible convention and a `/status` probe message. If the actual OpenClaw API differs, the entire agent-client will fail at runtime with no compilation warning.
- Safe modification: Validate against actual OpenClaw API documentation when available. The `GatewayClient` interface at `src/openclaw/interface.ts` is the stable abstraction point.
- Test coverage: All tests mock `fetch`; no integration validation of real OpenClaw API shape.

**VPS health check infers reachability from `ECONNREFUSED`:**
- Files: `tools/agent-client/src/openclaw/health.ts` (lines 112-119)
- Why fragile: The code treats `ECONNREFUSED` as proof of VPS reachability. This is a reasonable heuristic but relies on exact error message string matching (`error.message.includes('ECONNREFUSED') || error.message.includes('Connection refused')`). Error message formats can differ across Node.js/Bun versions.
- Safe modification: Treat any non-timeout network error as "reachable" rather than matching specific error messages.
- Test coverage: Tests do not cover all error message variants.

---

## Scaling Limits

**Single cloud provider per deployment:**
- Current capacity: One `DEFAULT_PROVIDER` env var selects either Hetzner or DigitalOcean globally. All provisioning goes to a single provider.
- Limit: Cannot provision some users on Hetzner and others on DigitalOcean within a single provisioner instance. No multi-region or multi-provider routing.
- Scaling path: Add per-request provider selection (pass provider name as API parameter), or run multiple provisioner instances with different `DEFAULT_PROVIDER` configurations.

**Single master encryption key for all credentials:**
- Current capacity: The vault uses one `VAULT_MASTER_KEY` to encrypt all credentials for all users.
- Limit: Key rotation requires re-encrypting every credential in the database. A compromised key exposes all users' credentials simultaneously.
- Scaling path: Consider per-user or per-credential key derivation (e.g., HKDF from master key + userId) to limit blast radius of key compromise.

---

## Dependencies at Risk

**`@clerk/fastify` and `@clerk/nextjs` are third-party auth vendors:**
- Risk: Full authentication (JWT validation, user identity, webhook verification) is delegated to Clerk. Any Clerk API change, pricing change, or outage directly impacts all auth flows.
- Impact: `services/api` cannot validate sessions, `services/web` cannot show authenticated content, and webhooks fail if Clerk is unavailable.
- Migration plan: The `shared/auth` package (`shared/auth/src/fastify.ts`, `shared/auth/src/nextjs.ts`) provides thin re-export wrappers. This is the right place to swap implementations, but significant work would be needed to replace all Clerk-specific types.

**`openapi-fetch` and `@hono/zod-openapi` are unused dead dependencies:**
- Risk: Packages installed but not imported receive security updates that are never evaluated against actual usage.
- Impact: Inflated install size; `bun install` slower than necessary.
- Migration plan: Remove from `tools/agent-client/package.json` and `tools/vault/package.json` immediately, or implement the typed-client pattern they were added to support.

---

## Missing Critical Features

**No user deletion handling:**
- Problem: Users can delete their Clerk accounts but the platform has no `user.deleted` webhook handler.
- Blocks: User data cleanup, VPS deprovisioning on account deletion, GDPR compliance.

**No job polling or webhook callback for async operations:**
- Problem: `createServer`, `deleteServer`, `rebuildServer`, and `createSnapshot` all return a `ProvisionJob` with an async `jobId`, but there is no system for the API to be notified when jobs complete. Callers must poll `GET /jobs/:jobId` manually.
- Blocks: Any UX flow that shows "provisioning..." progress or triggers follow-up actions after VM creation completes.

**No rate limiting on internal tool endpoints:**
- Problem: The provisioner, vault, and agent-client have no rate limiting. The API service could inadvertently send many concurrent requests.
- Blocks: Resilience against runaway API service bugs; provider API rate limit compliance (Hetzner and DigitalOcean have per-account rate limits).

**No migration runner at service startup:**
- Problem: The API has `runMigrations()` in `services/api/src/db/migrate.ts` and the vault has one in `tools/vault/src/db/migrate.ts`, but neither is called from their respective `index.ts` entry points. Migrations must be run manually via `bun run db:migrate` before startup.
- Blocks: Reliable database schema management in automated deployments (e.g., Docker Compose, CI/CD).

---

## Test Coverage Gaps

**No tests for `services/web` at all:**
- What's not tested: All Next.js pages, Clerk authentication integration, middleware redirect logic
- Files: `services/web/src/app/`, `services/web/src/middleware.ts`
- Risk: Auth middleware changes or page rendering bugs go undetected until browser testing
- Priority: Medium

**No test that `/health` endpoints are reachable without auth:**
- What's not tested: That auth middleware correctly skips health routes across provisioner, vault, and agent-client
- Files: `tools/provisioner/src/index.ts` (manual path exclusion), `tools/vault/src/index.ts` (manual path exclusion)
- Risk: A refactor of middleware ordering silently breaks health checks, causing load balancers to mark services as down
- Priority: High

**No test for `SERVER_NOT_FOUND` 404 path in provisioner routes:**
- What's not tested: The branch at `servers.ts:107` that checks `result.error.code === 'SERVER_NOT_FOUND'`
- Files: `tools/provisioner/src/routes/servers.ts` (line 107)
- Risk: This branch is unreachable (providers never emit this code); the bug could persist indefinitely
- Priority: Medium

**No test for DigitalOcean multi-label filtering limitation:**
- What's not tested: Behavior when `listServers` is called with multiple labels on the DigitalOcean provider
- Files: `tools/provisioner/src/providers/digitalocean.ts` (lines 234-237)
- Risk: Callers expect AND-logic; the silently truncated behavior is not documented or tested
- Priority: Low

**No test for vault `GET /credentials/:userId` (list endpoint):**
- What's not tested: That the list endpoint never returns credential values
- Files: `tools/vault/src/routes/credentials.ts` (lines 157-171)
- Risk: A code change that accidentally includes `encryptedValue` in the list response would not be caught
- Priority: High (security-relevant)

---

*Concerns audit: 2026-02-23*
