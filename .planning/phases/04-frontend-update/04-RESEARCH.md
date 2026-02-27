# Phase 4: Frontend Update - Research

**Researched:** 2026-02-27
**Domain:** React/Next.js frontend refactoring -- terminal removal and dashboard URL integration
**Confidence:** HIGH

## Summary

Phase 4 is a surgical frontend refactoring phase: remove all terminal/SSH UI and replace the primary user interaction with an "Open Dashboard" button that opens the OpenClaw dashboard URL in a new tab. The codebase is well-structured with clear separation, making the scope of changes predictable.

The frontend currently uses xterm.js for an embedded terminal (WebSocket to SSH bridge). All terminal-related code lives in well-isolated files and can be cleanly removed. The `Instance` type already has a `dashboardUrl` field (added in Phase 3, INTG-05/INTG-06), and the API already returns it when the instance is running (via `formatInstance` in `instances.ts`). The frontend simply never uses it yet.

The backend terminal route, service, and WebSocket bridge are part of this removal scope per FRNT-01. The admin page also has an embedded terminal that must be replaced. Plan features lists in the config package reference "Web terminal access" and need updating.

**Primary recommendation:** Split into two plans: (1) remove all terminal code (frontend components, routes, backend route/service, deps, tests), (2) add dashboard URL button + copy button to instance views and update marketing copy.

<phase_requirements>

## Phase Requirements

| ID      | Description                                                                           | Research Support                                                                                                                                                                                                                                    |
| ------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FRNT-01 | Terminal UI removed (xterm.js components, terminal routes, ssh2 bridge endpoint)      | Complete inventory of 12 files to delete + 15 files to edit identified below. Dependencies: `@xterm/xterm`, `@xterm/addon-fit`, `@xterm/addon-web-links` (web), `ssh2`, `@types/ssh2`, `ws`, `@types/ws`, `@fastify/websocket` (api).               |
| FRNT-02 | Instance detail page shows "Open Dashboard" button that opens dashboardUrl in new tab | `Instance.dashboardUrl` already exists in types and is returned by API when running. Instance detail page (`instance-details.tsx`) and actions (`instance-actions.tsx`) need the button. Use `window.open(url, '_blank')` or `<a target="_blank">`. |
| FRNT-03 | Instance detail page shows copy-to-clipboard button for dashboard URL                 | Use `navigator.clipboard.writeText()` with toast feedback. No library needed -- shadcn/ui toast already exists in the project.                                                                                                                      |
| FRNT-04 | Instance management view simplified (no terminal-related controls or status)          | `instance-card.tsx` has Terminal button, `instance-actions.tsx` has "Open Terminal" link, `success-actions.tsx` has "Open Terminal" action card, `deploy-terminal-wrapper.tsx` wraps XTermTerminal -- all need updating.                            |

</phase_requirements>

## Standard Stack

### Core

No new libraries needed. This phase removes dependencies, does not add them.

| Library                  | Version | Purpose                        | Status                                |
| ------------------------ | ------- | ------------------------------ | ------------------------------------- |
| `@xterm/xterm`           | ^5.5.0  | Terminal emulator              | REMOVE from web                       |
| `@xterm/addon-fit`       | ^0.10.0 | Terminal auto-resize           | REMOVE from web                       |
| `@xterm/addon-web-links` | ^0.11.0 | Terminal clickable links       | REMOVE from web                       |
| `ssh2`                   | ^1.17.0 | SSH client for terminal bridge | REMOVE from api                       |
| `@types/ssh2`            | ^1.15.5 | SSH2 type definitions          | REMOVE from api                       |
| `@fastify/websocket`     | ^11.0.0 | WebSocket support for terminal | KEEP -- may be used by other features |

### Supporting

| Library         | Version  | Purpose                           | Already in Project |
| --------------- | -------- | --------------------------------- | ------------------ |
| `lucide-react`  | ^0.460.0 | Icons (ExternalLink, Copy, Check) | Yes                |
| shadcn/ui toast | N/A      | Copy feedback notification        | Yes                |

### Alternatives Considered

None. This phase removes code, does not add frameworks.

### Dependency Removal

```bash
# Frontend (apps/web)
pnpm --filter @clawdbot/web remove @xterm/xterm @xterm/addon-fit @xterm/addon-web-links

# Backend (apps/api) -- ssh2 removal
pnpm --filter @clawdbot/api remove ssh2 @types/ssh2
```

**Note on `@fastify/websocket` and `ws`:** The `@fastify/websocket` plugin is used by the terminal route AND admin terminal route. If no other routes use WebSocket after terminal removal, it can also be removed from `app.ts`. However, keep `ws` as it's a dependency of `@fastify/websocket` and other packages may use it transitively. Decision: remove `@fastify/websocket` registration from `app.ts` since the only WebSocket routes are terminal routes.

