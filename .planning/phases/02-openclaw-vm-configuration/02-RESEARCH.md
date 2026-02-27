# Phase 2: OpenClaw VM Configuration - Research

**Researched:** 2026-02-26
**Domain:** VM post-boot configuration via SSH (cloud-init + Go SSH client + OpenClaw gateway setup)
**Confidence:** HIGH

## Summary

This phase extends the Phase 1 Go provisioner to configure OpenClaw on newly provisioned VMs. The work decomposes into three distinct concerns: (1) a cloud-init user-data script that installs base packages (Node.js 22+ and OpenClaw) during VM boot, (2) a Go SSH client that connects to the VM after boot, waits for cloud-init completion, writes configuration files, generates an auth token, and installs the systemd service, and (3) an external health verification step that confirms the OpenClaw gateway is reachable on the public IP before marking the instance as ready.

The Go provisioner already has `golang.org/x/crypto/ssh` as a dependency (used for SSH key generation), so no new dependencies are needed for SSH client operations. The provisioner's existing async goroutine pattern (`runProvision`) will be extended with new steps after resource creation. Cloud-init handles idempotent package installation; the Go service handles per-instance configuration that requires the generated token.

**Primary recommendation:** Extend `provisioner.runProvision()` with post-boot SSH steps (cloud-init wait, config write, systemd install, health check) using `golang.org/x/crypto/ssh` for command execution, and add a cloud-init template to the provisioner codebase that installs Node.js 22+ and OpenClaw via the installer script.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Install OpenClaw via `npm install -g openclaw@latest` (requires Node.js 22+) or installer script `curl -fsSL https://openclaw.ai/install.sh | bash -s -- --no-onboard`
- Write `~/.openclaw/openclaw.json` directly (JSON5 format, but plain JSON is valid JSON5)
- Config must include: `gateway.mode: "local"`, `gateway.port: 18789`, `gateway.bind: "lan"` (maps to 0.0.0.0), `gateway.auth.mode: "token"`, `gateway.auth.token: "<generated>"`, `agents.defaults.workspace: "~/.openclaw/workspace"`
- Config validation is STRICT -- unknown keys cause gateway to refuse to start
- API key via `~/.openclaw/.env` file: `ANTHROPIC_API_KEY=...`
- Token generation: `openssl rand -hex 32` (256-bit) or Go `crypto/rand` equivalent
- Token set BEFORE gateway install/start (systemd bakes it into running config)
- Use `openclaw gateway install` CLI command for systemd service creation
- Or create system-level unit in `/etc/systemd/system/` for always-on servers
- Dashboard URL pattern: `http://<public-ip>:18789/#token=<TOKEN>`
- Must run `cloud-init status --wait` over SSH before proceeding with configuration
- Health verification: HTTP GET to `http://<ip>:18789/` should return 200 (or check WS handshake)
- `openclaw health --json` over SSH for on-VM verification

### Claude's Discretion
- SSH command execution strategy (exec per command vs interactive session)
- Error handling and retry logic for SSH operations
- Cloud-init script structure and package ordering
- Whether to use `openclaw gateway install` vs manual systemd unit creation
- Config file creation method (write JSON directly vs `openclaw config set` commands)
- Health check implementation (HTTP probe vs `openclaw health --json` over SSH)

