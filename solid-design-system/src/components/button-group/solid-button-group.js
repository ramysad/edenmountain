import { LitElement, html, css, nothing } from "lit";

export class SolidButtonGroup extends LitElement {
  static properties = {
    orientation: { type: String, reflect: true },
    ariaLabel: { type: String, attribute: "aria-label" },
    ariaLabelledby: { type: String, attribute: "aria-labelledby" },
  };

  constructor() {
    super();
    this.orientation = "horizontal";
    this.ariaLabel = "";
    this.ariaLabelledby = "";
  }

  static styles = css`
    :host {
      display: inline-block;
      vertical-align: middle;
    }

    div {
      display: flex;
      gap: var(--space-1x, 8px);
    }

    :host([orientation="vertical"]) div {
      flex-direction: column;
    }

    slot {
      display: contents;
    }

    ::slotted(*) {
      flex: 1 1 auto;
    }
  `;

  render() {
    return html`
      <div
        role="group"
        aria-label="${this.ariaLabel || nothing}"
        aria-labelledby="${this.ariaLabelledby || nothing}"
      >
        <slot></slot>
      </div>
    `;
  }
}

if (!customElements.get("solid-button-group")) {
  customElements.define("solid-button-group", SolidButtonGroup);
}
