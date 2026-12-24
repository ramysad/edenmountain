import { LitElement, css, html, nothing } from "lit";
import "../solid-icon/solid-icon.js";
import { systems, showcaseUrl } from "../../showcase/systems.js";

const STORAGE_KEY = "solid-storybook-hub:v1";
const FEATURED_BOOK_ID = "solid-design-system";

function normalizeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export class StorybookHub extends LitElement {
  static properties = {
    books: { state: true, attribute: false },
    query: { state: true, attribute: false },
    view: { state: true, attribute: false },
    dialogError: { state: true, attribute: false },
  };

  constructor() {
    super();
    this.books = [];
    this.query = "";
    this.view = "all";
    this.dialogError = "";
    this._onStorage = (event) => {
      if (event.key === STORAGE_KEY) this.books = this._readBooks();
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this.books = this._readBooks();
    window.addEventListener("storage", this._onStorage);
  }

  disconnectedCallback() {
    window.removeEventListener("storage", this._onStorage);
    super.disconnectedCallback();
  }

  _systemBook(id) {
    const system = systems.find((item) => item.id === id);
    return {
      id: `${id}-design-system`, title: system.title,
      description: system.description, url: showcaseUrl(system),
      favorite: id === "solid", featured: false, integrated: true,
    };
  }
  _currentBook() { return this._systemBook("solid"); }

  _readBooks() {
    const featured = this._currentBook();

    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(stored)) return [featured];

      const storedFeatured = stored.find((book) => book?.id === FEATURED_BOOK_ID);
      const additionalBooks = stored
        .filter((book) => book?.id !== FEATURED_BOOK_ID)
        .map((book) => {
          const url = normalizeHttpUrl(book?.url || "");
          if (!url || url === featured.url || !book?.id || !book?.title) return null;
          return {
            id: String(book.id),
            title: String(book.title),
            description: String(book.description || ""),
            url,
            favorite: Boolean(book.favorite),
            featured: false,
          };
        })
        .filter(Boolean);

      return [{
        ...featured,
        favorite: typeof storedFeatured?.favorite === "boolean"
          ? storedFeatured.favorite
          : true,
      }, ...additionalBooks];
    } catch {
      return [featured];
    }
  }

  _persistBooks() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(
          this.books.map(({ id, title, description, url, favorite }) => ({
            id,
            title,
            description,
            url,
            favorite,
          })),
        ),
      );
    } catch {
      this.dialogError = "This browser could not save the Storybook list.";
    }
  }

  get visibleBooks() {
    const query = this.query.trim().toLowerCase();

    return this.books.filter((book) => {
      const matchesView = this.view !== "favorites" || book.favorite;
      const matchesQuery =
        !query ||
        `${book.title} ${book.description} ${book.url}`.toLowerCase().includes(query);
      return matchesView && matchesQuery;
    });
  }

  _openDialog() {
    this.dialogError = "";
    this.renderRoot.querySelector("dialog")?.showModal();
  }

  _closeDialog() {
    this.renderRoot.querySelector("dialog")?.close();
    this.dialogError = "";
  }

  _addBook(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const url = normalizeHttpUrl(String(formData.get("url") || "").trim());

    if (!url) {
      this.dialogError = "Enter a valid HTTP or HTTPS address.";
      return;
    }

    if (this.books.some((book) => normalizeHttpUrl(book.url) === url)) {
      this.dialogError = "That Storybook is already in the library.";
      return;
    }

    this.books = [
      ...this.books,
      {
        id: globalThis.crypto?.randomUUID?.() || `storybook-${Date.now()}`,
        title,
        description,
        url,
        favorite: false,
        featured: false,
      },
    ];
    this._persistBooks();
    this.view = "all";
    this.query = "";
    event.currentTarget.reset();
    this._closeDialog();
  }

  _toggleFavorite(id) {
    this.books = this.books.map((book) =>
      book.id === id ? { ...book, favorite: !book.favorite } : book,
    );
    this._persistBooks();
  }

  _removeBook(id) {
    if (id === FEATURED_BOOK_ID) return;
    this.books = this.books.filter((book) => book.id !== id);
    this._persistBooks();
  }

  _host(url) {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }

  static styles = css`
    :host {
      --hub-ink: var(--primitive-solid-neutral-900, #111827);
      --hub-muted: var(--primitive-solid-neutral-600, #4b5563);
      --hub-line: var(--primitive-solid-neutral-200, #e5e7eb);
      --hub-canvas: #f5f7fa;
      --hub-surface: #ffffff;
      --hub-brand: var(--primitive-solid-brand-1-600, #2563eb);
      --hub-brand-soft: var(--primitive-solid-brand-1-50, #eff6ff);
      --hub-green: #18794e;
      display: block;
      min-height: 100vh;
      color: var(--hub-ink);
      background: var(--hub-canvas);
      font-family: var(--font-family-informative, "Cairo", system-ui, sans-serif);
      font-size: 14px;
    }

    * {
      box-sizing: border-box;
    }

    button,
    input {
      font: inherit;
    }

    button {
      color: inherit;
    }

    .shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 232px minmax(0, 1fr);
    }

    .rail {
      display: flex;
      flex-direction: column;
      gap: 32px;
      padding: 24px 16px;
      background: var(--hub-surface);
      border-right: 1px solid var(--hub-line);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 2px 8px;
      min-width: 0;
    }

    .brand-mark {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      flex: 0 0 36px;
      color: #fff;
      background: var(--hub-brand);
      border-radius: 8px;
    }

    .brand-name {
      display: block;
      font-size: 14px;
      font-weight: 700;
      line-height: 1.25;
    }

    .brand-caption {
      display: block;
      margin-top: 3px;
      color: var(--hub-muted);
      font-size: 12px;
    }

    .rail-label {
      margin: 0 10px 8px;
      color: var(--hub-muted);
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
    }

    .rail-link {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 40px;
      padding: 0 10px;
      color: var(--hub-muted);
      background: transparent;
      border: 0;
      text-decoration: none;
      border-radius: 6px;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }

    .rail-link[aria-current="page"] {
      color: var(--hub-brand);
      background: var(--hub-brand-soft);
      font-weight: 650;
    }

    .rail-count {
      margin-left: auto;
      color: var(--hub-muted);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .rail-footer {
      margin-top: auto;
      padding: 14px 10px 0;
      border-top: 1px solid var(--hub-line);
      color: var(--hub-muted);
      font-size: 12px;
      line-height: 1.5;
    }

    .workspace {
      min-width: 0;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 64px;
      padding: 0 40px;
      background: var(--hub-surface);
      border-bottom: 1px solid var(--hub-line);
    }

    .breadcrumbs {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0;
      color: var(--hub-ink);
      font-size: 13px;
      font-weight: 600;
    }

    .crumb-muted,
    .crumb-divider {
      color: var(--hub-muted);
      font-weight: 400;
    }

    .workspace-mark {
      display: flex;
      align-items: center;
      gap: 9px;
      color: var(--hub-muted);
      font-size: 12px;
    }

    .avatar {
      display: grid;
      place-items: center;
      width: 30px;
      height: 30px;
      color: #194e45;
      background: #dcefe8;
      border-radius: 50%;
      font-size: 10px;
      font-weight: 700;
    }

    .content {
      width: min(1180px, 100%);
      margin: 0 auto;
      padding: 36px 40px 52px;
    }

    .intro {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 28px;
    }

    .eyebrow {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px;
      color: var(--hub-muted);
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
    }

    .eyebrow-dot {
      width: 7px;
      height: 7px;
      background: var(--hub-green);
      border-radius: 50%;
    }

    h1 {
      margin: 0;
      font-size: 32px;
      font-weight: 700;
      line-height: 1.15;
    }

    .intro-copy {
      max-width: 560px;
      margin: 10px 0 0;
      color: var(--hub-muted);
      font-size: 14px;
      line-height: 1.55;
    }

    .primary-action {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      min-height: 42px;
      padding: 0 16px;
      color: #fff;
      background: var(--hub-brand);
      border: 1px solid var(--hub-brand);
      border-radius: 6px;
      font-weight: 650;
      cursor: pointer;
      white-space: nowrap;
    }

    .primary-action:hover {
      background: #1d4ed8;
      border-color: #1d4ed8;
    }

    .primary-action:focus-visible,
    .icon-action:focus-visible,
    .tab:focus-visible,
    .rail-link:focus-visible,
    .open-link:focus-visible,
    .quiet-action:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--hub-brand);
      outline-offset: 2px;
    }

    .metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin-bottom: 28px;
      padding: 17px 0;
      border-top: 1px solid var(--hub-line);
      border-bottom: 1px solid var(--hub-line);
    }

    .metric {
      display: flex;
      align-items: baseline;
      gap: 9px;
      min-width: 0;
      padding: 0 20px;
      border-right: 1px solid var(--hub-line);
    }

    .metric:first-child {
      padding-left: 0;
    }

    .metric:last-child {
      border-right: 0;
    }

    .metric-value {
      font-size: 20px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .metric-label {
      color: var(--hub-muted);
      font-size: 12px;
    }

    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 18px;
    }

    .tabs {
      display: inline-flex;
      gap: 4px;
      padding: 3px;
      background: #e9edf2;
      border-radius: 7px;
    }

    .tab {
      min-height: 34px;
      padding: 0 12px;
      color: var(--hub-muted);
      background: transparent;
      border: 0;
      border-radius: 5px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .tab[aria-pressed="true"] {
      color: var(--hub-ink);
      background: var(--hub-surface);
      box-shadow: 0 1px 2px rgb(15 23 42 / 10%);
    }

    .search {
      display: flex;
      align-items: center;
      gap: 9px;
      width: min(300px, 100%);
      height: 40px;
      padding: 0 12px;
      color: var(--hub-muted);
      background: var(--hub-surface);
      border: 1px solid var(--hub-line);
      border-radius: 6px;
    }

    .search input {
      width: 100%;
      min-width: 0;
      padding: 0;
      color: var(--hub-ink);
      background: transparent;
      border: 0;
      outline: 0;
      font-size: 13px;
    }

    .search input::placeholder {
      color: var(--hub-muted);
    }

    .book-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
      gap: 14px;
    }

    .book-card {
      min-width: 0;
      padding: 18px;
      background: var(--hub-surface);
      border: 1px solid var(--hub-line);
      border-radius: 8px;
      transition: border-color 140ms ease, transform 140ms ease;
    }

    .book-card:hover {
      border-color: #bcc9d8;
      transform: translateY(-1px);
    }

    .book-card.featured {
      border-top: 3px solid var(--hub-brand);
      padding-top: 16px;
    }

    .card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }

    .system-mark {
      display: grid;
      place-items: center;
      width: 42px;
      height: 42px;
      color: var(--hub-brand);
      background: var(--hub-brand-soft);
      border-radius: 7px;
    }

    .card-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .icon-action {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      padding: 0;
      color: var(--hub-muted);
      background: transparent;
      border: 0;
      border-radius: 5px;
      cursor: pointer;
    }

    .icon-action:hover,
    .icon-action[aria-pressed="true"] {
      color: var(--hub-brand);
      background: var(--hub-brand-soft);
    }

    .icon-action.remove:hover {
      color: #b42318;
      background: #fff1f0;
    }

    .book-type {
      display: block;
      margin-top: 18px;
      color: var(--hub-muted);
      font-size: 11px;
      font-weight: 650;
      text-transform: uppercase;
    }

    .book-title {
      margin: 6px 0 7px;
      overflow-wrap: anywhere;
      font-size: 17px;
      font-weight: 700;
      line-height: 1.3;
    }

    .book-description {
      min-height: 42px;
      margin: 0;
      color: var(--hub-muted);
      font-size: 13px;
      line-height: 1.55;
    }

    .book-host {
      overflow: hidden;
      margin: 16px 0 14px;
      color: var(--hub-muted);
      font-size: 12px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 13px;
      border-top: 1px solid #edf0f4;
    }

    .reference-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--hub-green);
      font-size: 11px;
      font-weight: 650;
    }

    .reference-dot {
      width: 6px;
      height: 6px;
      background: currentColor;
      border-radius: 50%;
    }

    .open-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--hub-brand);
      font-size: 12px;
      font-weight: 650;
      text-decoration: none;
      white-space: nowrap;
    }

    .open-link:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .empty-state {
      grid-column: 1 / -1;
      padding: 56px 20px;
      color: var(--hub-muted);
      background: var(--hub-surface);
      border: 1px dashed #cbd4df;
      border-radius: 8px;
      text-align: center;
    }

    .empty-state strong {
      display: block;
      margin-bottom: 6px;
      color: var(--hub-ink);
      font-size: 15px;
    }

    .empty-state p {
      margin: 0;
      font-size: 13px;
    }

    .dialog {
      width: min(460px, calc(100% - 32px));
      padding: 0;
      color: var(--hub-ink);
      background: var(--hub-surface);
      border: 1px solid var(--hub-line);
      border-radius: 8px;
      box-shadow: 0 24px 60px rgb(15 23 42 / 24%);
    }

    .dialog::backdrop {
      background: rgb(15 23 42 / 38%);
    }

    .dialog-content {
      padding: 24px;
    }

    .dialog-heading {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 20px;
    }

    .dialog-heading h2 {
      margin: 0;
      font-size: 19px;
    }

    .dialog-heading p {
      margin: 6px 0 0;
      color: var(--hub-muted);
      font-size: 13px;
    }

    .field {
      display: grid;
      gap: 6px;
      margin-bottom: 15px;
    }

    .field label {
      font-size: 12px;
      font-weight: 650;
    }

    .field input {
      width: 100%;
      min-height: 42px;
      padding: 0 11px;
      color: var(--hub-ink);
      background: #fff;
      border: 1px solid #cbd4df;
      border-radius: 5px;
    }

    .field input::placeholder {
      color: var(--hub-muted);
    }

    .form-error {
      min-height: 18px;
      margin: 2px 0 12px;
      color: #b42318;
      font-size: 12px;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--hub-line);
    }

    .quiet-action {
      min-height: 38px;
      padding: 0 13px;
      color: var(--hub-ink);
      background: #fff;
      border: 1px solid var(--hub-line);
      border-radius: 5px;
      font-weight: 600;
      cursor: pointer;
    }

    @media (max-width: 900px) {
      .shell {
        grid-template-columns: 190px minmax(0, 1fr);
      }

      .topbar {
        padding-inline: 24px;
      }

      .content {
        padding: 30px 24px 40px;
      }
    }

    @media (max-width: 680px) {
      .shell {
        grid-template-columns: minmax(0, 1fr);
      }

      .rail {
        display: none;
      }

      .topbar {
        min-height: 56px;
        padding-inline: 16px;
      }

      .workspace-mark > span:last-child {
        display: none;
      }

      .content {
        padding: 26px 16px 36px;
      }

      .intro {
        align-items: flex-start;
        flex-direction: column;
        gap: 18px;
      }

      .primary-action {
        width: 100%;
      }

      .toolbar {
        align-items: stretch;
        flex-direction: column;
      }

      .tabs {
        align-self: flex-start;
      }

      .search {
        width: 100%;
      }
    }

    :host {
      color-scheme: light; --hub-ink: #252823; --hub-muted: #60695d; --hub-line: #dedfd6;
      --hub-canvas: #faf9f6; --hub-brand: #344a40; --hub-brand-soft: #e9ece3;
      --hub-green: #344a40; font-family: system-ui, -apple-system, sans-serif;
    }
    .brand-mark { background: transparent; border: 1px solid var(--hub-line); border-radius: 50%; color: var(--hub-brand); }
    .brand-name { font: 20px/1.2 Georgia,serif; letter-spacing: -.04em; }
    .brand-caption { font-size: 10px; margin-top: 6px; }
    .topbar { background: #fff; }
    .avatar { background: #e9ece3; color: #344a40; }
    .shell { grid-template-columns: minmax(0, 1fr); }
    .content { max-width: 1280px; margin: auto; padding-top: 48px; }
    .intro { margin-bottom: 36px; }
    .eyebrow { font-size: 10px; font-weight: 500; letter-spacing: .12em; }
    h1 { font: normal clamp(36px,4vw,52px)/1.12 Georgia,serif; letter-spacing: -.05em; }
    .intro-copy { font-size: 13px; max-width: 44ch; }
    .primary-action { background: #2c382e; border-color: #2c382e; border-radius: 4px; font-size: 12px; font-weight: 500; }
    .primary-action:hover { background: #435045; border-color: #435045; }
    .metric-value { font: 28px/1.2 Georgia,serif; }
    .metric-label { font-size: 11px; }
    .tabs { background: #e9ece3; border-radius: 4px; }
    .tab { font-weight: 500; border-radius: 3px; }
    .book-grid { gap: 24px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
    .book-card { padding: 24px; border-radius: 5px; transition: border-color .15s; }
    .book-card:hover { transform: none; border-color: #99a492; }
    .system-mark { background: transparent; color: #344a40; border: 1px solid #d7d9d1; border-radius: 50%; }
    .book-title { font: 29px/1.18 Georgia,serif; letter-spacing: -.04em; margin: 12px 0; }
    .book-type { font-size: 9px; font-weight: 500; letter-spacing: .1em; margin-top: 24px; }
    .book-description { font-size: 12px; line-height: 1.8; max-width: 35ch; }
    .book-host { font: 10px/1.5 ui-monospace,monospace; margin-top: 24px; }
    .card-footer { padding-top: 18px; border-color: #e4e6de; }
    .open-link { font-weight: 500; font-size: 11px; }
    .system-preview { display: flex; gap: 3px; margin: 22px 0 8px; height: 70px; }
    .system-preview span { flex: 1; }
    @media(max-width:680px) { .content{padding-top:32px}.book-grid{gap:16px}.book-card{padding:20px}.book-title{font-size:26px} }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        transition-duration: 0.01ms !important;
      }
    }
  `;

  render() {
    const favoriteCount = this.books.filter((book) => book.favorite).length;

    return html`
      <div class="shell">
        <main class="workspace" id="library">
          <div class="content">
            <section class="intro" aria-labelledby="page-title">
              <div>
                <p class="eyebrow"><span class="eyebrow-dot"></span>Design system index</p>
                <h1 id="page-title">Storybook library</h1>
                <p class="intro-copy">A shared shelf for every system in the collection.</p>
              </div>
              <button class="primary-action" type="button" @click=${() => this._openDialog()}>
                <solid-icon name="plus"></solid-icon>
                Add a Storybook
              </button>
            </section>

            <section class="metrics" aria-label="Library summary">
              <div class="metric">
                <span class="metric-value">${this.books.length}</span>
                <span class="metric-label">Storybooks</span>
              </div>
              <div class="metric">
                <span class="metric-value">${favoriteCount}</span>
                <span class="metric-label">Favorites</span>
              </div>
              <div class="metric">
                <span class="metric-value">${this.books.filter((book) => book.integrated).length}</span>
                <span class="metric-label">Shared showcases</span>
              </div>
            </section>

            <section aria-label="Storybook entries">
              <div class="toolbar">
                <div class="tabs" role="group" aria-label="Filter Storybooks">
                  <button
                    class="tab"
                    type="button"
                    aria-pressed=${this.view === "all"}
                    @click=${() => (this.view = "all")}
                  >
                    All systems
                  </button>
                  <button
                    class="tab"
                    type="button"
                    aria-pressed=${this.view === "favorites"}
                    @click=${() => (this.view = "favorites")}
                  >
                    Favorites
                  </button>
                </div>
                <label class="search">
                  <solid-icon name="magnifying-glass"></solid-icon>
                  <input
                    type="search"
                    aria-label="Search Storybooks"
                    placeholder="Search the library"
                    .value=${this.query}
                    @input=${(event) => (this.query = event.currentTarget.value)}
                  />
                </label>
              </div>

              <div class="book-grid" aria-live="polite">
                ${this.visibleBooks.length
                  ? this.visibleBooks.map(
                      (book) => html`
                        <article class="book-card ${book.featured ? "featured" : ""}">
                          <div class="card-head">
                            <span class="system-mark" aria-hidden="true">
                              <solid-icon name="book-open-text" size="lg" weight="duotone"></solid-icon>
                            </span>
                            <div class="card-actions">
                              <button
                                class="icon-action"
                                type="button"
                                aria-label=${book.favorite ? `Remove ${book.title} from favorites` : `Add ${book.title} to favorites`}
                                aria-pressed=${book.favorite}
                                title=${book.favorite ? "Remove from favorites" : "Add to favorites"}
                                @click=${() => this._toggleFavorite(book.id)}
                              >
                                <solid-icon name="star" weight=${book.favorite ? "fill" : "regular"}></solid-icon>
                              </button>
                              ${!book.featured && !book.integrated
                                ? html`
                                    <button
                                      class="icon-action remove"
                                      type="button"
                                      aria-label=${`Remove ${book.title}`}
                                      title="Remove Storybook"
                                      @click=${() => this._removeBook(book.id)}
                                    >
                                      <solid-icon name="trash"></solid-icon>
                                    </button>
                                  `
                                : ""}
                            </div>
                          </div>
                          <span class="book-type">${book.featured ? "Primary reference" : book.integrated ? "Integrated design system" : "Storybook"}</span>
                          <h2 class="book-title">${book.title}</h2>
                          <p class="book-description">${book.description || "No description added."}</p>
                          ${book.integrated ? html`<div class="system-preview" aria-hidden="true">${["#dbeafe", "#93c5fd", "#2563eb", "#7c3aed", "#e9d5ff"].map(color => html`<span style=${`background:${color}`}></span>`)}</div>` : ""}
                          <p class="book-host" title=${book.url}>${this._host(book.url)}</p>
                          <div class="card-footer">
                            ${book.featured
                              ? html`<span class="reference-label"><span class="reference-dot"></span>Reference system</span>`
                              : html`<span class="reference-label">${book.integrated ? "Design system" : "Storybook"}</span>`}
                            <a class="open-link" href=${book.url} target=${book.integrated ? "_top" : "_blank"} rel=${book.integrated ? nothing : "noopener noreferrer"}>
                              ${book.integrated ? "Open showcase" : "Open Storybook"}
                              <solid-icon name=${book.integrated ? "arrow-right" : "arrow-up-right"}></solid-icon>
                            </a>
                          </div>
                        </article>
                      `,
                    )
                  : html`
                      <div class="empty-state">
                        <strong>No Storybooks found</strong>
                        <p>Try another search or switch to all systems.</p>
                      </div>
                    `}
              </div>
            </section>
          </div>
        </main>
      </div>

      <dialog class="dialog" aria-labelledby="dialog-title" @close=${() => (this.dialogError = "")}>
        <form class="dialog-content" @submit=${(event) => this._addBook(event)}>
          <div class="dialog-heading">
            <div>
              <h2 id="dialog-title">Add a Storybook</h2>
              <p>Add a system to the shared library on this browser.</p>
            </div>
            <button
              class="icon-action"
              type="button"
              aria-label="Close"
              @click=${() => this._closeDialog()}
            >
              <solid-icon name="x"></solid-icon>
            </button>
          </div>
          <div class="field">
            <label for="book-title">Name</label>
            <input id="book-title" name="title" required maxlength="80" placeholder="Payments design system" autofocus />
          </div>
          <div class="field">
            <label for="book-url">Storybook URL</label>
            <input
              id="book-url"
              name="url"
              type="url"
              required
              inputmode="url"
              autocomplete="url"
              placeholder="https://storybook.example.com"
            />
          </div>
          <div class="field">
            <label for="book-description">Description <span class="crumb-muted">(optional)</span></label>
            <input id="book-description" name="description" maxlength="140" placeholder="Components and tokens for payments" />
          </div>
          <p class="form-error" role="alert">${this.dialogError}</p>
          <div class="dialog-actions">
            <button class="quiet-action" type="button" @click=${() => this._closeDialog()}>Cancel</button>
            <button class="primary-action" type="submit">Add Storybook</button>
          </div>
        </form>
      </dialog>
    `;
  }
}

if (!customElements.get("storybook-hub")) {
  customElements.define("storybook-hub", StorybookHub);
}