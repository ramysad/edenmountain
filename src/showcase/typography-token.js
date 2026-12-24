import { LitElement, css, html } from "lit";

class TypographyToken extends LitElement {
  static properties = {
    token: { type: String },
    cssOnly: { type: Boolean, attribute: "css-only" },
    value: { type: String },
    note: { type: String },
    textToken: { type: String, attribute: "text-token" },
    textValue: { type: String, attribute: "text-value" },
    valueStep: { type: String, attribute: "value-step" },
    textValueStep: { type: String, attribute: "text-value-step" },
    rating: { type: String },
    ratingLevel: { type: String, attribute: "rating-level" },
    open: { state: true },
    message: { state: true },
    copied: { state: true },
  };

  constructor() {
    super();
    this.token = "";
    this.value = "";
    this.note = "";
    this.textToken = "";
    this.textValue = "";
    this.valueStep = "";
    this.textValueStep = "";
    this.rating = "";
    this.ratingLevel = "";
    this.copied = "";
    this.open = false;
    this.message = "";
    this.pointerInteraction = false;
    this.copyRequest = 0;
    this.hoverTimer = undefined;
  }

  cancelHover() {
    clearTimeout(this.hoverTimer);
    this.hoverTimer = undefined;
  }

  disconnectedCallback() {
    this.cancelHover();
    this.copyRequest += 1;
    super.disconnectedCallback();
  }

  static styles = css`
    :host { display: inline-block; position: relative; font: inherit; text-transform: none; letter-spacing: normal; }
    button { display: inline-grid; place-items: center; min-width: 28px; min-height: 28px; padding: 4px; background: transparent; color: inherit; border: 0; border-radius: 4px; cursor: pointer; }
    .trigger { display: inline; min-width: 0; min-height: 0; padding: 0; font: inherit; text-align: inherit; }
    :host([swatch]) { display: block; inline-size: 100%; block-size: 100%; }
    :host([swatch]) .anchor, :host([swatch]) .trigger { inline-size: 100%; block-size: 100%; }
    :host([swatch]) .trigger { display: grid; place-items: center; }
    :host([swatch]) .trigger:focus-visible { outline-offset: -3px; }
    button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
    svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; }
    .anchor { display: block; }
    .popover { --tooltip-background: #374151; position: absolute; inset-block-end: calc(100% + 8px); inset-inline-start: 0; z-index: 20; width: max-content; max-width: calc(100vw - 16px); padding: 6px; box-sizing: border-box; background: var(--tooltip-background); color: #d1d5db; border-radius: 6px; box-shadow: 0 4px 12px rgb(0 0 0 / .25); text-align: left; direction: ltr; font: 400 .75rem/1.5 system-ui, sans-serif; }
    .popover::before { content: ""; position: absolute; inset: 100% 0 auto; height: 8px; }
    .popover::after { content: ""; position: absolute; top: 100%; left: var(--arrow-x, 14px); margin-left: -6px; border: 6px solid transparent; border-bottom: 0; border-top-color: var(--tooltip-background); }
    .popover.below { inset-block-end: auto; inset-block-start: calc(100% + 8px); }
    .popover.below::before { inset: auto 0 100%; }
    .popover.below::after { top: auto; bottom: 100%; border: 6px solid transparent; border-top: 0; border-bottom-color: var(--tooltip-background); }
    .copy { display: flex; align-items: center; justify-content: space-between; gap: 12px; inline-size: 100%; padding: 6px 8px; font: inherit; text-align: start; }
    .copy:hover, .copy:focus-visible { background: #1f2937; }
    .icons { display: block; position: relative; flex-shrink: 0; width: 16px; height: 16px; overflow: hidden; }
    .icons svg { position: absolute; inset: 0; transition: transform 160ms ease-out, opacity 160ms ease-out; }
    .check-icon { color: #86efac; opacity: 0; transform: translateY(100%); }
    .copied .copy-icon { opacity: 0; transform: translateY(-100%); }
    .copied .check-icon { opacity: 1; transform: translateY(0); }
    code { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pair { display: block; margin-top: 4px; padding-top: 4px; border-top: 1px solid #4b5563; }
    .value { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .step { flex-shrink: 0; color: #9ca3af; font: 400 .6875rem/1.5 system-ui, sans-serif; white-space: nowrap; }
    .chip { flex-shrink: 0; width: 12px; height: 12px; border-radius: 3px; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .35); }
    .rating { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 6px 8px 2px; padding-top: 6px; border-top: 1px solid #4b5563; color: #9ca3af; font-size: .6875rem; }
    .badge { padding: 1px 6px; border-radius: 999px; background: #1f2937; color: #e5e7eb; font: 600 .6875rem/1.5 system-ui, sans-serif; white-space: nowrap; }
    .badge.pass { background: #14532d; color: #bbf7d0; }
    .badge.large { background: #713f12; color: #fde68a; }
    .badge.fail { background: #7f1d1d; color: #fecaca; }
    [hidden] { display: none; }
    .message { display: block; margin-top: 4px; }
    .message:empty { display: none; }
    .message.success { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @media (prefers-reduced-motion: reduce) { .icons svg { transition: none; } }
    @media (forced-colors: active) { .popover { background: Canvas; color: CanvasText; outline: 1px solid CanvasText; } .popover::after { border-top-color: CanvasText; } .popover.below::after { border-bottom-color: CanvasText; } .copy:hover, .copy:focus-visible { background: Highlight; color: HighlightText; } .pair, .rating, .step { color: CanvasText; border-top-color: CanvasText; } .chip { forced-color-adjust: none; outline: 1px solid CanvasText; } .badge { background: Canvas; color: CanvasText; outline: 1px solid CanvasText; } }
  `;

