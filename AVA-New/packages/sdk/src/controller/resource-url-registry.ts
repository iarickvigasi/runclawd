import type { PublicationHandle } from "@ava/epub-core";

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".vtt": "text/vtt",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf"
};

function extension(path: string): string {
  const querySplit = path.split("?");
  const cleanPath = (querySplit[0] ?? "").split("#")[0] ?? "";
  const index = cleanPath.lastIndexOf(".");
  return index >= 0 ? cleanPath.slice(index).toLowerCase() : "";
}

function contentTypeFor(path: string): string {
  return CONTENT_TYPES[extension(path)] ?? "application/octet-stream";
}

export class ResourceUrlRegistry {
  private readonly map = new Map<string, string>();

  resolve(path: string, publication: PublicationHandle): string | undefined {
    const existing = this.map.get(path);
    if (existing) {
      return existing;
    }

    const content = publication.getResource(path);
    if (!content) {
      return undefined;
    }

    const byteView = new Uint8Array(content);
    const arrayBuffer = byteView.buffer.slice(
      byteView.byteOffset,
      byteView.byteOffset + byteView.byteLength
    );
    const blob = new Blob([arrayBuffer], { type: contentTypeFor(path) });
    const url = URL.createObjectURL(blob);
    this.map.set(path, url);
    return url;
  }

  clear(): void {
    for (const url of this.map.values()) {
      URL.revokeObjectURL(url);
    }

    this.map.clear();
  }
}