## Architecture Patterns

### Inventory of Files to Delete (12 files)

**Frontend terminal components:**

1. `apps/web/src/components/features/terminal/xterm-terminal.tsx`
2. `apps/web/src/components/features/terminal/admin-terminal.tsx`
3. `apps/web/src/components/features/terminal/terminal-header.tsx`
4. `apps/web/src/app/dashboard/terminal/page.tsx`
5. `apps/web/src/components/features/deploy/deploy-terminal-wrapper.tsx`

**Frontend terminal tests:** 6. `apps/web/tests/components/features/terminal/terminal-header.test.tsx` 7. `apps/web/tests/components/features/terminal/xterm-terminal.test.tsx` 8. `apps/web/tests/app/dashboard/terminal/page.test.tsx`

**Backend terminal code:** 9. `apps/api/src/routes/terminal.ts` 10. `apps/api/src/services/terminal.service.ts` 11. `apps/api/tests/routes/terminal.test.ts` 12. `apps/api/tests/services/terminal.service.test.ts`

### Inventory of Files to Edit (~15 files)

**Frontend edits:**

1. `apps/web/src/components/features/instance/instance-actions.tsx` -- Remove "Open Terminal" link, add "Open Dashboard" + copy buttons
2. `apps/web/src/components/features/instance/instance-card.tsx` -- Remove Terminal button, add "Open Dashboard" button
3. `apps/web/src/components/features/instance/instance-details.tsx` -- Add dashboard URL display with copy button
4. `apps/web/src/components/features/deploy/success-actions.tsx` -- Replace "Open Terminal" with "Open Dashboard"
5. `apps/web/src/components/features/instance/activity-log.tsx` -- Remove terminal.connected/disconnected labels (optional, backward-compatible)
6. `apps/web/src/lib/api/client.ts` -- Remove `getTerminalStatus` method
7. `apps/web/src/app/dashboard/admin/page.tsx` -- Remove terminal panel (AdminTerminal import/usage)

**Frontend test edits:** 8. `apps/web/tests/components/features/instance/instance-actions.test.tsx` -- Remove terminal assertions, add dashboard assertions 9. `apps/web/tests/components/features/instance/instance-card.test.tsx` -- Remove terminal assertions, add dashboard assertions

**Backend edits:** 10. `apps/api/src/app.ts` -- Remove terminal route registration and `@fastify/websocket` import/registration 11. `apps/api/src/plugins/services.ts` -- Remove TerminalService from Services interface and initialization 12. `apps/api/src/routes/instances.ts` -- Remove `terminal.closeAllConnectionsForInstance()` calls in stop/restart 13. `apps/api/src/routes/admin.ts` -- Remove admin terminal WebSocket route, remove `terminal.closeAllConnectionsForInstance()` calls

**Backend test edits:** 14. `apps/api/tests/app.test.ts` -- Remove `terminal: { shutdown: vi.fn() }` from services mock 15. `apps/api/tests/plugins/services.test.ts` -- Remove TerminalService mock and assertions

**Shared package edits:** 16. `packages/types/src/index.ts` -- Remove `TerminalSession` interface, remove `terminal.connected`/`terminal.disconnected` from `ActivityAction` type (CAREFUL: DB enum still has these values -- keep type for backward compatibility or gate behind migration) 17. `packages/config/src/index.ts` -- Remove `constants.terminal` section, update plan features from "Web terminal access" to "Web dashboard access" 18. `packages/config/tests/plans.test.ts` -- Remove terminal settings tests, update feature assertions

### Pattern: Dashboard URL Button

```tsx
// Source: existing project patterns (instance-actions.tsx)
import { ExternalLink, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

function DashboardButton({ dashboardUrl }: { dashboardUrl: string | null }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  if (!dashboardUrl) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(dashboardUrl);
    setCopied(true);
    toast({ title: 'Copied!', description: 'Dashboard URL copied to clipboard' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex gap-2">
      <a href={dashboardUrl} target="_blank" rel="noopener noreferrer">
        <Button className="w-full">
          <ExternalLink className="mr-2 h-4 w-4" />
          Open Dashboard
        </Button>
      </a>
      <Button variant="outline" size="icon" onClick={handleCopy}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}
```

### Anti-Patterns to Avoid

- **Leaving dead imports:** After deleting terminal files, grep for any remaining imports of deleted modules. Build will catch most but dynamic imports (`import()`) may not.
- **Breaking the DB enum:** The `activityActionEnum` in the DB schema includes `terminal.connected` and `terminal.disconnected`. Do NOT remove these from the DB enum -- existing rows reference them. Remove them from TypeScript types only if backward compatibility is not needed, but safer to keep them in both.
- **Forgetting admin page:** The admin page (`dashboard/admin/page.tsx`) has a dynamically imported `AdminTerminal` component and terminal state management. This must be cleaned up too.

