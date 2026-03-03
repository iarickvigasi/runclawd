import {
  type Annotation,
  type FlowMode,
  type Locator,
  type PublicationHandle,
  type ResolvedLocator,
  type SecurityPolicy,
  resolveSecurityPolicy
} from "@ava/epub-core";
import { EventEmitter } from "../events/event-emitter.js";
import { IframeRenderer } from "../renderer/iframe-renderer.js";
import type { ReaderEventMap, ReaderMountConfig, ThemeConfig } from "../types.js";
import { prepareChapterHtml } from "./chapter-preparation.js";
import { DEFAULT_THEME } from "./default-theme.js";
import { ResourceUrlRegistry } from "./resource-url-registry.js";
import { splitHrefAndFragment } from "../utils/path.js";
import type { ReaderStateStore } from "../persistence/types.js";
import { findTextHits, htmlToPlainText } from "../search/text-search.js";
import type { SearchOptions, SearchResult } from "../types.js";

export class ReaderController {
  private publication?: PublicationHandle;
  private host?: HTMLElement;
  private flowMode: FlowMode = "paged";
  private theme: ThemeConfig = DEFAULT_THEME;
  private securityPolicy: SecurityPolicy = resolveSecurityPolicy();
  private renderer?: IframeRenderer;
  private events = new EventEmitter<ReaderEventMap>();
  private resources = new ResourceUrlRegistry();
  private currentSpineIndex = 0;
  private currentLocation?: ResolvedLocator;
  private publicationId?: string;
  private stateStore?: ReaderStateStore;

  async mount(host: HTMLElement, config: ReaderMountConfig): Promise<void> {
    this.host = host;
    this.publication = config.publication;
    this.stateStore = config.stateStore;
    this.publicationId =
      config.publicationId ??
      config.publication.getMetadata().identifier ??
      config.publication.getMetadata().title;
    this.flowMode = config.flowMode ?? "paged";
    this.theme = {
      ...DEFAULT_THEME,
      ...config.theme
    };
    this.securityPolicy = resolveSecurityPolicy(config.securityPolicy);

    this.renderer?.destroy();
    this.renderer = new IframeRenderer(this.theme, this.securityPolicy);
    this.renderer.setFlowMode(this.flowMode);
    this.renderer.mount(host);

    let initialLocator = config.initialLocator;

    if (!initialLocator && config.restoreLastLocation !== false) {
      initialLocator = await this.readStoredLocation();
    }

    if (!initialLocator) {
      initialLocator = {
        kind: "progress",
        value: "0"
      } satisfies Locator;
    }

    await this.goTo(initialLocator);
  }

  async goTo(locator: Locator): Promise<ResolvedLocator> {
    this.ensureReady();

    const resolved = this.publication!.resolveLocation(locator);
    this.currentSpineIndex = resolved.spineIndex;

    const fragment =
      locator.kind === "href" ? splitHrefAndFragment(locator.value).fragment : undefined;

    await this.renderSpineIndex(this.currentSpineIndex, fragment);
    this.currentLocation = resolved;
    this.events.emit("locationChange", resolved);
    await this.persistLocation(resolved);
    return resolved;
  }

  async next(): Promise<boolean> {
    this.ensureReady();

    if (this.renderer!.next()) {
      return true;
    }

    const spine = this.publication!.getSpine();
    if (this.currentSpineIndex >= spine.length - 1) {
      return false;
    }

    this.currentSpineIndex += 1;
    await this.renderSpineIndex(this.currentSpineIndex);
    const location: ResolvedLocator = {
      kind: "href",
      value: spine[this.currentSpineIndex]!.resolvedHref,
      href: spine[this.currentSpineIndex]!.resolvedHref,
      spineIndex: this.currentSpineIndex,
      progress: this.currentSpineIndex / spine.length
    };
    this.currentLocation = location;
    this.events.emit("locationChange", location);
    await this.persistLocation(location);

    return true;
  }

  async prev(): Promise<boolean> {
    this.ensureReady();

    if (this.renderer!.prev()) {
      return true;
    }

    if (this.currentSpineIndex <= 0) {
      return false;
    }

    this.currentSpineIndex -= 1;
    await this.renderSpineIndex(this.currentSpineIndex);

    const spine = this.publication!.getSpine();
    const location: ResolvedLocator = {
      kind: "href",
      value: spine[this.currentSpineIndex]!.resolvedHref,
      href: spine[this.currentSpineIndex]!.resolvedHref,
      spineIndex: this.currentSpineIndex,
      progress: this.currentSpineIndex / spine.length
    };
    this.currentLocation = location;
    this.events.emit("locationChange", location);
    await this.persistLocation(location);

    return true;
  }

