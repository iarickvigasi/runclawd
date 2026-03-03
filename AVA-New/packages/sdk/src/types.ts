import type {
  FlowMode,
  Locator,
  PublicationHandle,
  ResolvedLocator,
  SecurityPolicy
} from "@ava/epub-core";
import type { ReaderStateStore } from "./persistence/types.js";

export interface ThemeConfig {
  fontFamily: string;
  fontSizePx: number;
  lineHeight: number;
  foreground: string;
  background: string;
  pageGapPx: number;
  contentInsetPx: number;
}

export interface ReaderMountConfig {
  publication: PublicationHandle;
  initialLocator?: Locator;
  flowMode?: FlowMode;
  theme?: Partial<ThemeConfig>;
  securityPolicy?: Partial<SecurityPolicy>;
  publicationId?: string;
  stateStore?: ReaderStateStore;
  restoreLastLocation?: boolean;
}

export interface RenderDocumentEvent {
  spineIndex: number;
  href: string;
}

export interface SearchResult {
  locator: Locator;
  spineIndex: number;
  href: string;
  snippet: string;
}

export interface SearchOptions {
  limit?: number;
  caseSensitive?: boolean;
}

export interface ReaderEventMap {
  locationChange: ResolvedLocator;
  flowModeChange: FlowMode;
  themeChange: ThemeConfig;
  documentLoaded: RenderDocumentEvent;
  error: Error;
}
