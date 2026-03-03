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
        </manifest>
        <spine>
          <itemref idref="c1" />
        </spine>
      </package>`),
    "OPS/nav.xhtml": strToU8(`<?xml version="1.0" encoding="utf-8"?>
      <html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
      <body>
        <nav epub:type="toc">
          <ol>
            <li><a href="chapter-1.xhtml">Chapter 1</a></li>
          </ol>
        </nav>
      </body>
      </html>`),
    "OPS/chapter-1.xhtml": strToU8(`<?xml version="1.0" encoding="utf-8"?>
      <html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Ch 1</title></head>
      <body><h1>Hello</h1><p>World</p></body>
      </html>`)
  };

  return zipSync(files);
}

describe("openPublication", () => {
  it("parses metadata, spine and toc", async () => {
    const publication = await openPublication(buildMinimalEpub());

    expect(publication.getMetadata().title).toBe("Test Book");
    expect(publication.getSpine()).toHaveLength(1);
    expect(publication.getToc()[0]?.label).toBe("Chapter 1");

    const location = publication.resolveLocation({
      kind: "href",
      value: "OPS/chapter-1.xhtml"
    });

    expect(location.spineIndex).toBe(0);
    expect(publication.getText("OPS/chapter-1.xhtml")).toContain("Hello");
  });
});
