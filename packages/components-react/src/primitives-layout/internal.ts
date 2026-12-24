import type { CSSProperties } from "react";

/** Joins class names, skipping empty values. */
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

/** Block-level elements the layout primitives may render as, so semantics stay native. */
export type LayoutElement = "div" | "section" | "article" | "main" | "header" | "footer" | "nav" | "aside" | "ul" | "ol" | "form" | "fieldset";
export type LayoutAlign = "start" | "center" | "end" | "stretch";
export type LayoutJustify = "start" | "center" | "end" | "between";

/** Lists styled without bullets lose their semantics in some screen readers unless the role is explicit. */
export function listRole(element: string, role: string | undefined): string | undefined {
  return role ?? (element === "ul" || element === "ol" ? "list" : undefined);
}

export function mergeStyle(tokens: Record<string, string>, style: CSSProperties | undefined, extra?: Record<string, string | number | undefined>): CSSProperties {
  return { ...(tokens as CSSProperties), ...(extra as CSSProperties | undefined), ...style };
}
