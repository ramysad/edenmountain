import { LitElement, html } from 'lit';
import { colorChannels, colorScale, nearestShade, OPACITY_STEPS, swatchText } from './color-scale.js';
import { paletteTokenPrefix } from './palette-controls.js';
import './typography-token.js';
import './color-palette.css';

const ratingLevel = contrast => !contrast ? '' : contrast.exempt ? '' : contrast.level === 'Fail' ? 'fail' : contrast.level === 'AA Large' ? 'large' : 'pass';

class FoundationColorPalette extends LitElement {
  static properties = { colors: { type: Array }, gradients: { type: Array } };

  constructor() {
    super();
    this.colors = [];
    this.gradients = [];
  }

  createRenderRoot() { return this; }

  renderColor(color) {
    const { name, value, token, category, anchor = 500 } = color;
    const base = '#' + colorChannels(value).map(channel => channel.toString(16).padStart(2, '0')).join('');
    const basic = category === 'Basic colors';
    const prefix = paletteTokenPrefix(color);
    const shadeToken = step => /[-.]\d+$/.test(token || '') ? token.replace(/\d+$/, String(step)) : `${prefix}.shade-${step}`;
    // Shown shades are the compiled tokens where they exist; the dot marks the one closest to the picked colour.
    const shown = basic ? [] : colorScale(base, anchor, color.shadeSteps).map(shade => (color.shades?.[shade.step] ? { ...shade, value: color.shades[shade.step] } : shade));
    const mainStep = nearestShade(base, shown);
    const shades = shown.map(shade => ({ ...shade, main: shade.step === mainStep }));
    return html`<article class="color-palette-row" aria-label=${name} data-color=${base}>
      <div class="color-palette-main">
        <h3>${token ? html`<typography-token token=${token}>${name}</typography-token>` : name}</h3>
        <div class="color-palette-swatch" style=${`background:${base};color:${swatchText(base)}`} role="img" aria-label=${`${name}: ${base}`}><code>${base}</code></div>
      </div>
      ${color.semantics?.length ? html`<h4 class="color-palette-layer color-palette-layer--primitives">Primitives</h4>` : ''}
      <div class="color-palette-scales">
        ${basic ? '' : html`<div class="color-palette-scale">
          <div class="color-palette-strip color-palette-shades" role="list" aria-label=${`${name} calculated shades`}>
            ${shades.map(shade => html`<div role="listitem" class="color-palette-cell" style=${`background:${shade.value};color:${swatchText(shade.value)}`} aria-label=${`${name} ${shade.step}: ${shade.value}${shade.main ? ', main color' : ''}`}>
              <typography-token swatch token=${shadeToken(shade.step)} value=${shade.value} note="Calculated shade preview"><span>${shade.step}</span></typography-token>
              ${shade.main ? html`<span class="color-palette-dot" aria-hidden="true"></span>` : ''}
            </div>`)}
          </div>
        </div>`}
        <div class="color-palette-scale">
          <div class="color-palette-strip color-palette-opacity" style=${`--opacity-count:${(color.opacitySteps || OPACITY_STEPS).length}`} role="list" aria-label=${`${name} opacity scale`}>
            ${(color.opacitySteps || OPACITY_STEPS).map(opacity => html`<div class="color-palette-cell" role="listitem" style=${`--swatch:${base};--alpha:${opacity / 100};color:${swatchText(base, opacity)}`} aria-label=${`${name} ${opacity}% opacity`}>
              <typography-token swatch token=${`${prefix}.opacity-${opacity}`} value=${`${base}${Math.round(opacity * 255 / 100).toString(16).padStart(2, '0')}`} note="Calculated opacity preview"><span>${opacity}%</span></typography-token>
            </div>`)}
          </div>
        </div>
      </div>
      ${color.semantics?.length ? this.renderSemantics(name, color.semantics) : ''}
    </article>`;
  }

  /** Semantic roles built from this colour, grouped by family. Each tile shows Aa in the foreground it is paired with. */
  renderSemantics(name, groups) {
    return html`<section class="color-palette-semantics" aria-label=${`${name} semantics`}>
      <h4 class="color-palette-layer">Semantics</h4>
      ${groups.map(group => html`<div class="color-palette-semantic-group">
        <h5>${group.label}</h5>
        <div class="color-palette-semantic-tiles" role="list" aria-label=${`${name} ${group.label.toLowerCase()}`}>
          ${group.specimens.map(role => this.renderSemantic(role))}
        </div>
      </div>`)}
    </section>`;
  }

