# AVA EPUB Platform

Greenfield monorepo for a web-first EPUB engine, public SDK, and reference app.

## Packages

- `@ava/epub-core`: EPUB ingestion, publication model, security policy, and public core APIs.
- `@ava/epub-sdk`: Reader controller and iframe-based rendering orchestration.
- `@ava/reference-app`: Framework-agnostic web component app demonstrating integration.

## Quick start

```bash
npm install
npm run typecheck
npm run test
npm run dev:app
```

## Current status

This repository includes a functional alpha baseline:

- EPUB2/3 container parsing (`container.xml`, OPF, nav, NCX fallback)
- `openPublication` and `PublicationHandle`
- `ReaderController` with paged/scroll flow modes
- script-disabled-by-default iframe rendering
- local-first state store adapters (in-memory + IndexedDB)
- full-text search API and reference UI
- public interfaces for sync and AI adapters
- docs + RFC scaffolding for the research and architecture program
