import { describe, expect, it } from "vitest";
import { findTextHits, htmlToPlainText } from "../src/search/text-search.js";

describe("htmlToPlainText", () => {
  it("strips tags and script/style content", () => {
    const html = `<style>.x{}</style><h1>Hello</h1><script>alert(1)</script><p>World</p>`;
    expect(htmlToPlainText(html)).toBe("Hello World");
  });
});

describe("findTextHits", () => {
  it("returns snippets with offsets", () => {
    const text = "Alpha beta gamma beta";
    const hits = findTextHits(text, "beta", 10, false);

    expect(hits).toHaveLength(2);
    expect(hits[0]?.offset).toBe(6);
    expect(hits[1]?.offset).toBe(17);
  });
});
