# MEMORY.md — Long-Term Memory

## Arick Vigas
- Telegram: @ArickVigas (id: 130414078)
- Timezone: likely CET (Poland)
- Building **runclaw.ai** — managed OpenClaw hosting platform
- Technical founder, moves fast, expects execution
- Stack: Next.js App Router, Docker Compose, PostgreSQL, Redis, Clerk, Stripe
- Production: Hetzner VM (Ubuntu 24.04), hostname U-MoltbotsCloud-Stage
- Code: `/opt/moltbots/` monorepo (`apps/web`, `apps/api`)
- Deploy: `docker compose --profile prod build web && docker compose --profile prod up -d web`
- Old branding "Moltbots" rebranded to OpenClaw/RunClaw in prod

## Server State (as of 2026-01-31)
- UFW active (22/80/443 only)
- All Docker ports bound to 127.0.0.1
- SSH hardened (key-only, fail2ban active)
- nginx proxies to localhost:6000 (web) and :6001 (api)
- Certbot + unattended upgrades active

## Completed Work (2026-01-31)
- Full SEO pass: robots.txt, sitemap.xml, meta tags, JSON-LD, favicon
- Security hardening: UFW, Docker port bindings, SSH, fail2ban
- Google Ads: gtag + conversion tracking on deploy success
- Google Search Console verified, sitemap submitted
- Still missing: OG image (1200×630)

## Identity
- Bootstrap not completed yet — haven't picked name/identity
- Jumped straight into work on first session
