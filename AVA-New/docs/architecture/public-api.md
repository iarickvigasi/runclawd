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
- `destroy()`

## Contracts

- `Locator`
- `Annotation`
- `SyncAdapter`
- `AIAdapter`
- `SecurityPolicy`
