# Codebase Concerns

**Analysis Date:** 2026-02-26

## Tech Debt

**Unimplemented Backup Feature:**
- Issue: Backup job is a stub with 5-second simulation timer instead of actual backup logic
- Files: `apps/api/src/jobs/backup.job.ts`
- Impact: No actual backups are being taken. Data loss risk if instances fail. Customer backups feature is non-functional.
- Fix approach: Implement actual restic backup workflow via direct SSH (port 22) to Hetzner Storage Box. Add backup scheduling, integrity verification, and retention policies.

**Admin Routes Without Authentication:**
- Issue: `/api/admin` routes are completely unauthenticated, only gated by `NODE_ENV !== 'production'`
- Files: `apps/api/src/routes/admin.ts`, `apps/api/src/app.ts` (lines 106-110)
- Impact: In development environments (where NODE_ENV might not be 'production'), anyone with network access can create/delete/control instances, bypass billing, and access admin terminal. Single point of failure if env var is mishandled.
- Fix approach: Add explicit admin role checks (not just env gating). Require ADMIN_TOKEN env var and validate on every admin route. Consider moving admin routes behind separate port/host or API key authentication.

**Missing Environment Variable Validation at Startup:**
- Issue: Critical env vars default to empty strings instead of failing fast
- Files: `apps/api/src/plugins/services.ts` (lines 24, 27, 29, 33)
- Details:
  - `HETZNER_API_TOKEN` defaults to `''` (empty string)
  - `SSH_ENCRYPTION_KEY` defaults to `''` (will break encryption/decryption)
  - `STRIPE_SECRET_KEY` defaults to `''` (breaks billing)
  - `RESEND_API_KEY` defaults to `''` (breaks email)
- Impact: Services initialize with invalid credentials, then fail at runtime with cryptic errors. No clear indication at startup that configuration is broken.
- Fix approach: Add startup validation in plugins. Throw errors immediately if critical env vars are missing or invalid. Log required vars at startup.

**Unsafe Empty Error Handlers:**
- Issue: Errors are swallowed with empty catch handlers, hiding failures
- Files: `apps/api/src/jobs/provision.job.ts` line 127, `apps/api/src/routes/instances.ts` lines 471-472
- Examples:
  - `.catch(() => {})` on SSH key deletion during failed provisioning
  - `.catch(() => {})` on Redis unsubscribe/quit during SSE cleanup
- Impact: Resource leaks and failed cleanup operations are silent. SSH keys may remain on Hetzner. Redis subscriptions may not close. Makes debugging difficult.
- Fix approach: Log all errors in catch blocks at minimum: `.catch((err) => { logger.warn({err}, 'Cleanup failed') })`. Store cleanup failures for retry.

**Race Conditions in Provision Job:**
- Issue: Cloud-init simulation runs in parallel with SSH readiness check without proper synchronization
- Files: `apps/api/src/jobs/provision.job.ts` lines 165-230
- Details: `cloudInitDone` and `sshReady` flags are used to coordinate parallel timers, but if SSH comes first, the cloud-init simulation continues in background untracked
- Impact: May proceed with health checks before cloud-init completes, leading to false "ready" state. Instance may not have all packages installed.
- Fix approach: Wait for both cloud-init simulation AND SSH readiness explicitly. Don't rely on flags. Use Promise.all() or similar to ensure both paths complete.

**Complex Component Size (Admin Dashboard):**
- Issue: Single component file is 813 lines long with tightly coupled logic
- Files: `apps/web/src/app/dashboard/admin/page.tsx`
- Impact: Hard to test, difficult to maintain, high cognitive load. Testing this component requires complex setup for all embedded sections.
- Fix approach: Extract into smaller components: HetznerRawSection, InstanceManagementSection, MetricsSection, etc. Each in separate files with independent tests.

**Large Route Files Without Clear Separation:**
- Issue: Core business logic mixed with HTTP handling
- Files: `apps/api/src/routes/instances.ts` (557 lines), `apps/api/src/routes/webhooks.ts` (262 lines)
- Impact: Hard to reuse business logic, hard to test independently. If route structure changes, must refactor all logic.
- Fix approach: Move business logic to service layer. Routes should only handle HTTP concerns. Create services for instance operations, subscription handling, etc.

