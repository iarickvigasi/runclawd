import {
  openPublication,
  type Annotation,
  type FlowMode,
  type PublicationHandle,
  type ResolvedLocator
} from "@ava/epub-core";
import {
  ReaderController,
  DEFAULT_THEME,
  InMemoryReaderStateStore,
  IndexedDbReaderStateStore,
  type SearchResult,
  type ReaderStateStore
} from "@ava/epub-sdk";

const TEMPLATE = document.createElement("template");
TEMPLATE.innerHTML = `
  <style>
    :host {
      --ink: #1b2028;
      --soft-ink: #596273;
      --paper: #f3eee3;
      --accent: #d95f43;
      --panel: rgba(255, 255, 255, 0.8);
      --edge: rgba(40, 47, 61, 0.15);
      font-family: "IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif;
      color: var(--ink);
      display: block;
      min-height: 100dvh;
      background:
        radial-gradient(100vw 55vh at 10% 0%, rgba(217, 95, 67, 0.18), transparent 60%),
        radial-gradient(90vw 70vh at 90% 100%, rgba(73, 116, 208, 0.16), transparent 65%),
        linear-gradient(160deg, #efe7d6 0%, #f7f4eb 30%, #f5efe2 100%);
    }

    .app {
      max-width: 1280px;
      margin: 0 auto;
      padding: 24px;
      display: grid;
      grid-template-columns: 300px 1fr;
      gap: 16px;
      min-height: 100dvh;
      box-sizing: border-box;
    }

    .panel {
      border: 1px solid var(--edge);
      border-radius: 14px;
      background: var(--panel);
      backdrop-filter: blur(8px);
      box-shadow: 0 10px 36px rgba(18, 23, 33, 0.1);
    }

    .sidebar {
      padding: 16px;
      display: grid;
      gap: 16px;
      align-content: start;
      max-height: calc(100dvh - 48px);
      overflow: auto;
    }

    h1 {
      margin: 0;
      font-family: "Fraunces", "Iowan Old Style", Georgia, serif;
      font-size: 1.65rem;
      line-height: 1.1;
      letter-spacing: -0.01em;
    }

    p.subtitle {
      margin: 0;
      color: var(--soft-ink);
      font-size: 0.92rem;
    }

    .controls {
      display: grid;
      gap: 10px;
    }

    label {
      display: grid;
      gap: 6px;
      font-size: 0.84rem;
      color: var(--soft-ink);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    select,
    input[type="file"],
    button {
      border: 1px solid var(--edge);
      border-radius: 10px;
      font: inherit;
      padding: 10px 12px;
      background: rgba(255, 255, 255, 0.92);
      color: var(--ink);
    }

    .buttons {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    button {
      cursor: pointer;
      font-weight: 600;
    }

    button:hover {
      border-color: rgba(21, 28, 42, 0.35);
    }

    .status {
      border-left: 3px solid var(--accent);
      padding: 10px;
      background: rgba(217, 95, 67, 0.08);
      border-radius: 8px;
      color: var(--soft-ink);
      font-size: 0.88rem;
      word-break: break-word;
    }

    .toc {
      display: grid;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .toc button {
      width: 100%;
      text-align: left;
      padding: 8px 10px;
      font-size: 0.9rem;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.72);
    }

    .annotation-panel {
      display: grid;
      gap: 8px;
    }

    .search-panel {
      display: grid;
      gap: 8px;
    }

    .search-results {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }

    .search-result-item {
      background: rgba(255, 255, 255, 0.74);
      border: 1px solid var(--edge);
      border-radius: 10px;
      padding: 10px;
      display: grid;
      gap: 8px;
    }

    .search-result-snippet {
      margin: 0;
      font-size: 0.88rem;
      color: var(--ink);
      word-break: break-word;
    }

    .search-result-meta {
      margin: 0;
      font-size: 0.78rem;
      color: var(--soft-ink);
    }

    textarea {
      border: 1px solid var(--edge);
      border-radius: 10px;
      font: inherit;
      padding: 10px 12px;
      background: rgba(255, 255, 255, 0.92);
      color: var(--ink);
      min-height: 84px;
      resize: vertical;
    }

    .annotation-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }

    .annotation-item {
      background: rgba(255, 255, 255, 0.74);
      border: 1px solid var(--edge);
      border-radius: 10px;
      padding: 10px;
      display: grid;
      gap: 8px;
    }

    .annotation-quote {
      font-size: 0.9rem;
      color: var(--ink);
      margin: 0;
      word-break: break-word;
    }

    .annotation-meta {
      font-size: 0.78rem;
      color: var(--soft-ink);
      margin: 0;
    }

    .annotation-actions {
      display: flex;
      gap: 8px;
    }

    .annotation-actions button {
      padding: 6px 8px;
      font-size: 0.82rem;
      border-radius: 8px;
    }

    .reader-shell {
      display: grid;
      grid-template-rows: 56px 1fr;
      overflow: hidden;
    }

    .reader-toolbar {
      border-bottom: 1px solid var(--edge);
      padding: 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.9rem;
      color: var(--soft-ink);
    }

    .reader-viewport {
      min-height: 70dvh;
      height: calc(100dvh - 128px);
      padding: 14px;
      box-sizing: border-box;
    }

    @media (max-width: 980px) {
      .app {
        grid-template-columns: 1fr;
      }

      .sidebar {
        max-height: none;
      }

      .reader-viewport {
        height: 68dvh;
      }
    }
  </style>

  <div class="app">
    <aside class="sidebar panel">
      <header>
        <h1>AVA Reader</h1>
        <p class="subtitle">EPUB2/3 engine + SDK reference shell</p>
      </header>

      <div class="controls">
        <label>
          Open EPUB
          <input data-file type="file" accept=".epub,application/epub+zip" />
        </label>

        <label>
          Flow mode
          <select data-flow>
            <option value="paged" selected>Paged</option>
            <option value="scroll">Scroll</option>
          </select>
        </label>

        <label>
          Theme
          <select data-theme>
            <option value="paper" selected>Paper</option>
            <option value="night">Night</option>
            <option value="sepia">Sepia</option>
          </select>
        </label>

        <div class="buttons">
          <button data-prev>Previous</button>
          <button data-next>Next</button>
        </div>
      </div>

      <div data-status class="status">Load an EPUB to start reading.</div>

      <section>
        <label>Table of Contents</label>
        <ul data-toc class="toc"></ul>
      </section>

      <section class="search-panel">
        <label for="search-query">Full-text search</label>
        <input id="search-query" data-search-query type="text" placeholder="Search this book" />
        <div class="buttons">
          <button data-search-run>Search</button>
          <button data-search-clear>Clear</button>
        </div>
        <ul data-search-results class="search-results"></ul>
      </section>

      <section class="annotation-panel">
        <label for="annotation-note">Annotation note</label>
        <textarea
          id="annotation-note"
          data-annotation-note
          placeholder="Add note for current location"
        ></textarea>
        <div class="buttons">
          <button data-save-annotation>Save note</button>
          <button data-clear-annotation>Clear</button>
        </div>
        <label>Annotations</label>
        <ul data-annotations class="annotation-list"></ul>
      </section>
    </aside>

    <section class="reader-shell panel">
      <div class="reader-toolbar">
        <span data-title>Untitled</span>
        <span data-location>0%</span>
      </div>
      <div data-viewport class="reader-viewport"></div>
    </section>
  </div>
`;

