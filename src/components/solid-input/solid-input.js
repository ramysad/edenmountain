// File: src/components/solid-input/solid-input.js
import { LitElement, html, css, nothing } from "lit";
import { FormFieldMixin } from "../../utils/form-field.js";
import "../solid-icon/solid-icon.js";

export class SolidInput extends FormFieldMixin(LitElement) {
  static properties = {
    label: { type: String },
    placeholder: { type: String },
    value: { type: String },
    type: { type: String },
    disabled: { type: Boolean, reflect: true },
    readonly: { type: Boolean, reflect: true },
    state: { type: String, reflect: true },
    helperText: { type: String, attribute: "helper-text" },
    variant: { type: String, reflect: true },
    size: { type: String, reflect: true },
    rounded: { type: Boolean, reflect: true },
    leadingIcon: { type: String, attribute: "leading-icon" },
    trailingIcon: { type: String, attribute: "trailing-icon" },
    helperIcon: { type: String, attribute: "helper-icon" },
    iconWeight: { type: String, attribute: "icon-weight" },
  };

  static get observedAttributes() { return [...super.observedAttributes, "helpertext", "leadingicon", "trailingicon", "helpericon", "iconweight"]; }
  attributeChangedCallback(name, oldValue, value) {
    const legacy = { helpertext: "helperText", leadingicon: "leadingIcon", trailingicon: "trailingIcon", helpericon: "helperIcon", iconweight: "iconWeight" };
    if (legacy[name]) this[legacy[name]] = value || "";
    else super.attributeChangedCallback(name, oldValue, value);
  }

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
    this.rounded = false;
    this.leadingIcon = "";
    this.trailingIcon = "";
    this.helperIcon = "";
    this.iconWeight = "regular";
  }

  static styles = css`
    :host {
      --input-bg-default: var(--neutral-surface-primary, #ffffff);
      --input-bg-filled: var(--neutral-surface-primary, #ffffff);
      --input-text-default: var(--neutral-text-secondary, #475569);
      --input-text-filled: var(--neutral-text-primary, #0f172a);
      --input-label: var(--neutral-text-secondary, #475569);
      --input-border: var(--neutral-border-primary, #cbd5e1);
      --input-ring-focus: var(--color-intent-focus, #1d4ed8);
      --input-radius: 8px;

      display: inline-flex;
      flex-direction: column;
      gap: var(--space-1, 4px);
      font-family: var(--font-family-informative, system-ui, sans-serif);
      width: 100%;
      box-sizing: border-box;
    }

    :host([size="large"]) .input-wrapper {
      min-height: 3.5rem;
    }
    :host([size="medium"]) .input-wrapper,
    :host(:not([size])) .input-wrapper {
      min-height: 3rem;
    }
    :host([size="small"]) .input-wrapper {
      min-height: 2.5rem;
    }

    :host([rounded]) .input-wrapper {
      --input-radius: 9999px;
    }

    :host([state="error"]) {
      --input-border: var(--color-intent-danger, #b91c1c);
      --input-ring-focus: var(--color-intent-danger, #b91c1c);
    }
    :host([state="warning"]) {
      --input-border: var(--color-intent-warning, #92400e);
      --input-ring-focus: var(--color-intent-warning, #92400e);
    }
    :host([state="success"]) {
      --input-border: var(--color-intent-success, #15803d);
      --input-ring-focus: var(--color-intent-success, #15803d);
    }

    .label-default {
      font-size: 12px;
      font-weight: 600;
      color: var(--input-label);
      padding-left: var(--space-4, 16px);
      padding-right: var(--space-4, 16px);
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
      padding: .75rem var(--space-2x, 16px);
      box-sizing: border-box;
      transition:
        background-color 0.2s ease,
        border-color 0.15s ease,
        box-shadow 0.15s ease;
    }

    .input-wrapper.is-filled,
    .input-wrapper:focus-within {
      background-color: var(--input-bg-filled);
    }

    .input-wrapper:hover:not(.disabled) {
      border-color: var(--neutral-border-secondary, #94a3b8);
    }

    .input-wrapper:focus-within {
      outline: none;
      border-color: var(--input-ring-focus);
      outline: var(--focus-width, 2px) solid var(--input-ring-focus);
      outline-offset: var(--focus-offset, 2px);
    }

    .input-container {
      position: relative;
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-height: 1.5rem;
    }

    input {
      width: 100%;
      min-inline-size: 0;
      box-sizing: border-box;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 1rem;
      line-height: 1.3;
      color: var(--input-text-default);
      outline: none;
      padding: 0;
      transition: color 0.2s ease;
    }

    .input-wrapper.is-filled input {
      color: var(--input-text-filled);
      font-weight: 500;
    }

    input::placeholder {
      color: var(--neutral-text-tertiary, #94a3b8);
      font-weight: 400;
      transition: opacity 0.15s ease;
    }

    /* Floating Label Adjustments for Large (56px) / Medium Inputs */
    .floating-label {
      position: absolute;
      inset-inline-start: 0;
      top: 50%;
      transform: translateY(-50%);
      font-size: 15px;
      color: var(--neutral-text-tertiary, #94a3b8);
      pointer-events: none;
      transition:
        transform 0.18s cubic-bezier(0.4, 0, 0.2, 1),
        font-size 0.18s ease,
        color 0.18s ease;
    }

    :host([variant="floating"]) input {
      padding-top: 16px;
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
      transition: color 0.2s ease;
    }

    .input-wrapper.is-filled .icon-slot {
      color: var(--neutral-text-secondary, #475569);
    }

    .helper-container {
      display: flex;
      align-items: center;
      gap: var(--space-1, 4px);
      padding-left: var(--space-3, 12px);
      padding-right: var(--space-3, 12px);
      margin-top: 2px;
    }

    .helper-text {
      font-size: 12px;
      line-height: 1.4;
      color: var(--neutral-text-tertiary, #64748b);
    }

    :host([state="error"]) .helper-text,
    :host([state="error"]) .helper-container solid-icon {
      color: var(--danger-text-primary, #b91c1c);
    }
    :host([state="warning"]) .helper-text,
    :host([state="warning"]) .helper-icon {
      color: var(--warning-text-primary, #92400e);
    }
    :host([state="success"]) .helper-text,
    :host([state="success"]) .helper-icon {
      color: var(--success-text-primary, #15803d);
    }

    :host([disabled]) .input-wrapper {
      background-color: var(--neutral-surface-primary, #ffffff) !important;
      border-color: var(--neutral-200, #e2e8f0);
      cursor: not-allowed;
    }

    :host([disabled]) input {
      color: var(--neutral-text-tertiary, #94a3b8);
      cursor: not-allowed;
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; } }
    @media (forced-colors: active) { .input-wrapper { border-color: ButtonText; } .input-wrapper:focus-within { outline-color: Highlight; } }
  `;

  _handleInput(event) { this._handleFieldInput(event); }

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
        class="input-wrapper ${hasValue ? "is-filled" : ""} ${this.disabled ? "disabled" : ""}"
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
            id="field" name=${this.name || nothing}
            ?required=${this.required}
            autocomplete=${this.autocomplete || nothing}
            aria-invalid=${this.state === "error" ? "true" : "false"}
            aria-describedby=${this.helperText ? "helper" : nothing}
            @keydown=${this._handleFieldKeydown}
            type="${this.type}"
            .value="${this.value}"
            placeholder="${this.placeholder}"
            ?disabled="${this.disabled || this.fieldsetDisabled}"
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
              <div class="helper-container">
                ${
                  this.helperIcon
                    ? html`<solid-icon
                        name="${this.helperIcon}"
                        size="sm"
                        weight="${this.iconWeight}"
                      ></solid-icon>`
                    : ""
                }
                <span id="helper" class="helper-text" aria-live=${this.state === "error" ? "polite" : "off"}>${this.helperText}</span>
              </div>
            `
          : ""
      }
    `;
  }
}
if (!customElements.get("solid-input")) customElements.define("solid-input", SolidInput);
