import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { openPublication } from "../src/openPublication.js";

function buildMinimalEpub(): Uint8Array {
  const files: Record<string, Uint8Array> = {
    mimetype: strToU8("application/epub+zip"),
    "META-INF/container.xml": strToU8(`<?xml version="1.0"?>
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="OPS/content.opf" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>`),
    "OPS/content.opf": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
      <package version="3.0" xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:identifier id="BookId">bookid</dc:identifier>
          <dc:title>Test Book</dc:title>
          <dc:language>en</dc:language>
          <dc:creator>AVA</dc:creator>
        </metadata>
        <manifest>
          <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
          <item id="c1" href="chapter-1.xhtml" media-type="application/xhtml+xml" />
          <item id="c2" href="chapter-2.xhtml" media-type="application/xhtml+xml" />
        </manifest>
        <spine>
          <itemref idref="c1" />
          <itemref idref="c2" />
        </spine>
      </package>`),
    "OPS/nav.xhtml": strToU8(`<?xml version="1.0" encoding="utf-8"?>
      <html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
      <body>
        <nav epub:type="toc">
          <ol>
            <li><a href="chapter-1.xhtml">Chapter 1</a></li>
            <li><a href="chapter-2.xhtml">Chapter 2</a></li>
          </ol>
        </nav>
      </body>
      </html>`),
    "OPS/chapter-1.xhtml": strToU8(`<?xml version="1.0" encoding="utf-8"?>
      <html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Ch 1</title></head>
      <body><h1>Hello</h1><p>World</p></body>
      </html>`),
    "OPS/chapter-2.xhtml": strToU8(`<?xml version="1.0" encoding="utf-8"?>
      <html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Ch 2</title></head>
      <body><h1>Second</h1><p>Chapter</p></body>
      </html>`)
  };

  return zipSync(files);
}

describe("openPublication", () => {
  it("parses metadata, spine and toc", async () => {
    const publication = await openPublication(buildMinimalEpub());

    expect(publication.getMetadata().title).toBe("Test Book");
    expect(publication.getSpine()).toHaveLength(2);
    expect(publication.getToc()[0]?.label).toBe("Chapter 1");

    const location = publication.resolveLocation({
      kind: "href",
      value: "OPS/chapter-1.xhtml"
    });

    expect(location.spineIndex).toBe(0);
    expect(publication.getText("OPS/chapter-1.xhtml")).toContain("Hello");
  });

  it("resolves CFI by idref assertion", async () => {
    const publication = await openPublication(buildMinimalEpub());
    const location = publication.resolveLocation({
      kind: "cfi",
      value: "epubcfi(/6/4[c2]!/4/2/1:9)"
    });

    expect(location.spineIndex).toBe(1);
    expect(location.href).toBe("OPS/chapter-2.xhtml");
    expect(location.offset).toBe(9);
  });

  it("resolves CFI by package spine index when idref is absent", async () => {
    const publication = await openPublication(buildMinimalEpub());
    const location = publication.resolveLocation({
      kind: "cfi",
      value: "epubcfi(/6/2!/4/2/1:3)"
    });

    expect(location.spineIndex).toBe(0);
    expect(location.href).toBe("OPS/chapter-1.xhtml");
    expect(location.offset).toBe(3);
  });

  it("falls back to first spine item for malformed CFI", async () => {
    const publication = await openPublication(buildMinimalEpub());
    const location = publication.resolveLocation({
      kind: "cfi",
      value: "not-a-cfi"
    });

    expect(location.spineIndex).toBe(0);
    expect(location.href).toBe("OPS/chapter-1.xhtml");
  });
});
