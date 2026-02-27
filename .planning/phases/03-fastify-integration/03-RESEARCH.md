# Phase 3: Fastify Integration - Research

**Researched:** 2026-02-26
**Domain:** Fastify API integration with Go provisioner HTTP service
**Confidence:** HIGH

## Summary

Phase 3 replaces the Fastify API's direct Hetzner API calls (via `HetznerService`) with HTTP calls to the Go provisioner sidecar. The Go service already exposes a complete HTTP API: `POST /provision` (202 Accepted), `GET /provision/{instanceID}/status` (polling), and `DELETE /provision/{instanceID}` (202 Accepted). The Go service handles SSH key generation, cloud-init, VM creation, OpenClaw configuration, and returns token + dashboard URL in the job status response.

The integration is primarily a rewiring exercise: the BullMQ provision job stops doing SSH/Hetzner work itself and instead calls the Go service then polls for completion, mapping Go job states to PostgreSQL instance record updates. Two new DB columns (`openclaw_token` encrypted, `dashboard_url`) must be added. The instance API response gains a `dashboardUrl` field. The provisioning-complete email gains the dashboard URL.

**Primary recommendation:** Create a `ProvisionerClient` TypeScript service that wraps HTTP calls to the Go service (provision, status, deprovision), then rewrite the BullMQ provision/deprovision jobs to use it. Add DB migration for token/URL columns. Update email template and API response serialization.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INTG-01 | Fastify API calls Go provisioner to create instances (replacing direct Hetzner API calls) | ProvisionerClient service wraps `POST /provision` with plan config mapping; BullMQ provision job delegates to it |
| INTG-02 | Fastify API calls Go provisioner to destroy instances | ProvisionerClient wraps `DELETE /provision/{instanceID}`; BullMQ deprovision job delegates to it |
| INTG-03 | BullMQ provision job polls Go service for status and updates instance record in PostgreSQL | Provision job calls `GET /provision/{instanceID}/status` in a polling loop, maps Go `Job` fields to DB columns and SSE progress events |
| INTG-04 | Instance DB record stores encrypted OpenClaw token (AES-256-GCM, same pattern as SSH keys) | New `openclaw_token` column in instances table; use existing `encryptPrivateKey` function from `lib/ssh-keys.ts` |
| INTG-05 | Instance DB record stores dashboard URL (http://IP:18789/#token=TOKEN) | New `dashboard_url` column in instances table; set from Go job's `dashboard_url` field |
| INTG-06 | Instance API response includes dashboardUrl field when instance is running | Add `dashboardUrl` to Instance type and API response serialization |
| INTG-07 | Provisioning complete email includes dashboard URL | Update `sendInstanceReadyEmail` to accept and include dashboard URL |
</phase_requirements>

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Fastify | 5.1 | HTTP framework (existing) | Already in use; no change needed |
| BullMQ | latest | Job queue (existing) | Already in use for provision/deprovision jobs |
| Drizzle ORM | latest | DB schema/migrations (existing) | Already in use; generates migrations from schema changes |
| Node.js native `fetch` | built-in | HTTP client for Go provisioner calls | Node 20 has stable global fetch; no extra dependency needed |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| drizzle-kit | latest | Migration generation | Run `pnpm db:generate` after schema changes |
| Vitest | latest | Testing | Existing test framework |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native fetch | undici, got, axios | Extra dependency for no benefit; native fetch is sufficient for internal service calls |
| Polling loop in BullMQ job | Webhook callback from Go service | Would require Go service changes and add complexity; polling is simpler and Go service already supports it |

**Installation:**
```bash
# No new packages needed -- all dependencies are already in the monorepo
```

## Architecture Patterns

### Recommended Project Structure

Changes affect these existing paths:

```
apps/api/src/
  services/
    provisioner.service.ts   # NEW: HTTP client for Go provisioner
    hetzner.service.ts       # KEEP: still needed for power on/off/reboot/metrics (Go doesn't expose these)
    email.service.ts         # MODIFY: add dashboardUrl param to sendInstanceReadyEmail
  jobs/
    provision.job.ts         # REWRITE: delegate to Go service, poll for status
    deprovision.job.ts       # REWRITE: delegate to Go service via DELETE
  routes/
    instances.ts             # MODIFY: include dashboardUrl in API response; update retry to call Go service
  plugins/
    services.ts              # MODIFY: add provisioner service to Services interface

packages/db/src/schema/
  index.ts                   # MODIFY: add openclaw_token, dashboard_url columns
packages/db/drizzle/
  0002_*.sql                 # NEW: migration for new columns

packages/types/src/
  index.ts                   # MODIFY: add openclawToken, dashboardUrl to Instance type; update ProvisioningStep enum
```

### Pattern 1: ProvisionerClient Service

**What:** A thin HTTP client class that wraps all Go provisioner API calls, matching the project's existing service pattern (HetznerService, StripeService, etc.).

**When to use:** Every interaction with the Go provisioner from Fastify.

**Example:**
```typescript
// apps/api/src/services/provisioner.service.ts
interface ProvisionerConfig {
  baseUrl: string;     // e.g. http://localhost:7000
  authToken: string;   // INTERNAL_AUTH_TOKEN matching Go service
}

interface ProvisionRequest {
  instanceId: string;
  serverType: string;
  region: string;
  volumeSize: number;
  userData: string;
}

interface ProvisionerJob {
  instance_id: string;
  status: 'pending' | 'running' | 'done' | 'error' | 'deprovisioning';
  step: string;
  percent: number;
  message: string;
  server_id?: string;
  volume_id?: string;
  ssh_key_id?: string;
  public_ip?: string;
  ssh_private_key?: string;
  token?: string;
  dashboard_url?: string;
  error?: string;
  updated_at: string;
}

export class ProvisionerService {
  private baseUrl: string;
  private authToken: string;

  constructor(config: ProvisionerConfig) { ... }

  async provision(req: ProvisionRequest): Promise<{ instance_id: string; status: string }> {
    // POST /provision -> 202 Accepted
  }

  async getStatus(instanceId: string): Promise<ProvisionerJob> {
    // GET /provision/{instanceId}/status -> 200 OK with Job JSON
  }

  async deprovision(instanceId: string): Promise<{ instance_id: string; status: string }> {
    // DELETE /provision/{instanceId} -> 202 Accepted
  }

  async health(): Promise<{ status: string; version: string }> {
    // GET /health -> 200 OK
  }
}
```

### Pattern 2: Polling Loop in BullMQ Job

**What:** The BullMQ provision job calls Go provisioner, then polls `GET /status` at intervals, mapping each Go status update to PostgreSQL instance updates and SSE progress events.

**When to use:** The provision job replaces its entire body with this pattern.

**Example:**
```typescript
// Simplified provision job flow
async function provisionWorker(data, app, job) {
  const plan = getPlanById(data.plan);

  // 1. Call Go provisioner
  await app.services.provisioner.provision({
    instanceId: data.instanceId,
    serverType: plan.hetzner.serverType,
    region: 'hel1',
    volumeSize: plan.hetzner.volumeSize,
    userData: '', // empty = Go generates cloud-init
  });

  // 2. Poll for status
  let complete = false;
  while (!complete) {
    await sleep(3000); // 3-second poll interval
    const status = await app.services.provisioner.getStatus(data.instanceId);

    // 3. Map Go step to SSE progress
    await updateStep(app, job, data.instanceId, mapGoStep(status.step), status.percent, status.message);

    // 4. Update DB with resource IDs as they become available
    if (status.server_id || status.public_ip) {
      await updateInstanceRecord(app, data.instanceId, status);
    }

    if (status.status === 'done') {
      // Store encrypted token, dashboard_url, mark running
      complete = true;
    } else if (status.status === 'error') {
      throw new Error(status.error);
    }
  }
}
```

### Pattern 3: Go Step to SSE Step Mapping

**What:** The Go provisioner uses its own step names. The Fastify side maps them to the existing `ProvisioningStep` enum for SSE progress events that the frontend consumes.

**When to use:** Every status poll iteration.

**Go provisioner steps (from provisioner.go):**
```
creating_ssh_key      -> 10%
creating_resources    -> 30%
waiting_cloud_init    -> 50%
configuring_openclaw  -> 70%
verifying_health      -> 90%
complete              -> 100%
```

**Existing Fastify SSE steps (from types/index.ts):**
```
queued, creating_server, creating_volume, configuring_firewall,
installing_packages, installing_docker, connecting_network,
health_check, complete, error
```

**Recommendation:** Update the `ProvisioningStep` type to match Go steps OR create a mapping function. The simpler approach is to add Go step names to the ProvisioningStep union and deprecate the old ones, since the frontend just displays the message string anyway.

### Pattern 4: Encrypted Token Storage (Same as SSH Key)

**What:** Reuse the existing AES-256-GCM encryption from `lib/ssh-keys.ts` to encrypt the OpenClaw token before storing in DB.

**Example:**
```typescript
import { encryptPrivateKey } from '../lib/ssh-keys.js';

// The function name says "PrivateKey" but it's just AES-256-GCM encrypt on any string
const encryptedToken = encryptPrivateKey(goJob.token, process.env.SSH_ENCRYPTION_KEY!);
```

**Note:** Consider renaming `encryptPrivateKey`/`decryptPrivateKey` to `encrypt`/`decrypt` since they are now used for multiple purposes. Or, create wrapper functions `encryptToken`/`decryptToken` that call the same underlying logic.

### Anti-Patterns to Avoid

- **Keeping both paths:** Do NOT leave the old Hetzner direct provisioning code alongside the Go provisioner path. Remove the old SSH/cloud-init logic from provision.job.ts entirely.
- **Polling without timeout:** The polling loop MUST have a maximum duration (e.g., 15 minutes matching Go's provisionTimeout). Use BullMQ job timeout or manual timer.
- **Exposing raw token in API:** The `openclawToken` column is encrypted. The API response should include `dashboardUrl` (which embeds the token in a URL fragment) but NEVER return the raw token separately.
- **Forgetting to update deprovision:** Deprovision currently calls `app.services.hetzner` directly. It must switch to `app.services.provisioner.deprovision()`. However, note that the Go deprovision requires the job to exist in the Go store, which means the Go service must have tracked the job from provisioning. For instances provisioned before Phase 3, the Go service won't have them -- the retry/delete routes need to handle this gracefully.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP client for Go service | Raw fetch with manual error handling everywhere | Dedicated `ProvisionerService` class | Centralizes auth header, base URL, error mapping, retry logic |
| Token encryption | New encryption module | Existing `encryptPrivateKey`/`decryptPrivateKey` from `lib/ssh-keys.ts` | Already tested, same AES-256-GCM pattern |
| DB migration | Hand-written SQL | `drizzle-kit generate` after modifying schema | Drizzle ORM generates correct migration SQL from schema diff |
| SSE progress mapping | Complex state machine | Simple mapping function from Go steps to existing SSE steps | Go already tracks all state; Fastify just translates |

**Key insight:** Phase 3 is a rewiring phase, not a building-from-scratch phase. The Go provisioner already does all the heavy lifting. Fastify's role shrinks to: call Go, poll Go, store results, notify user.

## Common Pitfalls

### Pitfall 1: Go Service Not Running / Unreachable

**What goes wrong:** BullMQ job fires but Go provisioner is not running at the configured URL. Job fails immediately.
**Why it happens:** Services start independently; Go service may not be up yet.
**How to avoid:** ProvisionerClient should have retry logic for connection errors (not business errors). Also add health check verification at Fastify startup.
**Warning signs:** All provision jobs failing with connection refused.

### Pitfall 2: Stale Instances from Pre-Phase-3 Provisioning

**What goes wrong:** Instances provisioned by the old Fastify code (Phases 1-2 development) won't exist in the Go provisioner's in-memory store. Calling `DELETE /provision/{instanceID}` returns 404.
**Why it happens:** Go store is ephemeral (in-memory). Only instances provisioned through the Go service are tracked.
**How to avoid:** The deprovision job should fall back to direct Hetzner API calls if the Go service returns 404 for the instance. OR: the retry/delete route must first check if the Go service knows about the instance.
**Warning signs:** Delete/retry operations failing for old instances.

### Pitfall 3: Go Job Status Fields Arriving Incrementally

**What goes wrong:** Early polls may have empty `server_id`, `public_ip`, `token`, etc. Blindly updating DB with empty strings overwrites previously stored values.
**Why it happens:** Go updates job fields progressively as provisioning proceeds.
**How to avoid:** Only update DB fields when Go returns non-empty values. Use conditional updates.
**Warning signs:** Instance record losing serverId/IP after a poll cycle.

### Pitfall 4: Polling Interval Too Aggressive

**What goes wrong:** Hammering the Go service with status polls every 100ms.
**Why it happens:** No explicit sleep in polling loop.
**How to avoid:** Use 3-5 second polling interval. Go provisioning takes minutes, not milliseconds.
**Warning signs:** High CPU on Go service from request handling.

### Pitfall 5: HetznerService Still Needed

**What goes wrong:** Developer removes HetznerService entirely, breaking power on/off/reboot/metrics.
**Why it happens:** Assumption that Go service replaces all Hetzner interaction.
**How to avoid:** Go provisioner handles create/delete lifecycle only. Power controls (start/stop/restart) and metrics still go through HetznerService directly. The monitor job also uses HetznerService.
**Warning signs:** Start/stop/restart/metrics endpoints throwing "service not available."

### Pitfall 6: INTERNAL_AUTH_TOKEN Mismatch

**What goes wrong:** Fastify sends requests to Go service but gets 401 Unauthorized.
**Why it happens:** Go service uses `INTERNAL_AUTH_TOKEN` env var for Bearer auth. Fastify must use the same token.
**How to avoid:** Add `PROVISIONER_URL` and `PROVISIONER_AUTH_TOKEN` to Fastify's env vars (or share `INTERNAL_AUTH_TOKEN`). Document in .env.example.
**Warning signs:** All provisioner calls return 401.

### Pitfall 7: Forgetting to Update Instance Fixture and Types

**What goes wrong:** Tests break because `createMockInstance()` fixture doesn't include new fields (`openclawToken`, `dashboardUrl`).
**Why it happens:** Adding DB columns without updating all downstream types and fixtures.
**How to avoid:** Update in order: (1) DB schema, (2) types package, (3) fixtures, (4) tests.
**Warning signs:** TypeScript compilation errors in test files.

## Code Examples

### New ProvisionerService Class

```typescript
// Source: Project pattern from HetznerService + Go API contract from handler.go
interface ProvisionerConfig {
  baseUrl: string;
  authToken: string;
}

export class ProvisionerService {
  private baseUrl: string;
  private authToken: string;

  constructor(config: ProvisionerConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.authToken = config.authToken;
  }

  private async request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'Authorization': `Bearer ${this.authToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(`Provisioner API error (${response.status}): ${error.error || response.statusText}`);
    }

    // 204 No Content has no body
    if (response.status === 204) return {} as T;
    return response.json() as Promise<T>;
  }

  async provision(req: { instanceId: string; serverType: string; region: string; volumeSize: number; userData: string }) {
    return this.request<{ instance_id: string; status: string }>('POST', '/provision', {
      instance_id: req.instanceId,
      server_type: req.serverType,
      region: req.region,
      volume_size: req.volumeSize,
      user_data: req.userData,
    });
  }

  async getStatus(instanceId: string) {
    return this.request<ProvisionerJob>('GET', `/provision/${instanceId}/status`);
  }

  async deprovision(instanceId: string) {
    return this.request<{ instance_id: string; status: string }>('DELETE', `/provision/${instanceId}`);
  }

  async health() {
    return this.request<{ status: string; version: string }>('GET', '/health');
  }
}
```

### Updated Provision Job (Polling Pattern)

```typescript
// Source: Derived from existing provision.job.ts + Go API contract
export async function provisionWorker(data: ProvisionJobData, app: FastifyInstance, job: Job): Promise<void> {
  const { instanceId, userId, plan: planType } = data;

  try {
    await app.db.update(instances).set({ status: 'provisioning' }).where(eq(instances.id, instanceId));
    await updateStep(app, job, instanceId, 'creating_server', 5, 'Sending provisioning request...');

    const plan = getPlanById(planType);
    if (!plan) throw new Error(`Invalid plan: ${planType}`);

    // Call Go provisioner
    await app.services.provisioner.provision({
      instanceId,
      serverType: plan.hetzner.serverType,
      region: 'hel1',
      volumeSize: plan.hetzner.volumeSize,
      userData: '',  // Go generates cloud-init
    });

    // Poll for status
    const maxPollTime = 15 * 60 * 1000; // 15 minutes
    const pollInterval = 3000; // 3 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxPollTime) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const status = await app.services.provisioner.getStatus(instanceId);

      // Map Go step to SSE progress
      await updateStep(app, job, instanceId, mapGoStep(status.step), status.percent, status.message);

      // Update DB with resource IDs as they arrive
      const dbUpdate: Partial<typeof instances.$inferInsert> = {};
      if (status.server_id) dbUpdate.serverId = status.server_id;
      if (status.volume_id) dbUpdate.volumeId = status.volume_id;
      if (status.public_ip) dbUpdate.serverIp = status.public_ip;
      if (Object.keys(dbUpdate).length > 0) {
        await app.db.update(instances).set(dbUpdate).where(eq(instances.id, instanceId));
      }

      if (status.status === 'done') {
        // Encrypt and store token + dashboard URL
        const encryptedToken = encryptPrivateKey(status.token!, process.env.SSH_ENCRYPTION_KEY!);
        const encryptedSshKey = encryptPrivateKey(status.ssh_private_key!, process.env.SSH_ENCRYPTION_KEY!);

        await app.db.update(instances).set({
          status: 'running',
          provisionedAt: new Date(),
          sshPrivateKey: encryptedSshKey,
          openclawToken: encryptedToken,
          dashboardUrl: status.dashboard_url,
        }).where(eq(instances.id, instanceId));

        // Send email with dashboard URL
        const [user] = await app.db.select().from(users).where(eq(users.id, userId)).limit(1);
        if (user) {
          await app.services.email.sendInstanceReadyEmail(user.email, user.email.split('@')[0], status.dashboard_url!);
        }

        await updateStep(app, job, instanceId, 'complete', 100, 'Your OpenClaw bot is live!');
        return;
      }

      if (status.status === 'error') {
        throw new Error(status.error || 'Provisioning failed');
      }
    }

    throw new Error('Provisioning timed out after 15 minutes');
  } catch (error) {
    // ... existing error handling pattern ...
  }
}
```

### DB Schema Addition

```typescript
// In packages/db/src/schema/index.ts, add to instances table:
export const instances = pgTable('instances', {
  // ... existing columns ...
  openclawToken: text('openclaw_token'),    // AES-256-GCM encrypted
  dashboardUrl: text('dashboard_url'),       // http://IP:18789/#token=TOKEN
});
```

### Updated Email Template

```typescript
// In email.service.ts
async sendInstanceReadyEmail(email: string, customerName: string, dashboardUrl?: string): Promise<void> {
  const dashboardLink = dashboardUrl
    ? `<p>Access your AI dashboard: <a href="${dashboardUrl}">${dashboardUrl}</a></p>`
    : `<p>Access your dashboard at <a href="https://runclaw.ai/dashboard">runclaw.ai</a>.</p>`;

  await this.sendEmail({
    to: email,
    subject: 'Your OpenClaw bot is ready!',
    html: `
      <h1>Good news, ${customerName}!</h1>
      <p>Your OpenClaw bot has been provisioned and is ready to use.</p>
      ${dashboardLink}
      <br>
      <p>Best regards,<br>The OpenClaw Team</p>
    `,
  });
}
```

### Go Step Mapping Function

```typescript
// Map Go provisioner steps to existing ProvisioningStep enum
function mapGoStep(goStep: string): ProvisioningStep {
  const mapping: Record<string, ProvisioningStep> = {
    'creating_ssh_key': 'creating_server',
    'creating_resources': 'creating_volume',
    'waiting_cloud_init': 'installing_packages',
    'configuring_openclaw': 'configuring_openclaw',  // new step
    'verifying_health': 'health_check',
    'complete': 'complete',
    'deprovisioning': 'queued',  // not used in provision flow
  };
  return mapping[goStep] || 'queued';
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Fastify directly calls Hetzner API + SSH | Fastify calls Go provisioner over HTTP | Phase 3 (now) | Provision/deprovision jobs become thin polling wrappers |
| SSH key gen + cloud-init in Node.js | SSH key gen + cloud-init in Go | Phase 1-2 | Node.js SSH/cloud-init code in provision.job.ts becomes dead code |
| No OpenClaw token storage | Encrypted token + dashboard URL in DB | Phase 3 (now) | New DB columns, new API response fields |

**Deprecated/outdated after Phase 3:**
- `lib/cloud-init.ts` -- Go provisioner generates cloud-init now (can keep for reference but unused)
- `lib/ssh-keys.ts` `generateSshKeyPair()` function -- Go generates SSH keys now. BUT `encryptPrivateKey`/`decryptPrivateKey` are still needed for storing tokens and SSH keys received from Go.
- SSH2 `Client` import in `provision.job.ts` -- Go handles all SSH work
- Most of the `HetznerService` methods for create/delete -- but power on/off/reboot/metrics/getServer methods are still needed

## Open Questions

1. **HetznerService for power controls: direct or via Go?**
   - What we know: Go `Provider` interface has `PowerOn`, `PowerOff`, `Reboot`, `GetStatus` methods. The Go service currently only exposes provision/deprovision/status HTTP endpoints (no power control endpoints).
   - What's unclear: Should Phase 3 add power control endpoints to the Go service, or continue using HetznerService directly?
   - Recommendation: Keep using HetznerService for power controls in Phase 3. Adding Go endpoints is scope creep. The Go Provider interface is ready for future migration.

2. **Go store is in-memory -- what happens on Go service restart?**
   - What we know: The Go provisioner uses `sync.Mutex`-based in-memory `Store`. On restart, all job state is lost.
   - What's unclear: If the Go service restarts mid-provision, the Fastify polling loop will get 404.
   - Recommendation: The polling loop should handle 404 from getStatus gracefully -- if the Go service is unreachable or returns 404, check the DB for current instance state. If instance is still in provisioning state, mark as error and let user retry. This is acceptable for v1; persistent Go job store is a v2 concern.

3. **Deprovision for pre-Phase-3 instances**
   - What we know: Instances created by old Fastify code won't be in Go's in-memory store. `DELETE /provision/{instanceID}` will return 404.
   - What's unclear: How many such instances exist in prod (likely zero since this is pre-launch).
   - Recommendation: Deprovision job should fall back to direct HetznerService calls if Go returns 404. This handles legacy instances and Go service restarts gracefully.

4. **ProvisioningStep enum update**
   - What we know: Go uses different step names (e.g., `creating_resources`, `waiting_cloud_init`, `configuring_openclaw`). Frontend displays the `message` string, not the step name.
   - What's unclear: Does the frontend use `step` for anything other than display?
   - Recommendation: Add `configuring_openclaw` to the ProvisioningStep type union. Use a mapping function for the rest. The frontend primarily uses the message string and percent.

## Sources

### Primary (HIGH confidence)
- **Go provisioner source code** (`apps/provisioner/`) -- Read handler.go, provisioner.go, job.go, response.go, router.go, middleware.go, configure.go, config.go, store.go
- **Fastify API source code** (`apps/api/src/`) -- Read all services, jobs, routes, plugins, lib, types, schema
- **Existing test patterns** (`apps/api/tests/`) -- Read provision.job.test.ts, deprovision.job.test.ts, instances.test.ts, fixtures.ts
- **DB schema and migrations** (`packages/db/`) -- Read schema/index.ts, drizzle config, existing migrations

### Secondary (MEDIUM confidence)
- **Node.js native fetch** -- Node 20 has stable global fetch (verified in training data, consistent with Node 20 LTS)
- **Drizzle ORM migration workflow** -- `drizzle-kit generate` produces SQL from schema diff (verified from existing migration files in repo)

### Tertiary (LOW confidence)
- None -- all findings based on direct codebase inspection

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new libraries needed; all existing dependencies
- Architecture: HIGH - Go API contract fully defined in source; Fastify patterns well-established in codebase
- Pitfalls: HIGH - identified from direct code analysis of both services and their interaction patterns

**Research date:** 2026-02-26
**Valid until:** 2026-03-26 (stable -- internal architecture, no external API dependencies)
