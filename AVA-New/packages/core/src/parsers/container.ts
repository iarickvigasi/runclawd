import { EpubError } from "../errors.js";
import { asArray } from "../utils/collections.js";
import { normalizePath } from "../utils/path.js";
import { parseXml } from "./xml.js";

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function parseContainerXml(containerXml: string): string {
  const doc = parseXml(containerXml);
  const container = toRecord(doc.container);
  const rootfiles = toRecord(container.rootfiles);
  const rootfileCandidates = asArray<Record<string, unknown>>(
    rootfiles.rootfile as Record<string, unknown> | Record<string, unknown>[] | undefined
  );
  const rootfile = rootfileCandidates[0];

  if (!rootfile || typeof rootfile["full-path"] !== "string") {
    throw new EpubError("MISSING_PACKAGE", "container.xml does not expose a package path");
  }

  return normalizePath(rootfile["full-path"]);
}
