# AVA EPUB System Overview

## Packages

- `@ava/epub-core`
  - ingestion pipeline: input -> archive -> container -> OPF -> TOC
  - publication model + handle
  - security policy defaults
  - public contracts for sync and AI adapters
- `@ava/epub-sdk`
  - `ReaderController` public orchestration API
  - iframe-based chapter renderer (sandboxed)
  - chapter preparation (script stripping, local resource blob resolution)
- `@ava/reference-app`
  - web component demo app
  - file-open, flow mode, themes, TOC navigation

## Runtime data flow

1. `openPublication` reads `ArrayBuffer | Blob | URL | FileHandle`, decodes zip, validates package graph.
2. Core returns a `PublicationHandle` with metadata, spine, toc, location resolving, and resource access.
3. SDK mounts a sandboxed iframe and renders spine documents with local resource URL rewriting.
4. Controller navigation performs intra-chapter paging first, then spine transitions.
5. Events expose location/document/theme/flow changes to host applications.

## Security baseline

- scripts disabled by default
- remote resources disabled by default
- max resource size guard during archive decode
- isolated iframe rendering with explicit sandbox tokens
