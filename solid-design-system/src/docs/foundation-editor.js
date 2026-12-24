import { LitElement, css, html } from "lit";
import borderTokens from "../../tokens/border.json";
import colorTokens from "../../tokens/color.json";
import effectTokens from "../../tokens/effect.json";
import overlayTokens from "../../tokens/overlay.json";
import radiusTokens from "../../tokens/radius.json";
import spaceTokens from "../../tokens/space.json";
import typographyTokens from "../../tokens/typography.json";
import {
  applyFoundationOverrides,
  clearFoundationOverrides,
  readFoundationOverrides,
  saveFoundationOverrides,
} from "../utils/foundation-preferences.js";

const tokenEntries = (tokens, prefix) =>
  Object.entries(tokens).flatMap(([name, token]) => {
    const path = prefix ? `${prefix}-${name}` : name;
    if (token && typeof token === "object" && "value" in token) {
      return [[`--${path}`, token.value]];
    }
    if (token && typeof token === "object") {
      return tokenEntries(token, path);
    }
    return [[`--${path}`, String(token)]];
  });

const typographyGroups = [
  ["Font families", tokenEntries(typographyTokens.font.family, "font-family")],
  ["Type scale", tokenEntries(typographyTokens.font.size, "font-size")],
  ["Scale ratio", tokenEntries(typographyTokens.font.ratio, "font-ratio")],
  ["Weights", tokenEntries(typographyTokens.font.weight, "font-weight")],
  ["Line heights", tokenEntries(typographyTokens.font["line-height"], "font-line-height")],
  ["Letter spacing", tokenEntries(typographyTokens.font["letter-spacing"], "font-letter-spacing")],
];

const colorGroups = [
  [
    "Brand palettes",
    tokenEntries(
      Object.fromEntries(
        Object.entries(colorTokens.primitive.solid).filter(([name]) =>
          name.startsWith("brand-"),
        ),
      ),
      "",
    ),
  ],
  [
    "System palettes",
    tokenEntries(
      Object.fromEntries(
        Object.entries(colorTokens.primitive.solid).filter(([name]) =>
          !name.startsWith("brand-"),
        ),
      ),
      "",
    ),
  ],
  ["Alpha colors", tokenEntries(colorTokens.primitive.alpha, "alpha")],
];

const foundationGroups = [
  ["Typography", typographyGroups],
  ["Colors", colorGroups],
  ["Spacing", [["Spacing scale", tokenEntries(spaceTokens.space, "space")]]],
  ["Radius", [["Corner radius", tokenEntries(radiusTokens.radius, "radius")]]],
  [
    "Borders",
    [
      ["Widths", tokenEntries(borderTokens.border.width, "border-width")],
      ["Styles", tokenEntries(borderTokens.border.style, "border-style")],
    ],
  ],
  ["Shadows", [["Elevation", tokenEntries(effectTokens.effect.shadow, "effect-shadow")]]],
  [
    "Overlays",
    [
      ["Solid", tokenEntries(overlayTokens.overlay.solid, "overlay-solid")],
      ["Gradients", tokenEntries(overlayTokens.overlay.gradient, "overlay-gradient")],
    ],
  ],
];

export class FoundationEditor extends LitElement {
  static properties = {
    _draft: { state: true },
    _status: { state: true },
  };

  static styles = css`
    :host {
      display: block;
      padding: 32px;
      color: var(--color-text-base, #111827);
      font-family: var(--font-family-informative, system-ui, sans-serif);
    }
    h1 { margin: 0 0 8px; font-size: 28px; }
    p { max-width: 760px; color: var(--color-text-secondary, #475569); line-height: 1.6; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 24px 0; }
    button { padding: 10px 16px; border: 1px solid var(--color-border-base, #d1d5db); border-radius: var(--radius-sm, 4px); background: var(--color-surface-raised, white); color: inherit; font: inherit; cursor: pointer; }
    button.primary { border-color: var(--color-context-base, #2563eb); background: var(--color-context-base, #2563eb); color: var(--color-context-on-base, white); }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--focus-ring-color, #2563eb); outline-offset: 2px; }
    .status { min-height: 1.5em; font-size: 13px; color: var(--color-text-secondary, #475569); }
    details { margin: 12px 0; border: 1px solid var(--color-border-base, #d1d5db); border-radius: var(--radius-md, 8px); background: var(--color-surface-raised, white); }
    summary { padding: 16px; font-weight: 600; cursor: pointer; }
    .tokens { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 12px; padding: 0 16px 16px; }
    label { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; min-width: 0; font-size: 12px; }
    label span { overflow-wrap: anywhere; }
    input { box-sizing: border-box; width: 130px; min-height: 36px; padding: 6px 8px; border: 1px solid var(--color-border-base, #d1d5db); border-radius: var(--radius-sm, 4px); background: var(--color-surface-base, white); color: inherit; font: 12px ui-monospace, monospace; }
    input[type="color"] { width: 56px; padding: 3px; }
    @media (max-width: 600px) { :host { padding: 20px 16px; } }
  `;

  constructor() {
    super();
    this._draft = readFoundationOverrides();
    this._status = "";
    this._onInput = this._onInput.bind(this);
    this._onSave = this._onSave.bind(this);
    this._onReset = this._onReset.bind(this);
  }

  _onInput(event) {
    const input = event.target;
    if (!input.matches("[data-token]")) return;
    this._draft = { ...this._draft, [input.dataset.token]: input.value };
    this._status = "Unsaved changes";
  }

  _onSave() {
    saveFoundationOverrides(this._draft);
    applyFoundationOverrides(this._draft, document.documentElement);
    this._status = "Saved in this browser. Overrides apply to Storybook stories and persist after refresh.";
  }

  _onReset() {
    clearFoundationOverrides(document.documentElement);
    this._draft = {};
    this._status = "Saved overrides cleared. Token defaults are active.";
  }

  _renderToken([name, defaultValue]) {
    const value = this._draft[name] ?? defaultValue;
    const isHexColor = /^#[0-9a-f]{6}$/i.test(value);
    return html`
      <label>
        <span>${name}</span>
        <input
          data-token=${name}
          type=${isHexColor ? "color" : "text"}
          .value=${value}
          @input=${this._onInput}
          aria-label=${name}
        />
      </label>
    `;
  }

  render() {
    return html`
      <h1>Foundation editor</h1>
      <p>Edit foundation tokens and save to apply them to this Storybook in your browser. Changes are shared by component stories and remain after a refresh. Use Reset to restore the token defaults. Saved browser overrides do not modify the token source files.</p>
      <div class="actions">
        <button class="primary" @click=${this._onSave}>Save changes</button>
        <button @click=${this._onReset}>Reset saved overrides</button>
        <span class="status" role="status" aria-live="polite">${this._status}</span>
      </div>
      ${foundationGroups.map(([foundation, groups]) => html`
        <details>
          <summary>${foundation}</summary>
          ${groups.map(([group, tokens]) => html`
            <details>
              <summary>${group} · ${tokens.length} tokens</summary>
              <div class="tokens">${tokens.map((token) => this._renderToken(token))}</div>
            </details>
          `)}
        </details>
      `)}
    `;
  }
}

customElements.define("foundation-editor", FoundationEditor);
