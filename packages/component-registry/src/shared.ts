import type { ComponentRule } from "./types.js";

export const BUTTON_VARIANT_APPEARANCES = { primary: "solid", secondary: "outline", tertiary: "ghost" } as const;
export type ButtonVariant = keyof typeof BUTTON_VARIANT_APPEARANCES;
export const BUTTON_INTENT_TONES = { default: "tone.accent", neutral: "tone.neutral", destructive: "tone.danger" } as const;
export type ButtonIntent = keyof typeof BUTTON_INTENT_TONES;

/** Shape choices re-alias every geometry role, so moving between radius and clipped shapes never leaves stale values. */
export const SHAPE_BINDS = { radius: "radius", corners: "corners", clip: "clip", focusOffset: "focus-offset" };
export const CLIPPED_SHAPES = ["shape.circle", "shape.cut-corner", "shape.notched", "shape.polygon"];
/** Tone choices re-alias the seven tone roles of a component's `tone.*` tokens. */
export const TONE_BINDS = Object.fromEntries(["bg", "bg-hover", "bg-active", "fg", "subtle", "text", "border"].map((r) => [r, `tone.${r}`]));
export const LABEL_REQUIRED = (what: string): ComponentRule => ({ id: "label-required", severity: "error", message: `${what} need a label.`, when: [{ property: "label", equals: "" }] });
export const ERROR_NEEDS_MESSAGE: ComponentRule = { id: "error-needs-message", severity: "error", message: "Error status needs a message explaining how to fix it.", when: [{ property: "status", equals: "error" }, { property: "message", equals: "" }] };
