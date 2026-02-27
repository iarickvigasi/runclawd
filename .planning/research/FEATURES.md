# Feature Research

**Domain:** Managed cloud VM provisioner + hosted AI gateway (OpenClaw)
**Researched:** 2026-02-26
**Confidence:** MEDIUM — core features HIGH (from PROJECT.md and OpenClaw docs), differentiators MEDIUM (from competitor analysis), anti-features HIGH (from project decisions)

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| VM provisioning on payment | SaaS norm: pay and get a working thing immediately | MEDIUM | Already exists in v1; v2 replaces Node.js Hetzner service with Go provisioner |
| Provisioning status visibility | Users are anxious during async ops; need to see progress | MEDIUM | Already implemented via SSE in v1; must carry forward |
| "Open Dashboard" button linking to OpenClaw | The entire point of the product — users need direct access to their AI gateway | LOW | Replaces terminal UI; URL is `http://IP:18789/#token=TOKEN` |
| Instance status display (running/stopped/error) | Users need to know if their service is up | LOW | Already exists; state machine carries forward |
| Start / stop / restart controls | Standard for any managed service | LOW | Already exists; must still work via Go provisioner |
| Error state with human-readable message | Users need to know what went wrong and what to do | LOW | Already exists in `instance.errorMessage`; must remain visible |
| Email notification when provisioning completes | Users don't watch a screen; need async confirmation | LOW | Already exists via Resend; send URL + token when ready |
| Delete / deprovision instance | Users need to be able to cancel and not get billed | MEDIUM | Already exists; Go provisioner must handle cleanup |
| Instance resource display (CPU, RAM, storage) | Shows what they're paying for | LOW | Already exists in instance-details component |
| Plan selection tied to billing | Users pick a plan at signup; provisioning matches plan specs | MEDIUM | Carries forward from v1 ($29/$79/$199 tiers) |
| Auth-gated dashboard | Users can only see their own instances | LOW | Already handled by Clerk; carries forward |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Sub-5-minute time to working AI dashboard | Competitors take hours or require technical setup; this is automatic | HIGH | Entire value prop of v2; Go provisioner + cloud-init + SSH config must all be fast |
| No terminal, no SSH — dashboard-only UX | Non-technical users never see infrastructure; they just get a URL | MEDIUM | The v2 pivot: remove xterm.js, add "Open Dashboard" button |
| Per-instance token isolation | Each instance has its own token; no shared credentials | MEDIUM | Token generated at provision time, stored encrypted, surfaced via URL |
| Go provisioner with provider interface | Future multi-cloud portability without rewrite | HIGH | Strategic — DO, Vultr, Linode can be added later without touching Fastify API |
| Activity log with audit trail | Users can see what happened and when (provisioned, started, stopped) | LOW | Already exists; surfaces trust and transparency |
| Real-time provisioning progress | Better than "we'll email you"; users see progress live | MEDIUM | Already exists via SSE; valuable differentiator vs competitor email-only flows |
| BYOK support (API key on the VM, not in platform DB) | Privacy-first: user's AI provider keys stay on their own VM | LOW | Already in v1 security model; surface this as a feature in UI copy |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Terminal / SSH access for users | "Power users want shell access" | Increases attack surface, requires ongoing maintenance of ssh2 bridge, confuses non-technical audience | OpenClaw dashboard covers all user needs; if power users need SSH, they can use a self-hosted OpenClaw |
| Custom domain / subdomain per instance | "I want myclaw.example.com" | Requires DNS automation, TLS provisioning, Caddy/Nginx management — multiplies infrastructure complexity 5x | Ship with direct IP:port; add custom domains as a paid add-on in v3+ |
| TLS / HTTPS on VPS | "Security" | OpenClaw does not require HTTPS for loopback/private access; adding TLS requires cert provisioning, renewal, and Caddy config — high complexity for marginal gain in this access model | `http://IP:18789/#token=TOKEN` is acceptable for now; token is in URL hash (client-side only) |
| Shared multi-tenant VMs | "Cheaper pricing" | Destroys isolation; OpenClaw instances share memory, file system access — not safe to co-locate | Each customer gets a dedicated VM; isolation is the product |
| In-platform AI chat interface (wrapping OpenClaw) | "Build a UI on top of OpenClaw" | Duplicates OpenClaw's own dashboard; creates maintenance burden and feature lag vs upstream | Link to OpenClaw's own dashboard directly — it's already full-featured |
| Backup system at launch | "Data protection" | Complex to implement correctly (SSH + restic + storage box); not critical for initial launch | Explicitly deferred in PROJECT.md; add in v3+ after validating product |
| OIDC / oauth2-proxy auth on VPS | "Enterprise SSO" | Significant setup complexity; requires oauth2-proxy, OIDC provider config per instance | Token auth is sufficient for v2; OIDC explicitly deferred in PROJECT.md |
| Multi-provider at launch (DO, Vultr) | "Redundancy / choice" | Infrastructure complexity, testing surface, diverging cloud-init behavior | Go Provider interface prepared but only Hetzner implemented; add providers when demand proven |

