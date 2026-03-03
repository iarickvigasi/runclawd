import {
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

  async mount(host: HTMLElement, config: ReaderMountConfig): Promise<void> {
    this.host = host;
    this.publication = config.publication;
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

    const initialLocator =
      config.initialLocator ??
      ({
        kind: "progress",
        value: "0"
      } satisfies Locator);

    await this.goTo(initialLocator);
  }

  async goTo(locator: Locator): Promise<ResolvedLocator> {
    this.ensureReady();

    const resolved = this.publication!.resolveLocation(locator);
    this.currentSpineIndex = resolved.spineIndex;

    const fragment =
      locator.kind === "href" ? splitHrefAndFragment(locator.value).fragment : undefined;

    await this.renderSpineIndex(this.currentSpineIndex, fragment);
    this.events.emit("locationChange", resolved);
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
    this.events.emit("locationChange", {
      kind: "href",
      value: spine[this.currentSpineIndex]!.resolvedHref,
      href: spine[this.currentSpineIndex]!.resolvedHref,
      spineIndex: this.currentSpineIndex,
      progress: this.currentSpineIndex / spine.length
    });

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
    this.events.emit("locationChange", {
      kind: "href",
      value: spine[this.currentSpineIndex]!.resolvedHref,
      href: spine[this.currentSpineIndex]!.resolvedHref,
      spineIndex: this.currentSpineIndex,
      progress: this.currentSpineIndex / spine.length
    });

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

  destroy(): void {
    this.renderer?.destroy();
    this.renderer = undefined;
    this.resources.clear();
    this.events.clear();
    this.publication?.destroy();
    this.publication = undefined;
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
}
