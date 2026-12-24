// File: src/components/solid-input/solid-input.js
import { LitElement, html, css, nothing } from "lit";
import "../solid-icon/solid-icon.js";

export class SolidInput extends LitElement {
  static properties = {
    label: { type: String },
    placeholder: { type: String },
    value: { type: String },
    type: { type: String },
    disabled: { type: Boolean },
    readonly: { type: Boolean },
    state: { type: String },
    helperText: { type: String },
    variant: { type: String },
    size: { type: String },
    padding: { type: String, reflect: true },
    rounded: { type: Boolean },
    leadingIcon: { type: String },
    trailingIcon: { type: String },
    helperIcon: { type: String },
    iconWeight: { type: String },
  };

  constructor() {
    super();
    this.label = "";
    this.placeholder = "";
    this.value = "";
    this.type = "text";
    this.disabled = false;
    this.readonly = false;
    this.state = "default";
    this.helperText = "";
    this.variant = "default";
    this.size = "medium";
    this.padding = "auto";
    this.rounded = false;
    this.leadingIcon = "";
    this.trailingIcon = "";
    this.helperIcon = "";
    this.iconWeight = "regular";
    this._valueUpdateFromInput = undefined;
  }

  static styles = css`
    :host {
      --input-bg-default: var(--color-surface-subtle, var(--neutral-100, #f1f5f9));
      --input-bg-filled: var(--color-surface-raised, var(--neutral-surface-primary, #ffffff));
      --input-text-default: var(--color-text-secondary, var(--neutral-text-secondary, #475569));
      --input-text-filled: var(--color-text-base, var(--neutral-text-primary, #0f172a));
      --input-label: var(--color-text-secondary, var(--neutral-text-secondary, #475569));
      --input-border: var(--color-border-base, var(--neutral-border-primary, #cbd5e1));
      --input-ring-focus: var(--focus-ring-color, var(--focus-500, #6366f1));
      --input-radius: 8px;
      --input-padding-text: var(--component-padding-text-md);
      --input-padding-icon: var(--component-padding-icon-md);

      display: inline-flex;
      flex-direction: column;
      gap: var(--space-1, 4px);
      font-family: var(--font-family-informative, system-ui, sans-serif);
      width: 100%;
      box-sizing: border-box;
    }

    :host([size="small"]) {
      --input-padding-text: var(--component-padding-text-sm);
      --input-padding-icon: var(--component-padding-icon-sm);
    }

    :host([size="large"]) {
      --input-padding-text: var(--component-padding-text-lg);
      --input-padding-icon: var(--component-padding-icon-lg);
    }

    :host([padding="small"]) {
      --input-padding-text: var(--component-padding-text-sm);
      --input-padding-icon: var(--component-padding-icon-sm);
    }

    :host([padding="medium"]) {
      --input-padding-text: var(--component-padding-text-md);
      --input-padding-icon: var(--component-padding-icon-md);
    }

    :host([padding="large"]) {
      --input-padding-text: var(--component-padding-text-lg);
      --input-padding-icon: var(--component-padding-icon-lg);
    }

    :host([size="large"]) .input-wrapper {
      height: 56px;
    }
    :host([size="medium"]) .input-wrapper,
    :host(:not([size])) .input-wrapper {
      height: 48px;
    }
    :host([size="small"]) .input-wrapper {
      height: 40px;
    }

    :host([rounded]) .input-wrapper {
      --input-radius: 9999px;
    }

    :host([state="error"]) {
      --input-border: var(--danger-500, #ef4444);
      --input-ring-focus: var(--danger-500, #ef4444);
    }
    :host([state="warning"]) {
      --input-border: var(--warning-500, #f59e0b);
      --input-ring-focus: var(--warning-500, #f59e0b);
    }
    :host([state="success"]) {
      --input-border: var(--success-500, #22c55e);
      --input-ring-focus: var(--success-500, #22c55e);
    }

    .label-default {
      font-size: 12px;
      font-weight: 600;
      color: var(--input-label);
      padding-inline: var(--input-padding-text);
      line-height: 2;
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-3, 12px);
      background-color: var(--input-bg-default);
      border: 1px solid var(--input-border);
      border-radius: var(--input-radius);
      padding-inline: var(--input-padding-text);
      box-sizing: border-box;
      transition:
        background-color var(--motion-duration-slow, 240ms)
          var(--motion-easing-standard, ease),
        border-color var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        box-shadow var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease);
    }

    .input-wrapper.has-leading-icon {
      padding-inline-start: var(--input-padding-icon);
    }

    .input-wrapper.has-trailing-icon {
      padding-inline-end: var(--input-padding-icon);
    }

    .input-wrapper.is-filled,
    .input-wrapper:focus-within {
      background-color: var(--input-bg-filled);
    }

    .input-wrapper:hover:not(.disabled) {
      border-color: var(--color-border-strong, var(--neutral-border-secondary, #94a3b8));
    }

    .input-wrapper:focus-within {
      outline: none;
      border-color: var(--input-ring-focus);
      box-shadow: 0 0 0 3px
        color-mix(in srgb, var(--input-ring-focus) 20%, transparent);
    }

    .input-container {
      position: relative;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      height: 100%;
    }

    input {
      width: 100%;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 16px;
      line-height: 1.3;
      color: var(--input-text-default);
      outline: none;
      padding: 0;
      transition: color var(--motion-duration-slow, 240ms)
        var(--motion-easing-standard, ease);
    }

    .input-wrapper.is-filled input {
      color: var(--input-text-filled);
      font-weight: 500;
    }

    input::placeholder {
      color: var(--neutral-text-tertiary, #94a3b8);
      font-weight: 400;
      transition: opacity var(--motion-duration-normal, 160ms)
        var(--motion-easing-standard, ease);
    }

    /* Floating Label Adjustments for Large (56px) / Medium Inputs */
    .floating-label {
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      font-size: 15px;
      color: var(--neutral-text-tertiary, #94a3b8);
      pointer-events: none;
      transition:
        transform var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, cubic-bezier(0.4, 0, 0.2, 1)),
        font-size var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease),
        color var(--motion-duration-normal, 160ms)
          var(--motion-easing-standard, ease);
    }

    :host([variant="floating"]) input {
      padding-top: var(--component-padding-text-md);
    }

    :host([variant="floating"]) input::placeholder {
      opacity: 0;
    }

    :host([variant="floating"]) input:focus::placeholder {
      opacity: 1;
    }

    /* Shift floating label higher with double gap breathing room (14px baseline offset) */
    :host([variant="floating"][size="large"])
      .input-wrapper:focus-within
      .floating-label,
    :host([variant="floating"][size="large"]) .is-filled .floating-label {
      transform: translateY(-18px);
      font-size: 11px;
      font-weight: 600;
      color: var(--input-ring-focus);
    }

    :host([variant="floating"]:not([size="large"]))
      .input-wrapper:focus-within
      .floating-label,
    :host([variant="floating"]:not([size="large"])) .is-filled .floating-label {
      transform: translateY(-13px);
      font-size: 10px;
      font-weight: 600;
      color: var(--input-ring-focus);
    }

    .icon-slot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--neutral-text-tertiary, #64748b);
      transition: color var(--motion-duration-slow, 240ms)
        var(--motion-easing-standard, ease);
    }

    .input-wrapper.is-filled .icon-slot {
      color: var(--neutral-text-secondary, #475569);
    }

    .helper-container {
      display: flex;
      align-items: center;
      gap: var(--space-1, 4px);
      padding-inline: var(--input-padding-text);
      margin-top: 2px;
    }

    .helper-container.has-helper-icon {
      padding-inline-start: var(--input-padding-icon);
    }

    .helper-text {
      font-size: 12px;
      line-height: 1.4;
      color: var(--neutral-text-tertiary, #64748b);
    }

    :host([state="error"]) .helper-text,
    :host([state="error"]) solid-icon {
      color: var(--danger-text-primary, #ef4444);
    }
    :host([state="warning"]) .helper-text,
    :host([state="warning"]) .helper-icon {
      color: var(--warning-text-primary, #f59e0b);
    }
    :host([state="success"]) .helper-text,
    :host([state="success"]) .helper-icon {
      color: var(--success-text-primary, #22c55e);
    }

    :host([disabled]) .input-wrapper {
      background-color: var(--color-surface-disabled, var(--neutral-100, #f1f5f9)) !important;
      border-color: var(--color-surface-disabled, var(--neutral-200, #e2e8f0));
      cursor: not-allowed;
    }

    :host([disabled]) input {
      color: var(--color-text-disabled, var(--neutral-text-tertiary, #94a3b8));
      cursor: not-allowed;
    }
  `;