  async copy(value = this.token, field = "token") {
    const request = ++this.copyRequest;
    try {
      await navigator.clipboard.writeText(value);
      if (request === this.copyRequest) {
        this.message = "Copied";
        this.copied = field;
      }
    } catch (error) {
      if (request === this.copyRequest) {
        this.message = "Copy failed. Select and copy the value.";
        this.copied = "";
      }
      console.error("Unable to copy typography token", error);
    }
  }

  updated() {
    if (!this.open) return;
    const popover = this.shadowRoot.querySelector(".popover");
    popover.style.transform = "";
    popover.classList.remove("below");
    const anchor = this.getBoundingClientRect();
    popover.classList.toggle("below", anchor.top < popover.offsetHeight + 8);
    const bounds = popover.getBoundingClientRect();
    const viewport = document.documentElement.clientWidth;
    const shift = bounds.left < 0 ? -bounds.left : Math.min(0, viewport - bounds.right);
    popover.style.transform = `translateX(${shift}px)`;
    popover.style.setProperty("--arrow-x", `${Math.max(8, Math.min(bounds.width - 8, anchor.left + anchor.width / 2 - bounds.left - shift))}px`);
  }

  renderCopyRow(value, field, label, swatch = false, step = "") {
    return html`<button class=${`copy ${this.copied === field ? "copied" : ""}`} type="button" aria-label=${`Copy ${label}${step ? ` (${step})` : ""}`} @click=${() => this.copy(value, field)}>
        ${swatch ? html`<span class="value"><span class="chip" style=${`background:${value}`} aria-hidden="true"></span><code title=${value}>${value}</code>${step ? html`<span class="step">${step}</span>` : ""}</span>` : step ? html`<span class="value"><code title=${value}>${value}</code><span class="step">${step}</span></span>` : html`<code title=${value}>${value}</code>`}
        <span class="icons" aria-hidden="true"><svg class="copy-icon" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg><svg class="check-icon" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg></span>
      </button>`;
  }

  render() {
    return html`
      <span class="anchor" @mouseenter=${() => {
        this.cancelHover();
        this.hoverTimer = setTimeout(() => { this.open = true; }, 1000);
      }} @mouseleave=${() => {
        this.cancelHover();
        this.copyRequest += 1;
        this.message = "";
        this.copied = "";
        if (this.pointerInteraction) {
          this.shadowRoot.activeElement?.blur();
          this.open = false;
          return;
        }
        if (!this.matches(":focus-within")) this.open = false;
      }} @pointerdown=${() => {
        this.pointerInteraction = true;
      }} @focusin=${() => { this.cancelHover(); this.open = true; }} @focusout=${(event) => {
        if (!this.shadowRoot.contains(event.relatedTarget)) this.open = false;
      }} @keydown=${(event) => {
        this.pointerInteraction = false;
        if (event.key === "Escape") {
          this.cancelHover();
          this.open = false;
          this.shadowRoot.querySelector(".trigger").focus();
          this.open = false;
          event.stopPropagation();
        }
      }}>
        <button class="trigger" type="button" aria-haspopup="dialog" aria-expanded=${this.open} @click=${() => { this.open = true; this.message = ""; }}><slot></slot></button>
        <span class="popover" role="dialog" aria-label=${this.cssOnly ? "Gradient CSS" : this.value ? "Color token and HEX" : "Token name"} aria-description=${this.note} ?hidden=${!this.open}>
          ${this.renderCopyRow(this.token, "token", this.cssOnly ? "gradient CSS" : "token name")}
          ${this.value ? this.renderCopyRow(this.value, "value", "HEX", Boolean(this.rating), this.valueStep) : ''}
          ${this.textToken ? html`<span class="pair">
            ${this.renderCopyRow(this.textToken, "text-token", "text token name")}
            ${this.textValue ? this.renderCopyRow(this.textValue, "text-value", "text HEX", true, this.textValueStep) : ''}</span>` : ''}
          ${this.rating ? html`<span class="rating">Contrast<span class=${`badge ${this.ratingLevel}`}>${this.rating}</span></span>` : ''}
          <span class=${`message ${this.message === "Copied" ? "success" : ""}`} role="status">${this.message}</span>
        </span>
      </span>`;
  }
}

if (!customElements.get("typography-token")) customElements.define("typography-token", TypographyToken);