### Deferred Ideas (OUT OF SCOPE)
- OIDC/trusted-proxy auth -- future iteration after token auth is proven
- TLS / Caddy reverse proxy -- not needed with direct IP:port for v2
- Custom domains / subdomains -- start with direct IP access
- Firewall (ufw) rules -- deferred to SECR-02
- Token rotation endpoint -- deferred to SECR-01
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| OCFG-01 | Cloud-init installs base packages (Node.js, OpenClaw) on VM boot | Cloud-init template with NodeSource setup + `npm install -g openclaw@latest`. Verified install methods from OpenClaw docs. |
| OCFG-02 | Go service SSHes into VM after boot and waits for cloud-init completion before configuring | `golang.org/x/crypto/ssh` already in go.mod. SSH exec `cloud-init status --wait` blocks until done. |
| OCFG-03 | Go service generates unique 256-bit token per instance and configures OpenClaw gateway with token auth | Go `crypto/rand` 32 bytes hex-encoded. Written to `~/.openclaw/openclaw.json` via SSH before gateway install. |
| OCFG-04 | Go service sets OpenClaw gateway bind address to 0.0.0.0 (not loopback default) | Config key `gateway.bind: "lan"` (verified from docs -- "lan" maps to 0.0.0.0; literal "0.0.0.0" is NOT valid). |
| OCFG-05 | Go service configures and enables OpenClaw as a systemd service | `openclaw gateway install` creates systemd user service. For root/system: manual unit in `/etc/systemd/system/`. |
| OCFG-06 | Go service verifies OpenClaw is reachable on port 18789 from public IP before marking instance as ready | HTTP GET to `http://<public-ip>:18789/` from Go service. Gateway serves Control UI at `/`. |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `golang.org/x/crypto/ssh` | v0.48.0 (already in go.mod) | SSH client for remote command execution | Standard Go SSH library; already used for key generation in Phase 1 |
| cloud-init | (Ubuntu 24.04 built-in) | Declarative VM bootstrap (packages, files, commands) | Standard for Hetzner/cloud VM initialization; already used in existing cloud-init.ts |
| OpenClaw | latest (npm) | AI gateway with token auth | The product being deployed; installed via `npm install -g openclaw@latest` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `crypto/rand` | stdlib | Generate 256-bit token | Token generation for per-instance auth |
| `encoding/hex` | stdlib | Hex-encode token bytes | Convert random bytes to hex string |
| `encoding/json` | stdlib | Generate openclaw.json config | Write JSON config file content |
| `net/http` | stdlib | HTTP health check probe | Verify gateway reachability from Go service |
| `text/template` | stdlib | Cloud-init template rendering | Generate cloud-init YAML with instance-specific values |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `golang.org/x/crypto/ssh` | `github.com/melbahja/goph` | Wrapper adds convenience but another dependency; x/crypto/ssh is already present |
| `openclaw gateway install` | Manual systemd unit creation | `gateway install` is official and handles profile naming; manual gives more control for system-level service |
| Write JSON config directly | `openclaw config set` commands | Direct write is atomic (one SSH command); config set requires multiple commands and the gateway must be running |
| Installer script | `npm install -g openclaw@latest` | Script handles Node detection but adds external dependency; npm is faster when Node is known-installed |

**Installation:**
No new Go dependencies needed. `golang.org/x/crypto` is already in `go.sum`.

## Architecture Patterns

### Recommended Project Structure
```
apps/provisioner/
├── internal/
│   ├── cloudinit/          # cloud-init template generation
│   │   └── cloudinit.go    # GenerateUserData() function
│   ├── sshclient/          # SSH command execution
│   │   └── client.go       # SSHClient with Exec, WriteFile, WaitCloudInit
│   ├── openclaw/           # OpenClaw configuration logic
│   │   ├── config.go       # GenerateConfig(), GenerateToken()
│   │   └── configure.go    # ConfigureVM() orchestration
│   ├── provisioner/        # (existing) extended with new steps
│   │   └── provisioner.go  # runProvision() gets post-boot steps
│   └── ...
```

### Pattern 1: SSH Exec per Command (Recommended)
**What:** Execute each SSH command as a separate `session.Run()` call on the same SSH client connection.
**When to use:** For sequential commands where each must succeed before the next.
**Why recommended over interactive session:** Simpler error handling per command, no shell state leakage, each command gets its own exit code. The SSH connection is reused; only the session is per-command.

```go
// Source: golang.org/x/crypto/ssh documentation
func execCommand(client *ssh.Client, cmd string) (string, error) {
    session, err := client.NewSession()
    if err != nil {
        return "", fmt.Errorf("create session: %w", err)
    }
    defer session.Close()

    output, err := session.CombinedOutput(cmd)
    if err != nil {
        return string(output), fmt.Errorf("exec %q: %w (output: %s)", cmd, err, output)
    }
    return string(output), nil
}
```

### Pattern 2: Cloud-init for Base Packages, SSH for Per-Instance Config
**What:** Split installation into two phases: cloud-init handles idempotent system-level setup (Node.js, OpenClaw binary), SSH handles per-instance secrets and configuration.
**When to use:** Always -- this is the locked decision from CONTEXT.md.
**Why:** Cloud-init runs at boot without SSH access needed. Per-instance config (token, API key) should never be in cloud-init user-data (visible in Hetzner API and VM metadata).