## Don't Hand-Roll

| Problem            | Don't Build                  | Use Instead                                | Why                                                                           |
| ------------------ | ---------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------- |
| Copy to clipboard  | Custom clipboard API wrapper | `navigator.clipboard.writeText()` directly | Browser API is sufficient; project has no clipboard util and doesn't need one |
| Toast feedback     | Custom notification system   | Existing `useToast` from shadcn/ui         | Already in the project at `components/ui/use-toast.ts`                        |
| External link icon | SVG inline                   | `ExternalLink` from lucide-react           | Already a project dependency                                                  |

## Common Pitfalls

### Pitfall 1: DB Enum Mismatch

**What goes wrong:** Removing `terminal.connected` / `terminal.disconnected` from TypeScript types or DB schema enum causes existing activity log rows to fail validation/queries.
**Why it happens:** pgEnum values in Drizzle are tied to PostgreSQL enum types. Removing values requires a migration and would break existing data.
**How to avoid:** Keep the DB enum values. Only remove them from the TypeScript `ActivityAction` type if you also add a migration. Safest: leave them in both places -- dead labels in the activity log component are harmless.
**Warning signs:** Migration errors, failing queries against activity_logs table.

### Pitfall 2: WebSocket Plugin Removal Cascade

**What goes wrong:** Removing `@fastify/websocket` from `app.ts` breaks the admin terminal route if it hasn't been cleaned up yet.
**Why it happens:** Admin routes also use `{ websocket: true }` for the terminal endpoint.
**How to avoid:** Remove admin terminal WebSocket route before removing `@fastify/websocket` registration. Or remove both in the same plan.

### Pitfall 3: Dynamic Import References

**What goes wrong:** `deploy-terminal-wrapper.tsx` uses `dynamic(() => import(...))` and `admin/page.tsx` uses `dynamic(() => import(...))` for terminal components. These won't cause build errors if the imports are deleted but the wrapper remains.
**Why it happens:** Next.js dynamic imports are lazy and may not fail at build time.
**How to avoid:** Delete the wrapper files entirely, not just the imports.

### Pitfall 4: Test Instance Fixtures Missing `dashboardUrl`

**What goes wrong:** Tests that create mock `Instance` objects don't include `dashboardUrl` or `openclawToken`, causing TypeScript errors when adding new UI that references `instance.dashboardUrl`.
**Why it happens:** Test fixtures were created before Phase 3 added these fields.
**How to avoid:** Update test `createInstance` helpers to include `openclawToken: null` and `dashboardUrl: null` (or a test URL when testing dashboard button).

### Pitfall 5: Lingering PostHog Events

**What goes wrong:** Terminal-related PostHog tracking events (`terminal_opened`, `terminal_connected`, `terminal_error`) remain in the codebase.
**Why it happens:** These are embedded in the terminal components being deleted, so they'll go away with the files. But check for any references in analytics dashboards.
**How to avoid:** The events are all in the files being deleted, so they'll be removed automatically. No special action needed.

## Code Examples

### Replacing Terminal Button in instance-actions.tsx

```tsx
// Before (terminal link):
<Link href={`/dashboard/terminal?id=${instance.id}`} className="block">
  <Button className="w-full" variant="outline">
    <Terminal className="mr-2 h-4 w-4" />
    Open Terminal
  </Button>
</Link>;

// After (dashboard button + copy):
{
  instance.dashboardUrl && (
    <>
      <a href={instance.dashboardUrl} target="_blank" rel="noopener noreferrer" className="block">
        <Button className="w-full">
          <ExternalLink className="mr-2 h-4 w-4" />
          Open Dashboard
        </Button>
      </a>
      <Button
        className="w-full"
        variant="outline"
        onClick={() => {
          navigator.clipboard.writeText(instance.dashboardUrl!);
          toast({ title: 'Copied!', description: 'Dashboard URL copied to clipboard' });
        }}
      >
        <Copy className="mr-2 h-4 w-4" />
        Copy Dashboard URL
      </Button>
    </>
  );
}
```

### Replacing Terminal Button in instance-card.tsx

```tsx
// Before:
<Link href={`/dashboard/terminal?id=${instance.id}`}>
  <Button size="sm" variant="outline">
    <Terminal className="mr-2 h-4 w-4" />
    Terminal
  </Button>
</Link>;

// After:
{
  instance.dashboardUrl && (
    <a href={instance.dashboardUrl} target="_blank" rel="noopener noreferrer">
      <Button size="sm" variant="outline">
        <ExternalLink className="mr-2 h-4 w-4" />
        Dashboard
      </Button>
    </a>
  );
}
```

### Replacing Terminal in success-actions.tsx

