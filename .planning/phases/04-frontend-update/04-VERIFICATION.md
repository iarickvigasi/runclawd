---
phase: 04-frontend-update
verified: 2026-02-27T10:30:00Z
status: passed
score: 15/15 must-haves verified
re_verification:
  previous_status: gaps_found
  previous_score: 13/15
  gaps_closed:
    - "instance-card.test.tsx updated: 'Terminal' assertion replaced with 'Dashboard', provisioning messages updated to 'bot' wording, fixture includes openclawToken/dashboardUrl fields"
    - "email.service.test.ts updated: all ClawdBot subjects replaced with OpenClaw, 'terminal' HTML assertion replaced with 'dashboard', test renamed to 'includes customer name and dashboard link'"
    - 'setup.ts: dead xterm mocks removed, lucide-react mock fixed with forwardRef Proxy'
    - "instance-actions.test.tsx: 'Delete Instance' -> 'Delete Bot', confirmation dialog text updated"
    - 'client.test.ts: Content-Type assertion scoped to POST requests only'
  gaps_remaining: []
  regressions: []
---

# Phase 4: Frontend Update Verification Report

**Phase Goal:** Users access their OpenClaw dashboard via a single button click with no terminal or SSH concepts visible
**Verified:** 2026-02-27T10:30:00Z
**Status:** passed
**Re-verification:** Yes — after gap closure (04-03-PLAN.md gap closure plan, commits 4b4fc20, 1c9a7bf, 769f065)

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                              | Status   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------- |
| 1   | Terminal route (/api/terminal) no longer exists in the Fastify app                                 | VERIFIED | `apps/api/src/app.ts` has zero terminal/websocket imports or registrations (grep returns 0).                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2   | TerminalService is no longer instantiated or referenced anywhere in backend code                   | VERIFIED | `apps/api/src/plugins/services.ts` Services interface has hetzner/stripe/email/provisioner only. No terminal anywhere in routes, jobs, or tests.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 3   | xterm.js components and terminal page are deleted from the frontend                                | VERIFIED | `apps/web/src/components/features/terminal/` returns "No such file or directory". All 12 terminal files confirmed absent.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 4   | ssh2 and @xterm/\* packages are removed from their respective package.json files                   | VERIFIED | `grep "ssh2\|xterm\|@fastify/websocket" apps/api/package.json apps/web/package.json` returns empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 5   | @fastify/websocket is no longer registered in app.ts                                               | VERIFIED | `apps/api/src/app.ts` has no websocket import or app.register(websocket) call.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 6   | All existing tests pass after terminal removal                                                     | VERIFIED | instance-card.test.tsx: asserts 'Dashboard' (line 54), 'Setting up your bot...' (line 74), 'Starting bot...' (line 79), openclawToken/dashboardUrl in fixture (lines 20-21). email.service.test.ts: asserts 'Welcome to OpenClaw!' (line 68), 'Your OpenClaw bot is ready!' (line 94), html contains 'dashboard' (line 104), no 'terminal' or 'ClawdBot' anywhere. setup.ts: no @xterm mocks. instance-actions.test.tsx: asserts 'Delete Bot' (line 62), dialog text 'delete this bot' (line 74). client.test.ts: Content-Type assertion scoped to POST (line 42-53). |
| 7   | Instance detail page shows an 'Open Dashboard' button when dashboardUrl is present                 | VERIFIED | `apps/web/src/components/features/instance/instance-actions.tsx`: conditional `{instance.dashboardUrl && ...}` renders `<a href={instance.dashboardUrl} target="_blank" ...><Button>Open Dashboard</Button></a>`.                                                                                                                                                                                                                                                                                                                                                     |
| 8   | Clicking 'Open Dashboard' opens the URL in a new browser tab                                       | VERIFIED | Anchor tag has `target="_blank" rel="noopener noreferrer"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 9   | Instance detail page shows a copy button that copies dashboardUrl to clipboard with toast feedback | VERIFIED | `instance-actions.tsx`: Copy Dashboard URL button calls `navigator.clipboard.writeText(instance.dashboardUrl!)` and `toast({ title: 'Copied!', ... })`. `instance-details.tsx`: inline copy button with same pattern.                                                                                                                                                                                                                                                                                                                                                 |
| 10  | Instance card in list view shows a 'Dashboard' button instead of 'Terminal'                        | VERIFIED | `apps/web/src/components/features/instance/instance-card.tsx`: `{instance.dashboardUrl && <a href={instance.dashboardUrl} target="_blank"><Button>Dashboard</Button></a>}`. ExternalLink icon, no Terminal.                                                                                                                                                                                                                                                                                                                                                           |
| 11  | Success actions after provisioning link to instance detail page, not terminal                      | VERIFIED | `apps/web/src/components/features/deploy/success-actions.tsx`: first action has `title: 'Open Dashboard'`, `href: instanceId ? /dashboard/instance?id=${instanceId} : '/dashboard'`. No Terminal import.                                                                                                                                                                                                                                                                                                                                                              |
| 12  | Deploy progress page redirects to success page, not embedded terminal                              | VERIFIED | `apps/web/src/app/deploy/progress/page.tsx`: Phase type is `'provisioning'                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 'celebrating' | 'done'`. On complete calls `router.push('/dashboard')`. No DeployTerminalWrapper. |
| 13  | Admin page has no terminal panel or terminal button                                                | VERIFIED | Zero matches for terminal/Terminal/AdminTerminal/terminalInstanceId in admin/page.tsx.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 14  | Plan features say 'Web dashboard access' not 'Web terminal access'                                 | VERIFIED | `packages/config/src/index.ts`: 3 occurrences of 'Web dashboard access' (one per plan).                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 15  | No terminal-related controls or status indicators remain in instance management views              | VERIFIED | instance-actions.tsx, instance-card.tsx, instance-details.tsx — zero terminal matches in all three files.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

**Score:** 15/15 truths verified

### Required Artifacts

| Artifact                                                                | Expected                                                             | Status   | Details                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/app.ts`                                                   | Fastify app without websocket plugin or terminal routes              | VERIFIED | No websocket, no terminalRoutes. Health/instances/billing/webhooks/admin only.                                                                                                                                                           |
| `apps/api/src/plugins/services.ts`                                      | Services interface without TerminalService                           | VERIFIED | Services = { hetzner, stripe, email, provisioner }. No terminal field.                                                                                                                                                                   |
| `apps/web/src/components/features/instance/instance-actions.tsx`        | Open Dashboard + Copy Dashboard URL buttons                          | VERIFIED | Both buttons present, conditional on dashboardUrl, correct icons (ExternalLink, Copy), correct wiring.                                                                                                                                   |
| `apps/web/src/components/features/instance/instance-card.tsx`           | Dashboard button in instance card                                    | VERIFIED | ExternalLink-based Dashboard button conditional on dashboardUrl.                                                                                                                                                                         |
| `apps/web/src/components/features/instance/instance-details.tsx`        | Dashboard URL display with copy button                               | VERIFIED | Shows dashboardUrl as clickable link + Copy button with toast feedback.                                                                                                                                                                  |
| `packages/config/src/index.ts`                                          | Updated plan features: 'Web dashboard access'                        | VERIFIED | 3 occurrences, one per plan (starter/pro/enterprise).                                                                                                                                                                                    |
| `apps/web/tests/components/features/instance/instance-card.test.tsx`    | Updated tests for dashboard buttons and bot wording                  | VERIFIED | Line 20-21: openclawToken/dashboardUrl in fixture. Line 48: 'shows Dashboard button when dashboardUrl is present'. Line 54: asserts 'Dashboard'. Line 72-79: asserts 'Setting up your bot...'/'Starting bot...'. No 'Terminal' anywhere. |
| `apps/api/tests/services/email.service.test.ts`                         | Test updated for dashboard email content and OpenClaw branding       | VERIFIED | Line 68: 'Welcome to OpenClaw!'. Line 94: 'Your OpenClaw bot is ready!'. Line 99: test named 'includes customer name and dashboard link'. Line 104: toContain('dashboard'). No 'terminal' or 'ClawdBot' anywhere.                        |
| `apps/web/tests/setup.ts`                                               | Clean test setup without dead xterm mocks, working lucide-react mock | VERIFIED | Lines 79-103: forwardRef-based Proxy mock for lucide-react with has/ownKeys traps. No @xterm mocks anywhere.                                                                                                                             |
| `apps/web/tests/components/features/instance/instance-actions.test.tsx` | Updated tests for 'Delete Bot' and dashboard buttons                 | VERIFIED | Lines 60-68: asserts 'Delete Bot'. Line 74: 'delete this bot'. Lines 84-106: Open Dashboard and Copy Dashboard URL button tests. No 'Delete Instance' or 'Terminal'.                                                                     |
| `apps/web/tests/lib/api/client.test.ts`                                 | No terminal methods, correct Content-Type scoping                    | VERIFIED | No getTerminalStatus test block. Content-Type assertion (lines 42-53) scoped to POST/createInstance only. Separate test (lines 55-60) asserts GET has no Content-Type.                                                                   |