### Pattern 3: Provisioning Step Progression
**What:** Extend the existing `updateJob()` pattern with new steps for the SSH configuration phase.
**When to use:** Throughout the post-boot configuration sequence.

```go
// Existing steps: creating_ssh_key (10%), creating_resources (30%), complete (100%)
// New steps to add after creating_resources:
// - waiting_cloud_init (50%) -- SSH connect + cloud-init status --wait
// - configuring_openclaw (70%) -- write config, .env, install service
// - verifying_health (90%) -- HTTP probe from Go service
// - complete (100%) -- all done
```

### Pattern 4: SSH Connection with Retry
**What:** SSH connect with exponential backoff because sshd may take time to start even after Hetzner reports the server as running.
**When to use:** Initial SSH connection to the newly created VM.

```go
func connectSSH(ip string, privateKey []byte, maxRetries int) (*ssh.Client, error) {
    signer, err := ssh.ParsePrivateKey(privateKey)
    if err != nil {
        return nil, fmt.Errorf("parse private key: %w", err)
    }

    config := &ssh.ClientConfig{
        User:            "root",
        Auth:            []ssh.AuthMethod{ssh.PublicKeys(signer)},
        HostKeyCallback: ssh.InsecureIgnoreHostKey(), // TODO: replace before production
        Timeout:         10 * time.Second,
    }

    var client *ssh.Client
    for i := 0; i < maxRetries; i++ {
        client, err = ssh.Dial("tcp", ip+":22", config)
        if err == nil {
            return client, nil
        }
        time.Sleep(time.Duration(math.Pow(2, float64(i))) * time.Second)
    }
    return nil, fmt.Errorf("SSH connect after %d retries: %w", maxRetries, err)
}
```

### Anti-Patterns to Avoid
- **Putting secrets in cloud-init user-data:** The token and API key must NOT be in cloud-init. User-data is visible through the Hetzner API and the VM metadata service (`http://169.254.169.254/`). Always write secrets via SSH after boot.
- **Checking TCP port 22 instead of cloud-init status:** SSH may be ready before packages finish installing. Always use `cloud-init status --wait` after connecting.
- **Using `gateway.bind: "0.0.0.0"` instead of `"lan"`:** The bind field accepts named values (`loopback`, `lan`, `tailnet`, `auto`, `custom`), NOT literal IP addresses. `"lan"` maps to `0.0.0.0`.
- **Starting gateway before writing config:** Config validation is strict. Unknown keys or missing required auth for non-loopback bind will cause the gateway to refuse to start.
- **Using systemd user service for root:** User services require `loginctl enable-linger`. For root on always-on servers, use a system-level service in `/etc/systemd/system/`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SSH command execution | Custom TCP/process management | `golang.org/x/crypto/ssh` | Handles protocol, auth, channels, session multiplexing |
| Cloud-init YAML generation | String concatenation | `text/template` with YAML | Proper escaping, maintainable templates |
| Token generation | Custom random with math/rand | `crypto/rand` + `encoding/hex` | Cryptographically secure randomness required for auth tokens |
| Systemd service creation | Manual unit file writing | `openclaw gateway install` | Handles profile naming, unit file generation, enable+start |
| JSON config generation | String interpolation | `encoding/json.Marshal` | Proper escaping, type safety, no malformed JSON risk |
| SSH host key verification | Skip it | ssh.InsecureIgnoreHostKey (temporary) | Acknowledged tech debt; TOFU or host key retrieval needed before production |

**Key insight:** The OpenClaw CLI (`openclaw gateway install`, `openclaw config set`) handles systemd integration complexity. Prefer CLI commands over manual systemd unit manipulation when running as root on the VM.

## Common Pitfalls

### Pitfall 1: Cloud-init Race Condition
**What goes wrong:** Go service SSHes in and starts configuring before Node.js/OpenClaw are installed.
**Why it happens:** SSH (port 22) becomes available before cloud-init finishes running `runcmd` steps.
**How to avoid:** Always run `cloud-init status --wait` as the first SSH command. This blocks until cloud-init reaches a terminal state (done or error).
**Warning signs:** "command not found: openclaw" or "command not found: node" errors during SSH configuration.

