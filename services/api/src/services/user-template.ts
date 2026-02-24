/**
 * Generates the USER.md scaffold for a Shikigami agent workspace.
 *
 * USER.md is one of OpenClaw's eight core bootstrap files, injected into the
 * system prompt on every turn. It starts empty and is populated by the agent
 * during the first conversation (onboarding). The agent continues to update it
 * over time as it learns more about its human.
 */

export function generateUserMd(): string {
  return `# My Human

<!-- This file is populated during our first conversation. -->
<!-- I update it as I learn more over time. -->

## Basics
- Name:
- Profession:

## Tools & Workflows

## Preferences

## Notes
`;
}
