// File: src/components/typography/solid-typography.js
import { LitElement, css } from "lit";
import { html, unsafeStatic } from "lit/static-html.js";

export class SolidTypography extends LitElement {
  static properties = {
    variant: { type: String, reflect: true },
    as: { type: String },
  };

  constructor() { super(); this.variant = "p"; this.as = ""; }

  static styles = css`
    :host {
      display: block;
      color: var(--color-text-base);
      margin: 0;
    }

    h1, h2, h3, h4, h5, h6, p, span { margin: 0; font: inherit; letter-spacing: inherit; overflow-wrap: anywhere; }
    :host(:lang(ar)) { letter-spacing: normal; line-height: 1.5; }

    /* --- INFORMATIVE SCALE (Titles, Subtitles, Body) --- */
    :host([variant="tiny"]),
    :host([variant="small"]),
    :host([variant="p"]),
    :host([variant^="h"]) {
      font-family: var(--font-family-informative);
    }

    :host([variant="tiny"]) {
      font-size: var(--font-size-tiny);
      font-weight: 400;
      line-height: 1.4;
      color: var(--color-text-muted, var(--color-text-base));
    }
    :host([variant="small"]) {
      font-size: var(--font-size-small);
      font-weight: 400;
      line-height: 1.4;
    }
    :host([variant="p"]) {
      font-size: var(--font-size-p);
      font-weight: 400;
      line-height: 1.5;
    }

    :host([variant="h6"]) {
      font-size: var(--font-size-h6);
      font-weight: 600;
      line-height: 1.4;
    }
    :host([variant="h5"]) {
      font-size: var(--font-size-h5);
      font-weight: 600;
      line-height: 1.3;
    }
    :host([variant="h4"]) {
      font-size: var(--font-size-h4);
      font-weight: 600;
      line-height: 1.3;
    }
    :host([variant="h3"]) {
      font-size: var(--font-size-h3);
      font-weight: 700;
      line-height: 1.2;
    }
    :host([variant="h2"]) {
      font-size: var(--font-size-h2);
      font-weight: 700;
      line-height: 1.2;
    }
    :host([variant="h1"]) {
      font-size: var(--font-size-h1);
      font-weight: 700;
      line-height: 1.1;
    }

    /* --- EXPRESSIVE SCALE (Display Sizes) --- */
    :host([variant^="display"]) {
      font-family: var(--font-family-expressive);
      font-weight: 700;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }
    :host([variant="display-sm"]) {
      font-size: var(--font-size-display-sm);
    }
    :host([variant="display-md"]) {
      font-size: var(--font-size-display-md);
    }
    :host([variant="display-lg"]) {
      font-size: var(--font-size-display-lg);
    }
    :host([variant="display-xl"]) {
      font-size: var(--font-size-display-xl);
    }
    :host([variant="display-2xl"]) {
      font-size: var(--font-size-display-2xl);
      letter-spacing: -0.03em;
    }
  `;

  render() {
    const headings = ["h1", "h2", "h3", "h4", "h5", "h6"];
    const fallback = headings.includes(this.variant) ? this.variant : this.variant.startsWith("display") ? "h1" : "p";
    const tag = unsafeStatic(["span", "p", ...headings].includes(this.as) ? this.as : fallback);
    return html`<${tag}><slot></slot></${tag}>`;
  }
}
if (!customElements.get("solid-typography")) customElements.define("solid-typography", SolidTypography);