  renderSemantic(role) {
    const pairing = role.foregroundPath ? `, paired with ${role.foregroundPath} (${role.foreground})` : role.surfacePath ? `, shown on ${role.surfacePath} (${role.surface})` : '';
    const style = {
      fill: `background:${role.value};color:${role.foreground}`,
      text: `background:${role.surface};color:${role.value}`,
      border: `background:${role.surface};color:${role.foreground};--semantic-edge:${role.value}`,
      focus: `background:${role.surface};color:${role.foreground};--semantic-edge:${role.value}`,
      overlay: `background:${role.surface};--semantic-edge:${role.value}`,
    }[role.kind];
    return html`<div role="listitem" class=${`color-palette-cell color-palette-semantic color-palette-semantic--${role.kind}`} style=${style} aria-label=${`${role.path}: ${role.value}${role.step ? ` (${role.step})` : ''}${pairing}${role.contrast ? `, contrast ${role.contrast.label}` : ''}`}>
      <typography-token swatch token=${role.path} value=${role.value} value-step=${role.step ?? ''} text-value-step=${role.kind === 'text' ? '' : role.foregroundStep ?? ''} note=${role.foregroundPath ? `Aa uses ${role.foregroundPath}` : role.surfacePath ? `Shown on ${role.surfacePath}` : ''}
        text-token=${role.kind === 'text' ? '' : role.foregroundPath ?? ''} text-value=${role.kind === 'text' ? '' : role.foreground ?? ''}
        rating=${role.contrast?.label ?? ''} rating-level=${ratingLevel(role.contrast)}>
        <span class="color-palette-semantic__content">
          ${role.kind === 'overlay' ? '' : role.labelColor
            ? html`<span class="color-palette-semantic__sample color-palette-semantic__sample--inactive" aria-hidden="true"></span>`
            : html`<span class="color-palette-semantic__sample" aria-hidden="true">Aa${role.kind === 'text' ? html`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>` : ''}</span>`}
          <span class="color-palette-semantic__role" style=${role.labelColor ? `color:${role.labelColor}` : ''}>${role.label}</span>
        </span>
      </typography-token>
    </div>`;
  }

  render() {
    return html`${['Brand colors', 'System colors', 'Basic colors'].map(category => html`
      <section class="color-palette-group" aria-label=${category}>
        <div class="section-heading"><h2>${category}</h2></div>
        <div class="color-palette-rows">${this.colors.filter(color => color.category === category).map(color => this.renderColor(color))}</div>
      </section>`)}
      ${this.gradients.length ? html`<section class="color-palette-group" aria-label="Gradient">
        <div class="section-heading"><h2>Gradient</h2></div>
        <div class="color-palette-rows">${this.gradients.map(gradient => html`<article class="color-palette-row" aria-label=${gradient.name}>
          <div class="color-palette-main"><h3>${gradient.name}</h3>
            <div class="color-palette-swatch color-palette-gradient" style=${`--gradient:${gradient.css}`}>
              <typography-token swatch css-only token=${gradient.css}><span class="color-palette-gradient-label">CSS</span></typography-token>
            </div>
          </div>
          <div class="color-palette-scales"><div class="color-palette-scale">
            <div class="color-palette-strip color-palette-opacity" role="list" aria-label=${`${gradient.name} opacity scale`} style=${`--opacity-count:${gradient.opacity.length}`}>
              ${gradient.opacity.map(({ step, css }) => html`<div class="color-palette-cell color-palette-gradient" role="listitem" style=${`--gradient:${css}`} aria-label=${`${gradient.name} ${step}% opacity`}>
                <typography-token swatch css-only token=${css}><span class="color-palette-gradient-label">${step}%</span></typography-token>
              </div>`)}
            </div>
          </div></div>
        </article>`)}</div>
      </section>` : ''}`;
  }
}

if (!customElements.get('foundation-color-palette')) customElements.define('foundation-color-palette', FoundationColorPalette);
