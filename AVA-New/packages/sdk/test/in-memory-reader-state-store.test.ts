import { describe, expect, it } from "vitest";
import { InMemoryReaderStateStore } from "../src/persistence/in-memory-reader-state-store.js";

describe("InMemoryReaderStateStore", () => {
  it("stores and retrieves location + annotations per publication", async () => {
    const store = new InMemoryReaderStateStore();

    await store.setLastLocation("book-1", {
      kind: "href",
      value: "OPS/chapter-1.xhtml",
      href: "OPS/chapter-1.xhtml",
      spineIndex: 0,
      progress: 0
    });

    await store.upsertAnnotation("book-1", {
      id: "ann-1",
      locator: { kind: "href", value: "OPS/chapter-1.xhtml" },
      quote: "Hello",
      createdAt: "2026-03-03T10:00:00Z",
      updatedAt: "2026-03-03T10:00:00Z"
    });

    const location = await store.getLastLocation("book-1");
    const annotations = await store.listAnnotations("book-1");

    expect(location?.href).toBe("OPS/chapter-1.xhtml");
    expect(annotations).toHaveLength(1);
    expect(annotations[0]?.id).toBe("ann-1");

    await store.removeAnnotation("book-1", "ann-1");
    expect(await store.listAnnotations("book-1")).toEqual([]);
  });
});