---

## Feature Dependencies

```
[Stripe subscription active]
    └──required by──> [VM provisioning]
                          └──required by──> [Go provisioner service]
                                                └──required by──> [OpenClaw install on VM]
                                                                      └──required by──> [Token generation]
                                                                                            └──required by──> [Dashboard URL generation]
                                                                                                                  └──required by──> ["Open Dashboard" button]

[VM provisioning status tracking]
    └──required by──> [Provisioning progress SSE]
    └──required by──> [Email notification on complete]

[Instance running state]
    └──required by──> [Start/stop/restart controls]

[Go provisioner HTTP API]
    └──required by──> [Fastify status polling]
    └──required by──> [Deprovision flow]
```

### Dependency Notes

- **Go provisioner required before OpenClaw install:** The Go service creates the Hetzner VM and SSHes in to configure OpenClaw; no Go provisioner means no VM, means no dashboard URL.
- **Token generation required before dashboard URL:** The token is generated at provision time, stored encrypted in DB, surfaced in `http://IP:18789/#token=TOKEN`. Token must exist before the "Open Dashboard" button can render the correct URL.
- **Stripe subscription check required before provisioning:** Cannot create a VM without a paid subscription; this is already enforced in v1 and carries forward.
- **SSE status tracking enhances but does not block:** The provisioning progress stream is a UX enhancement. Email notification is the fallback. Both are available in v1 and must carry forward.
- **"Open Dashboard" button conflicts with terminal UI:** These are mutually exclusive. Removing xterm.js terminal is a prerequisite for the simplified v2 frontend.

---

## MVP Definition

This is a v2 milestone on an existing v1 platform. The "MVP" is the minimum changes needed to switch from terminal-based to dashboard-based access.

### Launch With (v2 milestone)

- [x] Go provisioner service with hcloud-go (creates/destroys Hetzner VMs)
- [x] HTTP API contract between Fastify and Go provisioner (provision, deprovision, status)
- [x] OpenClaw install + systemd configuration on VM via SSH (cloud-init base + Go SSH config step)
- [x] Token auth configuration for OpenClaw gateway per instance
- [x] Token generation and encrypted storage in DB
- [x] Dashboard URL generation (`http://IP:18789/#token=TOKEN`)
- [x] Remove terminal UI (xterm.js components, ssh2 bridge route, terminal service)
- [x] Add "Open Dashboard" button that opens the generated URL
- [x] Fastify polls Go provisioner for status during provisioning
- [x] Email notification on provisioning complete includes dashboard URL

### Add After Validation (v2.x)

- [ ] Copy-to-clipboard for dashboard URL — trigger: user feedback asking for easier sharing
- [ ] "Regenerate token" action — trigger: user reports compromised token
- [ ] Provisioning retry on failure — trigger: failed provisions observed in production
- [ ] Instance metrics display (CPU/disk) sourced from Hetzner API — already exists in v1, evaluate if still useful without terminal

### Future Consideration (v3+)

