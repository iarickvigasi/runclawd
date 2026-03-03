import type { Annotation, ResolvedLocator } from "@ava/epub-core";
import type { ReaderStateStore } from "./types.js";

const DATABASE_NAME = "ava-reader-state";
const DATABASE_VERSION = 1;
const LOCATIONS_STORE = "locations";
const ANNOTATIONS_STORE = "annotations";

interface LocationRecord {
  publicationId: string;
  location: ResolvedLocator;
}

interface AnnotationRecord {
  publicationId: string;
  annotation: Annotation;
}

export class IndexedDbReaderStateStore implements ReaderStateStore {
  private dbPromise?: Promise<IDBDatabase>;

  async getLastLocation(publicationId: string): Promise<ResolvedLocator | undefined> {
    const db = await this.getDb();
    const tx = db.transaction(LOCATIONS_STORE, "readonly");
    const store = tx.objectStore(LOCATIONS_STORE);
    const row = await requestAsPromise<LocationRecord | undefined>(store.get(publicationId));
    await transactionDone(tx);

    return row?.location ? structuredClone(row.location) : undefined;
  }

  async setLastLocation(publicationId: string, location: ResolvedLocator): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(LOCATIONS_STORE, "readwrite");
    const store = tx.objectStore(LOCATIONS_STORE);
    store.put({ publicationId, location: structuredClone(location) } satisfies LocationRecord);
    await transactionDone(tx);
  }

  async listAnnotations(publicationId: string): Promise<Annotation[]> {
    const db = await this.getDb();
    const tx = db.transaction(ANNOTATIONS_STORE, "readonly");
    const store = tx.objectStore(ANNOTATIONS_STORE);
    const index = store.index("by_publication");
    const rows = await requestAsPromise<AnnotationRecord[]>(index.getAll(publicationId));
    await transactionDone(tx);

    return (rows ?? []).map((row) => structuredClone(row.annotation));
  }

  async upsertAnnotation(publicationId: string, annotation: Annotation): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(ANNOTATIONS_STORE, "readwrite");
    const store = tx.objectStore(ANNOTATIONS_STORE);
    const record = {
      publicationId,
      annotation: structuredClone(annotation)
    } satisfies AnnotationRecord;

    store.put(record, `${publicationId}:${annotation.id}`);
    await transactionDone(tx);
  }

  async removeAnnotation(publicationId: string, annotationId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(ANNOTATIONS_STORE, "readwrite");
    const store = tx.objectStore(ANNOTATIONS_STORE);
    store.delete(`${publicationId}:${annotationId}`);
    await transactionDone(tx);
  }

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      if (typeof indexedDB === "undefined") {
        throw new Error("IndexedDB is not available in this runtime");
      }

      this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

        request.onerror = () => {
          reject(request.error ?? new Error("Could not open IndexedDB"));
        };

        request.onupgradeneeded = () => {
          const db = request.result;

          if (!db.objectStoreNames.contains(LOCATIONS_STORE)) {
            db.createObjectStore(LOCATIONS_STORE, { keyPath: "publicationId" });
          }

          if (!db.objectStoreNames.contains(ANNOTATIONS_STORE)) {
            const annotationStore = db.createObjectStore(ANNOTATIONS_STORE);
            annotationStore.createIndex("by_publication", "publicationId", { unique: false });
          }
        };

        request.onsuccess = () => {
          resolve(request.result);
        };
      });
    }

    return this.dbPromise;
  }
}

function requestAsPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
    request.onsuccess = () => resolve(request.result);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
  });
}