## Known Bugs

**SSH Key Decryption Failure on Key Rotation:**
- Symptoms: "Failed to decrypt SSH key. The instance may need to be re-provisioned" error when trying to access terminal
- Files: `apps/api/src/services/terminal.service.ts` lines 46-63
- Trigger: If SSH_ENCRYPTION_KEY environment variable changes after instances are provisioned, any attempt to decrypt stored private keys fails
- Impact: Customers cannot access terminals for their instances. No graceful degradation. Instance becomes inaccessible until re-provisioned.
- Workaround: Don't rotate SSH_ENCRYPTION_KEY. If you must rotate, decrypt all instances with old key, re-encrypt with new key.
- Fix approach: Support key rotation with migration period. Store key version in encrypted key format. Provide migration script to re-encrypt all keys.

**Null Return Patterns in Services:**
- Issue: Some service methods return `null` on not-found instead of throwing
- Files: `apps/api/src/services/hetzner.service.ts` lines 139, 185; `apps/api/src/services/stripe.service.ts` lines 35, 39, 88, 108, 124
- Impact: Callers must check for null, easy to forget. Type system doesn't enforce null checks without strict settings. Can silently pass null through code.
- Example: `getServer()` returns `null` on 404, but callers might not expect it.
- Fix approach: Standardize error handling. Either consistently throw or consistently return Result type `{ ok: true, data } | { ok: false, error }`.

## Security Considerations

**SSH Private Keys Stored in Database (Encrypted but Risky):**
- Risk: Per-instance SSH private keys are stored in database encrypted with AES-256-GCM. Encryption key is single environment variable. If attacker gains DB access + encryption key knowledge, all instances are compromised.
- Files: `apps/api/src/jobs/provision.job.ts` lines 89-97, `packages/db/src/schema/index.ts` line 69, `apps/api/src/lib/ssh-keys.ts`
- Current mitigation: Uses strong AES-256-GCM encryption, random IVs, auth tags. Encryption key rotated via env var.
- Recommendations:
  - Consider hardware security module (HSM) for key storage in production
  - Implement key rotation policy with versioning
  - Add audit logging for all key access/decryption
  - Restrict database access at infrastructure level
  - Consider deriving keys from master key with instance-specific material instead of storing all keys

**Admin Routes Accessible in Non-Production:**
- Risk: Development/staging environments are often more loosely secured. Admin routes provide full control over infrastructure without authentication.
- Files: `apps/api/src/routes/admin.ts`, `apps/api/src/app.ts` lines 106-110
- Current mitigation: Gated by `NODE_ENV !== 'production'` check only
- Recommendations:
  - Require explicit admin token on ALL admin routes
  - Implement admin role checks via Clerk if using prod auth
  - Separate admin API to different host/port with stronger auth
  - Add rate limiting specific to admin endpoints
  - Log all admin actions with user identity

**WebSocket Authentication Bypass Potential:**
- Risk: WebSocket upgrade happens after HTTP handler processes auth, but error handling is unclear
- Files: `apps/api/src/routes/terminal.ts` lines 8-15
- Details: If `fastify.authenticate(request)` throws, socket closes. But logic flow could be clearer.
- Current mitigation: Request validation before socket operations
- Recommendations:
  - Explicit type guards for request.user
  - Test WebSocket auth failure scenarios
  - Consider wrapping socket operations in try-catch with explicit error logging

**SQL Injection Risk in Dynamic Admin Routes:**
- Risk: Admin routes don't validate `request.params.id` before using in queries
- Files: `apps/api/src/routes/admin.ts` (multiple locations using `request.params.id`)
- Details: While Drizzle ORM provides parameterized queries, code doesn't validate format. UUID parsing could fail.
- Current mitigation: Drizzle ORM parameterizes all queries. No string concatenation.
- Recommendations:
  - Add schema validation for all admin route params: `z.string().uuid()`
  - Validate numeric IDs are actually numbers before parsing
  - Add consistent error responses for invalid input

