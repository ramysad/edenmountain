import { html } from "lit";
import { createThemeVariables } from "../src/utils/theme-tokens.js";
import { styleMap } from "lit/directives/style-map.js";

const scales = {
  "minor-second": ["Minor Second", 1.067],
  "major-second": ["Major Second", 1.125],
  "minor-third": ["Minor Third", 1.2],
  "major-third": ["Major Third", 1.25],
  "perfect-fourth": ["Perfect Fourth", 1.333],
  "augmented-fourth": ["Augmented Fourth", 1.414],
  "perfect-fifth": ["Perfect Fifth", 1.5],
  "golden-ratio": ["Golden Ratio", 1.618],
};

function toolbar(name, description, icon, items) {
  return {
    name, description,
    toolbar: { icon, items, dynamicTitle: true },
  };
}

export const designSystemGlobalTypes = {
  theme: toolbar("Theme", "Design-system color mode", "sun", [
    { value: "light", title: "Light" },
    { value: "dark", title: "Dark" },
  ]),
  canvas: toolbar("Canvas", "Preview canvas and default background token", "photo", [
    { value: "default", title: "Theme background" },
    { value: "white", title: "White" },
    { value: "warm", title: "Warm" },
    { value: "ink", title: "Ink" },
  ]),
  baseSize: toolbar("Base size", "Root font size for rem-based components", "grow", [14, 16, 18, 20].map((size) => ({ value: String(size), title: `${size}px` }))),
  typeScale: toolbar("Type scale", "Modular heading scale", "paragraph", [
    { value: "default", title: "Brand type scale" },
    ...Object.entries(scales).map(([value, [title, ratio]]) => ({ value, title: `${title} (${ratio})` })),
  ]),
  fontFamily: toolbar("Font family", "Informative and expressive font family", "document", [
    { value: "default", title: "Brand fonts" },
    { value: "lato", title: "Lato" },
    { value: "arabic", title: "Noto Sans Arabic" },
    { value: "serif", title: "Serif" },
    { value: "mono", title: "Monospace" },
  ]),
  spacing: toolbar("Spacing", "Spacing token density", "component", [
    { value: "default", title: "Brand spacing" },
    { value: "compact", title: "Compact spacing" },
    { value: "comfortable", title: "Comfortable spacing" },
  ]),
  radius: toolbar("Radius", "Component corner-radius tokens", "stop", [
    { value: "default", title: "Brand radii" },
    { value: "square", title: "Square corners" },
    { value: "soft", title: "Soft corners" },
    { value: "pill", title: "Pill corners" },
  ]),
  direction: toolbar("Direction", "Reading direction", "transfer", [
    { value: "ltr", title: "LTR" },
    { value: "rtl", title: "RTL" },
  ]),
};

export const designSystemInitialGlobals = {
  theme: "light",
  canvas: "default",
  baseSize: "16",
  typeScale: "default",
  fontFamily: "default",
  spacing: "default",
  radius: "default",
  direction: "ltr",
};

export function designSystemDecorator(story, context) {
  const globals = context.globals;
  const size = [14, 16, 18, 20].includes(Number(globals.baseSize)) ? Number(globals.baseSize) : 16;
  document.documentElement.style.fontSize = `${size}px`;
  document.documentElement.dataset.theme = globals.theme === "dark" ? "dark" : "light";
  const styles = {
    ...createThemeVariables({ brand: "solid", theme: globals.theme, canvas: globals.canvas }),
    "color-scheme": globals.theme === "dark" ? "dark" : "light",
    background: "var(--bg-default)", color: "var(--text-main)", "min-height": "100%",
    "font-family": "var(--font-family-informative)",
    "--font-size-base": "1rem",
    "--font-family-informative": 'system-ui, "Noto Sans Arabic", sans-serif',
  };
  const ratio = scales[globals.typeScale]?.[1];
  if (ratio) {
    styles["--font-ratio-active"] = String(ratio);
    for (let step = 1; step <= 6; step++) {
      const value = `${Number((ratio ** step).toFixed(4))}rem`;
      for (const prefix of ["--font-size-step-", "--ds-type-step-", "--design-system-type-step-"]) styles[`${prefix}${step}`] = value;
      styles[`--font-size-h${7 - step}`] = value;
    }
  }
  const font = {
    lato: '"Lato", sans-serif', arabic: '"Noto Sans Arabic", sans-serif',
    serif: "Georgia, serif", mono: "monospace",
  }[globals.fontFamily];
  if (font) {
    for (const name of ["--font-family-informative", "--font-family-expressive", "--font-family-base"]) styles[name] = font;
  }
  const spacingFactor = { compact: 0.75, comfortable: 1.25 }[globals.spacing];
  if (spacingFactor) {
    styles["--density-control"] = globals.spacing;
    styles["--ds-spacing-unit"] = `${0.25 * spacingFactor}rem`;
    styles["--space-unit"] = styles["--ds-spacing-unit"];
    for (const [name, multiple] of Object.entries({ half: 0.5, "1x": 1, "1-5x": 1.5, "2x": 2, "3x": 3, "4x": 4, "5x": 5, "6x": 6, "8x": 8 })) styles[`--space-${name}`] = `${8 * multiple * spacingFactor}px`;
    for (const step of [1, 2, 3, 4, 6, 8, 12, 16]) styles[`--space-${step}`] = `${0.25 * step * spacingFactor}rem`;
  }
  const radius = { square: "0px", soft: "8px", pill: "999px" }[globals.radius];
  if (radius) {
    for (const name of ["sm", "md", "lg", "xl", "pill", "feature", "editorial"]) styles[`--radius-${name}`] = radius;
    for (const name of ["--shape-control-start-start", "--shape-control-start-end", "--shape-control-end-start", "--shape-control-end-end", "--ds-card-radius", "--ds-feature-radius", "--ds-radius-editorial", "--ds-radius-feature"]) styles[name] = radius;
  }
  return html`<div class="ds-global-preview" data-density=${globals.spacing === "compact" ? "compact" : "comfortable"} lang=${globals.fontFamily === "arabic" ? "ar" : "en"} dir=${globals.direction === "rtl" ? "rtl" : "ltr"} style=${styleMap(styles)}>${story()}</div>`;
}