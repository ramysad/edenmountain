import type { Choice, TokenGroup } from "@uxms/token-registry";
import {
  mergeRegistryExtensions,
  type RegistryExtensions,
} from "./registry.js";

export const GRADIENT_KEY = "color_gradients";
export const STUDIO_PALETTE_SEEDS = [
  {
    category: "Brand colors",
    name: "Primary brand",
    token: "brand.accent.500",
  },
  { category: "System colors", name: "Slate", token: "color.slate.500" },
  { category: "System colors", name: "Neutral", token: "brand.neutral.500" },
  { category: "System colors", name: "Success", token: "color.green.500" },
  { category: "System colors", name: "Warning", token: "color.amber.500" },
  { category: "System colors", name: "Danger", token: "color.red.500" },
  {
    category: "System colors",
    name: "Focus",
    token: "semantic.color.focus.ring",
  },
];
export const GRADIENT_DIRECTIONS = [
  "up",
  "up-right",
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
] as const;
export type GradientDirection = (typeof GRADIENT_DIRECTIONS)[number];
/** Component intents a gradient can be authored in; each maps to the palette seed whose shades it uses. */
export const GRADIENT_INTENTS = ["accent", "neutral", "success", "warning", "danger"] as const;
export type GradientIntent = (typeof GRADIENT_INTENTS)[number];
export const GRADIENT_INTENT_SEEDS: Record<GradientIntent, string> = {
  accent: "color_brand_primary_brand",
  neutral: "color_system_neutral",
  success: "color_system_success",
  warning: "color_system_warning",
  danger: "color_system_danger",
};
/** The shade suffix ("" for Main, ".shade-700") when `source` belongs to the intent's seed. */
export function gradientIntentShade(intent: GradientIntent, source: string): string | undefined {
  const seed = GRADIENT_INTENT_SEEDS[intent];
  if (source === seed) return "";
  return /^\.shade-\d+$/.test(source.slice(seed.length)) && source.startsWith(`${seed}.`) ? source.slice(seed.length) : undefined;
}
/** The same shade in another intent's family. */
export function gradientIntentSource(from: GradientIntent, to: GradientIntent, source: string): string {
  const shade = gradientIntentShade(from, source);
  return shade === undefined ? source : `${GRADIENT_INTENT_SEEDS[to]}${shade}`;
}
/** Token key of a gradient's variant in another intent (`gradient.studio.<key>`). */
export const gradientVariantKey = (id: string, intent: GradientIntent) => `${id}--${intent}`;
export interface GradientEndpoint {
  source: string;
  opacity: number;
  position: number;
}
export interface StudioGradient {
  id: string;
  name: string;
  kind: "linear" | "radial";
  direction: GradientDirection;
  /** Intent whose shades the endpoints use. Absent on custom (legacy) gradients, which pick any palette color. */
  intent?: GradientIntent;
  start: GradientEndpoint;
  end: GradientEndpoint;
}
export interface GradientSource {
  id: string;
  label: string;
  group: string;
  value: string;
  seed: string;
  token?: string;
  shade?: number;
  anchor?: number;
}
export interface GradientSnapshot {
  definitions: StudioGradient[];
  sources: GradientSource[];
}

export function readGradients(value: unknown): StudioGradient[] {
  if (value === undefined) return [];
  if (typeof value !== "string")
    throw new Error("Gradient definitions must be serialized JSON.");
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed))
    throw new Error("Gradient definitions must be a list.");
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const gradient of parsed) {
    if (!gradient || typeof gradient !== "object")
      throw new Error("Invalid gradient.");
    const g = gradient as Partial<StudioGradient>;
    if (
      typeof g.id !== "string" ||
      !/^[a-z][a-z0-9-]{1,63}$/.test(g.id) ||
      ids.has(g.id)
    )
      throw new Error("Gradient IDs must be unique and stable.");
    if (
      typeof g.name !== "string" ||
      !g.name.trim() ||
      g.name.length > 80 ||
      names.has(g.name.trim().toLowerCase())
    )
      throw new Error(
        "Gradient names must be unique and contain 1–80 characters.",
      );
    if (
      !["linear", "radial"].includes(String(g.kind)) ||
      !GRADIENT_DIRECTIONS.includes(g.direction!)
    )
      throw new Error("Invalid gradient type or direction.");
    for (const stop of [g.start, g.end]) {
      if (
        !stop ||
        typeof stop.source !== "string" ||
        !/^[a-z0-9_.-]+$/i.test(stop.source) ||
        !Number.isInteger(stop.opacity) ||
        stop.opacity < 0 ||
        stop.opacity > 100 ||
        !Number.isInteger(stop.position) ||
        stop.position < 0 ||
        stop.position > 100
      )
        throw new Error(
          "Gradient stops require a source and whole percentages from 0 to 100.",
        );
    }
    if (g.intent !== undefined) {
      if (!GRADIENT_INTENTS.includes(g.intent))
        throw new Error("Invalid gradient intent.");
      if ([g.start!, g.end!].some((stop) => gradientIntentShade(g.intent!, stop.source) === undefined))
        throw new Error(`${g.name}: colors must be shades of the gradient's intent.`);
    }
    if (g.start!.position >= g.end!.position)
      throw new Error("Start position must be lower than end position.");
    ids.add(g.id);
    names.add(g.name.trim().toLowerCase());
  }
  return parsed as StudioGradient[];
}

