# RunClaw Landing Page — The Ultimate Guide

## Executive Summary

**Theme:** Shikigami / Japanese Minimal Aesthetics
**Inspiration:** exe.dev (ultra-minimal), fly.io (clear value prop)
**Goal:** Convert visitors to "Summon" their AI agent

---

## Part 1: Research Findings by Category

### 🎨 Category 1: Visual Design & Aesthetics

| Principle | Source | Importance | Difficulty |
|-----------|--------|------------|------------|
| Aesthetic-Usability Effect | Laws of UX | ⭐⭐⭐⭐⭐ | Medium |
| Use fewer borders, more whitespace | Refactoring UI | ⭐⭐⭐⭐⭐ | Easy |
| Limit color palette (2-3 colors max) | Refactoring UI | ⭐⭐⭐⭐ | Easy |
| Typography hierarchy > size alone | Refactoring UI | ⭐⭐⭐⭐ | Medium |
| Consistent spacing system | Refactoring UI | ⭐⭐⭐⭐ | Easy |

**Japanese Design Principles (Shikigami Theme):**

1. **Ma (間) — Negative Space**
   - Space is not empty, it's breathing room
   - Let elements float, don't crowd
   - exe.dev embodies this perfectly: just text, massive whitespace

2. **Kanso (簡素) — Simplicity**
   - Eliminate the non-essential
   - Every element must earn its place
   - If in doubt, remove it

3. **Seijaku (静寂) — Tranquility**
   - Calm, not chaotic
   - Muted colors, soft contrasts
   - No aggressive animations

4. **Shizen (自然) — Naturalness**
   - Asymmetry over forced symmetry
   - Organic flow, not grid-locked

5. **Yūgen (幽玄) — Subtle Profundity**
   - Mystery, depth
   - Don't reveal everything at once
   - The Shikigami theme: a spirit that serves

**Color Palette Suggestion:**
```
Primary:    #0A0A0A (near-black)
Secondary:  #FAFAFA (off-white)
Accent:     #E63946 (torii red) or #4A90D9 (calm blue)
Muted:      #6B7280 (gray for secondary text)
```

---

### 📝 Category 2: Copy & Messaging

| Principle | Source | Importance | Difficulty |
|-----------|--------|------------|------------|
| Value proposition in < 8 seconds | Smashing Magazine | ⭐⭐⭐⭐⭐ | Hard |
| Benefits before features | Smashing Magazine | ⭐⭐⭐⭐⭐ | Medium |
| Address objections directly | Smashing Magazine | ⭐⭐⭐⭐ | Medium |
| One clear CTA | Smashing Magazine | ⭐⭐⭐⭐⭐ | Easy |
| Avoid meaningless superlatives | Smashing Magazine | ⭐⭐⭐⭐ | Easy |

**Copy Framework:**

1. **Headline (Value Proposition)**
   - What you do + how you do it
   - Must pass the "opposite test" (would the opposite be absurd?)
   
   ❌ Bad: "Best AI platform for everyone"
   ✅ Good: "Your personal AI. Your own machine."
   
   **Shikigami angle:**
   - "Summon your Shikigami" (mystical, personal)
   - "An AI spirit that serves only you"

2. **Subheadline (Clarify)**
   - Expand on the how
   - "We give you a dedicated AI agent on secure infrastructure. No sharing. No complexity."

3. **Benefits (How it helps them)**
   - "Always available" (24/7 uptime)
   - "Truly private" (your own machine)
   - "Easy to command" (AI handles setup)

4. **Features (How you deliver)**
   - "Runs on isolated infrastructure"
   - "Powered by OpenClaw"
   - "Setup via conversation"

5. **Social Proof**
   - Testimonials, logos, numbers
   - "4 people joined the waitlist today"

6. **CTA**
   - Primary: "Summon" or "Begin"
   - Secondary: "Learn more" (lower commitment)

---

### 🧠 Category 3: User Psychology & UX

