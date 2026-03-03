import { EpubArchive } from "../ingestion/archive.js";
import { parseEpubCfi } from "../locators/cfi.js";
import type {
  Locator,
  Publication,
  PublicationHandle,
  ResolvedLocator,
  SpineItemRef
} from "../types.js";
import { normalizePath, resolveRelativePath, splitHrefAndFragment } from "../utils/path.js";

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class PublicationHandleImpl implements PublicationHandle {
  private destroyed = false;

  constructor(
    private readonly publication: Publication,
    private readonly archive: EpubArchive
  ) {}

  getMetadata() {
    this.assertActive();
    return clone(this.publication.metadata);
  }

  getToc() {
    this.assertActive();
    return clone(this.publication.toc);
  }

  getSpine(): SpineItemRef[] {
    this.assertActive();
    return clone(this.publication.spine);
  }

  getLandmarks() {
    this.assertActive();
    return clone(this.publication.landmarks);
  }

  getPublication(): Publication {
    this.assertActive();
    return clone(this.publication);
  }

  resolveLocation(locator: Locator): ResolvedLocator {
    this.assertActive();
    const spine = this.publication.spine;
    const firstSpine = spine[0];

    if (!firstSpine) {
      return {
        ...locator,
        spineIndex: 0,
        href: "",
        progress: 0
      };
    }

    if (locator.kind === "progress") {
      const raw = Number.parseFloat(locator.value);
      const progress = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
      const index = Math.min(spine.length - 1, Math.floor(progress * spine.length));
      const item = spine[index] ?? firstSpine;

      return {
        ...locator,
        spineIndex: index,
        href: item.resolvedHref,
        progress
      };
    }

    if (locator.kind === "href") {
      const { path } = splitHrefAndFragment(locator.value);
      const resolved = normalizePath(resolveRelativePath(this.publication.packagePath, path));
      const spineIndex = spine.findIndex((item) => item.resolvedHref === resolved);
      const resolvedIndex = spineIndex >= 0 ? spineIndex : 0;
      const progress = spine.length > 0 ? resolvedIndex / spine.length : 0;

      return {
        ...locator,
        spineIndex: resolvedIndex,
        href: spine[resolvedIndex]?.resolvedHref ?? resolved,
        progress
      };
    }

    let fallbackIndex = locator.spineIndex ?? 0;
    let offset = locator.offset;

    const parsedCfi = parseEpubCfi(locator.value);
    if (parsedCfi) {
      const hintedIndex = parsedCfi.idrefHint
        ? spine.findIndex((item) => item.idref === parsedCfi.idrefHint)
        : -1;

      if (hintedIndex >= 0) {
        fallbackIndex = hintedIndex;
      } else if (typeof parsedCfi.packageSpineIndex === "number") {
        fallbackIndex = parsedCfi.packageSpineIndex;
      }

      if (typeof offset !== "number") {
        offset = parsedCfi.characterOffset;
      }
    }

    const clamped = Math.max(0, Math.min(spine.length - 1, fallbackIndex));

    return {
      ...locator,
      offset,
      spineIndex: clamped,
      href: spine[clamped]?.resolvedHref ?? firstSpine.resolvedHref,
      progress: spine.length > 0 ? clamped / spine.length : 0
    };
  }

  getText(path: string): string | undefined {
    this.assertActive();
    return this.archive.getText(path);
  }

  getResource(path: string): Uint8Array | undefined {
    this.assertActive();
    return this.archive.get(path);
  }

  destroy(): void {
    this.destroyed = true;
  }

  private assertActive(): void {
    if (this.destroyed) {
      throw new Error("PublicationHandle has been destroyed");
    }
  }
}
