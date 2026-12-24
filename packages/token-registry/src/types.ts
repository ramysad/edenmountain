/** DTCG (Design Tokens Community Group, 2025.10 draft) aligned token shapes. */
export const TOKEN_TYPES = [
  "color",
  "alphaColor", // Studio extension: an alias-preserving color with an opacity modifier.
  "dimension",
  "number",
  "fontFamily",
  "fontWeight",
  "duration",
  "cubicBezier",
  "shadow",
  "border",
  "gradient",
  "strokeStyle",
  // Studio extensions (not in DTCG): registered geometry for shapes a single radius cannot express.
  "cornerRadius",
  "clipPath",
  "textTransform",
  "fluidDimension",
  "fontVariantNumeric",
] as const;

/**
 * `cornerRadius` accepts any dimension, so it may alias a `dimension` token. A `dimension` may alias a
 * `fluidDimension`, which renders as a clamp() that is still a length.
 */
export function isTypeCompatible(declared: TokenType, aliased: TokenType): boolean {
  return declared === aliased || ([declared, aliased].every((t) => t === "color" || t === "alphaColor")) || (declared === "cornerRadius" && aliased === "dimension") || (declared === "dimension" && aliased === "fluidDimension");
}
export type TokenType = (typeof TOKEN_TYPES)[number];

export interface DimensionValue {
  value: number;
  unit: "px" | "rem" | "em" | "%";
}
export interface DurationValue {
  value: number;
  unit: "ms" | "s";
}
export interface ShadowLayer {
  color: string;
  offsetX: DimensionValue | string;
  offsetY: DimensionValue | string;
  blur: DimensionValue | string;
  spread: DimensionValue | string;
  inset?: boolean;
}
export interface GradientStop {
  color: string;
  position: number;
  alpha?: number;
}
/** Length that grows linearly from `min` at `minViewport` to `max` at `maxViewport` (studio extension). */
export interface FluidDimensionValue {
  min: DimensionValue;
  max: DimensionValue;
  minViewport: DimensionValue;
  maxViewport: DimensionValue;
}
export interface BorderValue {
  color: string;
  width: DimensionValue | string;
  style: string;
}

export interface AlphaColorValue { color: string; alpha: number }

export type TokenValue =
  | AlphaColorValue
  | string
  | number
  | DimensionValue
  | DurationValue
  | ShadowLayer
  | ShadowLayer[]
  | GradientStop[]
  | BorderValue
  | FluidDimensionValue
  | number[]
  | string[];

export interface DesignToken {
  $value: TokenValue;
  $type?: TokenType;
  $description?: string;
  $deprecated?: boolean | string;
  $extensions?: Record<string, unknown>;
}

export interface TokenGroup {
  $type?: TokenType;
  $description?: string;
  $extensions?: Record<string, unknown>;
  [key: string]: TokenGroup | DesignToken | string | Record<string, unknown> | undefined;
}

export type TokenLayer = "primitive" | "semantic" | "theme" | "mode" | "density" | "component" | "override";

/** A named, ordered unit of tokens. Later sets in a stack override earlier sets path-by-path. */
export interface TokenSet {
  id: string;
  layer: TokenLayer;
  label: string;
  tokens: TokenGroup;
}

export interface FlatToken {
  path: string;
  value: TokenValue;
  type: TokenType | undefined;
  description?: string;
  extensions?: Record<string, unknown>;
  setId: string;
  layer: TokenLayer;
}