| Principle | Source | Importance | Difficulty |
|-----------|--------|------------|------------|
| Hick's Law (fewer choices = faster decisions) | Laws of UX | ⭐⭐⭐⭐⭐ | Easy |
| Miller's Law (7±2 items in memory) | Laws of UX | ⭐⭐⭐⭐ | Easy |
| F-pattern reading (first lines matter most) | NN Group | ⭐⭐⭐⭐⭐ | Medium |
| Von Restorff Effect (make CTA stand out) | Laws of UX | ⭐⭐⭐⭐⭐ | Easy |
| Peak-End Rule (memorable ending) | Laws of UX | ⭐⭐⭐⭐ | Medium |
| Doherty Threshold (<400ms response) | Laws of UX | ⭐⭐⭐⭐ | Medium |
| Fitts's Law (big, close targets) | Laws of UX | ⭐⭐⭐⭐ | Easy |

**Information Hierarchy (User Questions in Order):**

1. What is this? → Headline
2. How does it help me? → Benefits
3. How does it work? → Features
4. Why should I trust you? → Social proof
5. What do I do next? → CTA

**F-Pattern Countermeasures:**
- Use headings to break up text (layer-cake pattern)
- Front-load important words in each line
- Use bullets for scannable content
- Bold key phrases

---

### 🔍 Category 4: SEO & Discoverability

| Principle | Importance | Implementation |
|-----------|------------|----------------|
| Title tag (50-60 chars) | ⭐⭐⭐⭐⭐ | "RunClaw — Your Personal AI Agent on Dedicated Infrastructure" |
| Meta description (150-160 chars) | ⭐⭐⭐⭐⭐ | "Summon your own AI assistant. Secure, private, and easy to set up. No shared resources. No complexity." |
| H1 matches intent | ⭐⭐⭐⭐⭐ | One H1, matches primary keyword |
| Semantic HTML | ⭐⭐⭐⭐ | header, main, section, article |
| Core Web Vitals (LCP, FID, CLS) | ⭐⭐⭐⭐⭐ | <2.5s LCP, <100ms FID, <0.1 CLS |
| Mobile-first | ⭐⭐⭐⭐⭐ | Responsive, touch-friendly |
| Open Graph / Twitter Cards | ⭐⭐⭐⭐ | Preview image 1200x630 |
| JSON-LD structured data | ⭐⭐⭐⭐ | Organization, Product schema |

**Target Keywords:**
- Primary: "personal AI agent", "AI assistant platform"
- Secondary: "OpenClaw hosting", "managed AI infrastructure"
- Long-tail: "how to set up personal AI assistant", "private AI agent hosting"

---

### ⚡ Category 5: Performance & Technical

| Metric | Target | How |
|--------|--------|-----|
| LCP (Largest Contentful Paint) | <2.5s | Optimize hero image, preload fonts |
| FID (First Input Delay) | <100ms | Minimize JS, defer non-critical |
| CLS (Cumulative Layout Shift) | <0.1 | Set image dimensions, reserve space |
| Total page weight | <500KB | Compress images, tree-shake JS |
| Time to Interactive | <3s | Critical CSS inline, async JS |

**Technical Stack (Recommended):**
- Next.js App Router (you already use it)
- Tailwind CSS (consistent spacing)
- Vercel hosting (edge, fast)
- next/image (automatic optimization)
- next/font (optimized font loading)

---

### 🏆 Category 6: Conversion Optimization

| Tactic | Source | Impact |
|--------|--------|--------|
| Single primary CTA | Smashing Magazine | High |
| CTA above the fold | Universal | High |
| Repeat CTA at end | Universal | Medium |
| Social proof near CTA | Universal | High |
| Remove navigation (optional) | Landing page best practice | Medium |
| Exit-intent popup (secondary CTA) | Smashing Magazine | Medium |
| Urgency/scarcity (if genuine) | Universal | Medium |
| Risk reversal (free trial, guarantee) | Universal | High |

