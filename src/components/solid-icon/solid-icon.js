// File: src/components/solid-icon/solid-icon.js
import { LitElement, html, css } from "lit";
import "iconify-icon";
import { addCollection, setCustomIconLoader } from "iconify-icon";

const COLLECTION_LOADERS = {
  lucide: () => import("@iconify-json/lucide/icons.json"),
  "fa6-solid": () => import("@iconify-json/fa6-solid/icons.json"),
  "fa6-regular": () => import("@iconify-json/fa6-regular/icons.json"),
  "fa6-brands": () => import("@iconify-json/fa6-brands/icons.json"),
  heroicons: () => import("@iconify-json/heroicons/icons.json"),
  tabler: () => import("@iconify-json/tabler/icons.json"),
  ph: () => import("@iconify-json/ph/icons.json"),
  bi: () => import("@iconify-json/bi/icons.json"),
  "material-symbols": () => import("@iconify-json/material-symbols/icons.json"),
};

for (const prefix of Object.keys(COLLECTION_LOADERS)) {
  setCustomIconLoader(() => null, prefix);
}

const SUPPORTED_LIBRARIES = new Set([
  "lucide",
  "fontawesome",
  "heroicons",
  "tabler",
  "phosphor",
  "bootstrap",
  "material-symbols",
]);

const ICON_ALIASES = {
  lucide: {
    books: "library-big",
    "squares-four": "layout-grid",
    "magnifying-glass": "search",
    "book-open-text": "book-open",
    "arrow-up-right": "external-link",
  },
  fontawesome: {
    books: "book-open",
    "squares-four": "table-cells-large",
    "book-open-text": "book-open",
    "arrow-up-right": "arrow-up-right-from-square",
    x: "xmark",
  },
  heroicons: {
    books: "book-open",
    "squares-four": "squares-2x2",
    "book-open-text": "book-open",
    "arrow-up-right": "arrow-up-right",
    rocket: "rocket-launch",
    x: "x-mark",
  },
  tabler: {
    "squares-four": "layout-grid",
    "magnifying-glass": "search",
    "book-open-text": "book-2",
    "arrow-up-right": "external-link",
  },
  bootstrap: {
    books: "book-half",
    "squares-four": "grid-3x3-gap",
    "magnifying-glass": "search",
    "book-open-text": "book-half",
    "arrow-up-right": "box-arrow-up-right",
  },
  "material-symbols": {
    books: "library-books",
    "squares-four": "grid-view",
    "magnifying-glass": "search",
    "book-open-text": "menu-book",
    "arrow-up-right": "open-in-new",
    plus: "add",
    x: "close",
  },
};

const loadedCollections = new Map();

function loadCollection(name) {
  if (!loadedCollections.has(name)) {
    const promise = COLLECTION_LOADERS[name]().then((module) => {
      if (!addCollection(module.default)) {
        throw new Error(`Could not register the ${name} icon collection.`);
      }
    }).catch((error) => {
      loadedCollections.delete(name);
      throw error;
    });
    loadedCollections.set(name, promise);
  }

  return loadedCollections.get(name);
}

function resolveIcon(library, name, weight) {
  const requestedName = String(name || "").replace(/^[^:]+:/, "");
  const iconName = ICON_ALIASES[library]?.[requestedName] || requestedName;
  let collection = library;
  let prefix = library;
  let resolvedName = iconName;

  if (library === "fontawesome") {
    collection = weight === "regular"
      ? "fa6-regular"
      : weight === "brands"
        ? "fa6-brands"
        : "fa6-solid";
    prefix = collection;
  } else if (library === "bootstrap") {
    collection = "bi";
    prefix = "bi";
  } else if (library === "phosphor") {
    collection = "ph";
    prefix = "ph";
    if (weight && weight !== "regular") resolvedName = `${iconName}-${weight}`;
  } else if (library === "heroicons") {
    if (weight === "solid") resolvedName = `${iconName}-solid`;
    if (weight === "mini") resolvedName = `${iconName}-20-solid`;
  } else if (library === "material-symbols") {
    if (["outline", "rounded", "sharp"].includes(weight)) {
      resolvedName = `${iconName}-${weight}`;
    }
  }

  return { collection, prefix, name: resolvedName };
}

export class SolidIcon extends LitElement {
  static properties = {
    name: { type: String },
    library: { type: String },
    size: { type: String, reflect: true }, // 'sm' (16px) | 'md' (20px) | 'lg' (24px)
    weight: { type: String },
    collectionReady: { state: true, attribute: false },
  };

  constructor() {
    super();
    this.name = "";
    this.library = "";
    this.size = "md";
    this.weight = "";
    this.collectionReady = false;
    this.activeCollection = "";
    this.onLibraryChange = () => {
      if (!this.library) this._loadActiveCollection();
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("solid-icon-library-change", this.onLibraryChange);
    this._loadActiveCollection();
  }

  disconnectedCallback() {
    window.removeEventListener("solid-icon-library-change", this.onLibraryChange);
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (changedProperties.has("weight") || changedProperties.has("library")) {
      this._loadActiveCollection();
    }
  }

  async _loadActiveCollection() {
    const library = this._getLibrary();
    const { collection } = resolveIcon(library, this.name, this.weight);
    if (this.activeCollection === collection) return;

    this.activeCollection = collection;
    this.collectionReady = false;

    try {
      await loadCollection(collection);
      if (this.isConnected && this.activeCollection === collection) {
        this.collectionReady = true;
      }
    } catch {
      if (this.isConnected && this.activeCollection === collection) {
        this.collectionReady = false;
      }
    }
  }

  _getLibrary() {
    const requested = this.library || document.documentElement.dataset.iconLibrary || "phosphor";
    return SUPPORTED_LIBRARIES.has(requested) ? requested : "phosphor";
  }

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1em;
      height: 1em;
      line-height: 1;
      color: inherit;
      flex-shrink: 0;
    }

    :host([size="sm"]) {
      font-size: var(--icon-size-sm, 16px);
    }
    :host([size="md"]) {
      font-size: var(--icon-size-md, 20px);
    }
    :host([size="lg"]) {
      font-size: var(--icon-size-lg, 24px);
    }

    iconify-icon {
      display: inline-block;
      width: 1em;
      height: 1em;
      color: inherit;
      vertical-align: middle;
    }

    .placeholder {
      display: inline-block;
      width: 1em;
      height: 1em;
    }
  `;

  render() {
    if (!this.name) return html``;
    if (!this.collectionReady) return html`<span class="placeholder" aria-hidden="true"></span>`;

    const library = this._getLibrary();
    const icon = resolveIcon(library, this.name, this.weight);
    return html`<iconify-icon
      icon="${icon.prefix}:${icon.name}"
      aria-hidden="true"
    ></iconify-icon>`;
  }
}

if (!customElements.get("solid-icon")) {
  customElements.define("solid-icon", SolidIcon);
}
