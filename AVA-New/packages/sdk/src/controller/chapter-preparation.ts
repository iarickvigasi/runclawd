import type { PublicationHandle, SecurityPolicy } from "@ava/epub-core";
import {
  isRemotePath,
  resolveRelativePath,
  splitHrefAndFragment
} from "../utils/path.js";
import { ResourceUrlRegistry } from "./resource-url-registry.js";

const ASSET_SELECTORS: Array<{ selector: string; attribute: "src" | "href" }> = [
  { selector: "img[src],audio[src],video[src],source[src],track[src],iframe[src]", attribute: "src" },
  { selector: "link[href]", attribute: "href" }
];

function removeInlineEventHandlers(document: Document): void {
  const all = document.querySelectorAll<HTMLElement>("*");
  for (const element of all) {
    for (const attribute of [...element.attributes]) {
      if (attribute.name.toLowerCase().startsWith("on")) {
        element.removeAttribute(attribute.name);
      }
    }
  }
}

export function rewriteCssUrlReferences(
  cssText: string,
  chapterPath: string,
  publication: PublicationHandle,
  policy: SecurityPolicy,
  resources: ResourceUrlRegistry
): string {
  return cssText.replace(/url\(([^)]+)\)/gi, (_match, rawValue: string) => {
    const value = rawValue.trim().replace(/^['"]|['"]$/g, "");
    if (!value || value.startsWith("#") || value.startsWith("data:")) {
      return `url(${rawValue})`;
    }

    const { path: rawPath, fragment } = splitHrefAndFragment(value);

    if (isRemotePath(rawPath)) {
      return policy.allowRemoteResources ? `url("${value}")` : "url(\"\")";
    }

    const resolvedPath = resolveRelativePath(chapterPath, rawPath);
    const resolvedUrl = resources.resolve(resolvedPath, publication);
    if (!resolvedUrl) {
      return `url(${rawValue})`;
    }

    return `url("${fragment ? `${resolvedUrl}#${fragment}` : resolvedUrl}")`;
  });
}

export function prepareChapterHtml(
  sourceHtml: string,
  chapterPath: string,
  publication: PublicationHandle,
  policy: SecurityPolicy,
  resources: ResourceUrlRegistry
): string {
  if (typeof DOMParser === "undefined") {
    return sourceHtml;
  }

  const parser = new DOMParser();
  const isXhtml = /xmlns\s*=\s*"http:\/\/www\.w3\.org\/1999\/xhtml"/i.test(sourceHtml);
  const mimeType = isXhtml ? "application/xhtml+xml" : "text/html";
  const document = parser.parseFromString(sourceHtml, mimeType);

  if (document.querySelector("parsererror")) {
    return sourceHtml;
  }

  if (!policy.allowScripts) {
    document.querySelectorAll("script").forEach((node) => node.remove());
    removeInlineEventHandlers(document);
  }

  document.querySelectorAll("style").forEach((styleElement) => {
    styleElement.textContent = rewriteCssUrlReferences(
      styleElement.textContent ?? "",
      chapterPath,
      publication,
      policy,
      resources
    );
  });

  document.querySelectorAll<HTMLElement>("[style]").forEach((element) => {
    const style = element.getAttribute("style");
    if (!style) {
      return;
    }

    const rewritten = rewriteCssUrlReferences(
      style,
      chapterPath,
      publication,
      policy,
      resources
    );
    element.setAttribute("style", rewritten);
  });

  for (const { selector, attribute } of ASSET_SELECTORS) {
    const elements = document.querySelectorAll<HTMLElement>(selector);
    for (const element of elements) {
      const rawValue = element.getAttribute(attribute);
      if (!rawValue) {
        continue;
      }

      const { path: rawPath, fragment } = splitHrefAndFragment(rawValue);
      if (!rawPath || rawPath.startsWith("data:")) {
        continue;
      }

      if (isRemotePath(rawPath)) {
        if (!policy.allowRemoteResources) {
          element.removeAttribute(attribute);
        }
        continue;
      }

      const resolvedPath = resolveRelativePath(chapterPath, rawPath);
      const url = resources.resolve(resolvedPath, publication);
      if (!url) {
        continue;
      }

      element.setAttribute(attribute, fragment ? `${url}#${fragment}` : url);
    }
  }

  return new XMLSerializer().serializeToString(document);
}
