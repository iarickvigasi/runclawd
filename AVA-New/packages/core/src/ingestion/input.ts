import { EpubError } from "../errors.js";
import type { FetchLike, PublicationInput } from "../types.js";

function isFileHandleLike(input: unknown): input is { getFile(): Promise<Blob> } {
  return !!input && typeof input === "object" && "getFile" in input;
}

export async function readInputAsArrayBuffer(
  input: PublicationInput,
  fetcher: FetchLike = fetch
): Promise<ArrayBuffer> {
  if (input instanceof ArrayBuffer) {
    return input;
  }

  if (input instanceof Uint8Array) {
    return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
  }

  if (typeof Blob !== "undefined" && input instanceof Blob) {
    return input.arrayBuffer();
  }

  if (typeof input === "string" || input instanceof URL) {
    const response = await fetcher(input);
    if (!response.ok) {
      throw new EpubError("FETCH_FAILED", `Could not fetch EPUB resource: ${response.status}`);
    }

    return response.arrayBuffer();
  }

  if (isFileHandleLike(input)) {
    const file = await input.getFile();
    return file.arrayBuffer();
  }

  throw new EpubError("UNSUPPORTED_INPUT", "Unsupported EPUB input type");
}
