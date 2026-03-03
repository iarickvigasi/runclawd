# Shikigami Web

Minimal Next.js + Clerk setup frontend for provisioning trusted-proxy protected OpenClaw servers.

## Local run

1. Install dependencies:

```bash
pnpm install
```

2. Copy env template and fill required keys:

```bash
cp .env.example .env.local
```

3. Start dev server:

```bash
pnpm dev
```

## Required environment variables

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `PROVISIONING_API_URL`
- `PROVISIONING_API_KEY`
- `SHIKIGAMI_TOKEN_PRIVATE_KEY` (Ed25519 PKCS#8 PEM)

Optional:

- `CLOUDFLARE_ROOT_DOMAIN` for auto-generated subdomain hostnames.
