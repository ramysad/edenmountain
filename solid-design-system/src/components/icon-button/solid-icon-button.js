import { LitElement, html, css, nothing } from "lit";
import "../solid-icon/solid-icon.js";

export class SolidIconButton extends LitElement {
  static properties = {
    icon: { type: String },
    ariaLabel: { type: String, attribute: "aria-label" },
    iconWeight: { type: String, attribute: "icon-weight" },
    size: { type: String, reflect: true },
    padding: { type: String, reflect: true },
    variant: { type: String, reflect: true },
    rounded: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
    type: { type: String },
  };

  constructor() {
    super();
    this.icon = "";
    this.ariaLabel = "";
    this.iconWeight = "regular";
    this.size = "medium";
    this.padding = "auto";
    this.variant = "primary";
    this.rounded = false;
    this.disabled = false;
    this.loading = false;
    this.addEventListener("click", event => {
      if (this.disabled || this.loading) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, { capture: true });
    this.type = "button";
  }

  static styles = css`
    :host {
      --icon-button-dimension: 40px;
      --icon-button-icon-size: var(--icon-size-md, 20px);
      --icon-button-padding: var(--component-padding-icon-md, 12px);
      display: inline-flex;
      vertical-align: middle;
    }

    :host([size="small"]) {
      --icon-button-dimension: 32px;
      --icon-button-icon-size: var(--icon-size-sm, 16px);
      --icon-button-padding: var(--component-padding-icon-sm, 8px);
    }

    :host([size="large"]) {
      --icon-button-dimension: 48px;
      --icon-button-icon-size: var(--icon-size-lg, 24px);
      --icon-button-padding: var(--component-padding-icon-lg, 16px);
    }

    :host([padding="small"]) {
      --icon-button-padding: var(--component-padding-icon-sm, 8px);
    }

    :host([padding="medium"]) {
      --icon-button-padding: var(--component-padding-icon-md, 12px);
    }

    :host([padding="large"]) {
      --icon-button-padding: var(--component-padding-icon-lg, 16px);
    }

    button {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      inline-size: max(
        var(--icon-button-dimension),
        calc(
          var(--icon-button-icon-size) + var(--icon-button-padding) +
            var(--icon-button-padding)
        )
      );
      block-size: max(
        var(--icon-button-dimension),
        calc(
          var(--icon-button-icon-size) + var(--icon-button-padding) +
            var(--icon-button-padding)
        )
      );
      padding: var(--icon-button-padding);
      border: var(--border-width-thick, 2px) solid transparent;
      border-radius: var(--radius-md, 8px);
      background: transparent;
      color: var(--color-context-text, var(--color-context-base, #0055ff));
      cursor: pointer;
      transition:
        background-color var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        border-color var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        box-shadow var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        color var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        transform var(--motion-duration-fast, 120ms)
          var(--motion-easing-exit, ease);
    }

    :host([rounded]) button {
      border-radius: var(--radius-full, 9999px);
    }

    :host([variant="primary"]) button {
      background-color: var(--color-context-text, var(--color-context-base, #0055ff));
      color: var(--color-context-on-base, #ffffff);
      box-shadow: var(--effect-shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.05));
    }

    :host([variant="primary"]:not([disabled])) button:hover {
      background-color: var(--color-context-hover);
    }

    :host([variant="primary"]:not([disabled])) button:active {
      background-color: var(--color-context-active);
      transform: translateY(1px);
    }

    :host([variant="secondary"]) button {
      border-color: var(--color-context-border, var(--color-context-base, #0055ff));
    }

    :host([variant="secondary"]:not([disabled])) button:hover {
      background-color: var(--color-context-subtle);
    }

    :host([variant="secondary"]:not([disabled])) button:active {
      background-color: var(--color-context-muted);
      transform: translateY(1px);
    }

    :host([variant="ghost"]:not([disabled])) button:hover {
      background-color: var(--color-context-subtle);
    }

    :host([variant="ghost"]:not([disabled])) button:active {
      background-color: var(--color-context-muted);
      transform: translateY(1px);
    }

    :host([disabled]) button {
      background-color: var(--color-surface-disabled, #e5e7eb);
      color: var(--color-text-disabled, #9ca3af);
      border-color: var(--color-surface-disabled, #e5e7eb);
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
    }

    button[aria-busy="true"] solid-icon { opacity: 0; }
    .pending { position: absolute; width: 1.2em; height: 1.2em; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: pending .8s linear infinite; }
    @keyframes pending { to { transform: rotate(360deg); } }
    :host-context(html[data-motion="reduce"]) button { transition: none; }
    :host-context(html[data-motion="reduce"]) .pending { animation: none; }
    @media(prefers-reduced-motion:reduce) { button { transition: none; } .pending { animation: none; } }
    button:focus-visible {
      outline: var(--focus-ring-width, 2px) solid
        var(--focus-ring-color, var(--color-context-base, #0055ff));
      outline-offset: var(--focus-ring-offset, 4px);
    }
  `;

  render() {
    const iconSize =
      this.size === "small" ? "sm" : this.size === "large" ? "lg" : "md";

    return html`
      <button
        type="${this.type}"
        aria-busy=${this.loading ? "true" : "false"}
        aria-disabled=${this.loading ? "true" : "false"}
        aria-label="${this.ariaLabel || nothing}"
        ?disabled="${this.disabled}"
      >
        <solid-icon
          name="${this.icon}"
          size="${iconSize}"
          weight="${this.iconWeight}"
          aria-hidden="true"
        ></solid-icon>
        ${this.loading ? html`<span class="pending" aria-hidden="true"></span>` : nothing}
      </button>
    `;
  }
}

if (!customElements.get("solid-icon-button")) {
  customElements.define("solid-icon-button", SolidIconButton);
}