### Pitfall 2: Strict Config Validation Rejection
**What goes wrong:** OpenClaw gateway refuses to start with "unknown key" or validation error.
**Why it happens:** Config JSON includes keys not in the schema, or uses wrong types/values.
**How to avoid:** Use ONLY the documented config fields. Test the exact JSON structure. The verified minimal config from CONTEXT.md is:
```json
{
  "gateway": {
    "mode": "local",
    "port": 18789,
    "bind": "lan",
    "auth": {
      "mode": "token",
      "token": "GENERATED_TOKEN"
    }
  },
  "agents": {
    "defaults": {
      "workspace": "~/.openclaw/workspace"
    }
  }
}
```
**Warning signs:** `openclaw doctor` reports config errors; gateway process exits immediately.

### Pitfall 3: Non-loopback Bind Without Auth
**What goes wrong:** Gateway refuses to start with "refusing to bind gateway ... without auth".
**Why it happens:** Setting `gateway.bind: "lan"` (0.0.0.0) without configuring `gateway.auth.token` or `gateway.auth.password`.
**How to avoid:** Always set the token in config BEFORE running `openclaw gateway install`. The locked decision confirms: token must be set before systemd service installation.
**Warning signs:** Gateway exits with auth-required error in logs.

### Pitfall 4: SSH Private Key Format
**What goes wrong:** `ssh.ParsePrivateKey()` fails on the stored private key.
**Why it happens:** Phase 1 generates OpenSSH PEM format keys. If the key string gets corrupted (whitespace trimming, encoding issues) during storage/retrieval, parsing fails.
**How to avoid:** Pass the exact PEM string from `job.SSHPrivateKey` to `ssh.ParsePrivateKey()`. The key is already in OpenSSH format from `provider.GenerateSSHKeyPair()`.
**Warning signs:** "ssh: no key found" or "ssh: cannot decode encrypted private keys" errors.

### Pitfall 5: Health Check Timing
**What goes wrong:** HTTP health check to port 18789 fails even though the service was installed successfully.
**Why it happens:** systemd service may take a few seconds to start after `openclaw gateway install`. The gateway needs time to initialize, parse config, and bind the port.
**How to avoid:** Add a retry loop with backoff for the HTTP health check (e.g., 5 attempts, 3s apart). Also run `openclaw health --json` over SSH first (faster, checks local gateway), then verify external HTTP reachability.
**Warning signs:** Connection refused on port 18789 immediately after service install.

### Pitfall 6: Provisioner Timeout
**What goes wrong:** The 10-minute `provisionTimeout` in `provisioner.go` expires before SSH configuration completes.
**Why it happens:** Cloud-init package installation (Node.js, OpenClaw, build-essential) can take 3-5 minutes. SSH retry adds more time. Configuration + health check adds more.
**How to avoid:** Consider increasing `provisionTimeout` to 15 minutes, or break the timeout into per-step budgets. Cloud-init wait is the longest step.
**Warning signs:** Context deadline exceeded during SSH operations.

### Pitfall 7: Root User vs Regular User SSH
**What goes wrong:** SSH connects as wrong user, or systemd user service doesn't work for root.
**Why it happens:** Hetzner Ubuntu images default to root. OpenClaw gateway install creates a user-level systemd service by default, but root may need a system-level service.
**How to avoid:** Since we SSH as root (Hetzner default), use a system-level systemd unit in `/etc/systemd/system/` rather than `openclaw gateway install` which creates a user service. OR use `openclaw gateway install` and ensure `loginctl enable-linger root`.
**Warning signs:** Service not found after `openclaw gateway install`; service stops when SSH session ends.

## Code Examples

Verified patterns from official sources:

### Cloud-init Template (Base Packages)
```yaml
#cloud-config
# Source: OpenClaw install docs + Hetzner cloud-init convention

package_update: true
package_upgrade: true

packages:
  - build-essential
  - git
  - curl
  - ca-certificates
  - gnupg

runcmd:
  # Install Node.js 22 via NodeSource
  - curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  - apt-get install -y nodejs

  # Install OpenClaw (skip interactive onboarding)
  - npm install -g openclaw@latest

  # Create OpenClaw home directory
  - mkdir -p /root/.openclaw/workspace

final_message: "Cloud-init complete: Node.js and OpenClaw installed"
```