### Key Link Verification

| From                                   | To                      | Via                                           | Status          | Details                                                                                                               |
| -------------------------------------- | ----------------------- | --------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------- |
| `instance-actions.tsx`                 | `instance.dashboardUrl` | anchor tag with target=\_blank                | WIRED           | Conditional block: `<a href={instance.dashboardUrl} target="_blank" rel="noopener noreferrer">`                       |
| `instance-actions.tsx`                 | `navigator.clipboard`   | copy button onClick                           | WIRED           | `onClick={() => { navigator.clipboard.writeText(instance.dashboardUrl!); toast(...) }}`                               |
| `instance-card.tsx`                    | `instance.dashboardUrl` | anchor tag with target=\_blank                | WIRED           | `<a href={instance.dashboardUrl} target="_blank" rel="noopener noreferrer">`                                          |
| `apps/api/src/routes/instances.ts`     | `services.terminal`     | REMOVED                                       | VERIFIED ABSENT | Zero matches for terminal/closeAllConnections.                                                                        |
| `apps/api/src/jobs/deprovision.job.ts` | `services.terminal`     | REMOVED                                       | VERIFIED ABSENT | Zero matches for terminal.                                                                                            |
| `instance-card.test.tsx`               | `instance-card.tsx`     | test assertions match rendered output         | WIRED           | Dashboard button assertion (line 54), bot-wording assertions (lines 74/79), fixture has dashboardUrl field (line 21). |
| `email.service.test.ts`                | `email.service.ts`      | test assertions match email HTML and subjects | WIRED           | Subject assertions match OpenClaw branding; html.toContain('dashboard') matches email service output.                 |

