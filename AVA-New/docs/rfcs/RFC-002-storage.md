# RFC-002: Local-First Storage Contract

- Status: Draft

## Scope

Define deterministic client schema for books, progress, annotations, and sync cursors.

## Alpha target

- storage interface in core types
- reference implementation: IndexedDB primary + memory fallback

## Open items

- OPFS adoption strategy per browser capability
- conflict semantics for multi-device annotation edits