### OpenClaw Config Generation (Go)
```go
// Source: OpenClaw configuration-reference.md (gateway section)
type OpenClawConfig struct {
    Gateway  GatewayConfig  `json:"gateway"`
    Agents   AgentsConfig   `json:"agents"`
}

type GatewayConfig struct {
    Mode string      `json:"mode"`
    Port int         `json:"port"`
    Bind string      `json:"bind"`
    Auth GatewayAuth `json:"auth"`
}

type GatewayAuth struct {
    Mode  string `json:"mode"`
    Token string `json:"token"`
}

type AgentsConfig struct {
    Defaults AgentDefaults `json:"defaults"`
}

type AgentDefaults struct {
    Workspace string `json:"workspace"`
}

func GenerateConfig(token string) ([]byte, error) {
    cfg := OpenClawConfig{
        Gateway: GatewayConfig{
            Mode: "local",
            Port: 18789,
            Bind: "lan",
            Auth: GatewayAuth{
                Mode:  "token",
                Token: token,
            },
        },
        Agents: AgentsConfig{
            Defaults: AgentDefaults{
                Workspace: "~/.openclaw/workspace",
            },
        },
    }
    return json.MarshalIndent(cfg, "", "  ")
}
```

### Token Generation (Go)
```go
// Source: crypto/rand stdlib
func GenerateToken() (string, error) {
    b := make([]byte, 32) // 256-bit
    if _, err := rand.Read(b); err != nil {
        return "", fmt.Errorf("generate token: %w", err)
    }
    return hex.EncodeToString(b), nil
}
```

### SSH Client Connect + Exec
```go
// Source: golang.org/x/crypto/ssh
func NewSSHClient(ip, privateKeyPEM string) (*ssh.Client, error) {
    signer, err := ssh.ParsePrivateKey([]byte(privateKeyPEM))
    if err != nil {
        return nil, fmt.Errorf("parse SSH key: %w", err)
    }

    config := &ssh.ClientConfig{
        User:            "root",
        Auth:            []ssh.AuthMethod{ssh.PublicKeys(signer)},
        HostKeyCallback: ssh.InsecureIgnoreHostKey(), // TODO: TOFU before production
        Timeout:         10 * time.Second,
    }

    return ssh.Dial("tcp", ip+":22", config)
}
```

### Write File via SSH
```go
func writeFileViaSSH(client *ssh.Client, path, content string, mode string) error {
    // Use heredoc to avoid shell escaping issues with JSON content
    cmd := fmt.Sprintf("mkdir -p $(dirname %s) && cat > %s << 'CLAWDBOT_EOF'\n%s\nCLAWDBOT_EOF\nchmod %s %s",
        path, path, content, mode, path)
    _, err := execCommand(client, cmd)
    return err
}
```

### External Health Check (HTTP from Go)
```go
// Source: OpenClaw dashboard docs -- gateway serves Control UI at /
func checkGatewayHealth(publicIP string, timeout time.Duration) error {
    client := &http.Client{Timeout: timeout}
    url := fmt.Sprintf("http://%s:18789/", publicIP)

    resp, err := client.Get(url)
    if err != nil {
        return fmt.Errorf("gateway health check: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        return fmt.Errorf("gateway returned status %d", resp.StatusCode)
    }
    return nil
}
```

### System-level Systemd Unit (for root)
```go
// Source: OpenClaw platforms/linux.md
const systemdUnit = `[Unit]
Description=OpenClaw Gateway
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/openclaw gateway --port 18789
Restart=always
RestartSec=5
Environment=HOME=/root

