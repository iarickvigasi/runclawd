import type { Annotation, ResolvedLocator } from "@ava/epub-core";
import type { ReaderStateStore } from "./types.js";

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class InMemoryReaderStateStore implements ReaderStateStore {
  private locations = new Map<string, ResolvedLocator>();
  private annotations = new Map<string, Map<string, Annotation>>();

  async getLastLocation(publicationId: string): Promise<ResolvedLocator | undefined> {
    const location = this.locations.get(publicationId);
    return location ? clone(location) : undefined;
  }

  async setLastLocation(publicationId: string, location: ResolvedLocator): Promise<void> {
    this.locations.set(publicationId, clone(location));
  }

  async listAnnotations(publicationId: string): Promise<Annotation[]> {
    const records = this.annotations.get(publicationId);
    if (!records) {
      return [];
    }

    return [...records.values()].map((annotation) => clone(annotation));
  }

  async upsertAnnotation(publicationId: string, annotation: Annotation): Promise<void> {
    const byId = this.annotations.get(publicationId) ?? new Map<string, Annotation>();
    byId.set(annotation.id, clone(annotation));
    this.annotations.set(publicationId, byId);
  }

  async removeAnnotation(publicationId: string, annotationId: string): Promise<void> {
    const byId = this.annotations.get(publicationId);
    if (!byId) {
      return;
    }

    byId.delete(annotationId);
    if (byId.size === 0) {
      this.annotations.delete(publicationId);
    }
  }
}
