# Standards Compliance Matrix

| Area | Spec | Required In Alpha | Current Status | Notes |
|---|---|---|---|---|
| Container | OCF + `META-INF/container.xml` | Yes | Implemented baseline | single rootfile path resolved |
| Package | EPUB2 OPF | Yes | Implemented baseline | spine/manifest/guide supported |
| Package | EPUB3 OPF 3.3 | Yes | Implemented baseline | rendition metadata parsed |
| TOC | EPUB3 `nav.xhtml` | Yes | Implemented baseline | recursive nav parsing |
| TOC fallback | EPUB2 NCX | Yes | Implemented baseline | spine `toc` + media-type fallback |
| Locator | CFI 1.1 | Yes | Placeholder | currently pass-through locator, parser TODO |
| Accessibility metadata | EPUB Accessibility 1.1 | Yes | Partial | metadata transport exists, validation TODO |
| Media overlays | SMIL / EPUB TTS | Nice-to-have | Not started | reserved in model |
| Multi-rendition | EPUB MR 1.1 | Nice-to-have | Not started | RFC placeholder only |
| Scripted content | EPUB RS | Opt-in only | Baseline policy exists | trusted-mode hardening TODO |
