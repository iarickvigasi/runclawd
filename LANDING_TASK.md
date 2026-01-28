# TASK: Rebuild the Landing Page (apps/web/src/app/page.tsx)

## Context

RunClawd is a managed Moltbot (formerly Clawdbot) hosting platform. Users rent a dedicated Hetzner VM with pre-configured, security-hardened Moltbot AI assistant. The current landing page is a bare skeleton — generic header, three numbered feature circles, and a pricing grid. It needs to be transformed into a high-converting, professional SaaS landing page.

**Tech stack:** Next.js 15 (App Router), React 19, Tailwind CSS, shadcn/ui, Lucide icons. The plans config is imported from `@clawdbot/config` (Starter $29, Pro $79, Enterprise $199).

**Target audience:** Developers and tech-savvy users who want Moltbot but don't want to deal with server setup, security hardening, or maintenance. They've heard about the "security nightmare" discourse and want a safe, managed solution.

## The Product's Unfair Advantages

1. **Security-first** — The #1 fear in the Moltbot ecosystem is security (exposed gateways, RCE risks, no sandboxing). We solve this completely.
2. **Timing** — Moltbot just went viral (68K+ GitHub stars). People are actively searching for hosting.
3. **Specificity** — Not generic hosting. Moltbot-specific, pre-configured, hardened.
4. **Zero-setup** — Running in minutes, no terminal needed.

## Landing Page Structure

Rebuild `apps/web/src/app/page.tsx` following this exact section order. Create separate components for each section in `apps/web/src/components/landing/`. Use shadcn/ui components where possible, Lucide icons, and Tailwind CSS.

### Design Direction

- **Dark mode by default** (terminal/dev aesthetic, like Railway.app or Fly.io)
- Clean, minimal, lots of whitespace
- Monospace font accents for terminal/code elements
- Subtle gradient or glow effects on hero
- Smooth scroll between sections
- Fully responsive (mobile-first)

### Section-by-Section Spec

#### 1. NAVBAR (`LandingNav`)
- Logo: "RunClawd" (or use a lobster/claw icon + text)
- Links: Features, Pricing, Docs (can be anchor links to sections)
- Right side: "Sign In" ghost button + "Launch Server" primary CTA button
- Sticky on scroll with subtle blur backdrop
- Mobile: hamburger menu

#### 2. HERO (`LandingHero`)
- **Headline:** "Your Moltbot. Hardened. Running in 5 minutes."
  - Use large bold text, possibly with a gradient or highlight on "Hardened"
- **Subheadline:** "We deploy a private, Docker-sandboxed Moltbot server with enterprise security. Connect your Telegram, WhatsApp, or Discord — and start chatting with your AI assistant. No terminal needed."
- **Primary CTA:** "Launch My Server →" (links to /sign-up)
- **Secondary CTA:** "View Pricing ↓" (scrolls to pricing section)
- **Hero visual:** Either:
  - A terminal-style animation showing a Moltbot setup completing in seconds, OR
  - A stylized illustration/screenshot of a chat interface with Moltbot, OR
  - A subtle code/terminal background with floating UI elements
- **Badge/pill above headline:** "🦞 Based on Moltbot — 68,000+ GitHub Stars" (links to GitHub)

#### 3. SOCIAL PROOF BAR (`SocialProof`)
- Row of trust signals, subtle gray/muted style:
  - "68,000+ GitHub Stars"
  - "MIT Licensed"
  - "Docker Sandboxed"
  - "Enterprise Security"
- If you can, add a GitHub stars badge (can be a static number for now)
- Later we'll add: "X servers deployed", customer logos, tweet embeds

#### 4. PROBLEM SECTION (`ProblemSection`)
- Header: "Everyone's excited about Moltbot. Setting it up securely? That's where it gets real."
- 3 pain cards in a grid:
  1. **Setup Complexity** — Icon: Terminal/CommandLine
     "Installing Moltbot requires Node.js, pnpm, Docker, systemd services, and hours of terminal work. One wrong step and you start over."
  2. **Security Risks** — Icon: ShieldAlert
     "Most users expose their gateway to the internet without authentication. Hundreds of public instances have already been found. The community calls it 'a security nightmare.'"
  3. **Maintenance Burden** — Icon: RefreshCw/Wrench
     "Updates break things. Configs drift. Logs fill up disks. You didn't sign up to be a sysadmin — you wanted a personal AI assistant."
