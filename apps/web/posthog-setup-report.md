# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the ClawdBot Managed Hosting platform. This integration adds comprehensive event tracking across the customer journey, from landing page engagement through deployment success and ongoing instance management.

## Integration Summary

### Files Created

- `instrumentation-client.ts` - Client-side PostHog initialization using Next.js 15+ instrumentation pattern
- `src/lib/posthog-server.ts` - Server-side PostHog client helper for future backend tracking
- `posthog-setup-report.md` - This report

### Files Modified

- `next.config.ts` - Added PostHog reverse proxy rewrites for `/ingest` endpoint
- `.env.local` - Added `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` environment variables

## Events Implemented

| Event Name                  | Description                                                                      | File                                                    |
| --------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `plan_selected`             | User selects a pricing plan (starter, pro, or enterprise) during the deploy flow | `src/components/features/deploy/plan-selector.tsx`      |
| `checkout_initiated`        | User clicks deploy button to start Stripe checkout process                       | `src/components/features/deploy/deploy-button.tsx`      |
| `deployment_success_viewed` | User lands on the deployment success page after successful provisioning          | `src/app/deploy/success/page.tsx`                       |
| `terminal_opened`           | User opens the web terminal to interact with their instance                      | `src/app/dashboard/terminal/page.tsx`                   |
| `terminal_connected`        | Terminal WebSocket successfully connects to the instance                         | `src/components/features/terminal/xterm-terminal.tsx`   |
| `terminal_error`            | Terminal connection encounters an error                                          | `src/components/features/terminal/xterm-terminal.tsx`   |
| `instance_action_performed` | User performs an action on their instance (start, stop, restart, delete)         | `src/components/features/instance/instance-actions.tsx` |
| `billing_portal_opened`     | User opens the Stripe billing portal to manage subscription                      | `src/app/dashboard/billing/page.tsx`                    |
| `pricing_cta_clicked`       | User clicks a CTA button on the landing page pricing section                     | `src/components/landing/pricing-section.tsx`            |
| `hero_cta_clicked`          | User clicks a CTA button on the landing page hero section                        | `src/components/landing/landing-hero.tsx`               |

## Next steps

We've built some insights and a dashboard for you to keep an eye on user behavior, based on the events we just instrumented:

### Dashboard

- **Analytics basics**: https://eu.posthog.com/project/121370/dashboard/506858

### Insights

- [Conversion Funnel: Landing to Deployment](https://eu.posthog.com/project/121370/insights/bRqHA6Mq) - Tracks the user journey from landing page CTA click through to successful deployment
- [Plan Selection Breakdown](https://eu.posthog.com/project/121370/insights/gatUhzML) - Shows which plans users are selecting (Starter, Pro, Enterprise)
- [Terminal Sessions Over Time](https://eu.posthog.com/project/121370/insights/e9P9IBZd) - Tracks terminal connection activity to measure engagement
- [Instance Actions Distribution](https://eu.posthog.com/project/121370/insights/W1NEcTNh) - Breakdown of instance management actions (start, stop, restart, delete)
- [Hero CTA Clicks by Button](https://eu.posthog.com/project/121370/insights/JMjGIFVd) - Landing page hero CTA performance by button type

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/posthog-nextjs-app-router/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.
