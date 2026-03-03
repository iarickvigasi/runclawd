import type {
  FlowMode,
  Locator,
  PublicationHandle,
  ResolvedLocator,
  SecurityPolicy
} from "@ava/epub-core";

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
}

export interface RenderDocumentEvent {
  spineIndex: number;
  href: string;
}

export interface ReaderEventMap {
  locationChange: ResolvedLocator;
  flowModeChange: FlowMode;
  themeChange: ThemeConfig;
  documentLoaded: RenderDocumentEvent;
  error: Error;
}
