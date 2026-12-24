// File: src/components/typography/solid-typography.js
import { LitElement, html, css } from "lit";

export class SolidTypography extends LitElement {
  static properties = {
    variant: { type: String, reflect: true },
  };

  static styles = css`
    :host {
      display: block;
      color: var(--color-text-base);
      margin: 0;
    }

    /* --- INFORMATIVE SCALE (Titles, Subtitles, Body) --- */
    :host([variant="tiny"]),
    :host([variant="small"]),
    :host([variant="caption"]),
    :host([variant="label"]),
    :host([variant="p"]),
    :host([variant="body"]),
    :host([variant^="h"]) {
      font-family: var(--font-family-informative);
    }

    :host([variant="tiny"]) {
      font-size: var(--font-size-tiny);
      font-weight: 400;
      line-height: 1.4;
      /* Tiny is real reading text, not a disabled state: tertiary keeps 4.5:1 on the base surface in light and dark. */
      color: var(--color-text-tertiary);
    }
    :host([variant="small"]) {
      font-size: var(--font-size-small);
      font-weight: 400;
      line-height: 1.4;
    }
    :host([variant="caption"]) {
      font-size: var(--font-size-small);
      font-weight: 400;
      line-height: var(--font-line-height-body, 1.5);
      color: var(--color-text-tertiary);
    }
    :host([variant="label"]) {
      font-size: var(--font-size-small);
      font-weight: var(--font-weight-semibold, 600);
      line-height: var(--font-line-height-body, 1.5);
    }
    :host([variant="p"]),
    :host([variant="body"]) {
      font-size: var(--font-size-p);
      font-weight: 400;
      line-height: var(--font-line-height-body, 1.5);
    }
    :host([variant="code"]) {
      font-family: var(--font-family-code, ui-monospace, monospace);
      font-size: var(--font-size-small);
      font-weight: 400;
      line-height: var(--font-line-height-body, 1.5);
    }

    :host([variant="h6"]) {
      font-size: var(--font-size-h6);
      font-weight: 600;
      line-height: var(--font-line-height-heading, 1.2);
    }
    :host([variant="h5"]) {
      font-size: var(--font-size-h5);
      font-weight: 600;
      line-height: var(--font-line-height-heading, 1.2);
    }
    :host([variant="h4"]) {
      font-size: var(--font-size-h4);
      font-weight: 600;
      line-height: var(--font-line-height-heading, 1.2);
    }
    :host([variant="h3"]) {
      font-size: var(--font-size-h3);
      font-weight: 700;
      line-height: var(--font-line-height-heading, 1.2);
    }
    :host([variant="h2"]) {
      font-size: var(--font-size-h2);
      font-weight: 700;
      line-height: var(--font-line-height-heading, 1.2);
    }
    :host([variant="h1"]) {
      font-size: var(--font-size-h1);
      font-weight: 700;
      line-height: var(--font-line-height-tight, 1.1);
    }

    /* --- EXPRESSIVE SCALE (Display Sizes) --- */
    :host([variant^="display"]) {
      font-family: var(--font-family-expressive);
      font-weight: 700;
      line-height: var(--font-line-height-tight, 1.1);
      letter-spacing: var(--font-letter-spacing-tight, -0.02em);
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
    return html`<slot></slot>`;
  }
}
customElements.define("solid-typography", SolidTypography);