**CTA Optimization:**
- Button text: Action verb + benefit
- ❌ "Submit" / "Sign Up"
- ✅ "Summon Your Agent" / "Begin Setup"
- Color: High contrast, not used elsewhere
- Size: Large enough to tap on mobile (44x44px minimum)

---

## Part 2: Competitive Analysis

### exe.dev — Ultra Minimalism
```
What they do right:
- One sentence explains everything
- Zero visual noise
- Developer credibility (SSH command)
- Mysterious, intriguing

What to learn:
- Confidence in simplicity
- Let the product speak
- Target audience clarity
```

### fly.io — Developer Platform
```
What they do right:
- Clear value prop: "Build fast. Run any code fearlessly."
- Benefits-first structure
- Technical credibility (sandboxes, VMs)
- Multiple CTAs for different intents

What to learn:
- Section-based storytelling
- Feature cards with depth
- Enterprise-ready messaging
```

### Linear — Modern SaaS
```
What they do right:
- Animated hero that shows product
- "Purpose-built" positioning
- Dark mode aesthetic
- Speed as differentiator

What to learn:
- Show the product working
- Animation that serves a purpose
- Confidence in design choices
```

### Vercel — Developer Experience
```
What they do right:
- Framework-agnostic messaging
- Speed + security as pillars
- Clean, modern aesthetic
- Clear product categories

What to learn:
- Don't alienate with tech choices
- Performance as feature
- Organized feature presentation
```

### Resend — Developer Tools
```
What they do right:
- Developer-first messaging
- Code snippets front and center
- Testimonial from credible source (Vercel CEO)
- Clear feature breakdown

What to learn:
- Show code if your audience codes
- Leverage social proof strategically
- Clean documentation aesthetic
```

---

## Part 3: The Final Guide — Building RunClaw's Landing Page

### Structure (Top to Bottom)

```
┌─────────────────────────────────────────────────────┐
│                      HERO                           │
│  Logo (small)                           [Summon] ← │
│                                                     │
│        Your personal AI.                           │
│        Your own machine.                           │
│                                                     │
│  [Animated Shikigami spirit illustration]          │
│                                                     │
│  "Summon a dedicated AI agent that runs on         │
│   secure, isolated infrastructure. Setup takes     │
│   one conversation."                               │
│                                                     │
│              [Summon Your Agent]                   │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   SOCIAL PROOF                      │
│                                                     │
│  "X people summoned their agent this week"         │
│  or                                                │
│  Logos of early adopters                           │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   BENEFITS                          │
│                                                     │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐  │
│  │   Truly     │ │   Always    │ │   Easy to   │  │
│  │   Private   │ │  Available  │ │   Command   │  │
│  │             │ │             │ │             │  │
│  │ Your agent  │ │ 24/7 uptime │ │ AI handles  │  │
│  │ runs alone  │ │ dedicated   │ │ the setup   │  │
│  └─────────────┘ └─────────────┘ └─────────────┘  │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   HOW IT WORKS                      │
│                                                     │
│  1. Click "Summon"                                 │
│  2. Answer a few questions                         │
│  3. Your agent is ready                            │
│                                                     │
│  [Visual: Chat interface showing setup flow]       │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   FEATURES                          │
│                                                     │
│  Powered by OpenClaw                               │
│  - Isolated infrastructure                         │
│  - End-to-end encryption                           │
│  - Multi-model support                             │
│  - Telegram, Discord, more                         │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   PRICING                           │
│                                                     │
│  Simple, transparent pricing                       │
│  [Cards: Starter / Pro / Enterprise]               │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   FAQ                               │
│                                                     │
│  (Address objections)                              │
│  - "Is my data private?"                           │
│  - "How does billing work?"                        │
│  - "Can I use my own models?"                      │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   FINAL CTA                         │
│                                                     │
│  Ready to summon your agent?                       │
│                                                     │
│              [Begin Now]                           │
│                                                     │
├─────────────────────────────────────────────────────┤
│                   FOOTER                            │
│                                                     │
│  Links: Docs | Blog | Discord | GitHub             │
│  Legal: Privacy | Terms                            │
│                                                     │
└─────────────────────────────────────────────────────┘
```

