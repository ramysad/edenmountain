// File: src/components/solid-icon/solid-icon.js
import { LitElement, html, css } from "lit";

export class SolidIcon extends LitElement {
  static properties = {
    name: { type: String },
    library: { type: String },
    size: { type: String }, // 'sm' (16px) | 'md' (20px) | 'lg' (24px)
    weight: { type: String }, // 'regular' | 'thin' | 'light' | 'bold' | 'fill' | 'duotone'
  };

  constructor() {
    super();
    this.name = "";
    this.library = "phosphor";
    this.size = "md";
    this.weight = "regular";
  }

  connectedCallback() {
    super.connectedCallback();
    this._injectStylesIntoShadowRoot();
  }

  updated(changedProperties) {
    if (changedProperties.has("weight")) {
      this._injectStylesIntoShadowRoot();
    }
  }

  _injectStylesIntoShadowRoot() {
    const w = this.weight || "regular";
    const href = `https://unpkg.com/@phosphor-icons/web@2.1.1/src/${w}/style.css`;

    // Check if the style link is already in this component's shadowRoot
    if (
      this.shadowRoot &&
      !this.shadowRoot.querySelector(`link[href="${href}"]`)
    ) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      this.shadowRoot.appendChild(link);
    }
  }

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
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

    i {
      display: inline-block;
      font-style: normal;
      text-align: center;
    }
  `;

  render() {
    if (!this.name) return html``;

    if (this.library === "phosphor") {
      const iconName = this.name.startsWith("ph-")
        ? this.name
        : `ph-${this.name}`;
      const weightClass =
        this.weight && this.weight !== "regular" ? `ph-${this.weight}` : "";
      return html`<i class="ph ${iconName} ${weightClass}"></i>`;
    }

    return html`<i class="icon-${this.name}"></i>`;
  }
}

if (!customElements.get("solid-icon")) {
  if (!customElements.get("solid-icon")) customElements.define("solid-icon", SolidIcon);
}
