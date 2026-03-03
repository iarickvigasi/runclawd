# Acceptance Criteria

## Conformance

- parse EPUB2 and EPUB3 fixture corpus without fatal errors unless fixture is intentionally invalid
- nav fallback behavior deterministic: nav.xhtml -> spine toc/NCX -> media-type NCX

## Rendering

- paged and scroll modes operate on the same publication
- TOC navigation lands on expected chapter
- theme and flow changes preserve logical location

## Security

- default policy strips script tags and inline event handlers
- default policy blocks remote asset loading in chapter preparation
- archive resource size limit enforces rejection path

## Reliability

- `ReaderController.next()` and `prev()` return deterministic booleans at edges
- `destroy()` releases iframe and blob URLs