  setTheme(theme: Partial<ThemeConfig>): void {
    this.theme = { ...this.theme, ...theme };
    this.renderer?.setTheme(this.theme);
    this.events.emit("themeChange", this.theme);

    void this.renderSpineIndex(this.currentSpineIndex).catch((error) => {
      this.emitError(error);
    });
  }

  setFlowMode(flowMode: FlowMode): void {
    this.flowMode = flowMode;
    this.renderer?.setFlowMode(flowMode);
    this.events.emit("flowModeChange", flowMode);

    void this.renderSpineIndex(this.currentSpineIndex).catch((error) => {
      this.emitError(error);
    });
  }

  on<TKey extends keyof ReaderEventMap>(
    eventName: TKey,
    handler: (event: ReaderEventMap[TKey]) => void
  ): () => void {
    return this.events.on(eventName, handler);
  }

  getCurrentLocation(): ResolvedLocator | undefined {
    return this.currentLocation ? structuredClone(this.currentLocation) : undefined;
  }

  async getAnnotations(): Promise<Annotation[]> {
    if (!this.stateStore || !this.publicationId) {
      return [];
    }

    return this.stateStore.listAnnotations(this.publicationId);
  }

  search(query: string, options: SearchOptions = {}): SearchResult[] {
    this.ensureReady();

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return [];
    }

    const limit = Math.max(1, options.limit ?? 50);
    const results: SearchResult[] = [];
    const spine = this.publication!.getSpine();

    for (let index = 0; index < spine.length; index += 1) {
      if (results.length >= limit) {
        break;
      }

      const item = spine[index];
      if (!item) {
        continue;
      }

      const chapter = this.publication!.getText(item.resolvedHref);
      if (!chapter) {
        continue;
      }

      const plainText = htmlToPlainText(chapter);
      const remaining = limit - results.length;
      const hits = findTextHits(plainText, trimmedQuery, remaining, options.caseSensitive);

      for (const hit of hits) {
        results.push({
          locator: {
            kind: "href",
            value: item.resolvedHref,
            spineIndex: index,
            offset: hit.offset
          },
          spineIndex: index,
          href: item.resolvedHref,
          snippet: hit.snippet
        });
      }
    }

    return results;
  }

  async saveAnnotation(annotation: Annotation): Promise<void> {
    if (!this.stateStore || !this.publicationId) {
      throw new Error("ReaderController stateStore is not configured");
    }

    await this.stateStore.upsertAnnotation(this.publicationId, annotation);
  }

  async removeAnnotation(annotationId: string): Promise<void> {
    if (!this.stateStore || !this.publicationId) {
      throw new Error("ReaderController stateStore is not configured");
    }

    await this.stateStore.removeAnnotation(this.publicationId, annotationId);
  }

  destroy(): void {
    this.renderer?.destroy();
    this.renderer = undefined;
    this.resources.clear();
    this.events.clear();
    this.publication?.destroy();
    this.publication = undefined;
    this.currentLocation = undefined;
    this.publicationId = undefined;
    this.stateStore = undefined;
  }

  private async renderSpineIndex(index: number, fragment?: string): Promise<void> {
    this.ensureReady();

    const spine = this.publication!.getSpine();
    const item = spine[index];
    if (!item) {
      throw new Error(`Invalid spine index: ${index}`);
    }

    const chapterText = this.publication!.getText(item.resolvedHref);
    if (!chapterText) {
      throw new Error(`Spine chapter missing in archive: ${item.resolvedHref}`);
    }

    const prepared = prepareChapterHtml(
      chapterText,
      item.resolvedHref,
      this.publication!,
      this.securityPolicy,
      this.resources
    );

    await this.renderer!.render(prepared);
    this.renderer!.scrollToFragment(fragment);

    this.events.emit("documentLoaded", {
      spineIndex: index,
      href: item.resolvedHref
    });
  }

  private ensureReady(): void {
    if (!this.publication || !this.renderer || !this.host) {
      throw new Error("ReaderController is not mounted");
    }
  }

  private emitError(error: unknown): void {
    this.events.emit("error", error instanceof Error ? error : new Error(String(error)));
  }

  private async persistLocation(location: ResolvedLocator): Promise<void> {
    if (!this.stateStore || !this.publicationId) {
      return;
    }

    try {
      await this.stateStore.setLastLocation(this.publicationId, location);
    } catch (error) {
      this.emitError(error);
    }
  }

  private async readStoredLocation(): Promise<ResolvedLocator | undefined> {
    if (!this.stateStore || !this.publicationId) {
      return undefined;
    }

    try {
      return await this.stateStore.getLastLocation(this.publicationId);
    } catch (error) {
      this.emitError(error);
      return undefined;
    }
  }
}
