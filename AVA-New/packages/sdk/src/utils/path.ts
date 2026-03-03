export function normalizePath(path: string): string {
  const cleaned = path.replace(/\\/g, "/");
  const out: string[] = [];

  for (const segment of cleaned.split("/")) {
    if (!segment || segment === ".") {
      continue;
    }
    if (segment === "..") {
      out.pop();
      continue;
    }
    out.push(segment);
  }

  return out.join("/");
}

function dirname(path: string): string {
  const normalized = normalizePath(path);
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(0, idx) : "";
}

export function resolveRelativePath(basePath: string, href: string): string {
  if (/^[a-zA-Z][a-zA-Z+.-]*:/.test(href) || href.startsWith("//")) {
    return href;
  }

  if (href.startsWith("/")) {
    return normalizePath(href.slice(1));
  }

  const baseDir = dirname(basePath);
  return normalizePath(baseDir ? `${baseDir}/${href}` : href);
}

export function splitHrefAndFragment(href: string): { path: string; fragment?: string } {
  const [pathPart, fragmentPart] = href.split("#", 2);
  return {
    path: pathPart ?? "",
    fragment: fragmentPart || undefined
  };
}

export function isRemotePath(path: string): boolean {
  return /^[a-zA-Z][a-zA-Z+.-]*:/.test(path) || path.startsWith("//");
}
