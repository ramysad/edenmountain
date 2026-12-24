import type { CSSProperties } from "react";

/**
 * Placeholder logo (Foundations › Logo): a square frame with a ring on its top-end corner, plus a monoline
 * "logoipsum" wordmark. Everything is drawn with paths, so it renders the same in every font, and colors come
 * from the `semantic.logo.*` tokens. Replace it with the client's logo by swapping this component.
 */
export type LogoVariant = "lockup" | "mark";
/** Brand: token colors. Mono: one color (`currentColor`), for media, intent fills and print. */
export type LogoTone = "brand" | "mono";
export const LOGO_SIZES = { sm: 28, md: 32, lg: 48 } as const;
export type LogoSize = keyof typeof LOGO_SIZES;

const MARK_STROKE = 7;
const WORDMARK_STROKE = 7;
/** Square frame and corner ring of the mark (a 49 × 49 box). */
const MARK = { frame: "M23 14H4V44H34V25", ring: { cx: 34, cy: 14, r: 11 } };
type GlyphSide = "stem" | "round";
interface Glyph {
  /** Ink width including the stroke; each glyph's ink starts at x = 0. */
  width: number;
  sides: [GlyphSide, GlyphSide];
  strokes?: string[];
  rings?: { cx: number; cy: number; r: number }[];
  dot?: { cx: number; cy: number; r: number };
}
/** Monoline lowercase letters on an 18-unit x-height; the i's dot is filled. */
const O: Glyph = { width: 24, sides: ["round", "round"], rings: [{ cx: 12, cy: 30, r: 9 }] };
const GLYPHS: Glyph[] = [
  { width: 6, sides: ["stem", "stem"], strokes: ["M3 8V39"] },
  O,
  { width: 24, sides: ["round", "stem"], strokes: ["M21 21V45a7 7 0 0 1-7 7h-6"], rings: [{ cx: 12, cy: 30, r: 9 }] },
  O,
  { width: 6, sides: ["stem", "stem"], strokes: ["M3 21V39"], dot: { cx: 3, cy: 10, r: 3.5 } },
  { width: 24, sides: ["stem", "round"], strokes: ["M3 21V52"], rings: [{ cx: 12, cy: 30, r: 9 }] },
  {
    width: 19.5,
    sides: ["round", "round"],
    strokes: ["M16.5 24.5C15 22.2 12.6 21 10 21C6.4 21 3.5 23 3.5 25.6C3.5 28.6 6.6 29.5 10 30C13.6 30.5 16.5 31.6 16.5 34.4C16.5 37.2 13.6 39 10 39C7.2 39 4.6 37.9 3 35.5"],
  },
  { width: 24, sides: ["stem", "stem"], strokes: ["M3 21V30a9 9 0 0 0 18 0M21 21V39"] },
  { width: 34, sides: ["stem", "stem"], strokes: ["M3 39V21M3 28a7 7 0 0 1 14 0V39M17 28a7 7 0 0 1 14 0V39"] },
];
/**
 * Optical spacing between facing sides: straight sides need the most room and round sides the least, so every
 * pair reads evenly. The spacing stays proportional to the glyphs across the supported sizes.
 */
const GLYPH_GAP = { "stem-stem": 6, "stem-round": 4.5, "round-stem": 4.5, "round-round": 4 } as const;
const WORDMARK = (() => {
  let x = 0;
  const placed = GLYPHS.map((glyph, index) => {
    if (index > 0) x += GLYPH_GAP[`${GLYPHS[index - 1]!.sides[1]}-${glyph.sides[0]}`];
    const at = x;
    x += glyph.width;
    return { glyph, x: at };
  });
  return { placed, width: x };
})();
/** The wordmark's baseline meets the bottom of the mark. */
const WORDMARK_OFFSET = { x: 60, y: 5.5 };
const LOCKUP_WIDTH = WORDMARK_OFFSET.x + WORDMARK.width + 1;
export const LOGO_VIEWBOX = { lockup: `-1 -1 ${LOCKUP_WIDTH + 1} 62`, mark: "0 -1 49 49" } as const;
/** Width ÷ height of each variant. */
export const LOGO_ASPECT = { lockup: (LOCKUP_WIDTH + 1) / 62, mark: 1 } as const;

