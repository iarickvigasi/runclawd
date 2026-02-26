# Phase 2: OpenClaw VM Configuration - Context

**Gathered:** 2026-02-26
**Status:** Ready for planning
**Source:** User-provided context + verified OpenClaw docs (v2026.2.24)

<domain>
## Phase Boundary

This phase adds OpenClaw installation and configuration to the VMs provisioned by Phase 1's Go service. After this phase, a freshly provisioned VM boots with OpenClaw running as a systemd service, externally reachable with token auth. The Go provisioner handles the full lifecycle: cloud-init for base packages, SSH for per-instance configuration, and health verification.

</domain>

<decisions>
## Implementation Decisions

### OpenClaw Installation (cloud-init)
- Install via `npm install -g openclaw@latest` (requires Node.js 22+)
- Node.js 22+ must be installed first (cloud-init handles this)
- System requirement: Node 22+ only (no pnpm needed for npm global install)
- Installer script alternative: `curl -fsSL https://openclaw.ai/install.sh | bash -s -- --no-onboard` (handles Node detection)

### Gateway Configuration (SSH post-boot)
- Write `~/.openclaw/openclaw.json` directly (JSON5 format, but plain JSON is valid JSON5)
- Config must include:
  - `gateway.mode: "local"` (required for gateway to start)
  - `gateway.port: 18789` (default)
  - `gateway.bind: "lan"` (maps to 0.0.0.0 — NOT literal "0.0.0.0"; values are: `auto`, `loopback` (default), `lan`, `tailnet`, `custom`)
  - `gateway.auth.mode: "token"` (default auth mode — non-loopback binds REQUIRE token/password)
  - `gateway.auth.token: "<generated-token>"` (per-instance unique token)
  - `agents.defaults.workspace: "~/.openclaw/workspace"` (required for agent operation)
- Config validation is STRICT — unknown keys cause gateway to refuse to start
- Config format is JSON5 (comments + trailing commas allowed), but standard JSON also works

### Model Authentication
- API key via `~/.openclaw/.env` file: `ANTHROPIC_API_KEY=...`
- The `.env` file is read by the daemon automatically
- Alternative: set key in config `env` block, but .env file is recommended for systemd

### Systemd Service Installation
- Use `openclaw gateway install` CLI command (creates systemd user service automatically)
- OR use `openclaw onboard --install-daemon` for full daemon setup
- Systemd unit ExecStart: `/usr/local/bin/openclaw gateway --port 18789`
- Service restarts automatically (Restart=always, RestartSec=5)
- For system-level service (always-on servers): create unit in `/etc/systemd/system/`

### Token Generation
- Generate with: `openssl rand -hex 32` (256-bit / 32-byte hex string)
- Or equivalent in Go: `crypto/rand` 32 bytes -> hex encode
- Token set BEFORE gateway install/start (systemd bakes it into the running config)

### Dashboard Access
- URL pattern: `http://<public-ip>:18789/#token=<TOKEN>`
- Auth enforced at WebSocket handshake via `connect.params.auth`
- UI stores token in localStorage after first load
- Security note: Control UI is an admin surface — the user accepts the risk of public exposure for v2

### Cloud-init Wait Strategy
- Must run `cloud-init status --wait` over SSH before proceeding with configuration
- Do NOT just check TCP port 22 — SSH may be ready before packages are installed
- Go service uses the SSH key pair generated in Phase 1 to connect

### Health Verification
- `openclaw health --json` — asks running gateway for health snapshot, exits non-zero if unreachable
- `openclaw status` — local summary of gateway reachability
- `openclaw doctor` — check for config issues
- HTTP health check: the gateway serves the Control UI at `/` on port 18789
- For external verification from Go: HTTP GET to `http://<ip>:18789/` should return 200 (or check WebSocket handshake)

### Claude's Discretion
- SSH command execution strategy (exec per command vs interactive session)
- Error handling and retry logic for SSH operations
- Cloud-init script structure and package ordering
- Whether to use `openclaw gateway install` vs manual systemd unit creation
- Config file creation method (write JSON directly vs `openclaw config set` commands)
- Health check implementation (HTTP probe vs `openclaw health --json` over SSH)

</decisions>

<specifics>
## Specific Ideas

### Verified Config Example (from docs)
```json5
{
  "gateway": {
    "mode": "local",
    "port": 18789,
    "bind": "lan",
    "auth": {
      "mode": "token",
      "token": "GENERATED_TOKEN_HERE"
    }
  },
  "agents": {
    "defaults": {
      "workspace": "~/.openclaw/workspace"
    }
  }
}
```

### Verified Systemd Unit (from docs)
```
[Unit]
Description=OpenClaw Gateway
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/openclaw gateway --port 18789
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
```

### OpenClaw Docs Location (for researcher)
- Full docs: `/Users/iavi/.nvm/versions/node/v22.22.0/lib/node_modules/openclaw/docs/`
- Key files:
  - `gateway/configuration-reference.md` — every config field
  - `gateway/authentication.md` — model auth (API keys, setup-token)
  - `gateway/configuration.md` — config overview
  - `gateway/health.md` — health check commands
  - `cli/config.md` — `openclaw config get/set/unset`
  - `cli/onboard.md` — onboarding wizard flags
  - `platforms/linux.md` — Linux/VPS setup guide
  - `install/index.md` — install methods
  - `web/dashboard.md` — dashboard access and auth

</specifics>

<deferred>
## Deferred Ideas

- OIDC/trusted-proxy auth — future iteration after token auth is proven
- TLS / Caddy reverse proxy — not needed with direct IP:port for v2
- Custom domains / subdomains — start with direct IP access
- Firewall (ufw) rules — deferred to SECR-02
- Token rotation endpoint — deferred to SECR-01

</deferred>

---
*Phase: 02-openclaw-vm-configuration*
*Context gathered: 2026-02-26 from user input + OpenClaw docs verification*
