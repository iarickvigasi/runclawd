# Pitfalls Research

**Domain:** Go cloud provisioner + managed OpenClaw gateway hosting
**Researched:** 2026-02-26
**Confidence:** HIGH (most findings backed by official issues, docs, or known codebase problems)

---

## Critical Pitfalls

### Pitfall 1: OpenClaw Gateway Binds to Loopback by Default — Unreachable from Outside

**What goes wrong:**
The OpenClaw gateway defaults to `127.0.0.1:18789` (loopback-only). If you install and start it with default settings on a VPS, it is inaccessible from the internet. Users hit the "Open Dashboard" URL (`http://IP:18789/...`) and get connection refused, even though the service is running fine locally.

**Why it happens:**
This is a deliberate security default. OpenClaw refuses to start if `bind` is not `"loopback"` and `auth.mode="none"`. Developers test locally where loopback works, then deploy to a VPS without explicitly setting `gateway.bind` to expose on a network interface. The systemd unit starts successfully and looks healthy, but the port is not accessible.

**How to avoid:**
Explicitly set `gateway.bind` to the network interface or `0.0.0.0` in the OpenClaw config before installing the systemd service. The cloud-init or SSH configuration step must include this. Do not assume `gateway install` defaults to a publicly accessible bind mode. Verify with `ss -tlnp | grep 18789` after installation.

**Warning signs:**
- `openclaw gateway status` shows running, but `curl http://IP:18789/` times out from outside the VM
- The provisioner marks the instance as "ready" before verifying the port is actually reachable from the public IP

**Phase to address:** Go provisioner implementation — the SSH configuration step that writes the OpenClaw config must include explicit `gateway.bind` and `gateway.port` settings. Health check in provisioner must test port reachability from the _external_ IP, not just check that the process is running.

---

### Pitfall 2: Systemd Token Baked In at Install Time — Config Changes Break All Connections

**What goes wrong:**
`openclaw gateway install` (or `--force`) hardcodes `OPENCLAW_GATEWAY_TOKEN` into the systemd unit file as an environment variable. If the token is later changed in the config file, or if the provisioner regenerates a token, the systemd env var overrides the config value. Every internal tool call and external connection gets `device_token_mismatch`. Restarting the service does not fix it — the unit file must be manually edited to match.

**Why it happens:**
OpenClaw reads auth token from both config file and environment variable, with env var taking precedence. The install command sets the env var at install time. Most users never touch the unit file again. When provisioning at scale, if any token rotation or regeneration step writes to the config but not to the unit file, the instance becomes broken silently.