[Install]
WantedBy=multi-user.target
`
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| OpenClaw install via install hook on first SSH login (existing cloud-init.ts) | Install at boot via cloud-init runcmd + configure via SSH | Phase 2 | VM is ready without user interaction |
| Terminal/SSH bridge for user access | Dashboard URL with token auth | Phase 2 | Simpler, no ssh2 bridge needed |
| User-data contains secrets | Secrets written via SSH post-boot | Phase 2 | Secrets not in Hetzner API or metadata |

**Deprecated/outdated:**
- The existing `apps/api/src/lib/cloud-init.ts` template is from the old architecture (terminal-based, install-on-first-login). Phase 2 replaces this with a Go-side cloud-init template that installs everything at boot.

## Open Questions

1. **`openclaw gateway install` vs manual systemd unit for root**
   - What we know: `openclaw gateway install` creates a systemd **user** service. For root on always-on servers, the docs suggest a **system** service in `/etc/systemd/system/`.
   - What's unclear: Does `openclaw gateway install` work correctly when run as root? Does it handle `loginctl enable-linger`?
   - Recommendation: Use manual system-level unit (`/etc/systemd/system/openclaw-gateway.service`) for predictability. We control the unit file content and avoid edge cases with user-level services for root. The CONTEXT.md already provides a verified unit file template.

2. **SSH host key verification**
   - What we know: Currently using `ssh.InsecureIgnoreHostKey()`. This is explicitly noted as tech debt in STATE.md ("hcloud-go host key retrieval strategy must be replaced before production").
   - What's unclear: Whether Hetzner API provides host keys for newly created servers.
   - Recommendation: Continue with `InsecureIgnoreHostKey()` for Phase 2 (same as Phase 1 decision). Address in security hardening phase.

3. **Anthropic API key injection**
   - What we know: The `.env` file at `~/.openclaw/.env` should contain `ANTHROPIC_API_KEY=...`. The CONTEXT.md confirms this.
   - What's unclear: Where does the API key come from? Is it per-customer or a shared platform key? Does the Go provisioner receive it from the Fastify API?
   - Recommendation: Phase 2 should write the `.env` file structure but the API key value needs to come from somewhere. Add an `anthropic_api_key` field to the provision request, or use a platform-level key from provisioner config. This is likely a Phase 3 integration concern -- for Phase 2, the provisioner config should have a default API key env var.

4. **Provisioning timeout budget**
   - What we know: Current timeout is 10 minutes. Cloud-init with package updates + Node.js + OpenClaw install can take 3-7 minutes on cx22 instances.
   - What's unclear: Exact timing under load or with slow mirrors.
   - Recommendation: Increase to 15 minutes. Add per-step timeouts for better error reporting.

## Sources

### Primary (HIGH confidence)
- OpenClaw docs (local install, v2026.2.24): `gateway/configuration-reference.md` -- every config field, gateway.bind values, auth modes
- OpenClaw docs: `gateway/configuration.md` -- config overview, strict validation, hot reload, .env loading
- OpenClaw docs: `gateway/health.md` -- `openclaw health --json`, `openclaw status --deep`
- OpenClaw docs: `platforms/linux.md` -- VPS quick path, systemd user unit template, `gateway install`
- OpenClaw docs: `install/index.md` -- install methods, Node 22+ requirement, `--no-onboard` flag
- OpenClaw docs: `cli/onboard.md` -- `--install-daemon` flag, `--non-interactive` mode
- OpenClaw docs: `cli/gateway.md` -- `gateway install` supports `--port`, `--token`, `--force`, `--json`
- OpenClaw docs: `web/dashboard.md` -- Control UI at `/`, token in localStorage, auth via WS handshake
- OpenClaw docs: `gateway/authentication.md` -- API key in `~/.openclaw/.env`, systemd env inheritance
- OpenClaw docs: `gateway/index.md` -- runbook, system-level service lifecycle
- Existing provisioner code: `apps/provisioner/internal/` -- all Go source files reviewed
- Existing cloud-init template: `apps/api/src/lib/cloud-init.ts` -- reference for package list and structure

### Secondary (MEDIUM confidence)
- `golang.org/x/crypto/ssh` API -- based on Go standard library documentation and existing usage in `sshkeygen.go`
- Cloud-init documentation -- Ubuntu 24.04 cloud-init behavior for package_update, runcmd, write_files

### Tertiary (LOW confidence)
- Cloud-init timing estimates (3-7 minutes) -- based on general Hetzner VPS experience, not measured for this specific cloud-init script

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- all libraries already in go.mod or stdlib, OpenClaw config verified against official docs
- Architecture: HIGH -- extends proven Phase 1 patterns, SSH client is well-understood Go code
- Pitfalls: HIGH -- all pitfalls sourced from official docs (strict validation, bind values, auth requirements) or existing codebase patterns (timeout, key format)

**Research date:** 2026-02-26
**Valid until:** 2026-03-26 (30 days -- stable domain, no fast-moving dependencies)
