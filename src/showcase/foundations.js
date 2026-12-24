import solidColors from "../../solid-design-system/tokens/color.json" with { type: "json" };
import solidSpace from "../../solid-design-system/tokens/space.json" with { type: "json" };
import solidRadius from "../../solid-design-system/tokens/radius.json" with { type: "json" };
import solidBorder from "../../solid-design-system/tokens/border.json" with { type: "json" };
import solidType from "../../solid-design-system/tokens/typography.json" with { type: "json" };
import solidPadding from "../../solid-design-system/tokens/component-padding.json" with { type: "json" };
import solidEffect from "../../solid-design-system/tokens/effect.json" with { type: "json" };
import solidMotion from "../../solid-design-system/tokens/motion.json" with { type: "json" };
import solidOpacity from "../../solid-design-system/tokens/opacity.json" with { type: "json" };
import solidIcons from "../../solid-design-system/tokens/icon.json" with { type: "json" };
import solidOverlay from "../../solid-design-system/tokens/overlay.json" with { type: "json" };
import solidLayers from "../../solid-design-system/tokens/z-index.json" with { type: "json" };
import { resolveTokenReference } from "../utils/theme-parser.js";
import { colorScale, SYSTEM_COLORS } from "./color-scale.js";

export { solidColors };
const groups = {
  solid: { Colors: solidColors, Typography: solidType, Spacing: solidSpace, Radius: solidRadius, Borders: solidBorder, Padding: solidPadding, Shadows: solidEffect, Overlays: solidOverlay, Motion: solidMotion, Opacity: solidOpacity, Icons: solidIcons, Layers: solidLayers },
};
export function foundationTokens(id) {
  const source = groups[id] || groups.solid;
  const all = Object.assign({}, ...Object.values(source));
  const result = [];
  function visit(node, path, category) {
    if (node && typeof node === "object" && !Array.isArray(node) && !("value" in node)) {
      for (const [key, child] of Object.entries(node)) visit(child, [...path, key], category);
      return;
    }
    const value = typeof node === "object" ? node.value : node;
    if (value === undefined || path[0] === "semantic") return;
    let cssPath = path;
    if (id === "solid" && path[0] === "primitive") cssPath = path[1] === "solid" ? path.slice(2) : ["alpha", ...path.slice(2)];
    let resolved;
    try { resolved = resolveTokenReference(all, value); } catch { resolved = value; }
    result.push({ name: `--${cssPath.join("-")}`, path, category, value: String(resolved), kind: /^#[\da-f]{3,8}$/i.test(String(resolved)) ? "color" : category === "Typography" && path.includes("family") ? "font" : /(?:ms|s)$/.test(String(resolved)) ? "duration" : category === "Overlays" ? "paint" : category === "Shadows" ? "shadow" : /^-?[\d.]+(?:px|rem|em|%)$/.test(String(resolved)) ? "dimension" : /^-?[\d.]+$/.test(String(resolved)) ? "number" : "text" });
  }
  for (const [category, data] of Object.entries(source)) visit(data, [], category);
  return result;
}
/** Source variables with no token file entry that a foundation edit may still set (kept equal to NATIVE_EXTRA_VARIABLES in design-system-profiles). */
export const EXTRA_OVERRIDE_VARIABLES = { solid: ["--focus-ring-width", "--focus-ring-offset"] };
export function sanitizeOverrides(id, overrides, supports) {
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) return {};
  const known = new Map(foundationTokens(id).map((token) => [token.name, token]));
  for (const name of EXTRA_OVERRIDE_VARIABLES[id] || []) known.set(name, { name, kind: "dimension", path: [name], category: "Focus" });
  const result = {};
  for (const [name, value] of Object.entries(overrides)) {
    const token = known.get(name);
    if (!token || typeof value !== "string" || value.length > 300 || /[;{}]|url\s*\(|@import/i.test(value)) continue;
    let valid = false;
    if (token.kind === "color") valid = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value);
    else if (token.kind === "dimension") valid = /^-?\d*\.?\d+(?:px|rem|em|%)$/.test(value);
    else if (token.kind === "number") valid = Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 10000;
    else if (token.kind === "duration") valid = /^\d+(?:\.\d+)?m?s$/.test(value);
    else if (token.kind === "font") valid = /^[\w\s,'"-]+$/.test(value);
    else if (token.kind === "paint") valid = supports ? supports("background", value) : /^(?:var|color-mix|linear-gradient)\([^;{}]+\)$/.test(value);
    else if (token.kind === "shadow") valid = supports ? supports("box-shadow", value) : !/[<>]/.test(value);
    else valid = ["solid", "dashed", "dotted", "none", "ease", "ease-in", "ease-out", "ease-in-out", "linear"].includes(value) || /^(?:var|calc|color-mix|cubic-bezier)\([^;{}]+\)$/.test(value);
    if (valid) result[name] = value;
  }
  return result;
}

export function foundationValues(id, overrides = {}) {
  const source = structuredClone(Object.assign({}, ...Object.values(groups[id] || groups.solid)));
  const tokens = foundationTokens(id);
  for (const token of tokens) {
    if (!Object.hasOwn(overrides, token.name)) continue;
    let node = source;
    for (const key of token.path.slice(0, -1)) node = node[key];
    const key = token.path.at(-1);
    if (node[key] && typeof node[key] === "object" && "value" in node[key]) node[key].value = overrides[token.name];
    else node[key] = overrides[token.name];
  }
  return Object.fromEntries(tokens.map((token) => {
    let node = source;
    for (const key of token.path) node = node[key];
    try { return [token.name, String(resolveTokenReference(source, node))]; }
    catch { return [token.name, token.value]; }
  }));
}

/** Source palette families, with their native anchor shade. Alpha and semantic aliases stay separate. */
export function paletteSeeds(id) {
  const families = new Map();
  for (const token of foundationTokens(id)) {
    if (token.category !== 'Colors' || token.kind !== 'color' || token.path.includes('alpha') || !/^\d+$/.test(token.path.at(-1))) continue;
    const prefix = token.name.replace(/-\d+$/, '');
    if (!families.has(prefix)) families.set(prefix, []);
    families.get(prefix).push(token);
  }
  return [...families].map(([prefix, tokens]) => ({ prefix, tokens,
    label: tokenLabel(tokens[0].path.at(-2)),
    anchor: tokens.find(token => token.path.at(-1) === '500') || tokens[Math.floor(tokens.length / 2)],
  }));
}
function tokenLabel(value) {
  return ({'brand-1':'Primary brand','brand-2':'Secondary brand','brand-3':'Third brand'})[value]
    || value.replaceAll('-', ' ').replace(/^./, letter => letter.toUpperCase());
}
/**
 * A native ramp regenerated from an edited seed: the typed colour stays exact at the source's anchor step (the
 * designer's input is never altered), every other step follows the seed's OKLCH scale.
 */
export function colorRampOverrides(family, seed) {
  if (!/^#[\da-f]{6}$/i.test(seed)) return {};
  const anchor = Number(family.anchor.path.at(-1));
  const shades = new Map(colorScale(seed, anchor).map(shade => [shade.step, shade.value]));
  shades.set(anchor, seed.toLowerCase());
  return Object.fromEntries(family.tokens.map(token => [token.name, shades.get(Number(token.path.at(-1)))]));
}

export function foundationPalette(id, values) {
  const families = paletteSeeds(id);
  const brand = families.filter(family => !SYSTEM_COLORS.includes(family.anchor.path.at(-2))).map(family => ({
    category: 'Brand colors', name: family.label, token: family.anchor.name,
    value: values[family.anchor.name], anchor: Number(family.anchor.path.at(-1)),
  }));
  const system = SYSTEM_COLORS.map(name => {
    const family = families.find(family => family.anchor.path.at(-2) === name);
    return { category: 'System colors', name: tokenLabel(name), token: family?.anchor.name,
      value: family ? values[family.anchor.name] : solidColors.primitive.solid[name]['500'] };
  });
  const basic = ['black', 'white'].map(name => ({
    category: 'Basic colors', name: tokenLabel(name),
    token: id === 'solid' ? `--alpha-${name}-base` : undefined,
    value: id === 'solid' ? values[`--alpha-${name}-base`] : name === 'black' ? '#000000' : '#ffffff',
  }));
  return [...brand, ...system, ...basic];
}
