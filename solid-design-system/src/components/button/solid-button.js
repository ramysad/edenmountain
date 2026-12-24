// File: src/components/button/solid-button.js
import { LitElement, html, css } from "lit";
import "../solid-icon/solid-icon.js";

export class SolidButton extends LitElement {
  static properties = {
    leadingIcon: { type: String, attribute: "leading-icon", reflect: true },
    trailingIcon: { type: String, attribute: "trailing-icon", reflect: true },
    iconWeight: { type: String, attribute: "icon-weight" },
    size: { type: String, reflect: true },
    density: { type: String, reflect: true },
    padding: { type: String, reflect: true },
    variant: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
  };

  constructor() {
    super();
    this.size = "medium";
    this.density = "comfortable";
    this.padding = "auto";
    this.variant = "primary";
    this.disabled = false;
    this.loading = false;
    this.addEventListener("click", (event) => {
      if (this.disabled || this.loading) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, { capture: true });
  }

  static styles = css`
    button {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: var(--border-width-thick, 2px) solid transparent;
      border-radius: var(--radius-md, 8px);
      font-family: var(--font-family-informative, system-ui, sans-serif);
      font-weight: 600;
      line-height: 1.2;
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
      box-sizing: border-box;
      width: 100%;
    }

    :host([size="small"]) button {
      padding-block: calc(var(--component-padding-icon-sm) / 2);
      --button-padding-text: var(--component-padding-text-sm);
      --button-padding-icon: var(--component-padding-icon-sm);
      --button-icon-gap: var(--space-half);
      gap: 0;
      min-height: 32px;
      font-size: var(--font-size-small);
    }

    :host([size="medium"]) button {
      padding-block: calc(var(--component-padding-icon-md) / 2);
      --button-padding-text: var(--component-padding-text-md);
      --button-padding-icon: var(--component-padding-icon-md);
      --button-icon-gap: var(--space-1x);
      gap: 0;
      min-height: 40px;
      font-size: var(--font-size-base);
    }

    :host([size="large"]) button {
      padding-block: calc(var(--component-padding-icon-lg) / 2);
      --button-padding-text: var(--component-padding-text-lg);
      --button-padding-icon: var(--component-padding-icon-lg);
      --button-icon-gap: var(--space-1-5x);
      gap: 0;
      min-height: 48px;
      font-size: var(--font-size-h6);
    }

    :host([padding="small"]) button {
      --button-padding-text: var(--component-padding-text-sm);
      --button-padding-icon: var(--component-padding-icon-sm);
    }

    :host([padding="medium"]) button {
      --button-padding-text: var(--component-padding-text-md);
      --button-padding-icon: var(--component-padding-icon-md);
    }

    :host([padding="large"]) button {
      --button-padding-text: var(--component-padding-text-lg);
      --button-padding-icon: var(--component-padding-icon-lg);
    }

    button {
      padding-inline-start: var(--button-padding-text);
      padding-inline-end: var(--button-padding-text);
    }

    :host([variant="primary"]) button {
      background-color: var(--color-context-base, #0055ff);
      color: var(--color-context-on-base, var(--color-text-on-interactive, #ffffff));
      border-color: transparent;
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
      background-color: transparent;
      color: var(--color-context-text, var(--color-context-base, #0055ff));
      border-color: var(--color-context-border, var(--color-context-base, #0055ff));
      box-shadow: none;
    }

    :host([variant="secondary"]:not([disabled])) button:hover {
      background-color: var(--color-context-subtle);
    }

    :host([variant="secondary"]:not([disabled])) button:active {
      background-color: var(--color-context-muted);
      transform: translateY(1px);
    }

    :host([variant="ghost"]) button {
      background-color: transparent;
      color: var(--color-context-text, var(--color-context-base, #0055ff));
      border-color: transparent;
      box-shadow: none;
    }

    :host([variant="ghost"]:not([disabled])) button:hover {
      background-color: var(--color-context-subtle);
    }

    :host([variant="ghost"]:not([disabled])) button:active {
      background-color: var(--color-context-muted);
      transform: translateY(1px);
    }

    :host([leading-icon]:not([leading-icon=""])) button {
      padding-inline-start: var(--button-padding-icon);
    }

    :host([trailing-icon]:not([trailing-icon=""])) button {
      padding-inline-end: var(--button-padding-icon);
    }

    .leading-icon {
      margin-inline-end: var(--button-icon-gap);
    }

    .trailing-icon {
      margin-inline-start: var(--button-icon-gap);
    }

    :host([disabled]) button {
      background-color: var(--color-surface-disabled, #e5e7eb);
      color: var(--color-text-disabled, #9ca3af);
      border-color: var(--color-surface-disabled, #e5e7eb);
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
    }

    :host([density="compact"][size="small"]) button { min-height: 28px; padding-block: 2px; }
    :host([density="compact"][size="medium"]) button { min-height: 36px; padding-block: 4px; }
    :host([density="compact"][size="large"]) button { min-height: 44px; padding-block: 6px; }
    :host { min-inline-size: 0; max-inline-size: 100%; }
    button { max-inline-size: 100%; overflow-wrap: anywhere; }
    button:focus-visible {
      outline: var(--focus-ring-width, 2px) solid
        var(--focus-ring-color, var(--color-context-base, #0055ff));
      outline-offset: var(--focus-ring-offset, 4px);
    }
    button[aria-busy="true"] > :not(.pending) { opacity: 0; }
    .pending { position: absolute; width: 1.2em; height: 1.2em; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: pending .8s linear infinite; }
    @keyframes pending { to { transform: rotate(360deg); } }
    :host-context(html[data-motion="reduce"]) button { transition: none; }
    :host-context(html[data-motion="reduce"]) .pending { animation: none; }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } .pending { animation: none; } }
  `;

  render() {
    const weight = this.iconWeight || "fill";
    const iconSizeMap = { small: "sm", medium: "md", large: "lg" };
    const mappedIconSize = iconSizeMap[this.size] || "md";

    return html`
      <button type="button" ?disabled="${this.disabled}" aria-busy=${this.loading ? "true" : "false"} aria-disabled=${this.loading ? "true" : "false"}>
        ${this.leadingIcon
          ? html`<solid-icon
              class="leading-icon"
              name="${this.leadingIcon}"
              weight="${weight}"
              size="${mappedIconSize}"
            ></solid-icon>`
          : ""}
        <span><slot></slot></span>
        ${this.loading ? html`<span class="pending" aria-hidden="true"></span>` : ""}
        ${this.trailingIcon
          ? html`<solid-icon
              class="trailing-icon"
              name="${this.trailingIcon}"
              weight="${weight}"
              size="${mappedIconSize}"
            ></solid-icon>`
          : ""}
      </button>
    `;
  }
}

customElements.define("solid-button", SolidButton);