Source: [GitHub Issue #19409](https://github.com/openclaw/openclaw/issues/19409) and [GitHub Issue #17223](https://github.com/openclaw/openclaw/issues/17223)

**How to avoid:**
Generate the token _once_ before calling `gateway install`, pass it explicitly via `--token` flag (if supported) or via env at install time, and store it in the DB at that moment. Never regenerate the token after installation without also updating the systemd unit. In the provisioner flow: generate token → configure → install (baking token in) → store in DB. Never regenerate.

If you must change a token post-install: run `systemctl edit openclaw-gateway` to update the env var, or use `systemd-run --unit=...` with the new token, then restart.

**Warning signs:**
- Instance shows "running" in Hetzner but token stored in DB cannot authenticate against the gateway
- `openclaw doctor` or health check returns auth failure despite correct token in config file

**Phase to address:** Go provisioner implementation — the provisioning sequence must treat the token as immutable post-install. Token generation must happen before `gateway install`, not after.

---

### Pitfall 3: Cloud-Init SSH Race — Connecting Before Keys Are Installed

**What goes wrong:**
The provisioner creates a Hetzner VM and injects a public SSH key via cloud-init userdata. Then it polls for SSH availability. SSH becomes available (port 22 open, daemon responding) _before_ cloud-init finishes writing the authorized_keys file. The provisioner connects successfully with key auth — but only because the timing was favorable. Under different load or different Hetzner regions, the provisioner connects and immediately gets authentication failure because the key hasn't been written yet. At other times, cloud-init restarts sshd mid-boot, causing a transient connection refused after the port was already seen as open.

**Why it happens:**
SSH port 22 opening is not the same as cloud-init completing. The Ubuntu stock image starts sshd early in the boot process. Cloud-init runs as a separate phase that writes authorized_keys after sshd is already listening. The gap is seconds to tens-of-seconds depending on VM load.

Source: [Ansible Forum: EC2 cloud-init race condition](https://forum.ansible.com/t/ec2-slow-cloud-init-ansible-ssh-connection-fails-due-to-race-condition-wait-for-is-not-good-enough/20345), [cloud-init GitHub Issue #3708](https://github.com/canonical/cloud-init/issues/3708)

**How to avoid:**
Do not use SSH port open as the readiness signal. Instead:
1. After SSH is accessible, run `cloud-init status --wait` as the first SSH command. This blocks until cloud-init completes.
2. Alternatively, check for a sentinel file written by the cloud-init user-data at the end of the script: `while ! test -f /var/lib/cloud/instance/boot-finished; do sleep 2; done`.
3. Implement retry logic on SSH auth failure with exponential backoff — auth failure during the race window should retry, not abort.

**Warning signs:**
- Provisioning succeeds in development (fast, idle Hetzner) but fails in production (busier region or time)
- "Authentication failed" errors at the start of the SSH configuration phase despite correct key
- Flaky provisioning that works 9/10 times

**Phase to address:** Go provisioner implementation — SSH readiness check must include cloud-init completion verification, not just TCP port open.

---

### Pitfall 4: Orphaned Hetzner Resources on Provisioning Failure

**What goes wrong:**
The provisioner creates a Hetzner server (billed immediately), then fails during SSH configuration (OpenClaw install fails, SSH auth fails, etc.). The error handler marks the instance as "error" in the DB but does not delete the Hetzner VM. The VM continues accumulating hourly charges. With multiple concurrent users hitting errors, orphaned VMs accumulate with no visibility. Hetzner bills regardless of server power state — a stopped orphan costs the same as a running one.

**Why it happens:**
This already exists in v1 (see `CONCERNS.md` — deprovision job silently fails, instance record deleted even if Hetzner resources remain). Go rewrite does not automatically fix this unless explicitly designed for cleanup. Multi-step provisioning (create server → attach volume → wait for SSH → install OpenClaw → configure token → verify health) has many failure points, each requiring rollback of prior steps.

**How to avoid:**
Implement a compensating transaction pattern:
1. Track each created resource (server ID, volume ID) in the DB _before_ attempting the next step
2. On any failure, attempt cleanup of all created resources in reverse order
3. Log cleanup failures separately — do not let cleanup errors prevent the error record from being written
4. Add a reconciliation job that periodically queries Hetzner for all servers tagged with the service's label and cross-references with DB — delete Hetzner servers with no matching DB record older than N minutes

Tag every Hetzner server at creation with a label like `managed-by=clawdbot,instance-id=<uuid>` so orphans are identifiable.

**Warning signs:**
- Hetzner server count in API exceeds instance count in DB
- Billing increases unexpectedly without new customer signups
- Provisioning errors leave no corresponding Hetzner cleanup in logs

**Phase to address:** Go provisioner implementation (resource tracking + cleanup). Monitoring phase (reconciliation job).

---

### Pitfall 5: hcloud-go Action Not Awaited — Resources Not Ready

**What goes wrong:**
Hetzner API calls that create or modify resources (server creation, volume attachment, server start/stop) return immediately with an action ID. The resource is not yet ready. Code that calls `CreateServer()` and immediately tries to SSH into the returned IP will fail with connection refused — the server is still being allocated. Code that attaches a volume and immediately formats it will fail because the volume isn't attached yet.

**Why it happens:**
The hcloud-go client returns a `*hcloud.Action` alongside the created resource. Many developers ignore the action and proceed assuming the resource is ready. The v1 code already has a version of this bug (cloud-init simulation runs in parallel with SSH readiness).

Source: [hcloud-go pkg docs](https://pkg.go.dev/github.com/hetznercloud/hcloud-go/v2/hcloud) — `WatchProgress` deprecated in favor of `WaitForFunc`.

**How to avoid:**
Always call `client.Action.WaitForFunc(ctx, ...)` after any resource-creating operation before using the result. Use the v2 module (`github.com/hetznercloud/hcloud-go/v2/hcloud`) — `WatchProgress` is deprecated. Set a reasonable context timeout (5-10 minutes for server creation) rather than polling forever.

**Warning signs:**
- "Connection refused" errors that resolve if you add a `time.Sleep` (a sign you have a timing dependency)
- Volume attachment operations that intermittently fail
- Server creation "succeeds" but subsequent SSH connection immediately fails

**Phase to address:** Go provisioner implementation — every hcloud-go operation that returns an action must be followed by `WaitForFunc`.

---

### Pitfall 6: InsecureIgnoreHostKey in Go SSH Client — MITM Attack Vector

**What goes wrong:**
The Go provisioner SSHes into freshly created VMs using `golang.org/x/crypto/ssh`. Most example code uses `ssh.InsecureIgnoreHostKey()` as the `HostKeyCallback` to avoid the "unknown host" problem during provisioning. This disables host verification entirely and is a MITM attack vector. For a managed hosting platform, if a DNS hijack or Hetzner IP reassignment occurs during the connection window, the provisioner connects to the wrong server and installs OpenClaw (including the auth token) on an attacker's machine.

Source: [Precaution GO501 rule](https://docs.securesauce.dev/rules/GO501) and [golang.org/x/crypto/ssh docs](https://pkg.go.dev/golang.org/x/crypto/ssh)

**How to avoid:**
For provisioning new VMs where the host key is unknown: retrieve the host public key from the Hetzner server console log (Hetzner exposes this via API) and use `ssh.FixedHostKey()` as the callback. Alternatively, use cloud-init to write a known-hosts entry and retrieve it via Hetzner's serial console output API before connecting.

At minimum: log a warning, and verify the server's IP matches the IP returned by the Hetzner server creation API (not a DNS lookup) to reduce MITM surface.

**Warning signs:**
- Any use of `ssh.InsecureIgnoreHostKey` in the codebase
- Static analysis tools flagging GSC-G106

**Phase to address:** Go provisioner implementation — establish host key handling strategy at design time, not as a TODO.

---

### Pitfall 7: Fastify ↔ Go API Contract Drift

**What goes wrong:**
The Fastify API calls the Go provisioner via HTTP. As both evolve independently, the request/response shapes diverge. Fastify sends a field the Go service renamed. Go returns a field Fastify doesn't expect. One service is deployed without the other. These failures are silent — no compiler catches them because the boundary is HTTP JSON. In the worst case, a provisioning request succeeds in Go but the status update back to Fastify is lost because the response shape changed.

**Why it happens:**
No shared type definitions across language boundary. No contract tests. Two separate teams (or contexts) evolving both sides. This is the fundamental challenge of polyglot microservices.

**How to avoid:**
1. Define the HTTP API contract in a single source of truth (OpenAPI spec or a shared JSON schema in `packages/config/`)
2. Generate Go request/response types from the spec, or at minimum write Go structs that are explicitly validated against the schema
3. Add integration tests that exercise the actual HTTP boundary — not mocks
4. Version the internal API from day one: `/v1/provision` so breaking changes can be introduced with a `/v2/` path
5. Add a health/version endpoint to the Go service that Fastify checks on startup

**Warning signs:**
- Provisioner returns 200 but Fastify logs show JSON unmarshal errors
- Go service upgraded, Fastify not redeployed, requests silently fail
- No tests that call the actual Go HTTP server from Fastify code

**Phase to address:** Go provisioner HTTP API design phase. Add integration tests before the first production deployment.

---

### Pitfall 8: Token in URL — Exposure in Server Logs and Browser History

**What goes wrong:**
The dashboard URL `http://IP:18789/?token=TOKEN` passes the auth token as a query parameter. This token appears in: Hetzner's internal network logs (if any), Fastify API response logs (if the URL is logged), browser history, HTTP Referer headers if users navigate from the dashboard to an external link, and clipboard when users copy the URL to share.

OpenClaw has an open (high-severity, CVSS 8.2) issue acknowledging this: [GitHub Issue #9435](https://github.com/openclaw/openclaw/issues/9435). OpenClaw partially mitigates it client-side via `history.replaceState` to strip the token from the URL bar, but this does not prevent server access log exposure.

The URL fragment (`#token=TOKEN`) approach (as referenced in PROJECT.md) is safer — fragments are never sent to the server, never appear in access logs, and are not included in Referer headers. However, the OpenClaw gateway must be able to read the fragment, which requires JavaScript in the UI to extract the fragment and pass it as a WebSocket connect parameter.

**Why it happens:**
Query parameters are the path of least resistance for passing tokens. Fragment-based auth requires client-side JS cooperation. Most API docs and quick-start guides use query params.

**How to avoid:**
- If OpenClaw's UI reads `#token=` from the fragment and passes it to the WebSocket handshake, use `#token=TOKEN` instead of `?token=TOKEN`
- Verify this behavior by testing OpenClaw's dashboard with a fragment URL before committing to it as the delivery mechanism
- Do not log the dashboard URL in Fastify API responses (or redact the token from logs)
- Set short token validity if OpenClaw supports it (it currently does not — tokens are long-lived)

**Warning signs:**
- Fastify logs show the full dashboard URL including token in response bodies
- Users report seeing the token in browser history or address bar

**Phase to address:** Dashboard URL generation in Fastify + frontend. Verify with OpenClaw before implementation.

---

### Pitfall 9: v1 Instances Left Running During v2 Migration

**What goes wrong:**
Existing v1 customers have running Hetzner VMs provisioned by the old Node.js code. These VMs have SSH terminal access via the old provisioner. When v2 deploys:
- The DB schema may change (new columns for OpenClaw token, new instance type fields)
- The Go provisioner doesn't know about v1 instances (no OpenClaw token stored, different SSH key format expectations)
- The monitor job pings instances expecting OpenClaw health endpoints that don't exist on v1 VMs
- Users still active on v1 may find their terminal suddenly broken if the SSH bridge is removed

**Why it happens:**
Big-bang migrations assume a clean state. Real deployments have existing customers mid-subscription.

**How to avoid:**
1. Add a `version` field to the `instances` table (`v1` / `v2`) before deploying any v2 code
2. Keep v1 SSH terminal routes live until all v1 instances are explicitly migrated or reach end-of-subscription
3. The Go provisioner only handles new instance creation — v1 instances are managed by existing Node.js code until migrated
4. Send migration notifications to v1 customers with a timeline
5. Write a migration script that: creates a new v2 VM for each v1 customer, transfers any customer data, then terminates the v1 VM

**Warning signs:**
- Monitor job errors for existing instances that don't have OpenClaw health endpoints
- v1 customers losing terminal access before v2 is available to them
- DB migration fails because existing rows don't satisfy new NOT NULL constraints

**Phase to address:** Migration planning phase — must be designed before any DB schema changes.

---

### Pitfall 10: Go Service Panics Kill All In-Flight Provisioning Jobs

**What goes wrong:**
A Go HTTP service that panics in a handler kills the entire process. If the Go provisioner panics mid-provision (e.g., nil pointer dereference on an unexpected Hetzner API response), all in-flight provisions are aborted without cleanup. Hetzner VMs exist, DB records are in "provisioning" state, customers are stuck.

**Why it happens:**
Go panics in goroutines propagate up and kill the program unless recovered. HTTP handlers running in goroutines need explicit `recover()` middleware. This is easy to forget when the service is small and "works in development."

**How to avoid:**
- Add a recover middleware to the HTTP server that logs the panic, returns 500, and does NOT kill the process
- Long-running provisioning operations must run in goroutines with their own recover() and must update the DB to error state on panic
- Use structured logging with job/instance IDs so panics can be correlated to specific customers
- Write a reconciliation routine that detects instances stuck in "provisioning" state for more than N minutes and marks them as error

**Warning signs:**
- The Go provisioner process disappears from `ps` output unexpectedly
- Multiple instances simultaneously stuck in "provisioning" state after a service restart

**Phase to address:** Go provisioner implementation — recover middleware must be in place before first production deployment.

---

## Technical Debt Patterns

Shortcuts that seem reasonable but create long-term problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| `ssh.InsecureIgnoreHostKey()` | Works immediately, no key management | MITM vulnerability, static analysis failures | Never in production; acceptable in dev/test only |
| Hardcoding provision timeout (e.g., 5 min) | Simple, no configuration needed | Different regions/plans take different time; timeout causes unnecessary failures | Never — make it configurable per plan |
| Polling Hetzner action status with fixed 5s sleep | Easy to implement | Wastes API quota, slows provisioning, risks rate limiting | Acceptable as v1 MVP; fix before scaling |
| Single `instances` table for v1 and v2 instances | No schema change needed | Monitor/provision logic must branch on version forever | Acceptable if `version` column added immediately |
| Logging full dashboard URL (with token) | Easy debugging | Token exposed in logs | Never in production; use token redaction |
| Using `WatchProgress` (deprecated) instead of `WaitForFunc` | Existing examples use it | Will break on hcloud-go upgrade, missing improved retry logic | Never — use `WaitForFunc` from the start |
| OpenClaw token in `?query=` param | Simpler to generate URL | Exposed in access logs, browser history, Referer headers | Avoid if fragment (`#`) works; verify first |

---

## Integration Gotchas

Common mistakes when connecting to external services.

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| hcloud-go v2 | Using v1 import path `hcloud-go/hcloud` | Import `hcloud-go/v2/hcloud`; ID fields are `int64` not `int` — breaks `strconv.Atoi()` callers |
| hcloud-go server creation | Not awaiting the returned action | Call `client.Action.WaitForFunc(ctx, action)` before using the server |
| hcloud-go `datacenter` field | Setting `datacenter` on server create | Use `location` instead — `datacenter` deprecated and removed after July 2026 |
| OpenClaw `gateway install` | Running install before deciding on bind address | Set `gateway.bind` in config first, then install; otherwise gateway binds to loopback only |
| OpenClaw token rotation | Changing token in config file post-install | Must also update the systemd unit env var via `systemctl edit`; config alone is insufficient |
| Go SSH client | Using `ssh.InsecureIgnoreHostKey` | Use `ssh.FixedHostKey()` with key retrieved from Hetzner console log API |
| Fastify → Go HTTP call | No timeout on the HTTP client | Always set `http.Client{Timeout: ...}` — Go's default HTTP client has no timeout |
| OpenClaw WebSocket auth | Passing token as `?token=` query param | Verify if `#token=` fragment is read by the UI before committing; query params appear in server logs |
| Hetzner API rate limits | Unbounded provisioning bursts | Hetzner rate limits API calls; add jitter and exponential backoff on 429 responses |

---

## Performance Traps

Patterns that work at small scale but fail as usage grows.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Fixed 5s sleep between SSH retries | Slow provisioning; 5-min timeouts on failures | Exponential backoff: 2s, 4s, 8s, cap at 30s | Noticeable at first customer; annoying at 10+ concurrent provisions |
| Polling all instance statuses from Go on every Fastify request | DB hit + Go HTTP call per instance list render | Go service pushes status updates; Fastify caches with TTL | Breaks at ~50 concurrent users polling dashboards |
| No connection pool on Go HTTP server | Concurrent provisions share one Hetzner API connection | Use `http.Transport` with appropriate `MaxIdleConns` | Breaks at ~20 concurrent provisions |
| Goroutine per provision with no bound | Memory growth proportional to concurrent provisions | Limit concurrent provisions with a semaphore or worker pool | Breaks at ~100 concurrent provisions (memory pressure) |
| SSH session not closed after config | File descriptor leak; "too many open files" | Always `defer session.Close()` and `defer client.Close()` in provisioner | Breaks at ~1000 provisions without restart |

---

## Security Mistakes

Domain-specific security issues beyond general web security.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Storing OpenClaw token unencrypted in DB | Any DB read access exposes all customer tokens | Encrypt with same AES-256-GCM pattern used for SSH keys; store key version |
| Using same SSH key for all provisioning connections | One key compromise breaks all customer VMs | Already done correctly in v1: per-instance ed25519 key pairs. Keep this in v2 |
| Go provisioner accessible without auth from Fastify | Any process on the host can trigger provisioning | Require shared secret header (`X-Internal-Token`) on all Go provisioner endpoints |
| Running `openclaw gateway` as root on VPS | Gateway process has root access; RCE = full compromise | Run as a dedicated `openclaw` user; use systemd `User=openclaw` directive |
| No firewall on VPS — all ports open | Port 18789 reachable, but so are any other services | Use Hetzner firewall rules to allow only port 18789 and port 22 from provisioner IP |
| SSH port 22 left open publicly post-provisioning | Customer VMs exposed to brute force | After provisioning completes, apply Hetzner firewall that blocks port 22 from public; provisioner connects via Hetzner private network or specific IP allowlist |
| OpenClaw token never expires | Stolen token provides permanent access | No built-in expiry in OpenClaw currently; mitigate by treating token as a long-lived credential and warning users in UI |

---

## UX Pitfalls

Common user experience mistakes in this domain.

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| "Provisioning" status with no estimated time | Users don't know if it's stuck or normal | Show elapsed time and step (1/5: Creating VM, 2/5: Waiting for boot...) |
| "Error" status with no actionable message | Users don't know what to do | Surface a human-readable error ("Failed to install OpenClaw — our team has been notified") |
| Dashboard URL delivered before OpenClaw is accepting connections | Users click "Open Dashboard" and get connection refused | Only reveal dashboard URL after a reachability check from the provisioner |
| Token in "Open Dashboard" button href visible in page source | Sophisticated users can scrape tokens from HTML source | Pass token via fragment; or use a short-lived redirect URL that exchanges for a session cookie |
| No retry/recovery path for users with error instances | Users are stuck — cannot re-provision themselves | Add "Re-provision" button that triggers cleanup + fresh provision; charge no extra |
| Dashboard URL changes if VM IP changes (restart/rebuild) | Bookmarked URLs break | Document this clearly; add "Copy current URL" button; consider sticky IP via Hetzner Primary IPs |

---

## "Looks Done But Isn't" Checklist

Things that appear complete but are missing critical pieces.

- [ ] **Go provisioner health endpoint:** Often missing actual dependency checks — verify it checks Hetzner API reachability and DB connectivity, not just `{"status":"ok"}`
- [ ] **OpenClaw installation via SSH:** Often missing verification that OpenClaw is actually responding on port 18789 before marking instance "ready" — verify with HTTP request to `http://localhost:18789/` from within the VM
- [ ] **Token storage:** Often missing encryption — verify the OpenClaw token is stored encrypted (not plaintext) in the DB
- [ ] **Orphan cleanup:** Often missing the reverse path — verify that provisioning failure triggers Hetzner server deletion, not just DB error status
- [ ] **Fastify → Go timeout:** Often missing — verify `http.Client` has a timeout; Go default is infinite wait
- [ ] **Go provisioner auth:** Often missing — verify that the provisioner endpoint requires the internal shared secret; unauthenticated endpoints are common in "internal" services
- [ ] **cloud-init completion check:** Often missing — verify SSH configuration waits for `cloud-init status --wait`, not just SSH port open
- [ ] **OpenClaw bind address:** Often left as default — verify that the provisioner sets `gateway.bind` to `0.0.0.0` or the specific interface before `gateway install`
- [ ] **Systemd restart on failure:** Often missing — verify the systemd unit file has `Restart=on-failure` and `RestartSec=5` so OpenClaw auto-recovers from crashes
- [ ] **v1 instance migration:** Often deferred indefinitely — verify there is a concrete plan for existing customers before deploying v2

---

## Recovery Strategies

When pitfalls occur despite prevention, how to recover.

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Orphaned Hetzner VM (no DB record) | LOW | Add reconciliation query: `SELECT * FROM hetzner WHERE tag='managed-by=clawdbot' NOT IN instances table` → delete |
| Systemd token mismatch | LOW | SSH into VM, run `systemctl edit openclaw-gateway`, update `OPENCLAW_GATEWAY_TOKEN`, `systemctl restart openclaw-gateway` |
| Instance stuck in "provisioning" state | MEDIUM | Query Go provisioner for job status; if no job running, mark instance as error; trigger cleanup + re-provision |
| OpenClaw gateway loopback-only | LOW | SSH into VM, update config `gateway.bind = 0.0.0.0`, restart service |
| SSH key encryption key rotation (v2 tokens) | MEDIUM | Decrypt all tokens with old key, re-encrypt with new key via migration script; same pattern as v1 SSH keys |
| v1 customer instance broken by v2 deploy | HIGH | Revert v2 deploy, restore v1 routes, send customer email; do not attempt hot-fix |
| Go provisioner panic kills in-flight jobs | MEDIUM | Check DB for instances in "provisioning" > 15 min; run cleanup + re-provision for each; add recover() middleware before re-deploying |
| Hetzner API rate limit hit during burst | LOW | Back off 60s, resume with exponential backoff; Hetzner rate limits reset per minute |

---

## Pitfall-to-Phase Mapping

How roadmap phases should address these pitfalls.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| OpenClaw binds loopback only | Go provisioner: SSH config step | After provisioning, HTTP GET to `http://<public-IP>:18789/` returns 200 from provisioner health check |
| Systemd token baked in | Go provisioner: OpenClaw install step design | Token in DB matches token in systemd unit; verify by querying `systemctl show openclaw-gateway --property=Environment` |
| Cloud-init SSH race | Go provisioner: SSH readiness check | Run `cloud-init status --wait` as first SSH command; integration test with simulated slow cloud-init |
| Orphaned Hetzner resources | Go provisioner: error handling + cleanup | Simulate failure at each provision step; verify Hetzner server is deleted in all cases |
| hcloud-go action not awaited | Go provisioner: initial implementation | Code review checklist: every `Create*` call followed by `WaitForFunc`; test with artificially slow mock |
| InsecureIgnoreHostKey | Go provisioner: SSH client setup | Static analysis check (gosec) in CI pipeline; fails on GO501 |
| Fastify ↔ Go contract drift | API contract definition phase | OpenAPI spec in repo; integration test calling real Go server from Fastify test suite |
| Token in URL exposure | Dashboard URL generation | Manual test: open browser devtools, check Network tab for token in query params; check server access logs |
| v1 instance migration breakage | Migration planning phase (before any schema change) | `instances` table has `version` column; v1 routes still functional after v2 deploy |
| Go service panics | Go provisioner: HTTP server setup | Load test with malformed requests; verify recover() middleware returns 500 without crashing process |

---

## Sources

- [OpenClaw GitHub Issue #19409: gateway install bakes token into systemd](https://github.com/openclaw/openclaw/issues/19409)
- [OpenClaw GitHub Issue #17223: OPENCLAW_GATEWAY_TOKEN not updated on config change](https://github.com/openclaw/openclaw/issues/17223)
- [OpenClaw GitHub Issue #1690: Webchat UI fails to authenticate with token in URL](https://github.com/openclaw/openclaw/issues/1690)
- [OpenClaw GitHub Issue #7749: openclaw dashboard doesn't include token in URL](https://github.com/openclaw/openclaw/issues/7749)
- [OpenClaw GitHub Issue #9435: Gateway auth token exposed in URL query parameters (CVSS 8.2)](https://github.com/openclaw/openclaw/issues/9435)
- [OpenClaw Gateway Authentication Docs](https://docs.openclaw.ai/gateway/authentication)
- [hcloud-go v2 package docs](https://pkg.go.dev/github.com/hetznercloud/hcloud-go/v2/hcloud)
- [hcloud-go CHANGELOG — WatchProgress deprecation, action handling](https://github.com/hetznercloud/hcloud-go/blob/main/CHANGELOG.md)
- [Ansible Forum: cloud-init SSH race condition](https://forum.ansible.com/t/ec2-slow-cloud-init-ansible-ssh-connection-fails-due-to-race-condition-wait-for-is-not-good-enough/20345)
- [cloud-init GitHub Issue #3708: Race condition while starting cloud-init systemd services](https://github.com/canonical/cloud-init/issues/3708)
- [golang.org/x/crypto/ssh: InsecureIgnoreHostKey security issue GO501](https://docs.securesauce.dev/rules/GO501)
- [Precaution GSC-G106: Audit use of ssh.InsecureIgnoreHostKey](https://deepsource.com/directory/go/issues/GSC-G106)
- [Hetzner API rate limiting issues: hcloud-go #79](https://github.com/hetznercloud/hcloud-go/issues/79)
- [Go graceful shutdown patterns](https://victoriametrics.com/blog/go-graceful-shutdown/)
- [Codebase CONCERNS.md — existing tech debt and known bugs](..//codebase/CONCERNS.md)

---
*Pitfalls research for: Go cloud provisioner + managed OpenClaw gateway hosting*
*Researched: 2026-02-26*
