// Normalizes every color ramp in primitives.tokens.json so each step has the same WCAG relative
// luminance across hues (hue and saturation are preserved). This keeps contrast predictable when a
// designer swaps one approved palette for another. Run: npm run tokens:ramps
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../src/tokens/primitives.tokens.json", import.meta.url);
const TARGET_LUMINANCE = { 50: 0.93, 100: 0.86, 200: 0.72, 300: 0.54, 400: 0.37, 500: 0.24, 600: 0.15, 700: 0.1, 800: 0.065, 900: 0.04, 950: 0.022 };

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const toHex = (rgb) => `#${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("")}`;
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (rgb) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);

function rgbToHsl([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return [h, s, l];
}
function hslToRgb([h, s, l]) {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
function solve(h, s, target) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (luminance(hslToRgb([h, s, mid])) < target) lo = mid; else hi = mid;
  }
  return toHex(hslToRgb([h, s, (lo + hi) / 2]));
}

const doc = JSON.parse(readFileSync(file, "utf8"));
for (const [hue, ramp] of Object.entries(doc.color)) {
  if (hue.startsWith("$") || typeof ramp !== "object" || !ramp["500"]) continue;
  for (const [step, target] of Object.entries(TARGET_LUMINANCE)) {
    const token = ramp[step];
    if (!token) continue;
    const [h, s] = rgbToHsl(hexToRgb(token.$value));
    token.$value = solve(h, s, target);
  }
}
writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
console.log("normalized ramps:", Object.keys(doc.color).filter((k) => doc.color[k]?.["500"]).join(", "));
