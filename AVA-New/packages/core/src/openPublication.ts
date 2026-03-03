import { EpubError } from "./errors.js";
import { decodeArchive } from "./ingestion/archive.js";
import { readInputAsArrayBuffer } from "./ingestion/input.js";
import { PublicationHandleImpl } from "./model/publication.js";
import { parseContainerXml } from "./parsers/container.js";
import { parsePackageDocument } from "./parsers/package.js";
import { parseNavDocument, parseNcxDocument } from "./parsers/toc.js";
import { resolveSecurityPolicy } from "./security/policy.js";
import type {
  OpenPublicationOptions,
  Publication,
  PublicationHandle,
  PublicationInput,
  TocItem
} from "./types.js";

async function resolveToc(
  packageDoc: ReturnType<typeof parsePackageDocument>,
  archive: ReturnType<typeof decodeArchive>
): Promise<TocItem[]> {
  const navItem = packageDoc.manifest.find((item) => item.properties.includes("nav"));

  if (navItem) {
    const navXml = archive.getText(navItem.resolvedHref);
    if (navXml) {
      const navToc = parseNavDocument(navXml, navItem.resolvedHref);
      if (navToc.length > 0) {
        return navToc;
      }
    }
  }

  if (packageDoc.tocManifestId) {
    const ncxItem = packageDoc.manifest.find((item) => item.id === packageDoc.tocManifestId);
    if (ncxItem) {
      const ncxXml = archive.getText(ncxItem.resolvedHref);
      if (ncxXml) {
        const ncxToc = parseNcxDocument(ncxXml, ncxItem.resolvedHref);
        if (ncxToc.length > 0) {
          return ncxToc;
        }
      }
    }
  }

  const fallbackNcx = packageDoc.manifest.find(
    (item) => item.mediaType === "application/x-dtbncx+xml"
  );

  if (fallbackNcx) {
    const ncxXml = archive.getText(fallbackNcx.resolvedHref);
    if (ncxXml) {
      return parseNcxDocument(ncxXml, fallbackNcx.resolvedHref);
    }
  }

  return [];
}

export async function openPublication(
  input: PublicationInput,
  options: OpenPublicationOptions = {}
): Promise<PublicationHandle> {
  const security = resolveSecurityPolicy(options.securityPolicy);
  const arrayBuffer = await readInputAsArrayBuffer(input, options.fetcher);
  const archive = decodeArchive(arrayBuffer, security.maxResourceSizeMB);

  const mimetype = archive.getText("mimetype")?.trim();
  if (mimetype && mimetype !== "application/epub+zip") {
    throw new EpubError("INVALID_MIMETYPE", `Unexpected EPUB mimetype: ${mimetype}`);
  }

  const containerXml = archive.getText("META-INF/container.xml");
  if (!containerXml) {
    throw new EpubError("MISSING_CONTAINER", "META-INF/container.xml is missing");
  }

  const packagePath = parseContainerXml(containerXml);
  const opfXml = archive.getText(packagePath);

  if (!opfXml) {
    throw new EpubError("MISSING_PACKAGE", `Package document not found at ${packagePath}`);
  }

  const packageDoc = parsePackageDocument(opfXml, packagePath);
  const toc = await resolveToc(packageDoc, archive);

  const publication: Publication = {
    packagePath,
    metadata: packageDoc.metadata,
    manifest: packageDoc.manifest,
    spine: packageDoc.spine,
    toc,
    landmarks: packageDoc.landmarks
  };

  return new PublicationHandleImpl(publication, archive);
}
