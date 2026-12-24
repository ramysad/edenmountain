import { SEMANTIC_SPACING } from "./spacing.js";

/**
 * Approved-choice registry. Choices and token slots only accept choice ids (or step-grid
 * values); each choice maps named roles to existing token paths, and raw values (e.g. HEX)
 * are rejected here.
 *
 * Raw values enter a configuration through one governed channel only: foundation overrides
 * (`configuration.foundations`, see `foundations.ts`). They are limited to the allow-listed
 * scale tokens and the few semantic roles that have no primitive, each with a DTCG type,
 * unit, bounds and step grid, plus cross-token rules (ordering, layer order, focus width,
 * contrast) in the validation engine. Invalid values are reported, never clamped.
 */
export const CHOICE_CATEGORIES = [
  "palette",
  "neutral-palette",
  "tone",
  "surface",
  "shape",
  "elevation",
  "border",
  "spacing",
  "spacing-scale",
  "gradient",
  "overlay",
  "motion",
] as const;
export type ChoiceCategory = (typeof CHOICE_CATEGORIES)[number];

export interface Choice {
  id: string;
  category: ChoiceCategory;
  label: string;
  description?: string;
  /** role → token path, e.g. { radius: "radius.md" } */
  tokens: Record<string, string>;
  /** Role used to render a swatch/preview in tooling. */
  previewRole?: string;
  tags?: string[];
  addedBy?: string;
}

export interface Actor {
  id: string;
  role: "admin" | "designer";
}

export class ChoicePermissionError extends Error {
  override name = "ChoicePermissionError";
}
export class ChoiceDefinitionError extends Error {
  override name = "ChoiceDefinitionError";
}

const TOKEN_PATH = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/i;

export class ChoiceRegistry {
  readonly #choices = new Map<string, Choice>();

  constructor(initial: readonly Choice[] = []) {
    for (const choice of initial) this.#add(choice);
  }

  #add(choice: Choice, knownPaths?: ReadonlySet<string>) {
    if (!CHOICE_CATEGORIES.includes(choice.category)) throw new ChoiceDefinitionError(`Unknown choice category "${choice.category}"`);
    if (!/^[a-z0-9][a-z0-9.-]*$/.test(choice.id)) throw new ChoiceDefinitionError(`Invalid choice id "${choice.id}"`);
    if (this.#choices.has(choice.id)) throw new ChoiceDefinitionError(`Choice "${choice.id}" is already registered`);
    const roles = Object.entries(choice.tokens);
    if (roles.length === 0) throw new ChoiceDefinitionError(`Choice "${choice.id}" maps no tokens`);
    for (const [role, path] of roles) {
      if (!TOKEN_PATH.test(path)) {
        throw new ChoiceDefinitionError(`Choice "${choice.id}" role "${role}" must reference a token path, received "${path}"`);
      }
      if (knownPaths && !knownPaths.has(path)) {
        throw new ChoiceDefinitionError(`Choice "${choice.id}" references unknown token "${path}"`);
      }
    }
    this.#choices.set(choice.id, Object.freeze({ ...choice, tokens: { ...choice.tokens } }));
  }

  /** Administrators extend the approved set. Designers receive a permission error. */
  register(choice: Choice, actor: Actor, knownPaths?: ReadonlySet<string>): Choice {
    if (actor.role !== "admin") throw new ChoicePermissionError(`Only administrators may register choices (actor "${actor.id}" is a ${actor.role})`);
    this.#add({ ...choice, addedBy: actor.id }, knownPaths);
    return this.get(choice.id)!;
  }

  get(id: string): Choice | undefined {
    return this.#choices.get(id);
  }

  has(id: string, category?: ChoiceCategory): boolean {
    const choice = this.#choices.get(id);
    return choice !== undefined && (category === undefined || choice.category === category);
  }

