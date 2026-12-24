import type { compileTheme } from "@uxms/configuration-compiler";

const categoryPatterns = {
  tokens: /./,
  color: /(?:^|\.)(?:color|gradient)(?:\.|$)/,
  typography: /(?:^|[.-])(?:font|typography|lineHeight|letterSpacing|textTransform|line-height|letter-spacing|text-transform)(?:[.-]|$)/,
  icons: /(?:^|\.)icon(?:\.|$)/,
  logo: /^semantic\.logo\./,
  shapes: /(?:^|\.)(?:radius|chamfer|slant|corners|clip|shape|geometry)(?:\.|$)/,
  spacing: /(?:^|\.)(?:space|spacing|size|padding|gap|density)(?:[.-]|$)/,
  borders: /(?:^|\.)(?:border|opacity)(?:\.|$)/,
  elevation: /(?:^|\.)(?:shadow|elevation)(?:\.|$)/,
  motion: /(?:^|\.)(?:motion|duration|easing)(?:\.|$)/,
  layers: /(?:^|\.)(?:breakpoint|layer|z-index)(?:\.|$)/,
  grid: /^semantic\.layout\./,
  accessibility: /(?:^|\.)(?:focus|motion)(?:\.|$)/,
};

export type FoundationTokenCategory = keyof typeof categoryPatterns;

export function foundationTokenCount(tokens: ReturnType<typeof compileTheme>["tokens"], category: FoundationTokenCategory): number {
  return [...tokens.values()].filter(token => category === "color"
    ? token.type === "color" || token.type === "alphaColor" || token.type === "gradient"
    : categoryPatterns[category].test(token.path)).length;
}
