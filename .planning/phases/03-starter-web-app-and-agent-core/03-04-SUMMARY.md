---
phase: 03-starter-web-app-and-agent-core
plan: 04
subsystem: infra
tags: [packer, systemd, standalone, tarball, golden-snapshot, shrine-deployment]

# Dependency graph
requires:
  - phase: 03-starter-web-app-and-agent-core
    provides: "Shrine Next.js app with chat UI, WebSocket proxy, and custom server.ts"
  - phase: 01-golden-snapshot-and-vps-pool
    provides: "Packer HCL templates, provisioning scripts, systemd service patterns"
provides:
  - "Shrine pre-built tarball bundling (standalone + static) via scripts/bundle.mjs"
  - "Packer provisioner extracting Shrine tarballs to /home/shikigami/webapp/"
  - "Updated systemd service loading GATEWAY_TOKEN from /etc/shikigami/openclaw.env"
  - "End-to-end verified: Shrine UI layout, theming, responsiveness, chat components"
affects: [04-conversational-onboarding, 08-self-evolving-ui]

# Tech tracking
tech-stack:
  added: []
  patterns: [tarball-bundle-deploy, pre-build-on-dev-extract-on-vps, environment-file-systemd]

key-files:
  created:
    - packer/scripts/webapp.sh
    - shrine/scripts/bundle.mjs
  modified:
    - packer/hetzner.pkr.hcl
    - packer/digitalocean.pkr.hcl
    - packer/files/shikigami-webapp.service
    - shrine/package.json
    - .gitignore

key-decisions:
  - "Tarball pre-build pattern (like daemon) instead of building Shrine on Packer VM -- avoids needing bun on build host"
  - "EnvironmentFile for GATEWAY_TOKEN injection from /etc/shikigami/openclaw.env into systemd service"
  - "After=openclaw.service dependency so OpenClaw gateway is ready before Shrine starts"

patterns-established:
  - "Tarball deploy: dev machine builds standalone, creates tar.gz, Packer file provisioner uploads, shell provisioner extracts"
  - "Systemd EnvironmentFile pattern for per-VPS secrets injected at assignment time"

requirements-completed: [CHAT-06]

# Metrics
duration: 5min
completed: 2026-02-24
---

# Phase 3 Plan 4: Packer Integration Summary

**Shrine standalone tarball bundled into Packer golden snapshot with systemd service, EnvironmentFile for GATEWAY_TOKEN, and human-verified end-to-end UI**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-24T09:33:00Z
- **Completed:** 2026-02-24T09:49:16Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Shrine standalone output bundled into tarballs (standalone + static) via `shrine/scripts/bundle.mjs` for golden snapshot deployment
- Packer HCL templates updated for both Hetzner and DigitalOcean with file provisioners to upload tarballs and shell provisioner to extract them
- systemd webapp service updated with `EnvironmentFile=/etc/shikigami/openclaw.env` for GATEWAY_TOKEN and `After=openclaw.service` dependency ordering
- Human verification passed: ChatGPT-style layout, dark/light theming, responsive sidebar, chat input, component structure all approved

## Task Commits

Each task was committed atomically:

1. **Task 1: Packer build integration for Shrine standalone deployment** - `1460caa` (feat)
2. **Task 2: Verify end-to-end Shrine flow** - human-verify checkpoint, approved (no code changes)

## Files Created/Modified
- `packer/scripts/webapp.sh` - Shell script extracting pre-built Shrine tarballs to /home/shikigami/webapp/ on VPS
- `shrine/scripts/bundle.mjs` - Build script creating standalone + static tarballs from Next.js output
- `packer/hetzner.pkr.hcl` - Updated: file provisioners for shrine-standalone.tar.gz and shrine-static.tar.gz, shell provisioner for webapp.sh
- `packer/digitalocean.pkr.hcl` - Updated: same Shrine provisioner steps as Hetzner template
- `packer/files/shikigami-webapp.service` - Updated: EnvironmentFile for GATEWAY_TOKEN, After=openclaw.service
- `shrine/package.json` - Updated: build:server and build:bundle scripts added
- `.gitignore` - Updated: .next/, *.tar.gz, next-env.d.ts, *.tsbuildinfo patterns

## Decisions Made
- **Tarball pre-build pattern:** Followed the daemon bundle pattern -- build Shrine on dev machine, create tarballs, upload via Packer file provisioner. This avoids needing bun/npm on the Packer build VM and is consistent with how the daemon is already deployed.
- **EnvironmentFile for GATEWAY_TOKEN:** The systemd service loads GATEWAY_TOKEN from `/etc/shikigami/openclaw.env` (written by the daemon's configure command in Plan 02). This keeps the token out of the service file itself and allows per-VPS configuration.
- **After=openclaw.service ordering:** Ensures OpenClaw's WebSocket gateway on port 18789 is ready before Shrine starts and tries to proxy WebSocket connections.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required. The build:bundle script handles tarball creation locally, and Packer provisioners handle VPS-side extraction.

## Next Phase Readiness
- Phase 3 complete: Shrine is a polished, deployable web app bundled into the golden snapshot
- VPSes boot with working Shrine on port 3000 behind Caddy HTTPS reverse proxy
- Phase 4 (Conversational Onboarding) can build on the chat UI to add agent-driven first-conversation flow
- Phase 8 (Self-Evolving UI) has CSS custom properties and modular component structure ready for agent modification

## Self-Check: PASSED

- All 7 files verified present on disk
- Task 1 commit (1460caa) verified in git log
- Task 2 was human-verify checkpoint (approved, no code commit)

---
*Phase: 03-starter-web-app-and-agent-core*
*Completed: 2026-02-24*
