import { LitElement, html, css, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import "../solid-icon/solid-icon.js";

export const buttonVariants = ["primary", "secondary", "tertiary", "ghost", "destructive", "link"];
export const buttonSizes = ["small", "medium", "large"];


/** Native action semantics plus a light-DOM native submitter for real forms. */
export class SolidButton extends LitElement {
  static formAssociated = true;
  static properties = {
    leadingIcon: { type: String, attribute: "leading-icon" },
    trailingIcon: { type: String, attribute: "trailing-icon" },
    iconWeight: { type: String, attribute: "icon-weight" },
    size: { type: String, reflect: true }, variant: { type: String, reflect: true },
    density: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true }, loading: { type: Boolean, reflect: true },
    type: { type: String, reflect: true }, name: { type: String }, value: { type: String },
    formId: { type: String, attribute: "form" },
    accessibleLabel: { type: String, attribute: "accessible-label" },
    accessibleDescription: { type: String, attribute: "accessible-description" },
    fieldsetDisabled: { state: true, attribute: false },
  };

  constructor() {
    super();
    this.internals = this.attachInternals();
    this.size = "medium"; this.variant = "primary"; this.density = "";
    this.disabled = false; this.loading = false; this.fieldsetDisabled = false;
    this.type = "button"; this.name = ""; this.value = ""; this.formId = "";
    this.leadingIcon = ""; this.trailingIcon = ""; this.iconWeight = "";
    this.accessibleLabel = ""; this.accessibleDescription = "";
    this._activationLocked = false;
    this.addEventListener("click", (event) => this._activate(event), { capture: true });
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this._submitter) {
      this._submitter = document.createElement("button");
      this._submitter.hidden = true;
      this._submitter.slot = "__form-submitter";
      this._submitter.tabIndex = -1;
      this._submitter.setAttribute("aria-hidden", "true");
      this._submitter.dataset.solidSubmitter = "";
    }
    if (this._submitter.parentNode !== this) this.append(this._submitter);
    this._syncSubmitter();
  }

  get form() { return this.internals.form; }
  get blocked() { return this.disabled || this.fieldsetDisabled || this.loading; }
  formAssociatedCallback() { this._syncSubmitter(); }
  formDisabledCallback(disabled) { this.fieldsetDisabled = disabled; this._syncSubmitter(); }
  willUpdate() { this._syncSubmitter(); }

  _syncSubmitter() {
    const proxy = this._submitter;
    if (!proxy) return;
    proxy.type = ["submit", "reset"].includes(this.type) ? this.type : "button";
    proxy.name = this.name || ""; proxy.value = this.value || "";
    proxy.disabled = this.blocked;
    if (this.formId) proxy.setAttribute("form", this.formId);
    else proxy.removeAttribute("form");
  }

  _activate(event) {
    // Implicit Enter in an outer form clicks its native default submitter.
    if (event.composedPath()[0] === this._submitter) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (!this.blocked) this.click();
      return;
    }
    if (this.blocked || this._activationLocked) {
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    this._activationLocked = true;
    queueMicrotask(() => { this._activationLocked = false; });
    // Allow host listeners to cancel, or synchronously enter loading, first.
    setTimeout(() => {
      if (event.defaultPrevented || !this.isConnected) return;
      const form = this.form;
      if (!form) return;
      if (this.type === "submit") {
        // A listener may have entered loading for this accepted operation.
        const wasDisabled = this._submitter.disabled;
        this._submitter.disabled = false;
        try { HTMLFormElement.prototype.requestSubmit.call(form, this._submitter); }
        finally { this._submitter.disabled = wasDisabled; this._syncSubmitter(); }
      } else if (this.type === "reset") HTMLFormElement.prototype.reset.call(form);
    });
  }

  get buttonLabel() { return this.accessibleLabel; }
  get leadingIconName() { return this.leadingIcon; }

  focus(options) { this.renderRoot.querySelector("button")?.focus(options); }
  click() { if (!this.blocked) this.renderRoot.querySelector("button")?.click(); }

  static styles = css`
    :host { display: inline-flex; max-inline-size: 100%; min-inline-size: 0; vertical-align: middle; }
    button {
      position: relative; display: inline-flex; align-items: center; justify-content: center;
      inline-size: 100%; min-inline-size: 0; box-sizing: border-box;
      min-block-size: var(--_height); padding-block: var(--_block);
      padding-inline: var(--_start) var(--_end); gap: var(--_gap);
      border: var(--button-border-width, var(--border-width-thick, 2px)) solid var(--_border);
      border-start-start-radius: var(--button-radius-start-start, var(--shape-control-start-start, 8px));
      border-start-end-radius: var(--button-radius-start-end, var(--shape-control-start-end, 8px));
      border-end-start-radius: var(--button-radius-end-start, var(--shape-control-end-start, 8px));
      border-end-end-radius: var(--button-radius-end-end, var(--shape-control-end-end, 8px));
      background: var(--_bg); color: var(--_fg); cursor: pointer;
      font-family: var(--button-font-family, var(--font-family-informative, system-ui, sans-serif));
      font-size: var(--_font); font-weight: var(--control-font-weight, 600); line-height: var(--control-font-line-height, 1.4);
      transition: background-color var(--motion-duration-fast, 160ms) var(--motion-easing-standard, ease-out), color var(--motion-duration-fast, 160ms) var(--motion-easing-standard, ease-out), border-color var(--motion-duration-fast, 160ms) var(--motion-easing-standard, ease-out);
    }
    .content { display: inline-flex; align-items: center; justify-content: center; gap: inherit; min-inline-size: 0; }
    .label { min-inline-size: 0; overflow-wrap: anywhere; }
    button:hover { background: var(--_hover-bg); color: var(--_hover-fg); border-color: var(--_hover-border); }
    button:active { background: var(--_pressed-bg); color: var(--_pressed-fg); border-color: var(--_pressed-border); }
    button:focus-visible { outline: var(--focus-width, 2px) solid var(--color-intent-focus, #1d4ed8); outline-offset: var(--focus-offset, 2px); }
    button:disabled { background: var(--color-surface-disabled, #e5e7eb); color: var(--color-text-disabled, #6b7280); border-color: transparent; cursor: not-allowed; }
    button[aria-busy="true"] { cursor: progress; background: var(--_bg); color: var(--_fg); border-color: var(--_border); }
    button[aria-busy="true"] .content { opacity: 0; }
    .pending { position: absolute; inline-size: var(--_icon); block-size: var(--_icon); border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: spin var(--motion-duration-loading, 800ms) linear infinite; }
    :host([variant="link"]) .label { text-decoration: underline; text-underline-offset: .2em; }
    .description { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (pointer: coarse) { button { min-block-size: max(var(--_height), var(--control-target-touch, 44px)); min-inline-size: var(--control-target-touch, 44px); } }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } .pending { animation: none; } }
    @media (forced-colors: active) { button { border-color: ButtonText; } button:focus-visible { outline-color: Highlight; } button:disabled { color: GrayText; border-color: GrayText; } }
  `;

  renderIcon(name, size) {
    return name ? html`<solid-icon name=${name} size=${size} weight=${this.iconWeight || nothing} aria-hidden="true"></solid-icon>` : nothing;
  }

  render() {
    const leadingIcon = this.leadingIconName;
    const variant = buttonVariants.includes(this.variant) ? this.variant : "primary";
    const size = buttonSizes.includes(this.size) ? this.size : "medium";
    const density = ["compact", "comfortable"].includes(this.density) ? this.density : "";
    const index = buttonSizes.indexOf(size);
    const metric = (key) => density ? `var(--control-size-${size}-${density}-${key})` : `var(--control-${size}-${key}, var(--control-size-${size}-comfortable-${key}))`;
    const styles = { "--_height": metric("height"), "--_block": metric("block"), "--_start": metric(leadingIcon ? "icon" : "text"), "--_end": metric(this.trailingIcon ? "icon" : "text"), "--_gap": `var(--control-size-${size}-gap)`, "--_icon": `var(--control-size-${size}-icon-size)`, "--_font": `var(--control-size-${size}-font)` };
    for (const [state, prefix] of [["default", ""], ["hover", "hover-"], ["pressed", "pressed-"]]) {
      for (const part of ["bg", "fg", "border"]) styles[`--_${prefix}${part}`] = `var(--button-${variant}-${part}-${state}, var(--action-${variant}-${part}-${state}))`;
    }
    return html`<button part="button" type="button" style=${styleMap(styles)}
      ?disabled=${this.disabled || this.fieldsetDisabled}
      aria-label=${this.buttonLabel || nothing}
      aria-describedby=${this.accessibleDescription ? "description" : nothing}
      aria-disabled=${this.loading ? "true" : nothing} aria-busy=${this.loading ? "true" : nothing}>
      <span class="content">${this.renderIcon(leadingIcon, ["sm", "md", "lg"][index])}<span class="label"><slot></slot></span>${this.renderIcon(this.trailingIcon, ["sm", "md", "lg"][index])}</span>
      ${this.loading ? html`<span class="pending" aria-hidden="true"></span>` : nothing}
    </button>${this.accessibleDescription ? html`<span id="description" class="description">${this.accessibleDescription}</span>` : nothing}`;
  }
}
if (!customElements.get("solid-button")) customElements.define("solid-button", SolidButton);
