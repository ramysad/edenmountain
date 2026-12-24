import { html } from "lit";
import "./foundation-editor.js";
import "../components/theme-builder/theme-preview.js";
import borderTokens from "../../tokens/border.json";
import effectTokens from "../../tokens/effect.json";
import overlayTokens from "../../tokens/overlay.json";
import radiusTokens from "../../tokens/radius.json";
import spaceTokens from "../../tokens/space.json";

const page = (title, description, content) => html`
  <style>
    .foundation-page {
      box-sizing: border-box;
      max-width: 1120px;
      margin: 0 auto;
      padding: 40px 32px 64px;
      color: var(--color-text-base, #111827);
      font-family: var(--font-family-informative, system-ui, sans-serif);
    }
    .foundation-page h1 { margin: 0 0 8px; font-size: 32px; }
    .foundation-page h2 { margin: 32px 0 16px; font-size: 20px; }
    .foundation-page p { color: var(--color-text-secondary, #475569); line-height: 1.6; }
    .foundation-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    .foundation-card { min-width: 0; padding: 16px; border: 1px solid var(--color-border-base, #d1d5db); border-radius: var(--radius-md, 8px); background: var(--color-surface-raised, white); }
    .foundation-card h3 { margin: 0 0 8px; font-size: 15px; }
    .foundation-meta { color: var(--color-text-secondary, #475569); font-size: 12px; overflow-wrap: anywhere; }
    .foundation-row { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
    .foundation-swatch { flex: 1; min-width: 0; height: 52px; border-radius: 6px; }
    .foundation-chip { display: inline-flex; align-items: center; padding: 4px 8px; border-radius: 999px; background: var(--color-surface-subtle, #f3f4f6); font: 12px ui-monospace, monospace; }
    .foundation-sample { display: flex; min-height: 96px; align-items: center; justify-content: center; border: 1px solid var(--color-border-base, #d1d5db); background: var(--color-surface-raised, white); }
    .foundation-token { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--color-border-base, #d1d5db); }
    .foundation-token:last-child { border-bottom: 0; }
    .foundation-token code { color: var(--color-text-secondary, #475569); font-size: 12px; }
    @media (max-width: 600px) { .foundation-page { padding: 24px 16px 40px; } }
  </style>
  <main class="foundation-page">
    <h1>${title}</h1>
    <p>${description}</p>
    ${content}
  </main>
`;

const tokenCard = (name, value, sample) => html`
  <article class="foundation-card">
    <h3>${name}</h3>
    ${sample}
    <div class="foundation-meta">${value}</div>
  </article>
`;

export default {
  title: "Foundations",
  parameters: { layout: "fullscreen" },
  tags: ["!autodocs"],
};

export const Typography = {
  args: {
    fontExpressive: "Playfair Display",
    fontInformative: "Inter",
    fontArExpressive: "Amiri",
    fontArInformative: "Cairo",
    baseSize: 16,
    typeRatio: 1.25,
    baseLineHeight: 1.6,
  },
  argTypes: {
    fontExpressive: { control: "text", name: "Expressive (EN)", table: { category: "Fonts" } },
    fontInformative: { control: "text", name: "Informative (EN)", table: { category: "Fonts" } },
    fontArExpressive: { control: "text", name: "Expressive (AR)", table: { category: "Fonts" } },
    fontArInformative: { control: "text", name: "Informative (AR)", table: { category: "Fonts" } },
    baseSize: { control: { type: "number", min: 10, max: 32, step: 1 }, name: "Base Size (px)", table: { category: "Type scale" } },
    typeRatio: {
      control: "select",
      options: [1.067, 1.125, 1.2, 1.25, 1.333, 1.414, 1.5, 1.618],
      name: "Type Scale Ratio",
      table: { category: "Type scale" },
    },
    baseLineHeight: { control: { type: "number", min: 1, max: 2.5, step: 0.1 }, name: "Base Line Height", table: { category: "Type scale" } },
  },
  render: (args) => html`
    <theme-preview
      typography-only
      fontExpressive="${args.fontExpressive}"
      fontInformative="${args.fontInformative}"
      fontArExpressive="${args.fontArExpressive}"
      fontArInformative="${args.fontArInformative}"
      baseSize="${args.baseSize}"
      typeRatio="${args.typeRatio}"
      baseLineHeight="${args.baseLineHeight}"
    ></theme-preview>
  `,
};

export const ThemeEditor = {
  name: "Theme editor",
  render: () => html`<foundation-editor></foundation-editor>`,
  parameters: { layout: "fullscreen" },
};