- Cards should feel like pain — maybe use a subtle red/orange accent or warning style

#### 5. SOLUTION / FEATURES (`FeaturesSection`)
- Header: "We handle the hard parts. You just chat."
- 4 feature blocks in a 2x2 grid (or alternating left-right with illustrations):

  1. 🔒 **Secure by Default**
     - Headline: "Hardened like the community demanded."
     - Copy: "Every server ships Docker-sandboxed, with fail2ban, UFW firewall, SSH key-only access, and zero public ports. Your Moltbot can't escape its container. Your gateway is never exposed."
     - Objection handled: "Is it secure?"

  2. ⚡ **Live in 5 Minutes**
     - Headline: "Sign up. Pick a plan. Start chatting."
     - Copy: "No terminal. No Docker compose files. No SSH keys to generate. We provision a dedicated Hetzner VM, install Moltbot, configure security, and connect your channels — all automatically."
     - Objection handled: "I can set this up myself"

  3. 🔄 **Auto-Updates, Zero Downtime**
     - Headline: "Always on the latest version. Without the breakage."
     - Copy: "New Moltbot releases are tested and deployed to your instance automatically. If anything goes wrong, we roll back. You never touch a terminal."
     - Objection handled: "What if updates break things?"

  4. 🔐 **Your Data. Your Server. Your Keys.**
     - Headline: "We never see your conversations."
     - Copy: "Your API keys live on YOUR dedicated VM. Your conversations never leave your server. We handle infrastructure — not your data. Bring your own Anthropic/OpenAI key."
     - Objection handled: "What about privacy?"

#### 6. HOW IT WORKS (`HowItWorks`)
- Header: "Three steps to your personal AI"
- Horizontal 3-step flow (vertical on mobile) with connecting lines/arrows:
  1. **Choose Your Plan** — Pick the resources you need (2-8 vCPUs, 4-16GB RAM)
  2. **Connect Your Channels** — Link Telegram, WhatsApp, Discord, Slack, or any supported platform
  3. **Start Chatting** — Your secured Moltbot instance is live. Chat, automate, build.
- Each step has an icon and brief description
- Below the steps: small text "Average deployment time: under 5 minutes"

#### 7. PRICING TABLE (`PricingSection`)
- Header: "Simple, transparent pricing"
- Subheader: "Every plan includes Docker security, auto-updates, daily backups, and web terminal access."
- Import plans from `@clawdbot/config` (same as current)
- 3-card grid, Pro card highlighted with "Most Popular" badge and primary border/shadow
- Each card: Plan name, price/mo, description, feature list with checkmarks, CTA button
- CTA buttons: "Get Started" for Starter/Enterprise, "Launch My Server" (primary) for Pro
- Below pricing: "All plans include: Docker sandbox · Fail2ban · UFW Firewall · SSH key auth · Daily backups · Auto-updates · Web terminal"
- Optional: Annual billing toggle with 2-month discount

