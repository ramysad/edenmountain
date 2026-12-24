import { VIEWPORT_MIN_WIDTH, textStyle, type TextNode, type Viewport } from "./nodes.js";

/** Text nodes are styled only with semantic type and color tokens, so they follow the system. */
const TONE_TOKENS = { primary: "primary", secondary: "secondary", accent: "accent" } as const;

export function textStyleObject(node: Pick<TextNode, "textStyle" | "align" | "tone">): Record<string, string> {
  const style = textStyle(node.textStyle);
  return {
    margin: "0",
    fontFamily: `var(--uxms-semantic-font-family-${style.family})`,
    fontSize: `var(--uxms-semantic-font-size-${style.size})`,
    fontWeight: `var(--uxms-semantic-font-weight-${style.weight})`,
    lineHeight: `var(--uxms-semantic-font-line-height-${style.leading})`,
    color: `var(--uxms-semantic-color-text-${TONE_TOKENS[node.tone]})`,
    textAlign: node.align,
    overflowWrap: "anywhere",
    ...(style.measure ? { maxInlineSize: style.measure } : {}),
  };
}

/** Media queries for per-viewport visibility, from the system breakpoints. */
export function viewportMediaQuery(viewport: Viewport): string {
  const tablet = VIEWPORT_MIN_WIDTH.tablet;
  const desktop = VIEWPORT_MIN_WIDTH.desktop;
  if (viewport === "mobile") return `(max-width: ${tablet - 0.02}px)`;
  if (viewport === "tablet") return `(min-width: ${tablet}px) and (max-width: ${desktop - 0.02}px)`;
  return `(min-width: ${desktop}px)`;
}

export function visibilityCss(prefix = "uxms-hide"): string {
  return (["mobile", "tablet", "desktop"] as const).map((viewport) => `@media ${viewportMediaQuery(viewport)} { .${prefix}-${viewport} { display: none !important; } }`).join("\n");
}

/**
 * Responsive visibility for rendered Builder content (`data-builder-hide`). Published pages hide the
 * nodes; the editing canvas passes `dim` to keep them visible, faded and selectable.
 */
export function builderVisibilityCss(mode: "hide" | "dim" = "hide", scope = ""): string {
  const prefix = scope ? `${scope} ` : "";
  return (["mobile", "tablet", "desktop"] as const)
    .map((viewport) => {
      const selector = `${prefix}[data-builder-hide~="${viewport}"]`;
      const rule = mode === "hide" ? `${selector} { display: none !important; }` : `${selector} > * { opacity: 0.35; outline: 1px dashed #8a8f98; outline-offset: 2px; }`;
      return `@media ${viewportMediaQuery(viewport)} { ${rule} }`;
    })
    .join("\n");
}
