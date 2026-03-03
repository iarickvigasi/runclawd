# Competitive Benchmark Template

## Targets

- Apple Books
- Kindle (web/native)
- Kobo
- Thorium/Readium

## Scorecard dimensions

- cold open latency
- resume-to-last-location latency
- page-turn stability (no jumps/blank pages)
- annotation fidelity after theme/font mutations
- malformed EPUB tolerance
- RTL/CJK/vertical writing correctness
- iOS Safari resilience

## Measurement protocol

1. Use same fixture corpus and same devices.
2. Capture video and metrics for each scenario.
3. Record regressions with fixture identifier and exact viewport config.
4. Produce weighted gap table with explicit win/loss reasons.
