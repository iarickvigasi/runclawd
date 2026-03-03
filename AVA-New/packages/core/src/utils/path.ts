export function normalizePath(path: string): string {
  const cleaned = path.replace(/\\/g, "/").trim();
  const segments = cleaned.split("/");
  const output: string[] = [];

  for (const segment of segments) {
    if (!segment || segment === ".") {
      continue;
    }

    if (segment === "..") {
      output.pop();
      continue;
    }

    output.push(segment);
  }

  return output.join("/");
}

export function dirname(path: string): string {
  const normalized = normalizePath(path);
  const index = normalized.lastIndexOf("/");

  if (index < 0) {
    return "";
  }

  return normalized.slice(0, index);
}

export function resolveRelativePath(basePath: string, href: string): string {
  const withoutQuery = href.split("?")[0] ?? "";
  const withoutFragment = withoutQuery.split("#")[0] ?? "";

  if (withoutFragment.startsWith("/")) {
    return normalizePath(withoutFragment.slice(1));
  }

  if (/^[a-zA-Z][a-zA-Z+.-]*:/.test(withoutFragment) || withoutFragment.startsWith("//")) {
    return withoutFragment;
  }

  const baseDir = dirname(basePath);
  return normalizePath(baseDir ? `${baseDir}/${withoutFragment}` : withoutFragment);
}

export function splitHrefAndFragment(href: string): { path: string; fragment?: string } {
  const [pathPart, fragmentPart] = href.split("#", 2);
  const path = pathPart ?? "";
  const fragment = fragmentPart || undefined;

  return {
    path,
    fragment
  };
}

export function isRemotePath(path: string): boolean {
  return /^[a-zA-Z][a-zA-Z+.-]*:/.test(path) || path.startsWith("//");
}
