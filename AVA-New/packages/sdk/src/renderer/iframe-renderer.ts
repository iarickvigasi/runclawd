import type { FlowMode, SecurityPolicy } from "@ava/epub-core";
import type { ThemeConfig } from "../types.js";

function ensureHeadAndBody(html: string): string {
  const hasHtml = /<html[\s>]/i.test(html);
  if (hasHtml) {
    return html;
  }

  return `<!doctype html><html><head></head><body>${html}</body></html>`;
}

function injectReaderStyles(html: string, flowMode: FlowMode, theme: ThemeConfig): string {
  const style = `
  <style id="ava-reader-style">
    :root {
      --ava-foreground: ${theme.foreground};
      --ava-background: ${theme.background};
      --ava-font-family: ${theme.fontFamily};
      --ava-font-size: ${theme.fontSizePx}px;
      --ava-line-height: ${theme.lineHeight};
      --ava-page-gap: ${theme.pageGapPx}px;
      --ava-content-inset: ${theme.contentInsetPx}px;
    }

    html, body {
      margin: 0;
      padding: 0;
      color: var(--ava-foreground);
      background: var(--ava-background);
      font-family: var(--ava-font-family);
      font-size: var(--ava-font-size);
      line-height: var(--ava-line-height);
      width: 100%;
      ${flowMode === "paged" ? "height: 100%; overflow: hidden;" : "overflow-y: auto;"}
    }

    body {
      ${
        flowMode === "paged"
          ? "column-width: calc(100vw - (var(--ava-content-inset) * 2)); column-gap: var(--ava-page-gap); min-height: 100%;"
          : "max-width: min(72ch, 100% - (var(--ava-content-inset) * 2)); margin: 0 auto;"
      }
      box-sizing: border-box;
      padding: var(--ava-content-inset);
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
      hanging-punctuation: first last;
    }

    img, svg, video, audio {
      max-width: 100%;
      height: auto;
    }

    pre, code {
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  </style>`;

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${style}`);
  }

  return html.replace(/<html[^>]*>/i, (match) => `${match}<head>${style}</head>`);
}

export class IframeRenderer {
  private host?: HTMLElement;
  private iframe?: HTMLIFrameElement;
  private flowMode: FlowMode = "paged";
  private theme: ThemeConfig;
  private policy: SecurityPolicy;

  constructor(theme: ThemeConfig, policy: SecurityPolicy) {
    this.theme = theme;
    this.policy = policy;
  }

  mount(host: HTMLElement): void {
    this.host = host;
    this.host.innerHTML = "";
    this.host.style.position = "relative";

    const iframe = document.createElement("iframe");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.style.background = this.theme.background;
    iframe.style.borderRadius = "8px";

    const sandbox = ["allow-same-origin"];
    if (this.policy.allowScripts) {
      sandbox.push("allow-scripts");
    }
    iframe.setAttribute("sandbox", sandbox.join(" "));

    this.host.appendChild(iframe);
    this.iframe = iframe;
  }

  async render(html: string): Promise<void> {
    if (!this.iframe) {
      throw new Error("Renderer is not mounted");
    }

    const prepared = injectReaderStyles(ensureHeadAndBody(html), this.flowMode, this.theme);
    await new Promise<void>((resolve) => {
      this.iframe!.onload = () => resolve();
      this.iframe!.srcdoc = prepared;
    });

    const scrolling = this.scrollingElement();
    if (scrolling) {
      scrolling.scrollTo({ left: 0, top: 0, behavior: "auto" });
    }
  }

  setTheme(theme: ThemeConfig): void {
    this.theme = theme;
  }

  setFlowMode(mode: FlowMode): void {
    this.flowMode = mode;
  }

  scrollToFragment(fragment?: string): void {
    if (!fragment || !this.iframe?.contentDocument) {
      return;
    }

    const id = CSS.escape(fragment);
    const target = this.iframe.contentDocument.querySelector(`#${id}`);
    target?.scrollIntoView({ behavior: "auto", block: "start", inline: "nearest" });
  }

  next(): boolean {
    const scrolling = this.scrollingElement();
    const frame = this.iframe;
    if (!scrolling || !frame) {
      return false;
    }

    if (this.flowMode === "scroll") {
      const step = frame.clientHeight * 0.85;
      const nextTop = Math.min(scrolling.scrollTop + step, scrolling.scrollHeight - frame.clientHeight);
      if (nextTop <= scrolling.scrollTop + 1) {
        return false;
      }

      scrolling.scrollTo({ top: nextTop, behavior: "smooth" });
      return true;
    }

    const step = frame.clientWidth;
    const max = Math.max(0, scrolling.scrollWidth - frame.clientWidth);
    const nextLeft = Math.min(scrolling.scrollLeft + step, max);
    if (nextLeft <= scrolling.scrollLeft + 1) {
      return false;
    }

    scrolling.scrollTo({ left: nextLeft, behavior: "smooth" });
    return true;
  }

  prev(): boolean {
    const scrolling = this.scrollingElement();
    const frame = this.iframe;
    if (!scrolling || !frame) {
      return false;
    }

    if (this.flowMode === "scroll") {
      const step = frame.clientHeight * 0.85;
      const nextTop = Math.max(scrolling.scrollTop - step, 0);
      if (nextTop >= scrolling.scrollTop - 1) {
        return false;
      }

      scrolling.scrollTo({ top: nextTop, behavior: "smooth" });
      return true;
    }

    const step = frame.clientWidth;
    const nextLeft = Math.max(scrolling.scrollLeft - step, 0);
    if (nextLeft >= scrolling.scrollLeft - 1) {
      return false;
    }

    scrolling.scrollTo({ left: nextLeft, behavior: "smooth" });
    return true;
  }

  destroy(): void {
    if (this.iframe) {
      this.iframe.remove();
      this.iframe = undefined;
    }
  }

  private scrollingElement(): HTMLElement | null {
    return (this.iframe?.contentDocument?.scrollingElement as HTMLElement | null) ?? null;
  }
}
