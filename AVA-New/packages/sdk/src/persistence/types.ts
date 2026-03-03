import type { Annotation, ResolvedLocator } from "@ava/epub-core";

export interface ReaderStateStore {
  getLastLocation(publicationId: string): Promise<ResolvedLocator | undefined>;
  setLastLocation(publicationId: string, location: ResolvedLocator): Promise<void>;
  listAnnotations(publicationId: string): Promise<Annotation[]>;
  upsertAnnotation(publicationId: string, annotation: Annotation): Promise<void>;
  removeAnnotation(publicationId: string, annotationId: string): Promise<void>;
}