  list(category?: ChoiceCategory): Choice[] {
    const all = [...this.#choices.values()];
    return category ? all.filter((c) => c.category === category) : all;
  }

  clone(): ChoiceRegistry {
    return new ChoiceRegistry(this.list());
  }
}

const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
const ramp = (hue: string) => Object.fromEntries(STEPS.map((s) => [s, `color.${hue}.${s}`]));
const tone = (name: string) =>
  Object.fromEntries(
    ["bg", "bg-hover", "bg-active", "fg", "subtle", "subtle-hover", "surface-default", "surface-strong", "text", "border-subtle", "border", "border-strong", "graphic"]
      .map((r) => [r, `semantic.color.${name}.${r}`]),
  );

export const DEFAULT_CHOICES: readonly Choice[] = [
  ...(
    [
      ["blue", "Signal blue"],
      ["indigo", "Indigo"],
      ["teal", "Lagoon teal"],
      ["emerald", "Emerald"],
      ["gold", "Gilded gold"],
      ["violet", "Violet"],
      ["coral", "Coral"],
    ] as const
  ).map(([hue, label]): Choice => ({ id: `palette.${hue}`, category: "palette", label, tokens: ramp(hue), previewRole: "600" })),
  { id: "neutral.slate", category: "neutral-palette", label: "Cool slate", tokens: ramp("slate"), previewRole: "500" },
  { id: "neutral.stone", category: "neutral-palette", label: "Warm stone", tokens: ramp("stone"), previewRole: "500" },
  ...(["accent", "neutral", "danger", "success", "warning"] as const).map(
    (name): Choice => ({ id: `tone.${name}`, category: "tone", label: name[0]!.toUpperCase() + name.slice(1), tokens: tone(name), previewRole: "bg" }),
  ),
  ...(
    [
      ["raised", "Raised", "semantic.color.surface.raised", "semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.border.default"],
      ["sunken", "Sunken", "semantic.color.surface.sunken", "semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.border.default"],
      ["accent-subtle", "Accent wash", "semantic.color.surface.accent-subtle", "semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.accent.border"],
      ["inverse", "Inverse", "semantic.color.surface.inverse", "semantic.color.text.inverse", "semantic.color.text.inverse", "semantic.color.surface.inverse"],
      ["glass", "Glass", "semantic.color.surface.glass", "semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.border.default"],
      ["gradient", "Brand gradient", "semantic.gradient.brand", "semantic.color.gradient.fg", "semantic.color.gradient.muted", "semantic.color.accent.border"],
      ["image-overlay", "Image overlay", "semantic.color.overlay.scrim", "semantic.color.text.on-media", "semantic.color.text.on-media-secondary", "semantic.color.overlay.scrim"],
      ["patterned", "Patterned", "semantic.color.surface.raised", "semantic.color.text.primary", "semantic.color.text.secondary", "semantic.color.border.default"],
    ] as const
  ).map(([id, label, bg, fg, muted, border]): Choice => ({ id: `surface.${id}`, category: "surface", label, tokens: { bg, fg, muted, border }, previewRole: "bg" })),
  ...(["none", "xs", "sm", "md", "lg", "xl", "2xl", "pill"] as const).map(
    (s): Choice => ({
      id: `shape.${s}`,
      category: "shape",
      label: { none: "Square", xs: "Hairline round", sm: "Small round", md: "Medium round", lg: "Large round", xl: "Soft", "2xl": "Extra soft", pill: "Pill" }[s],
      tokens: { radius: `radius.${s}`, corners: `radius.${s}`, clip: "geometry.clip.none", focusOffset: "semantic.focus.offset" },
    }),
  ),
  // Registered geometry. `radius` is the closest single radius, used by systems that only support one.
  ...(
    [
      ["circle", "Circle", "Circular crop; for square elements such as icon-only buttons and avatars.", "circle", "radius.circle", "circle"],
      ["ellipse", "Ellipse", "Elliptical corners that follow the element's proportions.", "pill", "geometry.corners.ellipse", "none"],
      ["cut-corner", "Cut corner", "Chamfered top-start and bottom-end corners.", "none", "radius.none", "cut-corner"],
      ["notched", "Notched", "V-notch centred on the top edge.", "none", "radius.none", "notched"],
      ["polygon", "Polygon", "Hexagonal silhouette with angled sides.", "none", "radius.none", "polygon"],
      ["asymmetric", "Asymmetric", "Large and small radii on alternating corners.", "lg", "geometry.corners.asymmetric", "none"],
      ["organic", "Organic", "Irregular, blob-like corner preset.", "xl", "geometry.corners.organic", "none"],
    ] as const
  ).map(([id, label, description, radius, corners, clip]): Choice => ({
    id: `shape.${id}`,
    category: "shape",
    label,
    description: clip === "none" ? description : `${description} Clipped: shadows and outer borders are cropped by the silhouette.`,
    tokens: {
      radius: `radius.${radius}`,
      corners,
      clip: `geometry.clip.${clip}`,
      focusOffset: clip === "none" ? "semantic.focus.offset" : "semantic.focus.inset",
    },
    tags: clip === "none" ? ["geometry"] : ["geometry", "clipped"],
  })),
  ...(["none", "low", "medium", "high"] as const).map(
    (s): Choice => ({ id: `elevation.${s}`, category: "elevation", label: { none: "Flat", low: "Low", medium: "Medium", high: "High" }[s], tokens: { shadow: `shadow.${s}` } }),
  ),
  { id: "elevation.glow", category: "elevation", label: "Accent glow", description: "Soft accent-coloured halo that follows the accent palette.", tokens: { shadow: "semantic.shadow.glow" } },
  { id: "border.none", category: "border", label: "None", tokens: { width: "border.width.none", style: "border.style.solid", color: "semantic.color.border.default" } },
  { id: "border.hairline", category: "border", label: "Hairline", tokens: { width: "border.width.thin", style: "border.style.solid", color: "semantic.color.border.default" } },
  { id: "border.strong", category: "border", label: "Strong", tokens: { width: "border.width.medium", style: "border.style.solid", color: "semantic.color.border.strong" } },
  { id: "border.accent", category: "border", label: "Accent", tokens: { width: "border.width.medium", style: "border.style.solid", color: "semantic.color.accent.border" } },
  { id: "border.dashed", category: "border", label: "Dashed", tokens: { width: "border.width.thin", style: "border.style.dashed", color: "semantic.color.border.strong" } },
  ...(
    [
      ["none", "space.0"],
      ["xs", "space.2"],
      ["sm", "semantic.space.inset.sm"],
      ["md", "semantic.space.inset.md"],
      ["lg", "semantic.space.inset.lg"],
    ] as const
  ).map(([id, path]): Choice => ({ id: `spacing.${id}`, category: "spacing", label: id.toUpperCase(), tokens: { space: path } })),
  ...SEMANTIC_SPACING.map(({ name, description }): Choice => ({
    id: `spacing-scale.${name}`, category: "spacing-scale", label: `spacing-${name}`, description,
    tokens: { space: `semantic.spacing.${name}` },
  })),
  ...(["dusk", "mist", "gilded"] as const).map(
    (g): Choice => ({ id: `gradient.${g}`, category: "gradient", label: g[0]!.toUpperCase() + g.slice(1), tokens: { gradient: `gradient.${g}` } }),
  ),
  { id: "overlay.scrim", category: "overlay", label: "Scrim", tokens: { color: "semantic.color.overlay.scrim" } },
  { id: "overlay.tint", category: "overlay", label: "Brand tint", tokens: { color: "semantic.color.overlay.tint" } },
  // Motion presets pick approved timing; the keyframes are selected by the preset id and are disabled under reduced motion.
  ...(
    [
      ["none", "None", "No entrance animation.", "fast"],
      ["fade", "Fade", "Opacity from transparent.", "base"],
      ["slide", "Slide", "Fade while rising by the motion distance.", "base"],
      ["scale", "Scale", "Fade while growing from 94%.", "fast"],
      ["flip", "Flip", "Fade while rotating in from a slight tilt.", "slow"],
      ["expand", "Expand", "Fade while unfolding from the top edge.", "base"],
    ] as const
  ).map(([id, label, description, duration]): Choice => ({
    id: `motion.${id}`,
    category: "motion",
    label,
    description,
    tokens: { duration: `semantic.motion.duration.${duration}`, easing: "semantic.motion.easing" },
  })),
];

export function createDefaultChoiceRegistry(): ChoiceRegistry {
  return new ChoiceRegistry(DEFAULT_CHOICES);
}
