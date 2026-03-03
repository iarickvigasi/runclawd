import type { TocItem } from "../types.js";
import { resolveRelativePath } from "../utils/path.js";
import { parseXml } from "./xml.js";

function toRecord(value: unknown): Record<string, any> {
  return value && typeof value === "object" ? (value as Record<string, any>) : {};
}

function toRecordArray(value: unknown): Record<string, any>[] {
  if (Array.isArray(value)) {
    return value.map((item) => toRecord(item));
  }

  if (value && typeof value === "object") {
    return [value as Record<string, any>];
  }

  return [];
}

function textContent(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value.map((item) => textContent(item)).filter(Boolean).join(" ").trim();
  }

  if (!value || typeof value !== "object") {
    return "";
  }

  const record = value as Record<string, unknown>;
  const parts: string[] = [];

  for (const [key, item] of Object.entries(record)) {
    if (key === "#text" && typeof item === "string") {
      parts.push(item.trim());
      continue;
    }

    if (typeof item === "string") {
      continue;
    }

    parts.push(textContent(item));
  }

  return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

function collectByName(node: unknown, key: string, output: Record<string, any>[]): void {
  if (!node || typeof node !== "object") {
    return;
  }

  if (Array.isArray(node)) {
    for (const child of node) {
      collectByName(child, key, output);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (key in record) {
    output.push(...toRecordArray(record[key]));
  }

  for (const value of Object.values(record)) {
    collectByName(value, key, output);
  }
}

function parseNavOl(value: unknown, navPath: string): TocItem[] {
  const ol = toRecordArray(value)[0];
  if (!ol) {
    return [];
  }

  return toRecordArray(ol.li)
    .map((li) => {
      const anchor = toRecordArray(li.a)[0];
      const span = toRecordArray(li.span)[0];
      const target = anchor || span || li;
      const hrefRaw = typeof anchor?.href === "string" ? anchor.href : "";
      const href = hrefRaw ? resolveRelativePath(navPath, hrefRaw) : "";
      const children = parseNavOl(li.ol, navPath);

      const tocItem: TocItem = {
        label: textContent(target) || "Untitled",
        href,
        children
      };

      if (href) {
        tocItem.id = href;
      }

      return tocItem;
    })
    .filter((item) => item.href || item.children.length > 0);
}

export function parseNavDocument(navXml: string, navPath: string): TocItem[] {
  const doc = parseXml(navXml);
  const navNodes: Record<string, any>[] = [];
  collectByName(doc, "nav", navNodes);

  if (navNodes.length === 0) {
    return [];
  }

  const tocNav =
    navNodes.find((node) => {
      const navType =
        (typeof node.type === "string" ? node.type : undefined) ??
        (typeof node["epub:type"] === "string" ? node["epub:type"] : undefined);
      return navType?.split(/\s+/).includes("toc") ?? false;
    }) ?? navNodes[0];

  return parseNavOl(tocNav.ol, navPath);
}

function parseNcxNode(node: Record<string, any>, ncxPath: string): TocItem {
  const navLabel = toRecordArray(node.navLabel)[0];
  const content = toRecordArray(node.content)[0];
  const hrefRaw = typeof content?.src === "string" ? content.src : "";
  const href = hrefRaw ? resolveRelativePath(ncxPath, hrefRaw) : "";

  const tocItem: TocItem = {
    label: textContent(navLabel?.text ?? navLabel) || "Untitled",
    href,
    children: toRecordArray(node.navPoint).map((child) => parseNcxNode(child, ncxPath))
  };

  const id = typeof node.id === "string" ? node.id : undefined;
  if (id || href) {
    tocItem.id = id ?? href;
  }

  return tocItem;
}

export function parseNcxDocument(ncxXml: string, ncxPath: string): TocItem[] {
  const doc = parseXml(ncxXml);
  const ncx = toRecord(doc.ncx);
  const navMap = toRecord(ncx.navMap);

  return toRecordArray(navMap.navPoint)
    .map((node) => parseNcxNode(node, ncxPath))
    .filter((node) => node.href || node.children.length > 0);
}
