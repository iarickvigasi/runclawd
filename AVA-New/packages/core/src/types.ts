export type LocatorKind = "cfi" | "href" | "progress";
export type FlowMode = "paged" | "scroll";

export interface Locator {
  kind: LocatorKind;
  value: string;
  spineIndex?: number;
  offset?: number;
}

export interface ResolvedLocator extends Locator {
  spineIndex: number;
  href: string;
  progress: number;
}

export interface Annotation {
  id: string;
  locator: Locator;
  quote: string;
  note?: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityPolicy {
  allowScripts: boolean;
  allowRemoteResources: boolean;
  trustedSources: string[];
  maxResourceSizeMB: number;
}

export interface PublicationMetadata {
  identifier?: string;
  title: string;
  language?: string;
  creators: string[];
  publisher?: string;
  published?: string;
  modified?: string;
  description?: string;
  subjects: string[];
  renditionLayout?: string;
  renditionFlow?: string;
  renditionOrientation?: string;
  renditionSpread?: string;
}

export interface ManifestItem {
  id: string;
  href: string;
  resolvedHref: string;
  mediaType: string;
  properties: string[];
  fallback?: string;
}

export interface SpineItemRef {
  idref: string;
  linear: boolean;
  properties: string[];
  href: string;
  resolvedHref: string;
  mediaType: string;
}

export interface TocItem {
  id?: string;
  label: string;
  href: string;
  children: TocItem[];
}

export interface Landmark {
  type?: string;
  title?: string;
  href: string;
}

export interface Publication {
  packagePath: string;
  metadata: PublicationMetadata;
  manifest: ManifestItem[];
  spine: SpineItemRef[];
  toc: TocItem[];
  landmarks: Landmark[];
}

export interface PublicationHandle {
  getMetadata(): PublicationMetadata;
  getToc(): TocItem[];
  getSpine(): SpineItemRef[];
  getLandmarks(): Landmark[];
  resolveLocation(locator: Locator): ResolvedLocator;
  getText(path: string): string | undefined;
  getResource(path: string): Uint8Array | undefined;
  getPublication(): Publication;
  destroy(): void;
}

export interface FileSystemFileHandleLike {
  getFile(): Promise<Blob>;
}

export type PublicationInput =
  | ArrayBuffer
  | Uint8Array
  | Blob
  | string
  | URL
  | FileSystemFileHandleLike;

export type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export interface OpenPublicationOptions {
  fetcher?: FetchLike;
  securityPolicy?: Partial<SecurityPolicy>;
  sourceId?: string;
}

export interface SyncChangeSet {
  cursor?: string;
  annotations: Annotation[];
  bookmarks: ResolvedLocator[];
  lastLocation?: ResolvedLocator;
}

export interface SyncPullResult {
  cursor?: string;
  changes: SyncChangeSet;
}

export interface SyncPushResult {
  cursor?: string;
  accepted: boolean;
}

export interface SyncAdapter {
  pull(sinceCursor?: string): Promise<SyncPullResult>;
  push(changes: SyncChangeSet): Promise<SyncPushResult>;
  merge(local: SyncChangeSet, remote: SyncChangeSet): SyncChangeSet;
}

export interface AIRequest {
  id: string;
  text: string;
  locator?: ResolvedLocator;
  language?: string;
  options?: Record<string, unknown>;
}

export interface AIResult {
  id: string;
  output: string;
  metadata?: Record<string, unknown>;
}

export interface AIAdapter {
  narrate(request: AIRequest): Promise<AIResult>;
  translate(request: AIRequest): Promise<AIResult>;
  explain(request: AIRequest): Promise<AIResult>;
  cancel(taskId: string): Promise<void>;
}
