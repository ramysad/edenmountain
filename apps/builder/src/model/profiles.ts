import { createDefaultStudioContext, type StudioContext } from "@uxms/configuration-compiler";
import { createDesignSystemContext } from "@uxms/design-system-profiles";
import { hasIconAlias } from "@uxms/icon-engine";

/**
 * Every design system the editor can build with. Each one is the same Studio context the Storybook
 * panel uses (registry, choices, slots, recipes, themes, editable foundations), so pages are built
 * only from that system's primitives, components and tokens.
 */
export const EDITOR_SYSTEM_IDS = ["studio", "solid"] as const;
export type EditorSystemId = (typeof EDITOR_SYSTEM_IDS)[number];

export interface EditorSystem {
  id: EditorSystemId;
  label: string;
  description: string;
  /** How the canvas renders this system; stated in the UI so previews are never mistaken for parity. */
  renderer: string;
}

export const EDITOR_SYSTEMS: readonly EditorSystem[] = [
  { id: "studio", label: "UX/UI Master Studio", description: "Studio tokens, themes and the full React reference library.", renderer: "React reference components" },
  { id: "solid", label: "Solid", description: "Solid source tokens and native foundations.", renderer: "React reference · Solid token bridge (Lit elements render in Studio)" },
];

export function isEditorSystemId(value: unknown): value is EditorSystemId {
  return typeof value === "string" && (EDITOR_SYSTEM_IDS as readonly string[]).includes(value);
}

export function editorSystem(id: EditorSystemId): EditorSystem {
  return EDITOR_SYSTEMS.find((system) => system.id === id) ?? EDITOR_SYSTEMS[0]!;
}

const icons = { has: hasIconAlias };
const contexts = new Map<EditorSystemId, StudioContext>();

function createContext(id: EditorSystemId): StudioContext {
  switch (id) {
    case "solid":
      return createDesignSystemContext("solid", icons);
    default:
      return createDefaultStudioContext(icons);
  }
}

export function systemContext(id: EditorSystemId): StudioContext {
  let context = contexts.get(id);
  if (!context) {
    context = createContext(id);
    contexts.set(id, context);
  }
  return context;
}

export function defaultThemeId(ctx: StudioContext): string {
  const preferred = ctx.profile.defaultTheme;
  return ctx.themes.some((theme) => theme.id === preferred) ? preferred! : ctx.themes[0]?.id ?? "corporate";
}
