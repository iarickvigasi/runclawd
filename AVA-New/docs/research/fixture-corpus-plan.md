# Fixture Corpus Plan

## Corpus buckets

- Minimal valid EPUB2
- Minimal valid EPUB3
- Deep TOC hierarchies
- Large spine count (>100)
- Heavy images + font embedding
- RTL + bidi samples
- CJK + vertical-rl samples
- Broken-but-common packages (missing attrs, inconsistent mime)
- Security fixtures (inline scripts, external resources, oversized assets)

## Fixture policy

- each fixture gets a stable id (`fx-xxxx`)
- each fixture has expected behavior docs
- each parser/rendering regression references fixture id