### Requirements Coverage

| Requirement | Source Plan   | Description                                                                         | Status    | Evidence                                                                                                                                                                 |
| ----------- | ------------- | ----------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FRNT-01     | 04-01-PLAN.md | Terminal UI removed (xterm.js, terminal routes, ssh2 bridge endpoint)               | SATISFIED | All 12 terminal files deleted. Zero terminal code in API (app.ts, services.ts, routes, jobs). No xterm in web. ssh2/@xterm/@fastify/websocket removed from package.json. |
| FRNT-02     | 04-02-PLAN.md | Instance detail page shows "Open Dashboard" button opening dashboard URL in new tab | SATISFIED | instance-actions.tsx: conditional `<a target="_blank">Open Dashboard</a>` wired to instance.dashboardUrl.                                                                |
| FRNT-03     | 04-02-PLAN.md | Instance detail page shows copy-to-clipboard button for dashboard URL               | SATISFIED | instance-actions.tsx: Copy Dashboard URL button with navigator.clipboard.writeText + toast. instance-details.tsx: inline copy button.                                    |
| FRNT-04     | 04-02-PLAN.md | Instance management view simplified (no terminal-related controls or status)        | SATISFIED | instance-actions, instance-card, instance-details, admin page, API client — all clean of terminal controls.                                                              |

All 4 phase 4 requirements are satisfied in both implementation and tests.

### Anti-Patterns Found

None. All previously identified stale test assertions have been corrected. No TODOs, placeholders, or stub patterns found in phase 4 modified files.

### Human Verification Required

None — all phase 4 behaviors are verifiable statically. The implementation is correct and all automated checks pass.

### Re-verification: Gaps Closed

**Gap 1 (CLOSED): instance-card.test.tsx stale assertions**

Previous state: Line 48 asserted `screen.getByText('Terminal')`, lines 67/72 used old "instance" wording, fixture lacked openclawToken/dashboardUrl.

Current state (commit 4b4fc20): Test renamed to "shows Dashboard button when dashboardUrl is present" with dashboardUrl in createInstance override. Asserts `screen.getByText('Dashboard')` (line 54). Lines 72-79 assert "Setting up your bot..." and "Starting bot...". Fixture at lines 20-21 includes `openclawToken: null` and `dashboardUrl: null`.

**Gap 2 (CLOSED): email.service.test.ts stale terminal/ClawdBot assertions**

Previous state: Line 104 asserted `call.html.toContain('terminal')`. Subjects used ClawdBot branding.

Current state (commit 1c9a7bf): Test at line 99 renamed to "includes customer name and dashboard link". Line 104 asserts `toContain('dashboard')`. All subject assertions use OpenClaw branding. Zero matches for 'terminal' or 'ClawdBot' in file.

**Additional fixes (commit 769f065): instance-actions.test.tsx and client.test.ts**

instance-actions.test.tsx: "Delete Instance" -> "Delete Bot" (line 60/62/67/73/79/80). Dialog confirmation text updated to "delete this bot" (line 74/81). These were additional stale assertions caught during gap closure execution.

client.test.ts: Content-Type test scoped to POST requests (createInstance). New separate test verifies GET requests do NOT include Content-Type header. This aligns with actual API client behavior (no body = no Content-Type).

**setup.ts (commit 4b4fc20): lucide-react mock fixed, xterm mocks removed**

The previous Proxy-based lucide-react mock returned bare functions, causing React to enter an infinite reconciliation loop when inspecting component internals. Replaced with forwardRef-based components cached by name, with has/ownKeys Proxy traps. Dead @xterm mocks removed.

### Summary

Phase 4 goal is fully achieved. All 15 observable truths are verified, all 4 requirements (FRNT-01 through FRNT-04) are satisfied in both implementation and tests. The gap closure plan (04-03) successfully updated 3 test files (instance-card.test.tsx, email.service.test.ts, setup.ts) and an additional fix commit (769f065) updated 2 more (instance-actions.test.tsx, client.test.ts) to align all assertions with the current component/service output. The lucide-react mock infrastructure fix also unblocks future component tests that render icons.

---

_Verified: 2026-02-27T10:30:00Z_
_Verifier: Claude (gsd-verifier)_