const THEMES = {
  paper: DEFAULT_THEME,
  night: {
    ...DEFAULT_THEME,
    foreground: "#e8e7e2",
    background: "#171a1f"
  },
  sepia: {
    ...DEFAULT_THEME,
    foreground: "#362e26",
    background: "#f4e6c8"
  }
} as const;

export class AvaReaderApp extends HTMLElement {
  private readonly reader = new ReaderController();
  private readonly stateStore = this.createStateStore();
  private publication?: PublicationHandle;
  private currentLocation?: ResolvedLocator;
  private annotations: Annotation[] = [];
  private searchResults: SearchResult[] = [];

  connectedCallback(): void {
    if (this.shadowRoot) {
      return;
    }

    const root = this.attachShadow({ mode: "open" });
    root.append(TEMPLATE.content.cloneNode(true));

    this.bindUI();
  }

  disconnectedCallback(): void {
    this.reader.destroy();
    this.publication?.destroy();
  }

  private bindUI(): void {
    const root = this.shadowRoot;
    if (!root) {
      return;
    }

    const fileInput = root.querySelector<HTMLInputElement>("[data-file]");
    const flowSelect = root.querySelector<HTMLSelectElement>("[data-flow]");
    const themeSelect = root.querySelector<HTMLSelectElement>("[data-theme]");
    const prevButton = root.querySelector<HTMLButtonElement>("[data-prev]");
    const nextButton = root.querySelector<HTMLButtonElement>("[data-next]");
    const searchRunButton = root.querySelector<HTMLButtonElement>("[data-search-run]");
    const searchClearButton = root.querySelector<HTMLButtonElement>("[data-search-clear]");
    const saveAnnotationButton = root.querySelector<HTMLButtonElement>("[data-save-annotation]");
    const clearAnnotationButton = root.querySelector<HTMLButtonElement>("[data-clear-annotation]");

    fileInput?.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) {
        return;
      }

