# ClawdBot Managed Hosting

> **Your Personal AI Employee. Running 24/7 on Your Own Cloud Computer.**

A managed hosting platform for [ClawdBot](https://github.com/clawdbot/clawdbot) that provides non-technical users with secure, fully-configured AI assistant instances.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Features](#features)
5. [Infrastructure](#infrastructure)
6. [Security Model](#security-model)
7. [Frontend Specification](#frontend-specification)
8. [Backend Specification](#backend-specification)
9. [Provisioning System](#provisioning-system)
10. [Database Schema](#database-schema)
11. [API Endpoints](#api-endpoints)
12. [Billing Integration](#billing-integration)
13. [Monitoring & Alerts](#monitoring--alerts)
14. [Development Roadmap](#development-roadmap)
15. [Cost Analysis](#cost-analysis)

---

## Project Overview

### Problem

ClawdBot is an incredible AI assistant that can run 24/7, manage emails, browse the web, and connect to WhatsApp/Telegram/Discord. But setup requires:

- CLI proficiency (terminal commands)
- Node.js 22, pnpm, Docker knowledge
- Server administration (systemd, networking)
- Security hardening (or risk being one of 923+ exposed instances on Shodan)

**Result**: Only developers can use it. Non-technical users are locked out.

### Solution

A managed hosting platform that:

1. **Provisions** a dedicated Hetzner Cloud VM per customer
2. **Pre-configures** ClawdBot with security hardening
3. **Provides** a web dashboard for setup (no terminal needed)
4. **Handles** updates, backups, and monitoring
5. **Offers** a web terminal for advanced users (secured via proxy)

### Target Market

- Small business owners who want AI automation
- Solopreneurs who heard about ClawdBot but can't set it up
- Non-technical users who want "their own AI assistant"
- Privacy-conscious users who don't trust shared AI platforms

### Unique Value Proposition

| Us | Competitors |
|----|-------------|
| Dedicated VM (YOUR computer) | Shared infrastructure |
| Pre-hardened security | DIY security |
| 60-second setup | Hours of configuration |
| Web dashboard | Terminal only |
| Managed updates | Manual maintenance |

---

## Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USER INTERFACE                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                   │
│  │   Landing    │  │  Dashboard   │  │ Web Terminal │                   │
│  │    Page      │  │   (React)    │  │  (xterm.js)  │                   │
│  └──────────────┘  └──────────────┘  └──────────────┘                   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              BACKEND                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌─────────────┐ │
│  │   Auth       │  │  Billing     │  │ Provisioner  │  │  Terminal   │ │
│  │  (Clerk/     │  │  (Stripe)    │  │  (Hetzner    │  │   Proxy     │ │
│  │   Auth0)     │  │              │  │   API)       │  │  (WebSocket)│ │
│  └──────────────┘  └──────────────┘  └──────────────┘  └─────────────┘ │
│                                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                   │
│  │  Database    │  │    Redis     │  │   Queue      │                   │
│  │ (PostgreSQL) │  │  (Sessions)  │  │  (BullMQ)    │                   │
│  └──────────────┘  └──────────────┘  └──────────────┘                   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         HETZNER CLOUD                                    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    Golden Snapshot                               │    │
│  │  Ubuntu 24.04 + Docker + ClawdBot + Security + ttyd             │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  Per Customer Instance:                                                  │
│  ┌─────────────────────────┐    ┌─────────────────────────┐             │
│  │      VM (cx21)          │    │      Volume (50GB)      │             │
│  │  ┌─────────────────┐    │    │  ┌─────────────────┐    │             │
│  │  │ Docker          │    │◄──►│  │ /mnt/data       │    │             │
│  │  │ ├── clawdbot    │    │    │  │ ├── workspace/  │    │             │
│  │  │ ├── tailscale   │    │    │  │ ├── convos/     │    │             │
│  │  │ └── ttyd        │    │    │  │ └── .env        │    │             │
│  │  └─────────────────┘    │    │  └─────────────────┘    │             │
│  │  Tailnet: 100.x.x.x     │    │                         │             │
│  └─────────────────────────┘    └─────────────────────────┘             │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          TAILSCALE NETWORK                               │
│                                                                          │
│   Your Backend ◄────────────────────────────► Customer VMs              │
│   100.64.0.1                                   100.64.0.x               │
│                                                                          │
│   • Zero public ports on VMs (except SSH for provisioning)              │
│   • Web terminal proxied through your backend                           │
│   • All inter-service communication encrypted                           │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
1. SIGNUP & PAYMENT
   User → Landing Page → Stripe Checkout → Webhook → Create DB Record

2. PROVISIONING
   Webhook → Queue Job → Provisioner → Hetzner API → VM + Volume Created
   → Cloud-init runs → ClawdBot installed → Tailscale joins → Ready

3. DASHBOARD ACCESS
   User → Dashboard → API → Check instance status → Show controls

4. WEB TERMINAL
   User → Dashboard → "Open Terminal" → WebSocket → Backend Proxy
   → SSH Tunnel / Tailscale → VM's ttyd → xterm.js renders

5. CLAWDBOT SETUP
   User → Web Terminal → ClawdBot wizard CLI → Enter API keys
   → Scan WhatsApp QR → Connected!

6. ONGOING
   User → WhatsApp/Telegram → ClawdBot on their VM → AI responds
```

---

## Tech Stack

### Frontend

| Component | Technology | Why |
|-----------|------------|-----|
| Framework | **Next.js 14** (App Router) | SEO for landing, React for dashboard |
| Styling | **Tailwind CSS** | Rapid development, consistent design |
| Components | **shadcn/ui** | Beautiful, accessible, customizable |
| Terminal | **xterm.js** | Industry standard web terminal |
| State | **TanStack Query** | Server state, caching, real-time |
| Auth UI | **Clerk** | Drop-in auth components |

### Backend

| Component | Technology | Why |
|-----------|------------|-----|
| Runtime | **Node.js 20** | Match ClawdBot ecosystem |
| Framework | **Fastify** or **Hono** | Fast, lightweight, WebSocket support |
| Database | **PostgreSQL** | Reliable, Hetzner has managed option |
| ORM | **Drizzle** or **Prisma** | Type-safe, great DX |
| Cache | **Redis** | Sessions, rate limiting, pub/sub |
| Queue | **BullMQ** | Job processing (provisioning, backups) |
| Auth | **Clerk** or **Auth0** | Managed auth, social logins |

### Infrastructure

| Component | Technology | Why |
|-----------|------------|-----|
| Cloud Provider | **Hetzner Cloud** | Best price/performance in EU |
| Container | **Docker** | Consistent ClawdBot deployment |
| Networking | **Tailscale** | Zero-trust, no public ports |
| Terminal | **ttyd** | Lightweight web terminal server |
| Reverse Proxy | **Caddy** | Auto HTTPS, simple config |
| Monitoring | **Uptime Kuma** | Self-hosted, simple |
| Backups | **Restic** → Hetzner Storage Box | Encrypted, deduplicated |

### DevOps

| Component | Technology | Why |
|-----------|------------|-----|
| CI/CD | **GitHub Actions** | Free for public repos |
| IaC | **Pulumi** or **Terraform** | Reproducible infrastructure |
| Secrets | **Doppler** or **1Password** | Managed secrets |
| Logging | **Axiom** or **Loki** | Centralized logs |
| Error Tracking | **Sentry** | Exception monitoring |

---

## Features

### MVP (Phase 1)

- [ ] Landing page with pricing
- [ ] Stripe checkout integration
- [ ] User authentication (Clerk)
- [ ] Basic dashboard (instance status, start/stop)
- [ ] Automated VM provisioning (Hetzner API)
- [ ] Pre-configured ClawdBot in Docker
- [ ] Web terminal (ttyd + proxy)
- [ ] Guided setup wizard in terminal
- [ ] WhatsApp/Telegram connection
- [ ] Email notifications (welcome, instance ready)

### Growth (Phase 2)

- [ ] Multiple instances per account
- [ ] Custom domain support
- [ ] Usage analytics dashboard
- [ ] Scheduled backups with restore UI
- [ ] Instance cloning
- [ ] Team/organization accounts
- [ ] API access for power users
- [ ] Mobile app (React Native)

### Scale (Phase 3)

- [ ] Multi-region support (EU, US, Asia)
- [ ] High-availability option
- [ ] Managed integrations marketplace
- [ ] White-label offering
- [ ] Enterprise SSO (SAML)
- [ ] SLA guarantees

---

## Infrastructure

### Hetzner Cloud Resources

#### Server Types (Per Customer)

| Plan | Server | vCPU | RAM | Disk | Volume | Total Cost |
|------|--------|------|-----|------|--------|------------|
| Starter | cx11 | 1 | 2 GB | 20 GB | 20 GB | ~€4/mo |
| Pro | cx21 | 2 | 4 GB | 40 GB | 50 GB | ~€8/mo |
| Power | cx31 | 2 | 8 GB | 80 GB | 100 GB | ~€15/mo |
| Team | cx41 | 4 | 16 GB | 160 GB | 200 GB | ~€28/mo |

#### Your Infrastructure

| Component | Spec | Cost | Purpose |
|-----------|------|------|---------|
| API Server | cx21 | €5/mo | Backend, dashboard |
| Database | Managed PostgreSQL | €10/mo | Or self-hosted cx11 |
| Redis | cx11 | €3/mo | Sessions, queue |
| Monitoring | cx11 | €3/mo | Uptime Kuma, Grafana |
| Storage Box | BX11 (1TB) | €4/mo | Backups |

**Your infrastructure cost**: ~€25/mo fixed

### Docker Setup on Customer VMs

```yaml
# docker-compose.yml on each customer VM
version: '3.8'

services:
  clawdbot:
    image: ghcr.io/clawdbot/clawdbot:latest
    container_name: clawdbot
    restart: unless-stopped
    volumes:
      - /mnt/data/workspace:/app/workspace
      - /mnt/data/.clawdbot:/root/.clawdbot
    env_file:
      - /mnt/data/.env
    network_mode: host  # For Tailscale access
    
  ttyd:
    image: tsl0922/ttyd:latest
    container_name: ttyd
    restart: unless-stopped
    command: >
      ttyd -W -p 7681 -i 127.0.0.1
      docker exec -it clawdbot /bin/bash
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    network_mode: host
    
  tailscale:
    image: tailscale/tailscale:latest
    container_name: tailscale
    restart: unless-stopped
    hostname: clawdbot-${CUSTOMER_ID}
    environment:
      - TS_AUTHKEY=${TAILSCALE_AUTHKEY}
      - TS_STATE_DIR=/var/lib/tailscale
    volumes:
      - tailscale-state:/var/lib/tailscale
    cap_add:
      - NET_ADMIN
      - SYS_MODULE
    devices:
      - /dev/net/tun:/dev/net/tun

volumes:
  tailscale-state:
```

### Network Security

```
CUSTOMER VM FIREWALL (ufw)
─────────────────────────
Inbound:
  • 22/tcp (SSH) - Your provisioning IP only
  • DENY all other inbound

Outbound:
  • ALLOW all (ClawdBot needs internet)

Internal (via Tailscale):
  • 7681/tcp - ttyd (web terminal)
  • 3000/tcp - ClawdBot status API (if exposed)
```

---

## Security Model

### Zero-Trust Architecture

```
PUBLIC INTERNET              YOUR BACKEND              CUSTOMER VMs
                                                       
    User ──────────────────► Dashboard ◄─────────────► VM (via Tailscale)
           HTTPS (TLS 1.3)              Tailscale      
                                        WireGuard      No public ports
                                                       except SSH
```

### Authentication Flow

```
1. User logs in via Clerk (OAuth, email, etc.)
2. Clerk issues JWT
3. Frontend includes JWT in API requests
4. Backend validates JWT
5. Backend checks user owns requested instance
6. Backend proxies request to VM via Tailscale
```

### Web Terminal Security

```
┌─────────────────────────────────────────────────────────────────┐
│                    TERMINAL PROXY FLOW                          │
│                                                                  │
│  Browser                Backend                    VM            │
│  ───────                ───────                    ──            │
│     │                      │                        │            │
│     │──── WebSocket ──────►│                        │            │
│     │     + JWT auth       │                        │            │
│     │                      │                        │            │
│     │                      │◄── Tailscale conn ────►│            │
│     │                      │    (encrypted)         │            │
│     │                      │                        │            │
│     │◄─── Terminal ───────►│◄────── ttyd ─────────►│            │
│     │     frames           │       localhost        │            │
│     │                      │                        │            │
│  xterm.js               proxy.js                  ttyd          │
└─────────────────────────────────────────────────────────────────┘

Security guarantees:
✅ User authenticated before WebSocket upgrade
✅ User can only access their own VM
✅ VM's ttyd never exposed to internet
✅ All traffic encrypted (TLS + WireGuard)
✅ Session timeout after 30 min idle
✅ Audit log of all terminal sessions
```

### Secrets Management

| Secret | Storage | Access |
|--------|---------|--------|
| Hetzner API Token | Doppler/env | Backend only |
| Stripe Keys | Doppler/env | Backend only |
| Tailscale Auth Keys | Doppler/env | Provisioner only |
| Customer API Keys | Encrypted in DB | Customer's VM only |
| DB Credentials | Doppler/env | Backend only |

### Customer Data Isolation

- Each customer has dedicated VM (no multi-tenancy)
- Data stored on separate Volume
- Volumes encrypted at rest (Hetzner default)
- No access to other customers' data
- We don't store their API keys (they enter in their VM)

---

## Frontend Specification

### Pages

```
/                     Landing page (public)
/pricing              Pricing details (public)
/login                Auth (Clerk)
/signup               Registration (Clerk)
/dashboard            Main dashboard (protected)
/dashboard/instance   Instance details (protected)
/dashboard/terminal   Web terminal (protected)
/dashboard/settings   Account settings (protected)
/dashboard/billing    Billing management (protected)
```

### Landing Page Sections

1. **Hero** - Headline, subheadline, CTA, demo video
2. **Pain Points** - Why DIY setup is hard
3. **Solution** - What we offer
4. **How It Works** - 4-step process
5. **Features** - Grid of capabilities
6. **Pricing** - Tier cards with Stripe checkout
7. **Social Proof** - Testimonials (ClawdBot tweets)
8. **FAQ** - Common questions
9. **CTA** - Final conversion push

### Dashboard Components

```tsx
// Component hierarchy
<DashboardLayout>
  <Sidebar>
    <Logo />
    <Navigation />
    <UserMenu />
  </Sidebar>
  
  <Main>
    <Header>
      <Breadcrumbs />
      <Actions />
    </Header>
    
    <Content>
      {/* Route-specific content */}
    </Content>
  </Main>
</DashboardLayout>

// Instance page
<InstancePage>
  <StatusCard status="running" ip="100.64.0.5" />
  
  <QuickActions>
    <Button>Open Terminal</Button>
    <Button>Restart</Button>
    <Button>Stop</Button>
  </QuickActions>
  
  <ConnectionsCard>
    <Channel name="WhatsApp" status="connected" />
    <Channel name="Telegram" status="disconnected" />
  </ConnectionsCard>
  
  <UsageCard>
    <Metric label="CPU" value="12%" />
    <Metric label="RAM" value="1.2GB / 4GB" />
    <Metric label="Disk" value="8GB / 50GB" />
  </UsageCard>
  
  <ActivityLog />
</InstancePage>

// Terminal page
<TerminalPage>
  <TerminalHeader>
    <ConnectionStatus />
    <FullscreenToggle />
    <ReconnectButton />
  </TerminalHeader>
  
  <XTermTerminal
    websocketUrl={`wss://api.example.com/terminal/${instanceId}`}
    onConnect={handleConnect}
    onDisconnect={handleDisconnect}
  />
  
  <TerminalHelp>
    Quick commands: clawdbot status, clawdbot restart, etc.
  </TerminalHelp>
</TerminalPage>
```

### Design System

```
Colors:
  Primary: #F97316 (ClawdBot orange)
  Secondary: #1E293B (slate)
  Success: #10B981 (green)
  Warning: #F59E0B (amber)
  Error: #EF4444 (red)
  Background: #0F172A (dark) / #FFFFFF (light)

Typography:
  Display: Cal Sans or Clash Display
  Body: Inter or Satoshi
  Mono: JetBrains Mono (terminal)

Components (shadcn/ui):
  - Button (primary, secondary, ghost, destructive)
  - Card (with header, content, footer)
  - Input, Select, Switch
  - Dialog, AlertDialog
  - Tabs, Accordion
  - Table (sortable, filterable)
  - Toast notifications
  - Skeleton loaders
```

---

## Backend Specification

### Project Structure

```
backend/
├── src/
│   ├── index.ts              # Entry point
│   ├── config/
│   │   ├── env.ts            # Environment variables
│   │   └── constants.ts      # App constants
│   ├── routes/
│   │   ├── auth.ts           # Auth routes
│   │   ├── instances.ts      # Instance CRUD
│   │   ├── billing.ts        # Stripe webhooks
│   │   └── terminal.ts       # WebSocket proxy
│   ├── services/
│   │   ├── hetzner.ts        # Hetzner Cloud API
│   │   ├── tailscale.ts      # Tailscale API
│   │   ├── provisioner.ts    # VM provisioning
│   │   ├── stripe.ts         # Billing logic
│   │   └── terminal.ts       # Terminal proxy
│   ├── jobs/
│   │   ├── provision.ts      # Provision VM job
│   │   ├── deprovision.ts    # Cleanup job
│   │   ├── backup.ts         # Backup job
│   │   └── monitor.ts        # Health check job
│   ├── db/
│   │   ├── schema.ts         # Drizzle schema
│   │   ├── migrations/       # SQL migrations
│   │   └── client.ts         # DB connection
│   ├── middleware/
│   │   ├── auth.ts           # JWT validation
│   │   ├── rateLimit.ts      # Rate limiting
│   │   └── logging.ts        # Request logging
│   └── utils/
│       ├── crypto.ts         # Encryption helpers
│       └── errors.ts         # Error handling
├── Dockerfile
├── docker-compose.yml
├── package.json
└── tsconfig.json
```

### Core Services

#### Hetzner Service

```typescript
// src/services/hetzner.ts
import { Client } from 'hcloud-js'; // or use REST API directly

export class HetznerService {
  private client: Client;
  
  constructor(apiToken: string) {
    this.client = new Client({ token: apiToken });
  }
  
  async createInstance(params: CreateInstanceParams): Promise<Instance> {
    // 1. Create volume
    const volume = await this.client.volumes.create({
      name: `clawdbot-data-${params.customerId}`,
      size: params.volumeSize,
      location: params.location,
      format: 'ext4',
      labels: { customer: params.customerId }
    });
    
    // 2. Create server from snapshot
    const server = await this.client.servers.create({
      name: `clawdbot-${params.customerId}`,
      serverType: params.serverType,
      image: GOLDEN_SNAPSHOT_ID,
      location: params.location,
      volumes: [volume.id],
      userData: this.generateCloudInit(params),
      labels: { 
        customer: params.customerId,
        plan: params.plan
      }
    });
    
    return { server, volume };
  }
  
  async resizeInstance(serverId: number, newType: string): Promise<void> {
    await this.client.servers.powerOff(serverId);
    await this.client.servers.changeType(serverId, { serverType: newType });
    await this.client.servers.powerOn(serverId);
  }
  
  async deleteInstance(customerId: string): Promise<void> {
    const servers = await this.client.servers.getAll({
      labelSelector: `customer=${customerId}`
    });
    const volumes = await this.client.volumes.getAll({
      labelSelector: `customer=${customerId}`
    });
    
    for (const server of servers) {
      await this.client.servers.delete(server.id);
    }
    for (const volume of volumes) {
      await this.client.volumes.delete(volume.id);
    }
  }
  
  private generateCloudInit(params: CreateInstanceParams): string {
    return `#cloud-config
users:
  - name: clawdbot
    groups: docker
    sudo: ALL=(ALL) NOPASSWD:ALL
    shell: /bin/bash

write_files:
  - path: /mnt/data/.env
    content: |
      CUSTOMER_ID=${params.customerId}
      TAILSCALE_AUTHKEY=${params.tailscaleKey}
    permissions: '0600'

runcmd:
  - docker-compose -f /opt/clawdbot/docker-compose.yml up -d
`;
  }
}
```

#### Terminal Proxy Service

```typescript
// src/services/terminal.ts
import { WebSocket } from 'ws';
import { Client as SSHClient } from 'ssh2';

export class TerminalProxyService {
  async createSession(
    instanceId: string, 
    userId: string
  ): Promise<WebSocket> {
    // Get instance's Tailscale IP from database
    const instance = await db.instances.findFirst({
      where: { id: instanceId, userId }
    });
    
    if (!instance) throw new Error('Instance not found');
    
    // Connect to VM via Tailscale
    const tailscaleIp = instance.tailscaleIp; // e.g., 100.64.0.5
    
    // Create SSH tunnel to ttyd
    const ssh = new SSHClient();
    
    return new Promise((resolve, reject) => {
      ssh.on('ready', () => {
        ssh.forwardOut(
          '127.0.0.1', 0,
          '127.0.0.1', 7681,
          (err, stream) => {
            if (err) reject(err);
            
            // Create WebSocket to ttyd through tunnel
            const ws = new WebSocket(`ws://127.0.0.1:7681`);
            resolve(ws);
          }
        );
      });
      
      ssh.connect({
        host: tailscaleIp,
        username: 'clawdbot',
        privateKey: PROVISIONING_SSH_KEY
      });
    });
  }
}
```

### Job Queue

```typescript
// src/jobs/provision.ts
import { Queue, Worker } from 'bullmq';

const provisionQueue = new Queue('provision', { connection: redis });

// Producer (called after Stripe payment)
export async function queueProvisioning(data: ProvisionJobData) {
  await provisionQueue.add('create-instance', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 }
  });
}

// Worker
const worker = new Worker('provision', async (job) => {
  const { customerId, plan, userId } = job.data;
  
  // Update status
  await db.instances.update({
    where: { customerId },
    data: { status: 'provisioning' }
  });
  
  // Create Tailscale auth key (ephemeral)
  const tailscaleKey = await tailscale.createAuthKey({
    ephemeral: true,
    preauthorized: true,
    tags: [`tag:customer-${customerId}`]
  });
  
  // Provision on Hetzner
  const { server, volume } = await hetzner.createInstance({
    customerId,
    plan,
    tailscaleKey,
    serverType: PLAN_TO_SERVER[plan],
    volumeSize: PLAN_TO_VOLUME[plan],
    location: 'nbg1'
  });
  
  // Wait for server to be ready
  await waitForServerReady(server.id);
  
  // Get Tailscale IP (appears after cloud-init runs)
  const tailscaleIp = await waitForTailscaleIp(customerId);
  
  // Update database
  await db.instances.update({
    where: { customerId },
    data: {
      status: 'running',
      serverId: server.id,
      volumeId: volume.id,
      serverIp: server.publicNet.ipv4.ip,
      tailscaleIp,
      provisionedAt: new Date()
    }
  });
  
  // Send notification
  await sendEmail(userId, 'instance-ready', { customerId });
  
}, { connection: redis });
```

---

## Database Schema

```sql
-- Users (synced from Clerk)
CREATE TABLE users (
  id UUID PRIMARY KEY,
  clerk_id VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  stripe_customer_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Instances
CREATE TABLE instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  customer_id VARCHAR(50) UNIQUE NOT NULL, -- e.g., "cust_abc123"
  
  -- Plan
  plan VARCHAR(50) NOT NULL, -- starter, pro, power, team
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  -- pending, provisioning, running, stopped, error, deleted
  
  -- Hetzner resources
  server_id INTEGER,
  volume_id INTEGER,
  server_ip INET,
  server_type VARCHAR(50),
  location VARCHAR(50) DEFAULT 'nbg1',
  
  -- Tailscale
  tailscale_ip INET,
  tailscale_hostname VARCHAR(255),
  
  -- Metadata
  provisioned_at TIMESTAMP,
  last_seen_at TIMESTAMP,
  error_message TEXT,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Subscriptions (synced from Stripe)
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  instance_id UUID REFERENCES instances(id) ON DELETE SET NULL,
  
  stripe_subscription_id VARCHAR(255) UNIQUE NOT NULL,
  stripe_price_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL, -- active, canceled, past_due, etc.
  
  current_period_start TIMESTAMP,
  current_period_end TIMESTAMP,
  cancel_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Activity logs
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id UUID REFERENCES instances(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  action VARCHAR(100) NOT NULL, -- terminal_session, power_on, etc.
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_instances_user_id ON instances(user_id);
CREATE INDEX idx_instances_status ON instances(status);
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_activity_logs_instance_id ON activity_logs(instance_id);
```

---

## API Endpoints

### Authentication

All protected endpoints require `Authorization: Bearer <jwt>` header.

### Instances

```
GET    /api/instances              List user's instances
POST   /api/instances              Create new instance (triggers provisioning)
GET    /api/instances/:id          Get instance details
DELETE /api/instances/:id          Delete instance
POST   /api/instances/:id/start    Start instance
POST   /api/instances/:id/stop     Stop instance
POST   /api/instances/:id/restart  Restart instance
POST   /api/instances/:id/resize   Resize instance (change plan)
GET    /api/instances/:id/metrics  Get CPU/RAM/disk metrics
```

### Terminal

```
GET    /api/terminal/:id           WebSocket upgrade for terminal
```

### Billing

```
POST   /api/billing/checkout       Create Stripe checkout session
POST   /api/billing/portal         Create Stripe customer portal session
POST   /api/webhooks/stripe        Stripe webhook handler
```

### Example Responses

```json
// GET /api/instances
{
  "instances": [
    {
      "id": "inst_abc123",
      "plan": "pro",
      "status": "running",
      "serverIp": "65.108.x.x",
      "tailscaleIp": "100.64.0.5",
      "createdAt": "2026-01-26T12:00:00Z",
      "metrics": {
        "cpu": 12,
        "ramUsed": 1200,
        "ramTotal": 4096,
        "diskUsed": 8000,
        "diskTotal": 51200
      }
    }
  ]
}

// POST /api/instances
{
  "plan": "pro"
}
// Response
{
  "instance": {
    "id": "inst_xyz789",
    "status": "provisioning",
    "estimatedReadyAt": "2026-01-26T12:05:00Z"
  }
}
```

---

## Billing Integration

### Stripe Products

```javascript
// Create in Stripe Dashboard or via API
const products = {
  starter: {
    name: 'ClawdBot Starter',
    price: 1900, // $19/mo in cents
    interval: 'month',
    metadata: { serverType: 'cx11', volumeSize: 20 }
  },
  pro: {
    name: 'ClawdBot Pro',
    price: 3900, // $39/mo
    interval: 'month',
    metadata: { serverType: 'cx21', volumeSize: 50 }
  },
  power: {
    name: 'ClawdBot Power',
    price: 6900, // $69/mo
    interval: 'month',
    metadata: { serverType: 'cx31', volumeSize: 100 }
  },
  team: {
    name: 'ClawdBot Team',
    price: 12900, // $129/mo
    interval: 'month',
    metadata: { serverType: 'cx41', volumeSize: 200 }
  }
};
```

### Webhook Handler

```typescript
// src/routes/billing.ts
app.post('/api/webhooks/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const event = stripe.webhooks.constructEvent(req.rawBody, sig, WEBHOOK_SECRET);
  
  switch (event.type) {
    case 'checkout.session.completed':
      // New subscription - queue provisioning
      const session = event.data.object;
      await queueProvisioning({
        userId: session.client_reference_id,
        plan: session.metadata.plan,
        stripeCustomerId: session.customer
      });
      break;
      
    case 'customer.subscription.updated':
      // Plan change - resize instance
      const subscription = event.data.object;
      if (subscription.metadata.resize) {
        await queueResize({
          subscriptionId: subscription.id,
          newPlan: subscription.items.data[0].price.metadata.plan
        });
      }
      break;
      
    case 'customer.subscription.deleted':
      // Cancellation - schedule deletion
      await queueDeletion({
        subscriptionId: event.data.object.id,
        deleteAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days grace
      });
      break;
      
    case 'invoice.payment_failed':
      // Payment failed - notify user, maybe pause instance
      await handlePaymentFailed(event.data.object);
      break;
  }
  
  res.json({ received: true });
});
```

---

## Monitoring & Alerts

### Health Checks

```typescript
// src/jobs/monitor.ts
// Runs every 5 minutes

async function checkInstanceHealth(instance: Instance) {
  try {
    // Ping via Tailscale
    const response = await fetch(`http://${instance.tailscaleIp}:3000/health`, {
      timeout: 10000
    });
    
    if (response.ok) {
      await db.instances.update({
        where: { id: instance.id },
        data: { lastSeenAt: new Date(), status: 'running' }
      });
    }
  } catch (error) {
    // Mark as potentially down
    await db.instances.update({
      where: { id: instance.id },
      data: { status: 'unhealthy' }
    });
    
    // Alert if down for >15 min
    if (instance.lastSeenAt < Date.now() - 15 * 60 * 1000) {
      await sendAlert('instance-down', {
        instanceId: instance.id,
        userId: instance.userId
      });
    }
  }
}
```

### Metrics Collection

```typescript
// Collected via Tailscale SSH
async function collectMetrics(instance: Instance) {
  const ssh = await connectSSH(instance.tailscaleIp);
  
  const metrics = {
    cpu: await ssh.exec('top -bn1 | grep "Cpu(s)" | awk \'{print $2}\''),
    ram: await ssh.exec('free -m | awk \'/Mem:/ {print $3, $2}\''),
    disk: await ssh.exec('df -m /mnt/data | awk \'NR==2 {print $3, $2}\''),
    clawdbot: await ssh.exec('docker ps --filter name=clawdbot --format "{{.Status}}"')
  };
  
  await db.metrics.create({
    data: { instanceId: instance.id, ...metrics, timestamp: new Date() }
  });
}
```

### Alerting

- **Instance down >15min**: Email user + internal Slack
- **Disk >90% full**: Email user warning
- **Payment failed**: Email user + pause instance after 3 days
- **Provisioning failed**: Internal alert, auto-retry

---

## Development Roadmap

### Week 1-2: Foundation

- [ ] Set up monorepo (turborepo)
- [ ] Backend boilerplate (Fastify + Drizzle)
- [ ] Frontend boilerplate (Next.js + Tailwind)
- [ ] Database schema + migrations
- [ ] Clerk auth integration
- [ ] Basic dashboard UI shell

### Week 3-4: Core Infrastructure

- [ ] Hetzner API integration
- [ ] Create golden snapshot (manually)
- [ ] Cloud-init templates
- [ ] Provisioning job queue
- [ ] Tailscale integration
- [ ] Instance CRUD API

### Week 5-6: Terminal & UX

- [ ] ttyd setup in golden image
- [ ] WebSocket terminal proxy
- [ ] xterm.js frontend integration
- [ ] Instance status polling
- [ ] Start/stop/restart actions
- [ ] Basic metrics display

### Week 7-8: Billing & Launch

- [ ] Stripe integration
- [ ] Webhook handlers
- [ ] Landing page
- [ ] Pricing page
- [ ] Email notifications (Resend)
- [ ] Error handling & logging
- [ ] Beta launch!

### Post-Launch

- [ ] Monitoring dashboard
- [ ] Backup system
- [ ] Plan upgrades/downgrades
- [ ] Usage analytics
- [ ] Documentation site

---

## Cost Analysis

### Your Fixed Costs

| Item | Monthly |
|------|---------|
| API server (cx21) | €5 |
| Database (managed) | €10 |
| Redis (cx11) | €3 |
| Storage Box (1TB) | €4 |
| Tailscale (free tier) | €0 |
| Domain + email | €5 |
| **Total** | **~€27/mo** |

### Per-Customer Costs

| Plan | Hetzner Cost | Your Price | Gross Margin |
|------|--------------|------------|--------------|
| Starter | ~€4 | $19 | ~$15 (79%) |
| Pro | ~€8 | $39 | ~$31 (79%) |
| Power | ~€15 | $69 | ~$54 (78%) |
| Team | ~€28 | $129 | ~$101 (78%) |

### Break-Even Analysis

Fixed costs: ~$30/mo

| Customers | Revenue | Costs | Profit |
|-----------|---------|-------|--------|
| 5 | $195 | $70 | $125 |
| 10 | $390 | $110 | $280 |
| 25 | $975 | $230 | $745 |
| 50 | $1,950 | $430 | $1,520 |
| 100 | $3,900 | $830 | $3,070 |

*Assuming average $39/mo customer, ~$8 Hetzner cost each*

**Break-even: ~2 customers** 🎉

---

## Getting Started

### Prerequisites

```bash
# Required tools
node >= 20.0.0
pnpm >= 8.0.0
docker >= 24.0.0
```

### Environment Variables

```bash
# .env.local
DATABASE_URL=postgres://...
REDIS_URL=redis://...

CLERK_SECRET_KEY=sk_...
CLERK_PUBLISHABLE_KEY=pk_...

STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...

HETZNER_API_TOKEN=...
TAILSCALE_API_KEY=...
TAILSCALE_TAILNET=...

RESEND_API_KEY=re_...
```

### Local Development

```bash
# Clone repo
git clone https://github.com/yourname/clawdbot-hosting
cd clawdbot-hosting

# Install dependencies
pnpm install

# Start services
docker-compose up -d  # Postgres, Redis

# Run migrations
pnpm db:migrate

# Start dev servers
pnpm dev  # Runs frontend + backend concurrently
```

### Deploy

```bash
# Backend: Deploy to Hetzner via Docker
docker build -t clawdbot-api .
docker push ghcr.io/yourname/clawdbot-api

# Frontend: Deploy to Vercel
vercel --prod
```

---

## License

Proprietary - All rights reserved.

---

## Contact

- **Email**: support@clawdbothosting.com
- **Discord**: [Join our community](#)
- **Twitter**: [@clawdbothosting](#)