export const Colors = {
  args: {
    brandPrimary: "#3b82f6",
    brandSecondary: "#8b5cf6",
    brandTertiary: "#d946ef",
    colorSlate: "#64748b",
    colorNeutral: "#6b7280",
    colorSuccess: "#22c55e",
    colorWarning: "#f59e0b",
    colorDanger: "#ef4444",
    colorFocus: "#6366f1",
    colorBlack: "#000000",
    colorWhite: "#ffffff",
  },
  argTypes: {
    brandPrimary: { control: "color", name: "Brand 1", table: { category: "Brand" } },
    brandSecondary: { control: "color", name: "Brand 2", table: { category: "Brand" } },
    brandTertiary: { control: "color", name: "Brand 3", table: { category: "Brand" } },
    colorSlate: { control: "color", name: "Slate Base", table: { category: "System" } },
    colorNeutral: { control: "color", name: "Neutral Base", table: { category: "System" } },
    colorSuccess: { control: "color", name: "Success Base", table: { category: "System" } },
    colorWarning: { control: "color", name: "Warning Base", table: { category: "System" } },
    colorDanger: { control: "color", name: "Danger Base", table: { category: "System" } },
    colorFocus: { control: "color", name: "Focus Base", table: { category: "System" } },
    colorBlack: { control: "color", name: "Black", table: { category: "Basic" } },
    colorWhite: { control: "color", name: "White", table: { category: "Basic" } },
  },
  render: (args) => html`
    <theme-preview
      colors-only
      brandPrimary="${args.brandPrimary}"
      brandSecondary="${args.brandSecondary}"
      brandTertiary="${args.brandTertiary}"
      colorSlate="${args.colorSlate}"
      colorNeutral="${args.colorNeutral}"
      colorSuccess="${args.colorSuccess}"
      colorWarning="${args.colorWarning}"
      colorDanger="${args.colorDanger}"
      colorFocus="${args.colorFocus}"
      colorBlack="${args.colorBlack}"
      colorWhite="${args.colorWhite}"
    ></theme-preview>
  `,
};

export const Spacing = {
  render: () => page("Spacing", "A consistent spacing scale for layout, component gaps, and internal padding.", html`
    <section class="foundation-card">
      ${Object.entries(spaceTokens.space).map(([name, token]) => html`
        <div class="foundation-token">
          <code>--space-${name}</code>
          <div style="height:16px;width:${token.value};max-width:65%;background:var(--color-context-base,#3b82f6);border-radius:2px;"></div>
          <span class="foundation-chip">${token.value}</span>
        </div>
      `)}
    </section>
  `),
};

export const Radius = {
  render: () => page("Radius", "Corner radius tokens shape cards, controls, and fully rounded elements.", html`
    <div class="foundation-grid">
      ${Object.entries(radiusTokens.radius).map(([name, token]) => tokenCard(
        name,
        token.value,
        html`<div class="foundation-sample" style="margin-bottom:12px;">
          <div style="width:80px;height:48px;border:2px solid var(--color-context-base,#3b82f6);border-radius:${token.value};"></div>
        </div>`,
      ))}
    </div>
  `),
};

export const Borders = {
  render: () => page("Borders", "Border width and style tokens provide consistent outlines and dividers.", html`
    <div class="foundation-grid">
      ${Object.entries(borderTokens.border.width).map(([name, token]) => tokenCard(
        `Width · ${name}`,
        token.value,
        html`<div class="foundation-sample" style="margin-bottom:12px;">
          <div style="width:120px;border-top:${token.value} solid var(--color-context-base,#3b82f6);"></div>
        </div>`,
      ))}
      ${Object.entries(borderTokens.border.style).map(([name, token]) => tokenCard(
        `Style · ${name}`,
        token.value,
        html`<div class="foundation-sample" style="margin-bottom:12px;">
          <div style="width:120px;border-top:2px ${token.value} var(--color-context-base,#3b82f6);"></div>
        </div>`,
      ))}
    </div>
  `),
};

export const Shadows = {
  render: () => page("Shadows", "Elevation shadows distinguish surfaces while preserving a consistent depth language.", html`
    <div class="foundation-grid">
      ${Object.entries(effectTokens.effect.shadow).map(([name, token]) => tokenCard(
        name,
        token.value,
        html`<div class="foundation-sample" style="margin-bottom:12px;">
          <div style="width:100px;height:52px;border-radius:8px;background:var(--color-surface-raised,white);box-shadow:${token.value};"></div>
        </div>`,
      ))}
    </div>
  `),
};

export const Overlays = {
  render: () => {
    const solid = overlayTokens.overlay.solid;
    const gradients = overlayTokens.overlay.gradient.context;
    const overlayCard = (name, token, preview) => tokenCard(
      name,
      token.value,
      html`<div class="foundation-sample" style="position:relative;overflow:hidden;margin-bottom:12px;background:linear-gradient(135deg,#2563eb,#a855f7);">
        <div style="position:absolute;inset:0;background:${token.value};"></div>
        ${preview ? html`<span style="position:relative;color:white;">Preview</span>` : ""}
      </div>`,
    );

    return page("Overlays", "Solid overlays and gradients layer color over surfaces and contextual content.", html`
      <h2>Solid</h2>
      <div class="foundation-grid">${Object.entries(solid).map(([name, token]) => overlayCard(`solid · ${name}`, token, true))}</div>
      <h2>Gradients</h2>
      <div class="foundation-grid">${Object.entries(gradients).map(([name, token]) => overlayCard(`gradient · ${name}`, token, true))}</div>
    `);
  },
};