---

### Design Specifications

**Typography:**
```css
/* Font Stack */
--font-display: "Noto Sans JP", "Inter", sans-serif;
--font-body: "Inter", sans-serif;
--font-mono: "JetBrains Mono", monospace;

/* Scale */
--text-hero: 4rem / 1.1;      /* 64px */
--text-h1: 3rem / 1.2;        /* 48px */
--text-h2: 2rem / 1.3;        /* 32px */
--text-body: 1.125rem / 1.6;  /* 18px */
--text-small: 0.875rem / 1.5; /* 14px */
```

**Spacing (8px base):**
```css
--space-1: 0.5rem;   /* 8px */
--space-2: 1rem;     /* 16px */
--space-3: 1.5rem;   /* 24px */
--space-4: 2rem;     /* 32px */
--space-6: 3rem;     /* 48px */
--space-8: 4rem;     /* 64px */
--space-12: 6rem;    /* 96px */
--space-16: 8rem;    /* 128px */
```

**Colors (Shikigami theme):**
```css
/* Dark mode default */
--bg-primary: #0A0A0A;
--bg-secondary: #141414;
--bg-elevated: #1A1A1A;

--text-primary: #FAFAFA;
--text-secondary: #A1A1A1;
--text-muted: #6B7280;

--accent: #E63946;           /* Torii red */
--accent-hover: #FF4D5A;

--border: #2A2A2A;
```

**Animations (subtle, purposeful):**
```css
/* Entrance */
@keyframes fade-up {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Shikigami float */
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

/* Use sparingly */
animation: fade-up 0.6s ease-out;
animation: float 4s ease-in-out infinite;
```

---

### Copy Specifications

**Hero:**
```
Headline: "Your personal AI. Your own machine."

Subheadline: "Summon a dedicated AI agent that runs on secure, 
isolated infrastructure. Setup takes one conversation."

CTA: "Summon Your Agent"
```

**Benefits:**
```
1. Truly Private
   "Your agent runs on dedicated infrastructure. 
    No shared resources. No data mixing."

2. Always Available
   "24/7 uptime with automatic monitoring.
    Your agent never sleeps."

3. Easy to Command
   "Our AI handles the technical setup.
    Just answer a few questions and you're ready."
```

**How It Works:**
```
1. Click "Summon"
   "Start your setup with one click."

2. Answer a few questions
   "Our AI asks what you need. No forms, just conversation."

3. Your agent is ready
   "In minutes, not days. Connect via Telegram, Discord, or web."
```

**Objection Handling (FAQ):**
```
Q: Is my data private?
A: Your agent runs on isolated infrastructure. Your data never 
   touches other users' systems. End-to-end encryption included.

Q: How does billing work?
A: Simple monthly plans. No hidden fees, no surprises. 
   Cancel anytime.

Q: Can I use my own models?
A: Yes. We support OpenAI, Anthropic, and local models. 
   Bring your own API keys or use ours.

Q: What if I need help?
A: Every plan includes support. Pro and Enterprise get 
   priority response times.
```

---

### SEO Specifications

**Title Tag:**
```html
<title>RunClaw — Your Personal AI Agent on Dedicated Infrastructure</title>
```

**Meta Description:**
```html
<meta name="description" content="Summon your own AI assistant. 
Secure, private, and easy to set up. No shared resources. 
Powered by OpenClaw. Start in minutes.">
```

**Open Graph:**
```html
<meta property="og:title" content="RunClaw — Your Personal AI Agent">
<meta property="og:description" content="Summon a dedicated AI agent 
that runs on secure, isolated infrastructure.">
<meta property="og:image" content="https://runclaw.ai/og-image.png">
<meta property="og:type" content="website">
```

