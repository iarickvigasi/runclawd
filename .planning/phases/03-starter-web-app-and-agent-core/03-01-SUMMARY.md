---
phase: 03-starter-web-app-and-agent-core
plan: 01
subsystem: ui
tags: [next.js, react, zustand, next-themes, css-variables, standalone]

# Dependency graph
requires:
  - phase: 02-naming-ceremony-and-vps-assignment
    provides: "VPS deployment target for standalone Shrine webapp"
provides:
  - "Shrine Next.js standalone project scaffold at shrine/"
  - "ChatGPT-style app shell with collapsible sidebar, header, and theme toggle"
  - "Zustand store for chat messages, conversations, streaming state, and UI state"
  - "CSS custom property system for light/dark themes (Phase 8 agent modification)"
  - "Settings page shell with theme preference and about section"
affects: [03-02, 03-03, 03-04, 08]

# Tech tracking
tech-stack:
  added: [next.js@15, react@19, react-dom@19, react-markdown@10, remark-gfm@4, rehype-highlight@7, next-themes@0.4, zustand@5, clsx@2]
  patterns: [standalone-output, css-custom-properties, zustand-selectors, next-themes-data-attribute]

key-files:
  created:
    - shrine/package.json
    - shrine/tsconfig.json
    - shrine/next.config.ts
    - shrine/src/app/layout.tsx
    - shrine/src/app/page.tsx
    - shrine/src/app/globals.css
    - shrine/src/app/settings/page.tsx
    - shrine/src/components/layout/app-shell.tsx
    - shrine/src/components/layout/header.tsx
    - shrine/src/components/layout/theme-toggle.tsx
    - shrine/src/components/sidebar/sidebar.tsx
    - shrine/src/components/sidebar/conversation-item.tsx
    - shrine/src/components/sidebar/new-chat-button.tsx
    - shrine/src/components/settings/settings-panel.tsx
    - shrine/src/lib/store.ts
  modified:
    - package.json

key-decisions:
  - "Shrine is sovereign: zero @shikigami/* workspace imports, fully standalone"
  - "Pure CSS custom properties for theming (no Tailwind) for Phase 8 agent modification"
  - "Inline SVG icons instead of icon library dependency to keep bundle minimal"
  - "Standalone output nests under shrine/ in monorepo (.next/standalone/shrine/server.js)"

patterns-established:
  - "CSS variables under :root (light) and [data-theme='dark'] (dark) for all color tokens"
  - "Zustand selectors for individual state slices to avoid unnecessary re-renders"
  - "next-themes with attribute='data-theme' and mounted state for hydration-safe rendering"
  - "Inline styles with CSS variable references for component styling"

requirements-completed: [CHAT-06]

# Metrics
duration: 7min
completed: 2026-02-24
---

# Phase 3 Plan 1: Shrine App Shell Summary

**Next.js standalone Shrine scaffold with ChatGPT-style sidebar, dark/light theming via CSS custom properties, and zustand state management**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-24T09:09:20Z
- **Completed:** 2026-02-24T09:15:55Z
- **Tasks:** 2
- **Files modified:** 16

## Accomplishments
- Shrine Next.js project builds as standalone output ready for VPS deployment
- Complete app shell with collapsible sidebar, header, theme toggle, and settings page
- CSS custom property system with 14 color tokens for light and dark themes
- Zustand store managing messages, conversations, streaming state, and sidebar toggle
- Highlight.js theme overrides for both light and dark modes inline in globals.css

## Task Commits

Each task was committed atomically:

1. **Task 1: Shrine project scaffold with Next.js standalone configuration** - `4151621` (feat)
2. **Task 2: App shell components -- sidebar, header, theme toggle, settings, and zustand store** - `045d150` (feat)

## Files Created/Modified
- `shrine/package.json` - Next.js standalone project with all dependencies
- `shrine/tsconfig.json` - TypeScript config with strict mode and bundler resolution
- `shrine/next.config.ts` - Standalone output with telemetry disabled
- `shrine/src/app/layout.tsx` - Root layout with ThemeProvider (data-theme, dark default)
- `shrine/src/app/page.tsx` - Main page rendering AppShell with placeholder content
- `shrine/src/app/globals.css` - CSS variables for light/dark themes, base reset, highlight.js overrides
- `shrine/src/app/settings/page.tsx` - Settings route importing SettingsPanel
- `shrine/src/components/layout/app-shell.tsx` - Sidebar + content layout with mobile drawer overlay
- `shrine/src/components/layout/header.tsx` - Top bar with hamburger, agent name, theme toggle, gear icon
- `shrine/src/components/layout/theme-toggle.tsx` - Sun/moon toggle with hydration-safe rendering
- `shrine/src/components/sidebar/sidebar.tsx` - Collapsible sidebar with conversation list and settings link
- `shrine/src/components/sidebar/conversation-item.tsx` - Single conversation row with active state
- `shrine/src/components/sidebar/new-chat-button.tsx` - New chat button creating zustand conversations
- `shrine/src/components/settings/settings-panel.tsx` - Theme preference (light/dark/system) and about info
- `shrine/src/lib/store.ts` - Zustand store: messages, streaming, conversations, sidebar state
- `package.json` - Added "shrine" to bun workspace array

## Decisions Made
- Shrine is fully sovereign -- zero `@shikigami/*` workspace imports, no dependency on central platform
- Pure CSS custom properties instead of Tailwind for easier Phase 8 agent modification
- Inline SVG icons (hamburger, gear, sun, moon, plus, arrow) to avoid icon library dependency
- Standalone monorepo output nests as `.next/standalone/shrine/server.js` (expected Next.js behavior)
- `disableTransitionOnChange` on ThemeProvider to prevent flash during theme switches

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Shrine app shell is ready for chat panel integration (Plan 03)
- Zustand store has message and streaming state ready for WebSocket chat
- CSS variables and theme system ready for all future components
- Settings page shell ready for Phase 8 expansion

## Self-Check: PASSED

- All 15 created files verified present on disk
- Both task commits (4151621, 045d150) verified in git log
- Build succeeds with standalone output at shrine/.next/standalone/shrine/server.js
- Zero @shikigami/* imports in shrine codebase
- Zero Tailwind usage in shrine codebase

---
*Phase: 03-starter-web-app-and-agent-core*
*Completed: 2026-02-24*
