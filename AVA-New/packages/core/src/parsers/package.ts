import { EpubError } from "../errors.js";
import type {
  Landmark,
  ManifestItem,
  PublicationMetadata,
  SpineItemRef
} from "../types.js";
import { resolveRelativePath } from "../utils/path.js";
import { parseXml } from "./xml.js";

interface ParsedPackage {
  metadata: PublicationMetadata;
  manifest: ManifestItem[];
  spine: SpineItemRef[];
  landmarks: Landmark[];
  tocManifestId?: string;
}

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

function stringValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const text = record["#text"];
    if (typeof text === "string") {
      return text;
    }
  }

  return undefined;
}

function firstText(value: unknown): string | undefined {
  const values = toRecordArray(value);
  for (const item of values) {
    const text = stringValue(item);
    if (text) {
      return text;
    }
  }

  if (typeof value === "string") {
    return value;
  }

  return undefined;
}

function textList(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  return toRecordArray(value)
    .map((item) => stringValue(item))
    .filter((item): item is string => typeof item === "string");
}

function tokenList(value: unknown): string[] {
  if (typeof value !== "string") {
    return [];
  }

  return value.split(/\s+/).map((token) => token.trim()).filter(Boolean);
}

function parseMetadata(metadataNode: Record<string, any>): PublicationMetadata {
  const metas = toRecordArray(metadataNode.meta);
  const metaByProperty = new Map<string, string>();

  for (const meta of metas) {
    const property = typeof meta.property === "string" ? meta.property : undefined;
    const content = typeof meta.content === "string" ? meta.content : stringValue(meta);
    if (property && content) {
      metaByProperty.set(property, content);
    }
  }

  return {
    identifier: firstText(metadataNode.identifier),
    title: firstText(metadataNode.title) ?? "Untitled",
    language: firstText(metadataNode.language),
    creators: textList(metadataNode.creator),
    publisher: firstText(metadataNode.publisher),
    published: firstText(metadataNode.date),
    modified: metaByProperty.get("dcterms:modified"),
    description: firstText(metadataNode.description),
    subjects: textList(metadataNode.subject),
    renditionLayout: metaByProperty.get("rendition:layout"),
    renditionFlow: metaByProperty.get("rendition:flow"),
    renditionOrientation: metaByProperty.get("rendition:orientation"),
    renditionSpread: metaByProperty.get("rendition:spread")
  };
}

export function parsePackageDocument(opfXml: string, packagePath: string): ParsedPackage {
  const doc = parseXml(opfXml);
  const pkg = toRecord(doc.package);

  if (!pkg || Object.keys(pkg).length === 0) {
    throw new EpubError("INVALID_PACKAGE", "OPF package element is missing");
  }

  const metadataNode = toRecord(pkg.metadata);
  const manifestNode = toRecord(pkg.manifest);
  const spineNode = toRecord(pkg.spine);
  const guideNode = toRecord(pkg.guide);

  const manifest = toRecordArray(manifestNode.item)
    .map((item): ManifestItem | null => {
      const id = typeof item.id === "string" ? item.id : undefined;
      const href = typeof item.href === "string" ? item.href : undefined;
      const mediaType = typeof item["media-type"] === "string" ? item["media-type"] : undefined;

      if (!id || !href || !mediaType) {
        return null;
      }

      return {
        id,
        href,
        resolvedHref: resolveRelativePath(packagePath, href),
        mediaType,
        properties: tokenList(item.properties),
        fallback: typeof item.fallback === "string" ? item.fallback : undefined
      };
    })
    .filter((item): item is ManifestItem => !!item);

  if (manifest.length === 0) {
    throw new EpubError("INVALID_PACKAGE", "Package manifest has no usable items");
  }

  const manifestById = new Map(manifest.map((item) => [item.id, item]));

  const spine = toRecordArray(spineNode.itemref)
    .map((itemref): SpineItemRef | null => {
      const idref = typeof itemref.idref === "string" ? itemref.idref : undefined;
      if (!idref) {
        return null;
      }

      const manifestItem = manifestById.get(idref);
      if (!manifestItem) {
        return null;
      }

      return {
        idref,
        linear: itemref.linear !== "no",
        properties: tokenList(itemref.properties),
        href: manifestItem.href,
        resolvedHref: manifestItem.resolvedHref,
        mediaType: manifestItem.mediaType
      };
    })
    .filter((item): item is SpineItemRef => !!item);

  if (spine.length === 0) {
    throw new EpubError("INVALID_PACKAGE", "Package spine has no resolvable items");
  }

  const landmarks = toRecordArray(guideNode.reference)
    .map((reference): Landmark | null => {
      const href = typeof reference.href === "string" ? reference.href : undefined;
      if (!href) {
        return null;
      }

      return {
        href: resolveRelativePath(packagePath, href),
        type: typeof reference.type === "string" ? reference.type : undefined,
        title: typeof reference.title === "string" ? reference.title : undefined
      };
    })
    .filter((reference): reference is Landmark => !!reference);

  const tocManifestId = typeof spineNode.toc === "string" ? spineNode.toc : undefined;

  return {
    metadata: parseMetadata(metadataNode),
    manifest,
    spine,
    landmarks,
    tocManifestId
  };
}