- [ ] Custom domains per instance — requires DNS automation + TLS; high complexity
- [ ] TLS on VPS via Caddy — requires cert provisioning; explicitly deferred
- [ ] Backup system (restic + Hetzner Storage Box) — explicitly deferred
- [ ] OIDC auth via oauth2-proxy — explicitly deferred
- [ ] Multi-provider support (DigitalOcean, Vultr) — Go interface prepared, implementation deferred
- [ ] Token rotation UI — after token isolation is validated
- [ ] WhatsApp / Telegram no-code onboarding (OpenClaw Direct feature) — may be relevant for differentiation

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Go provisioner service | HIGH | HIGH | P1 — blocks everything |
| OpenClaw install + token config via SSH | HIGH | HIGH | P1 — blocks dashboard URL |
| Dashboard URL generation + storage | HIGH | LOW | P1 — core deliverable |
| "Open Dashboard" button | HIGH | LOW | P1 — replaces terminal UI |
| Remove terminal UI (xterm.js, ssh2 route) | HIGH | LOW | P1 — simplifies UX, reduces attack surface |
| Fastify ↔ Go provisioner status polling | HIGH | MEDIUM | P1 — provisioning progress visibility |
| Email on complete with dashboard URL | HIGH | LOW | P1 — async notification for non-watchers |
| Token encrypted storage in DB | HIGH | LOW | P1 — security requirement |
| Provider interface in Go | MEDIUM | MEDIUM | P2 — strategic, no user-facing value immediately |
| Instance metrics display | LOW | LOW | P2 — nice to have, not core to new UX |
| "Regenerate token" action | MEDIUM | MEDIUM | P2 — post-launch, when token compromise scenarios understood |
| Custom domain support | HIGH | HIGH | P3 — wait for user demand |
| TLS / Caddy on VPS | MEDIUM | HIGH | P3 — explicitly deferred |
| Backup system | MEDIUM | HIGH | P3 — explicitly deferred |

**Priority key:**
- P1: Must have for v2 launch
- P2: Should have, add after v2 is validated
- P3: Future consideration, not before v3

---

## Competitor Feature Analysis

| Feature | OpenClaw Direct (direct competitor) | Railway/Render (general PaaS) | Our Approach |
|---------|--------------------------------------|-------------------------------|--------------|
| Provisioning speed | "Under 5 minutes" | Seconds (container-based) | Target under 5 minutes; cloud-init + SSH config takes 2-4 min |
| Access method | Via messaging integrations (Telegram, Slack) | Web dashboard | Direct browser link (`http://IP:18789/#token=TOKEN`) |
| Auth model | Platform-managed or BYOK API keys | OAuth/GitHub auth | Token in URL fragment; key stays on VM |
| Infrastructure exposure | Zero — fully hidden | Partially exposed (logs, metrics) | Zero — just a button to open dashboard |
| Instance isolation | Per-customer | Container-based | Per-customer dedicated VM |
| Terminal/SSH access | No | Yes (Railway) | No — deliberate removal |
| Custom domains | No (messaging-only) | Yes | Not in v2 |
| Multi-provider | Not applicable | AWS/GCP/Azure backends | Hetzner only now; Go interface ready |
| Metrics / observability | Not exposed | Full metrics dashboard | Hetzner metrics available; expose selectively |

---

## Sources

- [FinancialContent: OpenClaw Direct launch announcement (2026-02-25)](https://markets.financialcontent.com/stocks/article/abnewswire-2026-2-25-openclaw-direct-launches-its-fully-managed-hosting-platform-for-ai-agents-with-zero-infrastructure-overhead) — MEDIUM confidence (press release)
- [OpenClaw GitHub: github.com/openclaw/openclaw](https://github.com/openclaw/openclaw) — HIGH confidence (official source)
- [OpenClaw Security Docs: docs.openclaw.ai/gateway/security](https://docs.openclaw.ai/gateway/security) — HIGH confidence (official docs)
- [OpenClaw Remote Access Docs: docs.openclaw.ai/gateway/remote](https://docs.openclaw.ai/gateway/remote) — HIGH confidence (official docs)
- [5 Best AI Gateways 2026 — getmaxim.ai](https://www.getmaxim.ai/articles/5-best-ai-gateways-in-2026/) — LOW confidence (single source)
- [Top Cloud Provisioning Tools 2026 — spacelift.io](https://spacelift.io/blog/cloud-provisioning-tools) — MEDIUM confidence
- [Railway vs Render vs Fly.io — codeyaan.com](https://codeyaan.com/blog/top-5/railway-vs-render-vs-flyio-comparison-2624) — MEDIUM confidence
- PROJECT.md (project context, decisions, out-of-scope list) — HIGH confidence (primary source)

---

*Feature research for: Managed cloud VM provisioner + hosted OpenClaw AI gateway*
*Researched: 2026-02-26*