#### 8. FAQ (`FAQSection`)
- Header: "Frequently asked questions"
- Accordion-style (use shadcn/ui Accordion):
  1. **"How is this different from just renting a VPS?"**
     → "A VPS is a blank server. RunClawd is a fully managed Moltbot hosting — we handle installation, security hardening (Docker sandbox, firewall, fail2ban, SSH keys), automatic updates, backups, and monitoring. You get a running Moltbot in 5 minutes with enterprise security, not an empty Ubuntu box."

  2. **"Is my data private?"**
     → "Completely. Your Moltbot instance runs on a dedicated VM that only you can access. Your API keys, conversations, and memory files never leave your server. We manage the infrastructure — not your data. We can't read your conversations even if we wanted to."

  3. **"Can I bring my own API key?"**
     → "Yes. You bring your own Anthropic, OpenAI, or other provider API key. We handle server infrastructure only. Your API costs are between you and your provider."

  4. **"What security measures are in place?"**
     → "Every instance runs Moltbot inside a Docker container (sandbox isolation), with UFW firewall (only necessary ports open), fail2ban (brute force protection), SSH key-only authentication (no passwords), and zero public gateway ports. All terminal access is proxied through our encrypted Tailscale network."

  5. **"What happens if Moltbot releases an update?"**
     → "We test new releases and deploy them to your instance automatically with zero downtime. If anything breaks, we roll back automatically. You always run the latest stable version."

  6. **"Can I access the server terminal?"**
     → "Yes. Every plan includes a web-based terminal accessible from your dashboard. You have full control of your VM if you want it, but you don't need to touch it."

  7. **"What if I want to cancel?"**
     → "Cancel anytime from your dashboard. We keep your data for 7 days after cancellation in case you change your mind, then securely wipe everything."

#### 9. FINAL CTA (`FinalCTA`)
- Full-width section with gradient/dark background
- Header: "Stop configuring. Start chatting."
- Subheader: "Your personal AI assistant is 5 minutes away."
- Big CTA button: "Launch My Server →"
- Small text below: "No credit card required for trial" (if applicable, otherwise "Cancel anytime")

#### 10. FOOTER (`LandingFooter`)
- Logo + tagline: "Managed Moltbot hosting. Secure by default."
- Column links:
  - Product: Features, Pricing, Dashboard
  - Resources: Docs, Status, GitHub
  - Legal: Terms, Privacy, Contact
- Copyright line
- Social links if any

## File Structure to Create

```
apps/web/src/components/landing/
├── landing-nav.tsx
├── landing-hero.tsx
├── social-proof.tsx
├── problem-section.tsx
├── features-section.tsx
├── how-it-works.tsx
├── pricing-section.tsx
├── faq-section.tsx
├── final-cta.tsx
└── landing-footer.tsx
```

Update `apps/web/src/app/page.tsx` to import and compose all sections.

## Copywriting Rules

- Lead with benefits, follow with features
- Be specific: "5 minutes" not "fast", "Docker-sandboxed" not "secure environment"
- Write at 8th grade reading level in the hero and problem sections
- Technical details are OK in features and FAQ (audience is devs)
- Every section answers the visitor's "so what?"
- One primary CTA action throughout: sign up / launch server
- No corporate speak, no "leverage", no "supercharge", no "empower"

## Design Rules

- Use shadcn/ui components: Button, Card, Accordion, Badge
- Lucide icons for all iconography
- Tailwind CSS — use the existing theme/config
- Dark mode as default (check if already configured, if not set up dark theme)
- Responsive: mobile-first, test at 375px, 768px, 1280px
- Smooth scroll for anchor links
- Subtle animations on scroll (intersection observer, fade-in) — keep them minimal
- Consistent spacing: use Tailwind's spacing scale, sections should have py-24 or py-32

## What NOT to Do

- Don't add new npm dependencies unless absolutely necessary
- Don't modify the dashboard, auth, or API code
- Don't change the plans config or pricing
- Don't add a CMS or blog
- Don't overcomplicate animations — subtle fade-ins are enough
- Don't use stock photos or placeholder images — use icons, gradients, and code/terminal aesthetics instead
- Don't break existing routing (dashboard, auth pages must still work)

## Quality Checklist

Before finishing:
- [ ] All 10 sections render correctly
- [ ] Page is fully responsive (mobile, tablet, desktop)
- [ ] Dark mode looks good
- [ ] All CTA buttons link to /sign-up
- [ ] Pricing section imports from @clawdbot/config correctly
- [ ] Smooth scroll works for anchor links
- [ ] No console errors
- [ ] Page loads fast (no heavy assets)
- [ ] Accessibility: proper heading hierarchy (h1 → h2 → h3), alt texts, keyboard nav