export function validateGradientSources(
  gradients: StudioGradient[],
  sources: GradientSource[],
  opacity: number[],
): void {
  for (const gradient of gradients)
    for (const endpoint of [gradient.start, gradient.end]) {
      if (!sources.some((source) => source.id === endpoint.source))
        throw new Error(`${gradient.name}: select an available color token.`);
      if (!opacity.includes(endpoint.opacity))
        throw new Error(`${gradient.name}: select an available opacity step.`);
    }
}

export function validateGradientArguments(args: Record<string, unknown>): void {
  const definitions = readGradients(args[GRADIENT_KEY]);
  if (!definitions.length) return;
  const collection =
    args.color_brand_collection === undefined
      ? { added: [], removed: [] }
      : JSON.parse(String(args.color_brand_collection));
  if (
    !collection ||
    !Array.isArray(collection.added) ||
    !Array.isArray(collection.removed)
  )
    throw new Error("Invalid gradient color collection.");
  const ids = STUDIO_PALETTE_SEEDS.map(
    (seed) =>
      `color_${seed.category === "Brand colors" ? "brand" : "system"}_${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  ).filter((id) => !collection.removed.includes(id));
  for (const added of collection.added) {
    if (
      !added ||
      typeof added.id !== "string" ||
      !/^#[\da-f]{6}$/i.test(added.value)
    )
      throw new Error("Invalid gradient source color.");
    ids.push(`brand-${added.id}`);
  }
  const sources = [
    ...ids.flatMap((id) => [
      id,
      ...[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950, 1000].map(
        (step) => `${id}.shade-${step}`,
      ),
    ]),
    "basic-black",
    "basic-white",
  ];
  const opacity: unknown =
    args.color_opacity_scale === undefined
      ? [100, 80, 60, 40, 20, 10]
      : JSON.parse(String(args.color_opacity_scale));
  if (
    !Array.isArray(opacity) ||
    !opacity.length ||
    opacity.some((step) => !Number.isInteger(step) || step < 0 || step > 100)
  )
    throw new Error("Invalid gradient opacity scale.");
  for (const gradient of definitions)
    for (const endpoint of [gradient.start, gradient.end]) {
      if (!sources.includes(endpoint.source))
        throw new Error(`${gradient.name}: referenced color is unavailable.`);
      if (!opacity.includes(endpoint.opacity))
        throw new Error(
          `${gradient.name}: referenced opacity step is unavailable.`,
        );
    }
}

export function gradientCss(
  gradient: StudioGradient,
  sources: GradientSource[],
  opacity = 100,
): string {
  // Radial gradients are drawn inward: the start color on the edges (100%), the end color in the center (0%).
  const radial = gradient.kind === "radial";
  const endpoints = radial ? [gradient.end, gradient.start] : [gradient.start, gradient.end];
  const stops = endpoints.map((endpoint) => {
    const source = sources.find((source) => source.id === endpoint.source);
    if (!source || !/^#[\da-f]{6}$/i.test(source.value))
      throw new Error(`${gradient.name}: unresolved color token.`);
    const alpha = (endpoint.opacity * opacity) / 10000;
    return `color-mix(in srgb, ${source.value} ${Number((alpha * 100).toFixed(4))}%, transparent) ${radial ? 100 - endpoint.position : endpoint.position}%`;
  });
  const angle = GRADIENT_DIRECTIONS.indexOf(gradient.direction) * 45;
  return radial
    ? `radial-gradient(ellipse farthest-corner at center, ${stops.join(", ")})`
    : `linear-gradient(${angle}deg, ${stops.join(", ")})`;
}

export const gradientChoiceId = (id: string) => `gradient.studio-${id}`;

export function gradientRegistration(
  snapshot: GradientSnapshot,
): RegistryExtensions {
  readGradients(JSON.stringify(snapshot.definitions));
  if (
    !Array.isArray(snapshot.sources) ||
    snapshot.sources.some(
      (source) =>
        !source ||
        typeof source.id !== "string" ||
        !/^#[\da-f]{6}$/i.test(source.value) ||
        !/^#[\da-f]{6}$/i.test(source.seed) ||
        (source.token !== undefined && !/^[a-z0-9_.-]+$/i.test(source.token)) ||
        (source.shade !== undefined &&
          (![50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950, 1000].includes(
            source.shade,
          ) ||
            source.anchor !== 500)),
    )
  )
    throw new Error("Invalid gradient source metadata.");
  const colors: TokenGroup = {};
  const gradients: TokenGroup = {};
  const choices: Choice[] = [];
  const register = (gradient: StudioGradient, key: string, sourceOf: (endpoint: GradientEndpoint) => string, optional: boolean) => {
    const resolved = [gradient.start, gradient.end].map((endpoint) =>
      snapshot.sources.find((source) => source.id === sourceOf(endpoint)),
    );
    if (resolved.some((source) => !source)) {
      if (optional) return;
      throw new Error(`${gradient.name}: unresolved source.`);
    }
    const stops = [gradient.start, gradient.end].map((endpoint, index) => {
      const source = resolved[index]!;
      const colorKey = `${key}-${index}`;
      colors[colorKey] = {
        $type: "color",
        $value: source.token ? `{${source.token}}` : source.seed,
        ...(source.shade !== undefined
          ? {
              $extensions: {
                "studio.gradientSource": {
                  shade: source.shade,
                  anchor: source.anchor ?? 500,
                },
              },
            }
          : {}),
      };
      return {
        color: `{color.studio-gradient.${colorKey}}`,
        position: endpoint.position / 100,
        alpha: endpoint.opacity / 100,
      };
    });
    gradients[key] = {
      $type: "gradient",
      $value: stops,
      $extensions: {
        "studio.gradient": {
          kind: gradient.kind,
          direction: gradient.direction,
        },
      },
    };
  };
  for (const gradient of snapshot.definitions) {
    register(gradient, gradient.id, (endpoint) => endpoint.source, false);
    // Variants re-point the same shades at every other intent; components select one by their gradient intent.
    if (gradient.intent)
      for (const intent of GRADIENT_INTENTS)
        register(gradient, gradientVariantKey(gradient.id, intent), (endpoint) => gradientIntentSource(gradient.intent!, intent, endpoint.source), true);
    choices.push({
      id: gradientChoiceId(gradient.id),
      label: gradient.name.trim(),
      category: "gradient",
      tokens: { gradient: `gradient.studio.${gradient.id}` },
      tags: ["registered", "studio-gradient"],
    });
  }
  return {
    tokens: {
      color: { "studio-gradient": colors },
      gradient: { studio: gradients },
    },
    choices,
  };
}

export function gradientSnapshot(
  definitions: StudioGradient[],
  sources: GradientSource[],
): GradientSnapshot {
  const used = new Set(
    definitions.flatMap((g) => [g.start, g.end].flatMap((endpoint) => [
      endpoint.source,
      ...(g.intent ? GRADIENT_INTENTS.map((intent) => gradientIntentSource(g.intent!, intent, endpoint.source)) : []),
    ])),
  );
  return {
    definitions,
    sources: sources.filter((source) => used.has(source.id)),
  };
}

export function gradientSnapshotSignature(
  snapshot: GradientSnapshot | undefined,
): string {
  if (!snapshot) return "";
  return JSON.stringify({
    definitions: snapshot.definitions.map(g => [g.id, g.name, g.kind, g.direction, g.intent,
      ...[g.start, g.end].map(e => [e.source, e.opacity, e.position])]),
    sources: [...snapshot.sources].sort((a, b) => a.id.localeCompare(b.id)).map(source => [
      source.id, source.label, source.group, source.token, source.shade, source.anchor, source.token ? undefined : source.seed,
    ]),
  });
}

export function replaceGradientRegistration(
  current: RegistryExtensions | undefined,
  snapshot: GradientSnapshot,
): RegistryExtensions {
  const clean: RegistryExtensions = structuredClone(current ?? {});
  delete clean.gradientSnapshot;
  clean.choices = clean.choices?.filter(
    (choice) => !choice.tags?.includes("studio-gradient"),
  );
  const colors = clean.tokens?.color;
  const gradients = clean.tokens?.gradient;
  if (colors && typeof colors === "object" && !("$value" in colors))
    delete colors["studio-gradient"];
  if (gradients && typeof gradients === "object" && !("$value" in gradients))
    delete gradients.studio;
  return {
    ...mergeRegistryExtensions(clean, gradientRegistration(snapshot)),
    gradientSnapshot: snapshot,
  };
}

export function gradientUsages(
  configuration: unknown,
  ids: string[],
): string[] {
  const needles = ids.flatMap((id) => [
    gradientChoiceId(id),
    `gradient.studio.${id}`,
    `{gradient.studio.${id}}`,
    ...[0, 1].flatMap(index => [`color.studio-gradient.${id}-${index}`, `{color.studio-gradient.${id}-${index}}`]),
  ]);
  const usages: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (typeof value === "string" && needles.includes(value)) usages.push(path);
    else if (Array.isArray(value))
      value.forEach((item, index) => visit(item, `${path}.${index}`));
    else if (value && typeof value === "object")
      for (const [key, child] of Object.entries(value)) {
        if (path === "registry" && key === "gradientSnapshot") continue;
        if (path === "registry" && key === "choices") {
          visit(
            (child as Choice[]).filter(
              (choice) => !choice.tags?.includes("studio-gradient"),
            ),
            `${path}.${key}`,
          );
        } else if (path === "registry.tokens.gradient" && key === "studio")
          continue;
        else visit(child, path ? `${path}.${key}` : key);
      }
  };
  visit(configuration, "");
  return usages;
}