**Stripe Webhook Verification is Strong but Metadata Not Validated:**
- Risk: Webhook signature is verified, but metadata values (especially `plan`) are cast without validation
- Files: `apps/api/src/routes/webhooks.ts` line 71
- Details: `(session.metadata?.plan || 'starter') as 'starter' | 'pro' | 'enterprise'` - cast doesn't validate the value
- Current mitigation: TypeScript cast provides false security. If Stripe returns invalid plan, it's accepted anyway.
- Recommendations:
  - Validate metadata against known plans using Zod schema
  - Reject events with unknown plan values
  - Add logging for plan mismatches for debugging

## Performance Bottlenecks

**Provision Job SSH Readiness Check is Sequential with Long Timeout:**
- Problem: Waits 5s between SSH attempts, max 60 attempts = 5 minutes worst-case
- Files: `apps/api/src/jobs/provision.job.ts` lines 196-225
- Cause: Simple while loop with fixed 5s delays. No exponential backoff. No parallelization.
- Impact: Failed provisions take full 5 minutes to timeout. User sees "provisioning" status for a long time.
- Improvement path:
  - Reduce initial wait to 1-2 seconds
  - Implement exponential backoff (1s, 2s, 4s, 8s...) up to 30s
  - Parallel health checks if multiple servers provisioning
  - Add intermediate progress updates to UI
  - Consider keeping provision timeout under 2 minutes total

**Admin Dashboard Component Does Full Re-render on Every State Change:**
- Problem: 813-line component re-renders all sections on any state change
- Files: `apps/web/src/app/dashboard/admin/page.tsx`
- Impact: Hetzner API call results, instance list, metrics - all re-render together. Slow on large instance counts.
- Improvement path:
  - Split into smaller components with local state
  - Use useMemo for expensive operations
  - Add React.memo to static sections
  - Virtualize long lists if displaying many instances

**Terminal Service Idle Check Every Minute:**
- Problem: `setInterval` runs idle cleanup check every 60 seconds for all connections
- Files: `apps/api/src/services/terminal.service.ts` lines 28-30
- Impact: With 1000+ concurrent connections, 1000 idle check cycles per minute. Scales poorly.
- Improvement path:
  - Use priority queue (heap) for next idle check instead of scanning all connections
  - Check only connections approaching idle timeout, not all
  - Use millisecond-precision timers rather than 60s bulk check

**No Database Query Optimization (N+1 Risk):**
- Problem: Routes don't batch load related data (user profiles, subscription details)
- Files: `apps/api/src/routes/instances.ts`, `apps/api/src/routes/webhooks.ts`
- Example: Loading instances then looking up user for email separately
- Impact: 1 request for instances + N requests for user details = N+1 queries
- Improvement path:
  - Use Drizzle relations with joins
  - Batch load common related data
  - Add query profiling/logging to catch N+1 issues

## Fragile Areas

**Provision Job - Complex Multi-Step Orchestration:**
- Files: `apps/api/src/jobs/provision.job.ts`
- Why fragile:
  - 370+ lines with multiple failure modes (server creation, volume creation, SSH readiness, cloud-init)
  - State is stored in multiple places: database, Redis hash, BullMQ job progress
  - If any step partially succeeds but later fails, cleanup is incomplete (see orphaned resources below)
  - Error handling at line 330-366 doesn't clean up Hetzner resources that may have been partially created
  - No transaction-like semantics - if server created but volume fails, server remains
- Safe modification:
  - Add before/after tests for each step boundary
  - Create comprehensive failure scenarios test suite
  - Consider refactoring into smaller, reusable jobs
  - Add explicit cleanup in catch block for each resource created
  - Test retry scenarios thoroughly
- Test coverage gaps: No tests for partial failures (server created, volume fails). No tests for SSH key cleanup on failure.

