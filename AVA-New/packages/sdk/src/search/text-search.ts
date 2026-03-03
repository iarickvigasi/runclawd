export function htmlToPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SearchHit {
  offset: number;
  snippet: string;
}

export function findTextHits(
  text: string,
  query: string,
  maxHits: number,
  caseSensitive = false
): SearchHit[] {
  if (!query.trim()) {
    return [];
  }

  const source = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();

  const hits: SearchHit[] = [];
  let cursor = 0;

  while (cursor < source.length && hits.length < maxHits) {
    const found = source.indexOf(needle, cursor);
    if (found < 0) {
      break;
    }

    const start = Math.max(0, found - 45);
    const end = Math.min(text.length, found + needle.length + 45);
    const prefix = start > 0 ? "..." : "";
    const suffix = end < text.length ? "..." : "";

    hits.push({
      offset: found,
      snippet: `${prefix}${text.slice(start, end)}${suffix}`
    });

    cursor = found + Math.max(needle.length, 1);
  }

  return hits;
}