```tsx
// Before:
{
  icon: Terminal,
  title: 'Open Terminal',
  description: 'Start using your OpenClaw bot right away',
  href: instanceId ? `/dashboard/terminal?id=${instanceId}` : '/dashboard/terminal',
  primary: true,
}

// After:
{
  icon: ExternalLink,
  title: 'Open Dashboard',
  description: 'Start using your OpenClaw bot right away',
  href: `/dashboard/instance?id=${instanceId}`,  // Link to instance detail which has the dashboard button
  primary: true,
}
```

### Removing Terminal from Admin Page

The admin page (`admin/page.tsx`) has:

- `AdminTerminal` dynamic import (lines 8-20)
- `terminalInstanceId` state (line 493)
- Terminal button in instance rows (line 707)
- Terminal panel card (lines 787-806)
- `handleDelete` clears terminal state (line 591)

All terminal-related state and UI in this component must be removed.

### Cleaning Up Backend app.ts

```typescript
// Remove these:
import websocket from '@fastify/websocket';
import { terminalRoutes } from './routes/terminal.js';

// Remove this registration:
await app.register(websocket);

// Remove this route:
await app.register(terminalRoutes, { prefix: '/api/terminal' });
```

### Cleaning Up Backend services.ts

```typescript
// Remove TerminalService from Services interface and initialization:
// - Remove import of TerminalService
// - Remove terminal from Services interface
// - Remove terminal instantiation in servicesPluginAsync
```

## State of the Art

| Old Approach                                     | Current Approach                 | When Changed         | Impact                                                               |
| ------------------------------------------------ | -------------------------------- | -------------------- | -------------------------------------------------------------------- |
| SSH terminal in browser (xterm.js + ssh2 bridge) | Direct URL to OpenClaw dashboard | Phase 4 (this phase) | Eliminates ssh2 dependency, WebSocket bridge, reduces attack surface |
| Terminal-centric UX                              | Dashboard-centric UX             | Phase 4 (this phase) | Simpler UX, no SSH concepts visible to users                         |

**Deprecated/outdated:**

- ssh2 terminal bridge: Replaced by direct dashboard URL access. The OpenClaw dashboard runs on port 18789 with token auth.

## Open Questions

1. **`@fastify/websocket` removal scope**
   - What we know: Only terminal routes use WebSocket. No other route uses `{ websocket: true }`.
   - What's unclear: Whether removing `@fastify/websocket` also requires removing the `ws` package from dependencies.
   - Recommendation: Remove `@fastify/websocket` registration from `app.ts` and remove it from `package.json`. Leave `ws` -- it's likely a transitive dependency of other packages and pnpm will handle it.

2. **Landing page copy updates**
   - What we know: Landing page (`features-section.tsx`, `faq-section.tsx`, `pricing-section.tsx`, `problem-section.tsx`, `landing-hero.tsx`) contains extensive terminal/SSH references in marketing copy.
   - What's unclear: Whether updating landing page copy is in scope for FRNT-01 through FRNT-04 or is a separate concern.
   - Recommendation: The requirements say "Terminal UI removed" (FRNT-01) and "no terminal-related controls" (FRNT-04). Landing page copy is marketing, not controls. Include landing page copy updates as a "nice to have" in the plan but don't block the phase on it. The plan features in `config/src/index.ts` ("Web terminal access") should be updated since they appear in pricing UI.

3. **DB enum `terminal.connected` / `terminal.disconnected`**
   - What we know: These values exist in the PostgreSQL `activity_action` enum. Existing rows reference them.
   - What's unclear: Whether to keep them in the TypeScript types or remove them.
   - Recommendation: Keep in both DB schema and TypeScript types. Removing from DB enum requires a migration and is risky. The values are harmless -- old activity log entries will still display correctly.

## Sources

### Primary (HIGH confidence)

- Direct codebase analysis: All files listed above were read and analyzed in full
- `packages/types/src/index.ts`: Instance type already has `dashboardUrl: string | null` field
- `apps/api/src/routes/instances.ts`: `formatInstance()` already returns `dashboardUrl` when status is 'running'
- `apps/web/src/lib/api/client.ts`: `getTerminalStatus` is the only terminal-related API client method

### Secondary (MEDIUM confidence)

- `navigator.clipboard.writeText()` is widely supported (all modern browsers, Can I Use shows 96%+ global support)
- `window.open(url, '_blank')` vs `<a target="_blank">`: Both work; `<a>` is more semantic and accessible

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH -- all code analyzed directly, no external libraries to add
- Architecture: HIGH -- clear file inventory, straightforward deletions and edits
- Pitfalls: HIGH -- identified from direct code reading, no speculative concerns

**Research date:** 2026-02-27
**Valid until:** 2026-03-27 (stable -- no external dependency concerns)