**Terminal Service - Complex Event/Stream Management:**
- Files: `apps/api/src/services/terminal.service.ts`
- Why fragile:
  - Manages SSH client, WebSocket, shell stream lifecycle
  - Multiple event handlers that can fire in any order
  - If WebSocket closes before SSH connects, cleanup order matters
  - Memory leaks if any connection doesn't close properly
  - `idleCheckInterval` can reference deleted connections
- Safe modification:
  - Add connection state machine (connecting → connected → closing → closed)
  - Ensure cleanup is idempotent
  - Test all disconnect scenarios (client close, server close, idle timeout, error)
  - Add connection lifecycle logging for debugging
- Test coverage gaps: No tests for WebSocket closing before SSH ready. No tests for idle timeout cleanup.

**Deprovision Job - Silent Cleanup Failures:**
- Files: `apps/api/src/jobs/deprovision.job.ts`
- Why fragile:
  - Errors on volume/server deletion are caught but only warned, job still succeeds
  - If volume detach fails but code tries to delete anyway, volume may not exist
  - Instance record is deleted even if Hetzner resources remain (orphaned resources)
  - No retry mechanism for failed cleanup
- Safe modification:
  - Test volume detach timing (5s hardcoded, may not be enough)
  - Add explicit checks before delete (getServer, getVolume)
  - Consider not deleting instance record if Hetzner delete fails
  - Add manual cleanup tooling for orphaned resources
- Test coverage gaps: No tests for orphaned resource scenarios.

