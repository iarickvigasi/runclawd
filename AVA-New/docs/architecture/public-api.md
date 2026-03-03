# Public API Snapshot

## Core

```ts
openPublication(input, options): Promise<PublicationHandle>
```

`PublicationHandle`:

- `getMetadata()`
- `getToc()`
- `getSpine()`
- `getLandmarks()`
- `resolveLocation(locator)`
- `getText(path)`
- `getResource(path)`
- `getPublication()`
- `destroy()`

## SDK

`ReaderController`:

- `mount(element, config)`
- `goTo(locator)`
- `next()` / `prev()`
- `setTheme(themeConfig)`
- `setFlowMode("paged" | "scroll")`
- `on(event, handler)`
- `search(query, options?)`
- `getAnnotations()`
- `saveAnnotation(annotation)`
- `removeAnnotation(annotationId)`
- `destroy()`

Reader state stores (SDK):

- `InMemoryReaderStateStore`
- `IndexedDbReaderStateStore`

## Contracts

- `Locator`
- `Annotation`
- `SyncAdapter`
- `AIAdapter`
- `SecurityPolicy`
