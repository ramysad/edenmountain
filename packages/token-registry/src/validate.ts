import { aliasTarget, isToken } from "./flatten.js";
import { TOKEN_TYPES, type TokenGroup, type TokenType } from "./types.js";

export interface SchemaIssue {
  severity: "error" | "warning";
  code:
    | "invalid-name"
    | "missing-value"
    | "unknown-type"
    | "missing-type"
    | "invalid-value"
    | "mixed-node";
  path: string;
  message: string;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const LENGTH = String.raw`(?:0|-?\d*\.?\d+(?:px|rem|em|%))`;
const LENGTHS = `${LENGTH}(?:\\s+${LENGTH}){0,3}`;
const CORNERS = new RegExp(`^${LENGTHS}(?:\\s*/\\s*${LENGTHS})?$`);
const CLIP = /^(?:none|(?:circle|ellipse|inset|polygon)\([^;{}]+\))$/;
const isDim = (v: unknown) =>
  (typeof v === "object" && v !== null && typeof (v as { value?: unknown }).value === "number" &&
    ["px", "rem", "em", "%"].includes(String((v as { unit?: unknown }).unit))) || aliasTarget(v) !== undefined;
const isColor = (v: unknown) =>
  (typeof v === "string" && HEX.test(v)) || aliasTarget(v) !== undefined;

function checkValue(type: TokenType, value: unknown): string | undefined {
  if (aliasTarget(value)) return undefined;
  switch (type) {
    case "alphaColor": {
      const v = value as { color?: unknown; alpha?: unknown };
      return typeof v === "object" && v !== null && isColor(v.color) && typeof v.alpha === "number" && v.alpha >= 0 && v.alpha <= 1 ? undefined : "expected { color: hex or alias, alpha: 0–1 }";
    }
    case "color":
      return isColor(value) ? undefined : "expected a hex color or alias";
    case "dimension":
      return isDim(value) ? undefined : "expected { value: number, unit } or alias";
    case "number":
      return typeof value === "number" ? undefined : "expected a number";
    case "fontWeight":
      return typeof value === "number" && value >= 1 && value <= 1000 ? undefined : "expected weight 1–1000";
    case "fontFamily":
      return typeof value === "string" || (Array.isArray(value) && value.every((v) => typeof v === "string"))
        ? undefined : "expected a family name or list";
    case "duration": {
      const v = value as { value?: unknown; unit?: unknown };
      return typeof v?.value === "number" && (v.unit === "ms" || v.unit === "s") ? undefined : "expected { value, unit: ms|s }";
    }
    case "cubicBezier":
      return Array.isArray(value) && value.length === 4 && value.every((n) => typeof n === "number") &&
        (value[0] as number) >= 0 && (value[0] as number) <= 1 && (value[2] as number) >= 0 && (value[2] as number) <= 1
        ? undefined : "expected [x1, y1, x2, y2] with x in 0–1";
    case "strokeStyle":
      return typeof value === "string" ? undefined : "expected a stroke style keyword";
    case "cornerRadius":
      return isDim(value) || (typeof value === "string" && CORNERS.test(value.trim()))
        ? undefined : "expected a dimension or a border-radius shorthand of 1–4 lengths with optional / vertical radii";
    case "textTransform":
      return typeof value === "string" && ["none", "uppercase", "lowercase", "capitalize"].includes(value) ? undefined : "expected none, uppercase, lowercase or capitalize";
    case "fontVariantNumeric":
      return typeof value === "string" && ["normal", "tabular-nums", "proportional-nums"].includes(value) ? undefined : "expected normal, tabular-nums or proportional-nums";
    case "fluidDimension": {
      const v = value as Record<string, unknown>;
      return v && typeof v === "object" && ["min", "max", "minViewport", "maxViewport"].every((k) => isDim(v[k])) ? undefined : "expected { min, max, minViewport, maxViewport } dimensions";
    }
    case "clipPath":
      return typeof value === "string" && CLIP.test(value.trim()) ? undefined : "expected none or a circle(), ellipse(), inset() or polygon() shape";
    case "shadow": {
      const layers = Array.isArray(value) ? value : [value];
      return layers.every((l) => typeof l === "object" && l !== null && isColor((l as { color?: unknown }).color) &&
        ["offsetX", "offsetY", "blur", "spread"].every((k) => isDim((l as Record<string, unknown>)[k])))
        ? undefined : "expected shadow layer(s) with color, offsetX, offsetY, blur, spread";
    }
    case "gradient":
      return Array.isArray(value) && value.length >= 2 && value.every((s) => typeof s === "object" && s !== null &&
        isColor((s as { color?: unknown }).color) && typeof (s as { position?: unknown }).position === "number"
        && Number.isFinite((s as { position: number }).position) && (s as { position: number }).position >= 0 && (s as { position: number }).position <= 1
        && ((s as { alpha?: unknown }).alpha === undefined || (typeof (s as { alpha?: unknown }).alpha === "number" && Number.isFinite((s as { alpha: number }).alpha) && (s as { alpha: number }).alpha >= 0 && (s as { alpha: number }).alpha <= 1)))
        ? undefined : "expected at least two { color, position } stops";
    case "border": {
      const v = value as Record<string, unknown>;
      return typeof v === "object" && v !== null && isColor(v.color) && isDim(v.width) && typeof v.style === "string"
        ? undefined : "expected { color, width, style }";
    }
  }
}

/** Validates a DTCG document's structure, names, types and value shapes (aliases are checked by the resolver). */
export function validateTokenDocument(doc: TokenGroup, root = ""): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const walk = (node: TokenGroup, path: string[], inherited: TokenType | undefined) => {
    const groupType = node.$type as TokenType | undefined;
    if (groupType !== undefined && !TOKEN_TYPES.includes(groupType)) {
      issues.push({ severity: "error", code: "unknown-type", path: path.join("."), message: `Unknown $type "${groupType}"` });
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$")) continue;
      const p = [...path, key];
      const dotted = p.join(".");
      if (/[{}.]/.test(key) || key.length === 0) {
        issues.push({ severity: "error", code: "invalid-name", path: dotted, message: `Token names may not contain "{", "}" or "."` });
      }
      if (typeof child !== "object" || child === null) {
        issues.push({ severity: "error", code: "missing-value", path: dotted, message: "Expected a token or group object" });
        continue;
      }
      if (isToken(child)) {
        const extra = Object.keys(child).filter((k) => !k.startsWith("$"));
        if (extra.length) issues.push({ severity: "error", code: "mixed-node", path: dotted, message: `Token has child keys: ${extra.join(", ")}` });
        const type = child.$type ?? groupType ?? inherited;
        if (!type) {
          if (!aliasTarget(child.$value)) issues.push({ severity: "error", code: "missing-type", path: dotted, message: "Token has no $type (directly or inherited)" });
          continue;
        }
        if (!TOKEN_TYPES.includes(type)) {
          issues.push({ severity: "error", code: "unknown-type", path: dotted, message: `Unknown $type "${type}"` });
          continue;
        }
        const problem = checkValue(type, child.$value);
        if (problem) issues.push({ severity: "error", code: "invalid-value", path: dotted, message: `${type}: ${problem}` });
        const geometry = child.$extensions?.["studio.gradient"];
        if (geometry !== undefined) {
          const valid = typeof geometry === "object" && geometry !== null && "kind" in geometry && "direction" in geometry
            && ["linear", "radial"].includes(String(geometry.kind))
            && ["up", "up-right", "right", "down-right", "down", "down-left", "left", "up-left"].includes(String(geometry.direction));
          if (type !== "gradient" || !valid) issues.push({ severity: "error", code: "invalid-value", path: dotted, message: "Invalid Studio gradient geometry." });
        }
        const source = child.$extensions?.["studio.gradientSource"];
        if (source !== undefined) {
          const valid = typeof source === "object" && source !== null && "shade" in source && "anchor" in source
            && typeof source.shade === "number" && [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950, 1000].includes(source.shade) && source.anchor === 500;
          if (type !== "color" || !valid) issues.push({ severity: "error", code: "invalid-value", path: dotted, message: "Invalid Studio gradient source shade." });
        }
      } else {
        walk(child as TokenGroup, p, groupType ?? inherited);
      }
    }
  };
  walk(doc, root ? root.split(".") : [], undefined);
  return issues;
}
