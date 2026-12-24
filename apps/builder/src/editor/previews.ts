import type { Choice } from "@uxms/token-registry";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import type { MenuOption } from "./ui.js";

/**
 * Previews for approved choices, resolved from the compiled theme the canvas renders, so a swatch
 * always shows the real value in the current system, theme and mode.
 */
export function choicePreview(choice: Choice, compiled: ResolveResult): MenuOption["preview"] | undefined {
  const value = (role: string) => {
    const path = choice.tokens[role];
    return path ? resolvedCssValue(compiled, path) : undefined;
  };
  switch (choice.category) {
    case "palette":
    case "neutral-palette":
    case "tone":
    case "surface": {
      const css = value(choice.previewRole ?? "bg") ?? value("500") ?? value("bg");
      if (choice.category === "surface" && css?.includes("gradient")) return { kind: "gradient", css };
      return css ? { kind: "color", css } : undefined;
    }
    case "gradient": {
      const css = value("gradient");
      return css ? { kind: "gradient", css } : undefined;
    }
    case "overlay": {
      const css = value("color");
      return css ? { kind: "color", css } : undefined;
    }
    case "shape": {
      const css = value("radius");
      return css ? { kind: "radius", css } : undefined;
    }
    case "elevation": {
      const css = value("shadow");
      return { kind: "shadow", css: css && css !== "none" ? css : "none" };
    }
    case "border": {
      const width = value("width") ?? "0px";
      return { kind: "border", css: `${width} ${value("style") ?? "solid"} ${value("color") ?? "currentColor"}` };
    }
    case "spacing":
    case "spacing-scale": {
      const css = value("space");
      return css ? { kind: "text", text: css } : undefined;
    }
    case "motion": {
      const css = value("duration");
      return css ? { kind: "text", text: css } : undefined;
    }
    default:
      return undefined;
  }
}

export function formatValue(value: unknown): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (Array.isArray(value)) return value.length && typeof value[0] === "object" ? `${value.length} layer${value.length > 1 ? "s" : ""}` : value.join(", ");
  return String(value);
}
