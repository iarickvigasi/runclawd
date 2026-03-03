# RFC-001: Renderer Architecture (Iframe-Orchestrated)

- Status: Accepted

## Decision

Adopt per-spine sandboxed iframes with SDK orchestration for flow mode, theming, and chapter navigation.

## Rationale

- isolates CSS and script behavior per chapter
- aligns with security-default-deny strategy
- handles messy real-world EPUB markup better than monolithic document composition

## Follow-ups

- page position persistence improvements
- richer CSS asset rewriting (`url(...)` in stylesheets)
- fixed-layout pathway definition