  shouldUpdate(changedProperties) {
    const valueUpdateFromInput = this._valueUpdateFromInput;
    this._valueUpdateFromInput = undefined;

    if (
      valueUpdateFromInput !== undefined &&
      this.value === valueUpdateFromInput &&
      changedProperties.size === 1 &&
      changedProperties.has("value")
    ) {
      return Boolean(this.value) !== Boolean(changedProperties.get("value"));
    }

    return true;
  }

  _handleInput(e) {
    const value = e.currentTarget.value;
    if (value !== this.value) {
      this._valueUpdateFromInput = value;
      this.value = value;
    }
    this.dispatchEvent(
      new CustomEvent("solid-input-change", {
        detail: { value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    const isFloating = this.variant === "floating";
    const hasValue = Boolean(this.value && this.value.length > 0);
    const iconSize =
      this.size === "large" ? "lg" : this.size === "small" ? "sm" : "md";

    return html`
      ${
        !isFloating && this.label
          ? html`<label for="field" class="label-default">${this.label}</label>`
          : ""
      }

      <div
        dir=${["email", "url", "tel"].includes(this.type) ? "ltr" : nothing}
        class="input-wrapper ${hasValue ? "is-filled" : ""} ${this.disabled ? "disabled" : ""} ${this.leadingIcon ? "has-leading-icon" : ""} ${this.trailingIcon ? "has-trailing-icon" : ""}"
      >
        ${
          this.leadingIcon
            ? html`
                <span class="icon-slot leading">
                  <solid-icon
                    name="${this.leadingIcon}"
                    size="${iconSize}"
                    weight="${this.iconWeight}"
                  ></solid-icon>
                </span>
              `
            : ""
        }

        <div class="input-container">
          ${
            isFloating && this.label
              ? html`<label for="field" class="floating-label">${this.label}</label>`
              : ""
          }
          <input
            id="field" aria-describedby=${this.helperText ? "helper" : ""}
            aria-invalid=${this.state === "error" ? "true" : "false"}
            type="${this.type}"
            .value="${this.value}"
            placeholder="${this.placeholder}"
            ?disabled="${this.disabled}"
            ?readonly="${this.readonly}"
            @input="${this._handleInput}"
          />
        </div>

        ${
          this.trailingIcon
            ? html`
                <span class="icon-slot trailing">
                  <solid-icon
                    name="${this.trailingIcon}"
                    size="${iconSize}"
                    weight="${this.iconWeight}"
                  ></solid-icon>
                </span>
              `
            : ""
        }
      </div>

      ${
        this.helperText
          ? html`
              <div class="helper-container ${this.helperIcon ? "has-helper-icon" : ""}">
                ${
                  this.helperIcon
                    ? html`<solid-icon
                        name="${this.helperIcon}"
                        size="sm"
                        weight="${this.iconWeight}"
                      ></solid-icon>`
                    : ""
                }
                <span id="helper" class="helper-text">${this.helperText}</span>
              </div>
            `
          : ""
      }
    `;
  }
}
customElements.define("solid-input", SolidInput);
