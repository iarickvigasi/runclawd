import { unzipSync } from "fflate";
import { EpubError } from "../errors.js";
import { normalizePath } from "../utils/path.js";

export class EpubArchive {
  private readonly entries: Map<string, Uint8Array>;
  private readonly decoder = new TextDecoder("utf-8");

  constructor(entries: Map<string, Uint8Array>) {
    this.entries = entries;
  }

  listEntries(): string[] {
    return [...this.entries.keys()];
  }

  get(path: string): Uint8Array | undefined {
    return this.entries.get(normalizePath(path));
  }

  getText(path: string): string | undefined {
    const data = this.get(path);
    if (!data) {
      return undefined;
    }

    return this.decoder.decode(data);
  }
}

export function decodeArchive(
  buffer: ArrayBuffer,
  maxResourceSizeMB: number
): EpubArchive {
  const maxBytes = maxResourceSizeMB * 1024 * 1024;
  const zipped = unzipSync(new Uint8Array(buffer));
  const entries = new Map<string, Uint8Array>();

  for (const [rawPath, content] of Object.entries(zipped)) {
    if (!rawPath || rawPath.endsWith("/")) {
      continue;
    }

    if (content.byteLength > maxBytes) {
      throw new EpubError(
        "RESOURCE_TOO_LARGE",
        `Archive resource exceeded max size: ${rawPath}`
      );
    }

    entries.set(normalizePath(rawPath), content);
  }

  if (entries.size === 0) {
    throw new EpubError("EMPTY_ARCHIVE", "EPUB archive has no file entries");
  }

  return new EpubArchive(entries);
}