function wordmarkMarkup(color: string): string {
  return WORDMARK.placed
    .map(({ glyph, x }) => {
      const strokes = (glyph.strokes ?? []).map((d) => `<path d="${d}"/>`).join("");
      const rings = (glyph.rings ?? []).map((ring) => `<circle cx="${ring.cx}" cy="${ring.cy}" r="${ring.r}"/>`).join("");
      const dot = glyph.dot ? `<circle cx="${glyph.dot.cx}" cy="${glyph.dot.cy}" r="${glyph.dot.r}" fill="${color}" stroke="none"/>` : "";
      return `<g transform="translate(${x} 0)">${strokes}${rings}${dot}</g>`;
    })
    .join("");
}

const MARK_COLOR = "var(--uxms-semantic-logo-mark, currentColor)";
const WORDMARK_COLOR = "var(--uxms-semantic-logo-wordmark, currentColor)";

export interface LogoProps {
  variant?: LogoVariant;
  tone?: LogoTone;
  /** Height: a size token key or a CSS length. The width follows the variant's proportions. */
  size?: LogoSize | (string & {});
  /** Accessible name (the brand name). Omit when the logo sits beside or inside text that already names it. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

export function Logo({ variant = "lockup", tone = "brand", size = "md", label, className, style }: LogoProps) {
  const height = size in LOGO_SIZES ? `var(--uxms-semantic-logo-size-${size}, ${LOGO_SIZES[size as LogoSize]}px)` : size;
  const mark = tone === "mono" ? "currentColor" : MARK_COLOR;
  const wordmark = tone === "mono" ? "currentColor" : WORDMARK_COLOR;
  return (
    <svg
      className={["uxms-logo", className].filter(Boolean).join(" ")}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={LOGO_VIEWBOX[variant]}
      style={{ blockSize: height, inlineSize: "auto", aspectRatio: String(LOGO_ASPECT[variant]), ...style }}
      data-variant={variant}
      data-tone={tone}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    >
      <g className="uxms-logo__mark" fill="none" strokeWidth={MARK_STROKE} style={{ stroke: mark }}>
        <path d={MARK.frame} />
        <circle {...MARK.ring} />
      </g>
      {variant === "lockup" && (
        <g className="uxms-logo__wordmark" transform={`translate(${WORDMARK_OFFSET.x} ${WORDMARK_OFFSET.y})`} style={{ stroke: wordmark, fill: wordmark }}>
          <g fill="none" strokeWidth={WORDMARK_STROKE} strokeLinecap="round" strokeLinejoin="round">
            {WORDMARK.placed.map(({ glyph, x }, index) => (
              <g key={index} transform={`translate(${x} 0)`}>
                {glyph.strokes?.map((d) => <path key={d} d={d} />)}
                {glyph.rings?.map((ring) => <circle key={ring.cx} {...ring} />)}
                {glyph.dot && <circle className="uxms-logo__dot" {...glyph.dot} stroke="none" style={{ fill: wordmark }} />}
              </g>
            ))}
          </g>
        </g>
      )}
    </svg>
  );
}

/** Standalone SVG source with literal colors, for download or export. */
export function logoSvgMarkup({ variant = "lockup", mark, wordmark, title = "Logo" }: { variant?: LogoVariant; mark: string; wordmark: string; title?: string }): string {
  const escape = (value: string) => value.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
  const [, , width, height] = LOGO_VIEWBOX[variant].split(" ").map(Number);
  const markGroup = `<g fill="none" stroke="${escape(mark)}" stroke-width="${MARK_STROKE}"><path d="${MARK.frame}"/><circle cx="${MARK.ring.cx}" cy="${MARK.ring.cy}" r="${MARK.ring.r}"/></g>`;
  const wordmarkGroup =
    variant === "lockup"
      ? `<g transform="translate(${WORDMARK_OFFSET.x} ${WORDMARK_OFFSET.y})"><g fill="none" stroke="${escape(wordmark)}" stroke-width="${WORDMARK_STROKE}" stroke-linecap="round" stroke-linejoin="round">${wordmarkMarkup(escape(wordmark))}</g></g>`
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX[variant]}" width="${width}" height="${height}" role="img" aria-label="${escape(title)}"><title>${escape(title)}</title>${markGroup}${wordmarkGroup}</svg>\n`;
}
