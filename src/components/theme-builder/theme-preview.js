// File: src/components/theme-builder/theme-preview.js
import { LitElement, html, css } from "lit";

export class ThemePreview extends LitElement {
  static properties = {
    brandPrimary: { type: String },
    brandSecondary: { type: String },
    brandTertiary: { type: String },
    colorSlate: { type: String },
    colorNeutral: { type: String },
    colorSuccess: { type: String },
    colorWarning: { type: String },
    colorDanger: { type: String },
    colorFocus: { type: String },
    colorWhite: { type: String },
    colorBlack: { type: String },
    fontExpressive: { type: String },
    fontInformative: { type: String },
    fontArExpressive: { type: String },
    fontArInformative: { type: String },
    baseSize: { type: Number },
    typeRatio: { type: Number },
    baseLineHeight: { type: Number },
  };

  generateScale(prefix, hexValue) {
    if (!hexValue) return;

    const r = parseInt(hexValue.slice(1, 3), 16) / 255;
    const g = parseInt(hexValue.slice(3, 5), 16) / 255;
    const b = parseInt(hexValue.slice(5, 7), 16) / 255;
    const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;

    const steps = [
      { step: 50, l: 0.95 },
      { step: 100, l: 0.9 },
      { step: 200, l: 0.8 },
      { step: 300, l: 0.7 },
      { step: 400, l: 0.6 },
      { step: 500, l: 0.5 },
      { step: 600, l: 0.4 },
      { step: 700, l: 0.3 },
      { step: 800, l: 0.2 },
      { step: 900, l: 0.1 },
      { step: 1000, l: 0.05 },
    ];

    const baseStep = steps.reduce((prev, curr) =>
      Math.abs(curr.l - l) < Math.abs(prev.l - l) ? curr : prev,
    ).step;

    this.style.setProperty(`--${prefix}-base`, hexValue);

    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].forEach((step) => {
      let mixCss = hexValue;
      if (step < baseStep) {
        const whitePct = Math.round(((baseStep - step) / baseStep) * 100);
        mixCss = `color-mix(in srgb, ${hexValue} ${100 - whitePct}%, white)`;
      } else if (step > baseStep) {
        const blackPct = Math.round(
          ((step - baseStep) / (1000 - baseStep)) * 100,
        );
        mixCss = `color-mix(in srgb, ${hexValue} ${100 - blackPct}%, black)`;
      }
      this.style.setProperty(`--${prefix}-${step}`, mixCss);
    });
  }

  updated(changedProperties) {
    const loadFont = (fontName) => {
      if (!fontName) return;
      const fontId = `font-${fontName.replace(/\s+/g, "-").toLowerCase()}`;
      if (!document.getElementById(fontId)) {
        const link = document.createElement("link");
        link.id = fontId;
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/\s+/g, "+")}:wght@400;600;700&display=swap`;
        document.head.appendChild(link);
      }
    };

    [
      "fontExpressive",
      "fontInformative",
      "fontArExpressive",
      "fontArInformative",
    ].forEach((font) => {
      if (changedProperties.has(font)) loadFont(this[font]);
    });

    if (changedProperties.has("brandPrimary"))
      this.generateScale("brand-1", this.brandPrimary);
    if (changedProperties.has("brandSecondary"))
      this.generateScale("brand-2", this.brandSecondary);
    if (changedProperties.has("brandTertiary"))
      this.generateScale("brand-3", this.brandTertiary);
    if (changedProperties.has("colorSlate"))
      this.generateScale("slate", this.colorSlate);
    if (changedProperties.has("colorNeutral"))
      this.generateScale("neutral", this.colorNeutral);
    if (changedProperties.has("colorSuccess"))
      this.generateScale("success", this.colorSuccess);
    if (changedProperties.has("colorWarning"))
      this.generateScale("warning", this.colorWarning);
    if (changedProperties.has("colorDanger"))
      this.generateScale("danger", this.colorDanger);
    if (changedProperties.has("colorFocus"))
      this.generateScale("focus", this.colorFocus);
  }

  static styles = css`
    :host {
      /* Base Shadows must stay dark regardless of theme */
      --color-shadow-base: #000000;
      --color-primary: var(--brand-1-500);

      display: flex;
      flex-direction: column;
      gap: 96px;
      padding: 64px;
      /* All colors now explicitly consume from the parser's semantic injection */
      background-color: var(--neutral-surface-primary, var(--neutral-50));
      font-family: var(--font-family-informative, sans-serif);
      color: var(--neutral-text-primary, var(--neutral-900));
      width: 100%;
      min-height: 100vh;
      box-sizing: border-box;
    }

    .section {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }

    .section-title {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid var(--neutral-border-primary, var(--neutral-300));
      padding-bottom: 12px;
      margin-bottom: 8px;
      color: var(--neutral-text-secondary, var(--neutral-400));
    }

    .element-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--neutral-text-tertiary, var(--neutral-500));
      text-transform: none;
      margin-bottom: 12px;
      display: block;
    }

    /* Typography */
    .type-container {
      display: flex;
      flex-direction: column;
      gap: 48px;
    }
    .font-displays {
      display: flex;
      flex-direction: row;
      gap: 32px;
      flex-wrap: wrap;
    }
    .font-card-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .font-card {
      background: var(--neutral-surface-primary, #ffffff);
      border: 1px solid var(--neutral-border-primary, var(--neutral-300));
      border-radius: 12px;
      width: 150px;
      aspect-ratio: 1 / 1.618;
      display: flex;
      flex-direction: column;
      /* Removed stroke, elevated shadow */
      box-shadow: 0 10px 25px -5px
        color-mix(in srgb, var(--color-shadow-base) 15%, transparent);
      margin-bottom: 16px;
    }
    .font-card-center {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .font-card-center h1 {
      font-size: 56px;
      margin: 0;
      font-weight: 400;
      color: var(--neutral-text-primary, var(--neutral-900));
    }
    .font-card-bottom {
      padding-bottom: 24px;
      text-align: center;
    }

    .typescale-meta {
      display: flex;
      gap: 48px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--neutral-border-primary, var(--neutral-300));
      margin-bottom: 16px;
    }
    .meta-box {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .meta-box span {
      font-size: 12px;
      font-weight: 500;
      color: var(--neutral-text-tertiary, var(--neutral-500));
    }
    .meta-box strong {
      font-size: 24px;
      font-family: var(--font-family-expressive);
      color: var(--neutral-text-primary, var(--neutral-900));
    }

    .headers {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }
    .heading-specimen {
      display: flex;
      gap: 24px;
      align-items: stretch;
    }
    .heading-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
      color: var(--neutral-text-tertiary, var(--neutral-500));
      text-align: right;
      min-width: 100px;
      padding-right: 24px;
      padding-top: 8px;
      border-right: 2px solid var(--neutral-border-primary, var(--neutral-300));
    }
    .heading-preview {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .heading-preview div {
      font-family: var(--font-family-expressive);
      font-weight: 700;
      margin: 0;
      color: var(--neutral-text-primary, var(--neutral-900));
    }
    .heading-preview div.informative {
      font-family: var(--font-family-informative);
      font-weight: 400;
    }

    /* Colors */
    .color-matrix {
      display: flex;
      flex-direction: column;
      gap: 56px;
    }
    .color-row {
      display: flex;
      gap: 24px;
      align-items: stretch;
    }
    .color-base-group {
      display: flex;
      flex-direction: column;
      width: 140px;
    }

    .color-meta {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 12px;
    }
    .color-square {
      width: 100%;
      height: 140px;
      border-radius: 12px;
      box-shadow: 0 2px 4px
        color-mix(in srgb, var(--color-shadow-base) 10%, transparent);
    }

    .shades-group {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .shades-block-wrapper {
      display: flex;
      flex-direction: column;
    }

    .shades-strip {
      display: flex;
      height: 50px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 2px 4px
        color-mix(in srgb, var(--color-shadow-base) 10%, transparent);
    }
    .shade-block {
      flex: 1;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 8px;
      font-size: 10px;
      font-weight: 600;
      position: relative;
    }

    .base-dot {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }

    .checkered-bg {
      background-color: var(--neutral-surface-primary, #ffffff);
      background-image:
        linear-gradient(
          45deg,
          color-mix(in srgb, var(--neutral-text-primary) 5%, transparent) 25%,
          transparent 25%
        ),
        linear-gradient(
          -45deg,
          color-mix(in srgb, var(--neutral-text-primary) 5%, transparent) 25%,
          transparent 25%
        ),
        linear-gradient(
          45deg,
          transparent 75%,
          color-mix(in srgb, var(--neutral-text-primary) 5%, transparent) 75%
        ),
        linear-gradient(
          -45deg,
          transparent 75%,
          color-mix(in srgb, var(--neutral-text-primary) 5%, transparent) 75%
        );
      background-size: 16px 16px;
      background-position:
        0 0,
        0 8px,
        8px -8px,
        -8px 0px;
    }

    .opacity-strip {
      display: flex;
      height: 50px;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 4px
        color-mix(in srgb, var(--color-shadow-base) 10%, transparent);
    }
    .opacity-block {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
    }

    .swatch-label { padding: .1em .25em; border-radius: .2em; background: var(--neutral-surface-primary, white); color: var(--neutral-text-primary, #111827); }

    /* Structural Tokens */
    .structure-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 64px;
    }
    .structure-group {
      display: flex;
      flex-direction: column;
      gap: 40px;
    }

    .space-row {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 12px;
    }
    .space-bar {
      background-color: var(--color-primary);
      border-radius: 4px;
    }
    .space-text {
      font-size: 12px;
      color: var(--neutral-text-primary, var(--neutral-800));
    }

    .shadow-container {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
    }
    .shadow-item {
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: center;
      width: 80px;
    }
    .shadow-box {
      width: 80px;
      height: 80px;
      background: var(--neutral-surface-primary, #ffffff);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 600;
      color: var(--neutral-text-primary, var(--neutral-800));
    }

    .shadow-xs {
      box-shadow: 0 1px 2px 0
        color-mix(in srgb, var(--color-shadow-base) 5%, transparent);
    }
    .shadow-sm {
      box-shadow:
        0 1px 3px 0
          color-mix(in srgb, var(--color-shadow-base) 10%, transparent),
        0 1px 2px -1px
          color-mix(in srgb, var(--color-shadow-base) 10%, transparent);
    }
    .shadow-md {
      box-shadow:
        0 4px 6px -1px
          color-mix(in srgb, var(--color-shadow-base) 10%, transparent),
        0 2px 4px -1px
          color-mix(in srgb, var(--color-shadow-base) 6%, transparent);
    }
    .shadow-lg {
      box-shadow:
        0 10px 15px -3px
          color-mix(in srgb, var(--color-shadow-base) 10%, transparent),
        0 4px 6px -2px
          color-mix(in srgb, var(--color-shadow-base) 5%, transparent);
    }
    .shadow-xl {
      box-shadow:
        0 20px 25px -5px
          color-mix(in srgb, var(--color-shadow-base) 10%, transparent),
        0 10px 10px -5px
          color-mix(in srgb, var(--color-shadow-base) 4%, transparent);
    }
    .shadow-2xl {
      box-shadow: 0 25px 50px -12px
        color-mix(in srgb, var(--color-shadow-base) 25%, transparent);
    }

    .token-container {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
    }
    .token-box {
      width: 80px;
      height: 80px;
      background: var(--neutral-surface-primary, #ffffff);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 600;
      color: var(--neutral-text-primary, var(--neutral-800));
      box-sizing: border-box;
    }
    .radius-box {
      border: 2px solid var(--color-primary);
    }
    .radius-sm {
      border-radius: 4px;
    }
    .radius-md {
      border-radius: 8px;
    }
    .radius-lg {
      border-radius: 16px;
    }
    .radius-full {
      border-radius: 9999px;
    }
    .border-w-box {
      border-style: solid;
      border-color: var(--neutral-border-primary, var(--neutral-400));
    }
    .bw-1 {
      border-width: 1px;
    }
    .bw-2 {
      border-width: 2px;
    }
    .bw-4 {
      border-width: 4px;
    }
    .bw-8 {
      border-width: 8px;
    }

    .blur-container {
      position: relative;
      width: 100%;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      gap: 16px;
      padding: 32px;
      align-items: center;
      justify-content: center;
    }
    .blur-backdrop-shape {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 80%;
      height: 40px;
      background: linear-gradient(
        90deg,
        var(--brand-1-300),
        var(--brand-1-500)
      );
      border-radius: 9999px;
    }
    .blur-glass {
      position: relative;
      z-index: 1;
      flex: 1;
      padding: 24px 8px;
      background: color-mix(
        in srgb,
        var(--neutral-surface-primary) 40%,
        transparent
      );
      border-radius: 8px;
      border: 1px solid
        color-mix(in srgb, var(--neutral-surface-primary) 50%, transparent);
      font-weight: 600;
      font-size: 12px;
      text-align: center;
      color: var(--neutral-text-primary, var(--neutral-900));
    }
    *, *::before, *::after { box-sizing: border-box; }
    :host { padding: clamp(1rem, 4vw, 4rem); gap: clamp(2rem, 5vw, 6rem); }
    .heading-preview, .shades-group, .structure-group, .shades-block-wrapper { min-inline-size: 0; max-inline-size: 100%; }
    .heading-preview div { overflow-wrap: anywhere; }
    .heading-meta { text-align: end; padding-inline-end: 1.5rem; border-inline-end: 2px solid var(--neutral-border-primary); border-right: 0; }
    .typescale-meta { flex-wrap: wrap; }
    .structure-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); gap: clamp(2rem, 4vw, 4rem); }
    .blur-container { flex-wrap: wrap; }
    @media (max-width: 640px) {
      .heading-specimen, .color-row { flex-direction: column; }
      .heading-meta { border-inline-end: 0; border-block-end: 1px solid var(--neutral-border-primary); padding-block-end: .5rem; text-align: start; }
      .color-base-group { inline-size: 100%; }
      .color-square { inline-size: 8.75rem; block-size: 5rem; }
      .shades-group { inline-size: 100%; gap: 1rem; }
      .shade-block { min-inline-size: 0; font-size: .55rem; }
      .blur-container { padding: 1rem; }
    }

  `;

  renderTypeSpecimen(
    name,
    level,
    isExpressive = true,
    isParagraph = false,
    customLh = null,
  ) {
    const size = Math.round(this.baseSize * Math.pow(this.typeRatio, level));
    const fontClass = isExpressive ? "" : "informative";
    const typeLabel = isExpressive ? "Expressive" : "Informative";
    const lh = customLh || (isParagraph ? this.baseLineHeight : 1.2);
    const dummyText = isParagraph
      ? "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Phasellus a enim sit amet sapien laoreet gravida sed lacinia velit."
      : "The quick brown fox jumps over the lazy dog";

    return html`
      <div class="heading-specimen">
        <div class="heading-meta">
          <span
            style="color: var(--neutral-text-primary, var(--neutral-900)); font-weight: 600;"
            >${name}</span
          >
          <span>${size}px</span>
          <span>LH: ${lh}</span>
          <span style="color: var(--color-intent-focus);">${typeLabel}</span>
        </div>
        <div class="heading-preview">
          <div
            class="${fontClass}"
            style="font-size: ${size}px; line-height: ${lh}; max-width: ${isParagraph ? "70ch" : "100%"};"
          >
            ${dummyText}
          </div>
        </div>
      </div>
    `;
  }

  getScaleName(ratio) {
    const scales = {
      1.067: "Minor Second",
      1.125: "Major Second",
      1.2: "Minor Third",
      1.25: "Major Third",
      1.333: "Perfect Fourth",
      1.414: "Augmented Fourth",
      1.5: "Perfect Fifth",
      1.618: "Golden Ratio",
    };
    return scales[Number(ratio)] || "Custom Scale";
  }

  renderPrimitiveRow(name, prefix, hexValue) {
    if (!hexValue) return "";

    const r = parseInt(hexValue.slice(1, 3), 16) / 255;
    const g = parseInt(hexValue.slice(3, 5), 16) / 255;
    const b = parseInt(hexValue.slice(5, 7), 16) / 255;
    const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;

    const scaleData = [
      { step: 50, l: 0.95 },
      { step: 100, l: 0.9 },
      { step: 200, l: 0.8 },
      { step: 300, l: 0.7 },
      { step: 400, l: 0.6 },
      { step: 500, l: 0.5 },
      { step: 600, l: 0.4 },
      { step: 700, l: 0.3 },
      { step: 800, l: 0.2 },
      { step: 900, l: 0.1 },
      { step: 1000, l: 0.05 },
    ];
    const baseStep = scaleData.reduce((prev, curr) =>
      Math.abs(curr.l - l) < Math.abs(prev.l - l) ? curr : prev,
    ).step;

    const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
    const opacities = [100, 80, 60, 40, 20, 10];

    return html`
      <div class="color-row">
        <div class="color-base-group">
          <div class="color-meta">
            <span class="element-label" style="margin: 0;">${name}</span>
          </div>
          <div
            class="color-square"
            style="background-color: var(--${prefix}-base);"
          ></div>
        </div>
        <div class="shades-group">
          <div class="shades-block-wrapper">
            <span class="element-label">Shades (50 - 1000)</span>
            <div class="shades-strip">
              ${steps.map(
                (step) => html`
                  <div
                    class="shade-block"
                    style="background-color: var(--${prefix}-${step}); color: ${step >= 500 ? "#fff" : "#000"};"
                  >
                    ${step === baseStep ? html`<div class="base-dot" style="background-color: ${step >= 500 ? "#fff" : "#000"};"></div>` : ""}
                    <span class="swatch-label">${step}</span>
                  </div>
                `,
              )}
            </div>
          </div>
          <div class="shades-block-wrapper">
            <span class="element-label">Overlays</span>
            <div class="opacity-strip checkered-bg">
              ${opacities.map(
                (op) => html`
                  <div
                    class="opacity-block"
                    style="background-color: color-mix(in srgb, var(--${prefix}-base) ${op}%, transparent); color: ${op > 40 ? "#fff" : "#000"};"
                  >
                    <span class="swatch-label">${op}%</span>
                  </div>
                `,
              )}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  renderAlphaRow(name, hexValue) {
    const hex = hexValue || (name.includes("Black") ? "#000000" : "#ffffff");
    const opacities = [100, 80, 50, 20, 10];
    return html`
      <div class="color-row">
        <div class="color-base-group">
          <div class="color-meta">
            <span class="element-label" style="margin: 0;">${name}</span>
          </div>
          <div
            class="color-square"
            style="background-color: ${hex}; border: 1px solid var(--neutral-border-primary, var(--neutral-300));"
          ></div>
        </div>
        <div class="shades-group" style="justify-content: flex-end;">
          <div class="shades-block-wrapper">
            <span class="element-label">Alpha Channel</span>
            <div class="opacity-strip checkered-bg">
              ${opacities.map(
                (op) => html`
                  <div
                    class="opacity-block"
                    style="background-color: color-mix(in srgb, ${hex} ${op}%, transparent); color: ${hex.toLowerCase() === "#ffffff" ? "#000" : op > 40 ? "#fff" : "#000"};"
                  >
                    <span class="swatch-label">${op}%</span>
                  </div>
                `,
              )}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    return html`
      <div class="section">
        <div class="section-title">FONTS</div>
        <div class="type-container" style="gap: 24px;">
          <div class="font-displays">
            <div class="font-card-wrapper">
              <div class="font-card">
                <div class="font-card-center">
                  <h1 style="font-family: var(--font-family-expressive);">
                    Aa
                  </h1>
                </div>
                <div class="font-card-bottom">
                  <span
                    style="font-family: var(--font-family-expressive); font-size: 14px; color: var(--neutral-text-secondary, var(--neutral-600));"
                    >${this.fontExpressive}</span
                  >
                </div>
              </div>
              <span class="element-label">Expressive (Latin)</span>
            </div>
            <div class="font-card-wrapper">
              <div class="font-card">
                <div class="font-card-center">
                  <h1 style="font-family: var(--font-family-informative);">
                    Aa
                  </h1>
                </div>
                <div class="font-card-bottom">
                  <span
                    style="font-family: var(--font-family-informative); font-size: 14px; color: var(--neutral-text-secondary, var(--neutral-600));"
                    >${this.fontInformative}</span
                  >
                </div>
              </div>
              <span class="element-label">Informative (Latin)</span>
            </div>
            <div class="font-card-wrapper">
              <div class="font-card">
                <div class="font-card-center">
                  <h1 style="font-family: '${this.fontArExpressive}', serif;">
                    أب
                  </h1>
                </div>
                <div class="font-card-bottom">
                  <span
                    style="font-family: '${this.fontArExpressive}', serif; font-size: 14px; color: var(--neutral-text-secondary, var(--neutral-600));"
                    >${this.fontArExpressive}</span
                  >
                </div>
              </div>
              <span class="element-label">Expressive (Arabic)</span>
            </div>
            <div class="font-card-wrapper">
              <div class="font-card">
                <div class="font-card-center">
                  <h1
                    style="font-family: '${this.fontArInformative}', sans-serif;"
                  >
                    أب
                  </h1>
                </div>
                <div class="font-card-bottom">
                  <span
                    style="font-family: '${this.fontArInformative}', sans-serif; font-size: 14px; color: var(--neutral-text-secondary, var(--neutral-600));"
                    >${this.fontArInformative}</span
                  >
                </div>
              </div>
              <span class="element-label">Informative (Arabic)</span>
            </div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">TYPOGRAPHY</div>
        <div class="headers">
          <div class="typescale-meta">
            <div class="meta-box">
              <span class="element-label" style="margin:0;">Base Size</span
              ><strong>${this.baseSize}px</strong>
            </div>
            <div class="meta-box">
              <span class="element-label" style="margin:0;">Scale Ratio</span
              ><strong style="font-size: 20px;"
                >${this.getScaleName(this.typeRatio)}
                (${this.typeRatio})</strong
              >
            </div>
            <div class="meta-box">
              <span class="element-label" style="margin:0;"
                >Base Line Height</span
              ><strong>${this.baseLineHeight}</strong>
            </div>
          </div>
          ${this.renderTypeSpecimen("Display 2XL", 8, true, false, 1.1)}
          ${this.renderTypeSpecimen("Display XL", 7, true, false, 1.1)}
          ${this.renderTypeSpecimen("H1", 3, true, false, 1.2)}
          ${this.renderTypeSpecimen("H2", 2, true, false, 1.2)}
          ${this.renderTypeSpecimen("H3", 1, true, false, 1.3)}
          ${this.renderTypeSpecimen("Paragraph", 0, false, true)}
          ${this.renderTypeSpecimen("Small", -1, false, true)}
        </div>
      </div>

      <div class="section">
        <div class="section-title">DYNAMIC COLOR PRIMITIVES</div>
        <div class="color-matrix">
          ${this.renderPrimitiveRow("Brand 1", "brand-1", this.brandPrimary)}
          ${this.renderPrimitiveRow("Brand 2", "brand-2", this.brandSecondary)}
          ${this.renderPrimitiveRow("Brand 3", "brand-3", this.brandTertiary)}
          ${this.renderPrimitiveRow("Slate", "slate", this.colorSlate)}
          ${this.renderPrimitiveRow("Neutral", "neutral", this.colorNeutral)}
          ${this.renderPrimitiveRow("Success", "success", this.colorSuccess)}
          ${this.renderPrimitiveRow("Warning", "warning", this.colorWarning)}
          ${this.renderPrimitiveRow("Danger", "danger", this.colorDanger)}
          ${this.renderPrimitiveRow("Focus", "focus", this.colorFocus)}
          ${this.renderAlphaRow("Primitive Black", this.colorBlack)}
          ${this.renderAlphaRow("Primitive White", this.colorWhite)}
        </div>
      </div>

      <div class="section">
        <div class="section-title">STRUCTURAL TOKENS</div>
        <div class="structure-grid">
          <div class="structure-group">
            <div>
              <span class="element-label">Spacing Scale (4px Baseline)</span>
              <div>
                ${[
                  { label: "space-0.5", px: 2 },
                  { label: "space-1", px: 4 },
                  { label: "space-2", px: 8 },
                  { label: "space-3", px: 12 },
                  { label: "space-4", px: 16 },
                  { label: "space-6", px: 24 },
                  { label: "space-8", px: 32 },
                  { label: "space-12", px: 48 },
                  { label: "space-16", px: 64 },
                  { label: "space-20", px: 80 },
                  { label: "space-24", px: 96 },
                  { label: "space-32", px: 128 },
                  { label: "space-64", px: 256 },
                ].map(
                  (space) => html`
                    <div class="space-row">
                      <div
                        style="display: flex; flex-direction: column; min-width: 80px;"
                      >
                        <span class="space-text" style="font-weight: 600;"
                          >${space.label}</span
                        >
                        <span
                          class="space-text"
                          style="color: var(--neutral-text-secondary, var(--neutral-600));"
                          >${space.px}px</span
                        >
                      </div>
                      <div
                        class="space-bar"
                        style="width: ${space.px}px; min-height: 16px;"
                      ></div>
                    </div>
                  `,
                )}
              </div>
            </div>
          </div>
          <div class="structure-group">
            <div>
              <span class="element-label">Elevation (Shadows)</span>
              <div class="shadow-container">
                ${[
                  { label: "XS", class: "shadow-xs" },
                  { label: "SM", class: "shadow-sm" },
                  { label: "MD", class: "shadow-md" },
                  { label: "LG", class: "shadow-lg" },
                  { label: "XL", class: "shadow-xl" },
                  { label: "2XL", class: "shadow-2xl" },
                ].map(
                  (shadow) => html`
                    <div class="shadow-item">
                      <div class="shadow-box ${shadow.class}">
                        ${shadow.label}
                      </div>
                    </div>
                  `,
                )}
              </div>
            </div>
            <div>
              <span class="element-label">Border Radius</span>
              <div class="token-container">
                <div class="token-box radius-box radius-sm">4px</div>
                <div class="token-box radius-box radius-md">8px</div>
                <div class="token-box radius-box radius-lg">16px</div>
                <div class="token-box radius-box radius-full">Full</div>
              </div>
            </div>
            <div>
              <span class="element-label">Border Width (Stroke)</span>
              <div class="token-container">
                <div class="token-box border-w-box bw-1">1px</div>
                <div class="token-box border-w-box bw-2">2px</div>
                <div class="token-box border-w-box bw-4">4px</div>
                <div class="token-box border-w-box bw-8">8px</div>
              </div>
            </div>
            <div>
              <span class="element-label">Backdrop Blur (Glassmorphism)</span>
              <div class="blur-container checkered-bg">
                <div class="blur-backdrop-shape"></div>
                ${[
                  { label: "SM", px: 4 },
                  { label: "MD", px: 8 },
                  { label: "LG", px: 16 },
                  { label: "XL", px: 24 },
                ].map(
                  (blur) => html`
                    <div
                      class="blur-glass"
                      style="backdrop-filter: blur(${blur.px}px); -webkit-backdrop-filter: blur(${blur.px}px);"
                    >
                      ${blur.label}<br /><span
                        style="font-weight: 400; font-size: 10px;"
                        >${blur.px}px</span
                      >
                    </div>
                  `,
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
customElements.define("theme-preview", ThemePreview);