**Instance Status Enum - Incomplete State Transitions:**
- Files: `packages/db/src/schema/index.ts` lines 5-14
- Why fragile:
  - 8 states but not all transitions are valid (can't go from 'running' to 'pending')
  - Code doesn't enforce state machine, just updates status
  - No validation that only legal transitions happen
  - If status is set incorrectly, UI/backend can get out of sync
- Safe modification:
  - Add explicit status transition validation
  - Document valid transitions as state diagram
  - Consider storing previous status for audit trail
  - Test all invalid state transitions are rejected

## Scaling Limits

**Redis Connection Pool:**
- Current capacity: Default ioredis pool size (no explicit configuration)
- Limit: With 100+ concurrent terminal sessions, Redis may hit connection limits
- Files: `apps/api/src/plugins/redis.ts`, `apps/api/src/services/terminal.service.ts` (duplicate subscriber per connection)
- Scaling path:
  - Add connection pooling configuration
  - Use Redis pub/sub more efficiently (don't duplicate subscriber per connection)
  - Consider switching to Redis streams for provisioning progress instead of separate hash + pubsub

**Database Connection Pool:**
- Current capacity: Drizzle default pool (likely 10 connections)
- Limit: With 1000 concurrent requests, pool exhaustion causes queuing
- Files: `apps/api/src/plugins/database.ts`, `packages/db/src/index.ts`
- Scaling path:
  - Make connection pool size configurable
  - Add pool monitoring/metrics
  - Consider read replicas for read-heavy routes (instance list, billing history)

**Memory Usage in Provision Job:**
- Problem: SSH key pairs generated for every provision, stored in memory during job
- Limit: 10,000+ concurrent provisions would consume GBs of RAM
- Scaling path:
  - Stream SSH keys directly to encrypted storage
  - Consider key derivation instead of per-instance keys (trade-off for instance isolation)

**Concurrent Terminal Connections:**
- Current capacity: Single Node.js process, ~10,000 concurrent sockets practical limit
- Limit: More than 1000 concurrent users would hit resource constraints
- Scaling path:
  - Implement terminal connection pooling/proxying layer
  - Use Redis to coordinate terminal connections across multiple backend instances
  - Consider dedicated terminal service (separate from instance API)

## Dependencies at Risk

**ssh2 Library Security:**
- Risk: ssh2 is unmaintained (last update 2021), no recent security patches
- Impact: If SSH vulnerability discovered, can't patch immediately
- Package: `ssh2` (used in `apps/api/src/jobs/provision.job.ts`, `apps/api/src/services/terminal.service.ts`)
- Migration plan:
  - Monitor ssh2 GitHub for issues
  - Consider alternatives (if any actively maintained ed25519 libraries exist)
  - Maintain fork if needed for critical patches
  - Consider using system SSH client via child_process instead of library

**Clerk Auth Library Updates:**
- Risk: Clerk SDK updates could introduce breaking changes
- Current usage: `@clerk/nextjs` in `apps/web`, Clerk verify in `apps/api`
- Migration plan:
  - Pin to specific major version
  - Test Clerk updates in isolated branch before deploying
  - Have fallback session storage (currently none)

**BullMQ Job Queue:**
- Risk: Job queue provides no built-in transaction support. Failed jobs may not retry automatically.
- Current usage: `getProvisionQueue()`, `getMonitorQueue()`
- Migration plan:
  - Consider adding job retry policy configuration
  - Implement manual job recovery for stuck jobs
  - Monitor job failure rates and alert on spikes

## Missing Critical Features

**Backup Implementation:**
- Problem: `backup.job.ts` is unimplemented stub. No actual backups occur.
- Blocks: Customers cannot recover data if instance fails. Violates common SLA expectations.
- Risk level: CRITICAL - Data loss
- Files: `apps/api/src/jobs/backup.job.ts`

**Monitoring/Alerting:**
- Problem: `monitor.job.ts` likely exists but no monitoring/alerting configured
- Blocks: No visibility into instance health. Customer instances could be down for hours before noticed.
- Risk level: HIGH - Operational blindness
- Files: `apps/api/src/jobs/monitor.job.ts` (if exists)

**Graceful Shutdown:**
- Problem: No shutdown hooks to close connections properly
- Blocks: Orphaned SSH connections, Redis subscriptions on deploy
- Risk level: MEDIUM - Connection leaks
- Files: `apps/api/src/index.ts` (main entry point)

**Rate Limiting Per User:**
- Problem: Global rate limit (100 req/min) applied to all users equally
- Blocks: Premium users can't burst traffic. Doesn't protect against user-specific abuse.
- Risk level: MEDIUM - Unfair to power users
- Files: `apps/api/src/app.ts` lines 78-82

## Test Coverage Gaps

**Provision Job Failure Scenarios:**
- What's not tested: Partial provision failures (server created, volume fails). SSH key cleanup on failure. Orphaned resource recovery.
- Files: `apps/api/src/jobs/provision.job.ts`, `apps/api/tests/jobs/provision.job.test.ts`
- Risk: Customers lose money on orphaned Hetzner resources. No manual recovery path clear.
- Priority: HIGH

**Terminal Connection Lifecycle:**
- What's not tested: WebSocket close before SSH ready. Idle timeout race conditions. Multiple concurrent connection to same instance.
- Files: `apps/api/src/services/terminal.service.ts`, `apps/api/tests/services/terminal.service.test.ts`
- Risk: Terminal connections leak resources. Users can't connect/disconnect reliably.
- Priority: HIGH

**Stripe Webhook Edge Cases:**
- What's not tested: Duplicate webhook delivery. Metadata validation. Subscription with invalid plan. Payment failures not matching subscriptions.
- Files: `apps/api/src/routes/webhooks.ts`, `apps/api/tests/routes/webhooks.test.ts`
- Risk: Billing gets out of sync with actual subscriptions. Revenue leak.
- Priority: MEDIUM

**Admin Routes (All):**
- What's not tested: Admin auth bypass attempts. Non-UUID instance IDs. Invalid plan values. Concurrent admin operations.
- Files: `apps/api/src/routes/admin.ts`
- Risk: Admin interface is untested. Easy to introduce security issues when modifying.
- Priority: MEDIUM

**Frontend API Client Error Handling:**
- What's not tested: Network timeouts. Partial responses. Server 500s during critical operations. Token refresh failures.
- Files: `apps/web/src/lib/api/client.ts`, `apps/web/tests/lib/api/client.test.ts`
- Risk: UI can get stuck in bad state. User has no recovery path.
- Priority: MEDIUM

---

*Concerns audit: 2026-02-26*