      await this.loadPublication(file);
    });

    flowSelect?.addEventListener("change", () => {
      const mode = (flowSelect.value as FlowMode) ?? "paged";
      this.reader.setFlowMode(mode);
    });

    themeSelect?.addEventListener("change", () => {
      const themeName = themeSelect.value as keyof typeof THEMES;
      this.reader.setTheme(THEMES[themeName]);
    });

    prevButton?.addEventListener("click", () => {
      void this.reader.prev();
    });

    nextButton?.addEventListener("click", () => {
      void this.reader.next();
    });

    searchRunButton?.addEventListener("click", () => {
      this.runSearch();
    });

    searchClearButton?.addEventListener("click", () => {
      this.setSearchInput("");
      this.searchResults = [];
      this.renderSearchResults();
    });

    saveAnnotationButton?.addEventListener("click", () => {
      void this.saveAnnotationFromInput();
    });

    clearAnnotationButton?.addEventListener("click", () => {
      this.setAnnotationInput("");
    });

    this.reader.on("locationChange", (location) => {
      this.currentLocation = location;
      this.setLocation(location.progress);
    });

    this.reader.on("error", (error) => {
      this.setStatus(`Error: ${error.message}`);
    });
  }

  private async loadPublication(file: File): Promise<void> {
    const root = this.shadowRoot;
    if (!root) {
      return;
    }

    const viewport = root.querySelector<HTMLElement>("[data-viewport]");
    const flowSelect = root.querySelector<HTMLSelectElement>("[data-flow]");
    const themeSelect = root.querySelector<HTMLSelectElement>("[data-theme]");

    if (!viewport) {
      return;
    }

    this.setStatus(`Loading ${file.name}...`);

    this.publication?.destroy();

    const publication = await openPublication(file, {
      securityPolicy: {
        allowScripts: false,
        allowRemoteResources: false
      }
    });

    this.publication = publication;

    await this.reader.mount(viewport, {
      publication,
      publicationId: publication.getMetadata().identifier ?? file.name,
      stateStore: this.stateStore,
      restoreLastLocation: true,
      flowMode: (flowSelect?.value as FlowMode | undefined) ?? "paged",
      theme: THEMES[(themeSelect?.value as keyof typeof THEMES) ?? "paper"],
      securityPolicy: {
        allowScripts: false,
        allowRemoteResources: false
      }
    });

    this.renderMetadata();
    this.renderToc();
    await this.loadAnnotations();
    this.searchResults = [];
    this.renderSearchResults();
    this.setStatus(`Loaded ${publication.getMetadata().title}`);
  }

  private renderMetadata(): void {
    const root = this.shadowRoot;
    if (!root || !this.publication) {
      return;
    }

    const title = root.querySelector<HTMLElement>("[data-title]");
    if (title) {
      title.textContent = this.publication.getMetadata().title;
    }
  }

  private renderToc(): void {
    const root = this.shadowRoot;
    if (!root || !this.publication) {
      return;
    }

    const tocRoot = root.querySelector<HTMLElement>("[data-toc]");
    if (!tocRoot) {
      return;
    }

    tocRoot.innerHTML = "";
    const toc = this.publication.getToc();

    for (const item of toc) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.textContent = item.label;
      button.addEventListener("click", () => {
        void this.reader.goTo({ kind: "href", value: item.href });
      });
      li.append(button);
      tocRoot.append(li);
    }

    if (toc.length === 0) {
      tocRoot.textContent = "No TOC entries found";
    }
  }

  private setStatus(text: string): void {
    const status = this.shadowRoot?.querySelector<HTMLElement>("[data-status]");
    if (status) {
      status.textContent = text;
    }
  }

  private setLocation(progress: number): void {
    const location = this.shadowRoot?.querySelector<HTMLElement>("[data-location]");
    if (location) {
      location.textContent = `${Math.round(progress * 100)}%`;
    }
  }

  private async saveAnnotationFromInput(): Promise<void> {
    const note = this.annotationInput().trim();
    if (!note) {
      this.setStatus("Add note text before saving.");
      return;
    }

    const location = this.currentLocation ?? this.reader.getCurrentLocation();
    if (!location) {
      this.setStatus("No active location to attach annotation.");
      return;
    }

    const now = new Date().toISOString();
    const annotation: Annotation = {
      id: this.annotationId(),
      locator: {
        kind: "href",
        value: location.href,
        spineIndex: location.spineIndex,
        offset: location.offset
      },
      quote: note,
      note,
      createdAt: now,
      updatedAt: now
    };

    await this.reader.saveAnnotation(annotation);
    await this.loadAnnotations();
    this.setAnnotationInput("");
    this.setStatus("Annotation saved.");
  }

  private async loadAnnotations(): Promise<void> {
    this.annotations = await this.reader.getAnnotations();
    this.renderAnnotations();
  }

  private renderAnnotations(): void {
    const list = this.shadowRoot?.querySelector<HTMLElement>("[data-annotations]");
    if (!list) {
      return;
    }

    list.innerHTML = "";

    if (this.annotations.length === 0) {
      list.textContent = "No annotations yet.";
      return;
    }

    for (const annotation of this.annotations) {
      const li = document.createElement("li");
      li.className = "annotation-item";

      const quote = document.createElement("p");
      quote.className = "annotation-quote";
      quote.textContent = annotation.note || annotation.quote;

      const meta = document.createElement("p");
      meta.className = "annotation-meta";
      meta.textContent = `Spine ${annotation.locator.spineIndex ?? 0} • ${new Date(annotation.updatedAt).toLocaleString()}`;

      const actions = document.createElement("div");
      actions.className = "annotation-actions";

      const jumpButton = document.createElement("button");
      jumpButton.textContent = "Jump";
      jumpButton.addEventListener("click", () => {
        void this.reader.goTo(annotation.locator);
      });

      const deleteButton = document.createElement("button");
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => {
        void this.deleteAnnotation(annotation.id);
      });

      actions.append(jumpButton, deleteButton);
      li.append(quote, meta, actions);
      list.append(li);
    }
  }

  private runSearch(): void {
    const query = this.searchInput().trim();
    if (!query) {
      this.searchResults = [];
      this.renderSearchResults();
      this.setStatus("Enter a search query.");
      return;
    }

    this.searchResults = this.reader.search(query, { limit: 40 });
    this.renderSearchResults();

    this.setStatus(
      this.searchResults.length > 0
        ? `Found ${this.searchResults.length} results.`
        : "No results found."
    );
  }

  private renderSearchResults(): void {
    const list = this.shadowRoot?.querySelector<HTMLElement>("[data-search-results]");
    if (!list) {
      return;
    }

    list.innerHTML = "";

    if (this.searchResults.length === 0) {
      list.textContent = "No search results.";
      return;
    }

    for (const result of this.searchResults) {
      const li = document.createElement("li");
      li.className = "search-result-item";

      const snippet = document.createElement("p");
      snippet.className = "search-result-snippet";
      snippet.textContent = result.snippet;

      const meta = document.createElement("p");
      meta.className = "search-result-meta";
      meta.textContent = `Spine ${result.spineIndex} • ${result.href}`;

      const jumpButton = document.createElement("button");
      jumpButton.textContent = "Open result";
      jumpButton.addEventListener("click", () => {
        void this.reader.goTo(result.locator);
      });

      li.append(snippet, meta, jumpButton);
      list.append(li);
    }
  }

  private async deleteAnnotation(annotationId: string): Promise<void> {
    await this.reader.removeAnnotation(annotationId);
    await this.loadAnnotations();
    this.setStatus("Annotation removed.");
  }

  private annotationInput(): string {
    const input = this.shadowRoot?.querySelector<HTMLTextAreaElement>("[data-annotation-note]");
    return input?.value ?? "";
  }

  private searchInput(): string {
    const input = this.shadowRoot?.querySelector<HTMLInputElement>("[data-search-query]");
    return input?.value ?? "";
  }

  private setSearchInput(value: string): void {
    const input = this.shadowRoot?.querySelector<HTMLInputElement>("[data-search-query]");
    if (input) {
      input.value = value;
    }
  }

  private setAnnotationInput(value: string): void {
    const input = this.shadowRoot?.querySelector<HTMLTextAreaElement>("[data-annotation-note]");
    if (input) {
      input.value = value;
    }
  }

  private annotationId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `ann-${crypto.randomUUID()}`;
    }

    return `ann-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  }

  private createStateStore(): ReaderStateStore {
    if (typeof indexedDB === "undefined") {
      return new InMemoryReaderStateStore();
    }

    return new IndexedDbReaderStateStore();
  }
}

customElements.define("ava-reader-app", AvaReaderApp);
