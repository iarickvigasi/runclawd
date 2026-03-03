# RFC-004: AI Integration Boundary

- Status: Draft

## Decision direction

Keep core reading deterministic and expose provider-agnostic adapter interfaces for narrate/translate/explain tasks.

## Alpha target

- final adapter interfaces in `@ava/epub-core`
- sample integration in reference app after API freeze

## Open items

- chunking strategy for long chapters
- request cancellation and timeout semantics
