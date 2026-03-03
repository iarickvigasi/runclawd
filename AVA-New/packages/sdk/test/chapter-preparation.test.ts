import { describe, expect, it } from "vitest";
import type { PublicationHandle, SecurityPolicy } from "@ava/epub-core";
import { rewriteCssUrlReferences } from "../src/controller/chapter-preparation.js";

const publication = {} as PublicationHandle;
const strictPolicy: SecurityPolicy = {
  allowScripts: false,
  allowRemoteResources: false,
  trustedSources: [],
  maxResourceSizeMB: 20
};

describe("rewriteCssUrlReferences", () => {
  it("blocks remote css resources when remote loading is disabled", () => {
    const resources = {
      resolve: () => undefined,
      clear: () => {}
    };

    const output = rewriteCssUrlReferences(
      `body { background-image: url(https://cdn.example.com/bg.png); }`,
      "OPS/chapter-1.xhtml",
      publication,
      strictPolicy,
      resources as any
    );

    expect(output).toContain(`url("")`);
  });

  it("rewrites local css resources to resolved blob URLs", () => {
    const resources = {
      resolve: (path: string) => (path === "OPS/images/bg.png" ? "blob:ava-bg" : undefined),
      clear: () => {}
    };

    const output = rewriteCssUrlReferences(
      `div { background: url("images/bg.png#frag"); }`,
      "OPS/chapter-1.xhtml",
      publication,
      strictPolicy,
      resources as any
    );

    expect(output).toContain(`url("blob:ava-bg#frag")`);
  });
});