**JSON-LD:**
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "RunClaw",
  "description": "Managed hosting for personal AI agents",
  "applicationCategory": "AI Platform",
  "operatingSystem": "Web",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  }
}
```

---

### Technical Checklist

**Performance:**
- [ ] LCP < 2.5s (preload hero image)
- [ ] FID < 100ms (minimal JS)
- [ ] CLS < 0.1 (set image dimensions)
- [ ] Total weight < 500KB
- [ ] Critical CSS inlined

**Accessibility:**
- [ ] Color contrast 4.5:1 minimum
- [ ] Keyboard navigable
- [ ] Alt text for images
- [ ] ARIA labels for interactive elements
- [ ] Reduced motion respect

**Mobile:**
- [ ] Touch targets 44x44px minimum
- [ ] Readable without zoom
- [ ] No horizontal scroll
- [ ] Fast on 3G

**Tracking:**
- [ ] Google Analytics 4
- [ ] Conversion events (CTA clicks)
- [ ] Scroll depth tracking
- [ ] Heatmaps (Hotjar/Clarity)

---

### Conversion Optimization Checklist

- [ ] One primary CTA color (accent, used nowhere else)
- [ ] CTA visible without scrolling
- [ ] CTA repeated at end of page
- [ ] Social proof near CTAs
- [ ] Risk reversal mentioned (free tier, cancel anytime)
- [ ] Loading states for all buttons
- [ ] Error states are friendly
- [ ] Success states are celebratory

---

## Part 4: Shikigami Design Concept

### The Metaphor

A **Shikigami (式神)** is a spirit summoned to serve a master in Japanese folklore. It's:
- Personal (bound to one master)
- Powerful (can do complex tasks)
- Obedient (follows commands)
- Invisible to others (private)

This maps perfectly to RunClaw's value proposition:
- Your agent, nobody else's
- AI that can handle real work
- Does what you tell it
- Your data stays private

### Visual Treatment

**Hero Illustration Options:**

1. **Abstract Shikigami**
   - Geometric spirit form (triangles, flowing lines)
   - Subtle animation (floating, pulsing)
   - Paper texture overlay
   - Ink wash gradients

2. **Minimal Symbol**
   - Japanese seal/stamp (印鑑) aesthetic
   - Single brush stroke forming an agent shape
   - Red accent on dark background

3. **Paper Talisman (御札)**
   - Stylized ofuda with modern typography
   - "Summon" as the invocation
   - Floating animation

**Recommended Approach:**
Keep it abstract and minimal. Don't go full anime/illustration — that risks looking cheap. Instead:
- Subtle ink wash textures
- Geometric forms suggesting a spirit
- Animation that feels like breathing, not bouncing

---

## Part 5: Action Items

### Phase 1: Foundation (Week 1)
1. [ ] Finalize color palette and typography
2. [ ] Create design system in Figma
3. [ ] Write all copy (hero, benefits, FAQ)
4. [ ] Commission/create Shikigami illustration

### Phase 2: Build (Week 2)
1. [ ] Set up Next.js page structure
2. [ ] Implement design system with Tailwind
3. [ ] Build hero section with animation
4. [ ] Build all sections

### Phase 3: Optimize (Week 3)
1. [ ] Performance audit (Lighthouse)
2. [ ] SEO implementation
3. [ ] Add tracking
4. [ ] Mobile testing

### Phase 4: Launch (Week 4)
1. [ ] A/B test headline variants
2. [ ] Gather feedback
3. [ ] Iterate on conversion points
4. [ ] Monitor analytics

---

## Appendix: Resources

**Design Inspiration:**
- exe.dev — Ultra minimalism
- fly.io — Developer platform
- linear.app — Modern SaaS
- vercel.com — Clean tech
- resend.com — Developer tools

**Learning:**
- Refactoring UI book
- Laws of UX (lawsofux.com)
- NN Group articles

**Tools:**
- Figma — Design
- Tailwind CSS — Styling
- Framer Motion — Animation
- Vercel — Hosting
- Hotjar — Heatmaps

---

*Guide compiled: February 2026*
*For: RunClaw.ai*
