export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseHex(hex: string): Rgba | undefined {
  const m = /^#([0-9a-f]{3,8})$/i.exec(hex.trim());
  if (!m || ![3, 4, 6, 8].includes(m[1]!.length)) return undefined;
  let h = m[1]!;
  if (h.length <= 4) h = [...h].map((c) => c + c).join("");
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(c: Rgba): number {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** WCAG 2.x contrast ratio. Translucent foregrounds are composited over the background first. */
export function contrastRatio(foreground: string, background: string): number | undefined {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  if (!fg || !bg || bg.a < 1) return undefined;
  const mixed: Rgba = {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  };
  const l1 = relativeLuminance(mixed);
  const l2 = relativeLuminance(bg);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

export interface ContrastPair {
  foreground: string;
  background: string;
  /** 4.5 for body text, 3 for large text and non-text UI (WCAG 1.4.3 / 1.4.11). */
  minimum: 4.5 | 3;
  usage: string;
}

export interface ContrastResult extends ContrastPair {
  ratio: number | undefined;
  passes: boolean;
}

const t = (foreground: string, background: string, usage: string, minimum: 4.5 | 3 = 4.5): ContrastPair => ({
  foreground: `semantic.color.${foreground}`,
  background: `semantic.color.${background}`,
  minimum,
  usage,
});

/** Token pairs the components actually render together. */
export const DEFAULT_CONTRAST_PAIRS: readonly ContrastPair[] = [
  t("text.primary", "surface.page", "Body text on page"),
  t("text.primary", "surface.raised", "Body text on card/input"),
  t("text.secondary", "surface.raised", "Secondary text on card"),
  t("text.muted", "surface.raised", "Placeholder / muted text"),
  t("text.primary", "surface.sunken", "Text on sunken surface"),
  t("text.secondary", "surface.sunken", "Secondary text on sunken surface"),
  t("text.primary", "surface.accent-subtle", "Text on accent wash"),
  t("text.accent", "surface.raised", "Accent text (eyebrow, ghost button)"),
  t("text.inverse", "surface.inverse", "Inverse text"),
  ...(["accent", "neutral", "danger", "success", "warning"] as const).flatMap((tone) => [
    t(`${tone}.fg`, `${tone}.bg`, `${tone} solid button`),
    t(`${tone}.fg`, `${tone}.bg-hover`, `${tone} solid button hover`),
    t(`${tone}.text`, "surface.raised", `${tone} outline/ghost text`),
    t(`${tone}.text`, `${tone}.subtle`, `${tone} ghost hover text`),
    t(`${tone}.text`, `${tone}.surface-default`, `${tone} subtle badge text`),
  ]),
  t("border.input", "surface.raised", "Input boundary", 3),
  t("focus.ring", "surface.raised", "Focus indicator", 3),
  t("focus.ring", "surface.page", "Focus indicator on page", 3),
];

export function checkContrast(resolveColor: (path: string) => string | undefined, pairs: readonly ContrastPair[] = DEFAULT_CONTRAST_PAIRS): ContrastResult[] {
  return pairs.map((pair) => {
    const fg = resolveColor(pair.foreground);
    const bg = resolveColor(pair.background);
    const ratio = fg && bg ? contrastRatio(fg, bg) : undefined;
    return { ...pair, ratio, passes: ratio !== undefined && ratio >= pair.minimum };
  });
}
