import {
  DesignSystemRegistry,
  adaptComponentProperties,
  compileTheme,
  createStudioContext,
  effectiveProperties,
  type AdaptedComponentProperties,
  type DesignSystemProfile,
  type StudioContext,
} from "@uxms/configuration-compiler";
import type { IconLookup, PropertyValue, PropertyValues } from "@uxms/property-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { nativeFoundationFamilies, nativeFoundationFields, nativeFoundationOverrides } from "./native-foundations.js";

export type NativeDesignSystemId = "solid";
export type DesignSystemId = "studio" | NativeDesignSystemId;
export type RegisteredDesignSystemId = Exclude<DesignSystemId, "studio">;
export * from "./native-foundations.js";

const iconAliases: Record<string, string> = {
  "action.add": "plus",
  "action.arrow-forward": "arrow-right",
  "action.download": "download",
  "action.settings": "gear",
  "action.search": "magnifying-glass",
  "object.mail": "envelope",
  "object.user": "user",
  "status.check": "check",
  "status.warning": "warning",
  "status.error": "x",
};

const commonButtonProperties = {
  appearance: { target: "variant", targetKind: "attribute" as const },
  size: { target: "size", targetKind: "attribute" as const, values: { sm: "small", md: "medium", lg: "large" } },
  label: { target: "textContent", targetKind: "text" as const },
  iconStart: { target: "leading-icon", targetKind: "attribute" as const },
  iconEnd: { target: "trailing-icon", targetKind: "attribute" as const },
  iconWeight: { target: "icon-weight", targetKind: "attribute" as const },
  disabled: { target: "disabled", targetKind: "property" as const },
  loading: { target: "loading", targetKind: "property" as const },
};

const commonInputProperties = {
  size: { target: "size", targetKind: "attribute" as const, values: { sm: "small", md: "medium", lg: "large" } },
  label: { target: "label", targetKind: "property" as const },
  description: { target: "helperText", targetKind: "property" as const },
  message: { target: "message", targetKind: "property" as const },
  inputType: { target: "type", targetKind: "attribute" as const },
  iconStart: { target: "leadingIcon", targetKind: "property" as const },
  iconEnd: { target: "trailingIcon", targetKind: "property" as const },
  iconWeight: { target: "iconWeight", targetKind: "property" as const },
  disabled: { target: "disabled", targetKind: "property" as const },
  readOnly: { target: "readonly", targetKind: "property" as const },
  status: { target: "state", targetKind: "attribute" as const },
};

export const SOLID_PROFILE: DesignSystemProfile = {
  id: "solid",
  name: "Solid Design System",
  description: "Context-driven foundations, flexible controls and expressive bilingual typography.",
  profileVersion: 1,
  source: "solid-design-system",
  supportedThemes: ["source"],
  defaultTheme: "source",
  supportedModes: ["light", "dark", "high-contrast"],
  contexts: ["brand", "secondary", "tertiary", "system", "neutral", "success", "warning", "danger", "focus"],
  supportedTokenSlots: ["accent-palette", "neutral-palette", "control-shape", "surface-shape", "surface-elevation", "overlay-opacity"],
  supportedFoundations: nativeFoundationFamilies("solid"),
  tokenSources: [
    { id: "solid-foundations", label: "Solid foundation tokens", format: "style-dictionary", path: "solid-design-system/tokens" },
    { id: "solid-theme", label: "Solid semantic theme", format: "css-custom-properties", path: "solid-design-system/src/styles/theme.css" },
  ],
  components: [
    {
      component: "button",
      renderer: { kind: "custom-element", tagName: "solid-button", module: "solid-design-system/src/components/button/solid-button.js" },
      capabilities: ["appearance", "size", "density", "icons", "loading", "disabled", "contexts", "rtl"],
      properties: {
        ...commonButtonProperties,
        appearance: { ...commonButtonProperties.appearance, values: { solid: "primary", outline: "secondary", ghost: "ghost" } },
        tone: { target: "context", targetKind: "attribute", values: { "tone.accent": "brand", "tone.neutral": "neutral", "tone.success": "success", "tone.warning": "warning", "tone.danger": "danger" } },
      },
    },
    {
      component: "input",
      renderer: { kind: "custom-element", tagName: "solid-input", module: "solid-design-system/src/components/solid-input/solid-input.js" },
      capabilities: ["size", "density", "icons", "status", "disabled", "readonly", "rtl"],
      properties: commonInputProperties,
    },
    { component: "icon", renderer: { kind: "custom-element", tagName: "solid-icon" }, capabilities: ["libraries", "weights", "rtl"] },
    { component: "icon-button", renderer: { kind: "custom-element", tagName: "solid-icon-button" }, capabilities: ["size", "icons", "loading", "disabled"] },
    { component: "button-group", renderer: { kind: "custom-element", tagName: "solid-button-group" }, capabilities: ["composition"] },
    { component: "typography", renderer: { kind: "custom-element", tagName: "solid-typography" }, capabilities: ["latin", "arabic", "expressive", "informative"] },
  ],
};

export const DESIGN_SYSTEM_PROFILES = new DesignSystemRegistry([SOLID_PROFILE]);

export function getDesignSystemProfile(id: RegisteredDesignSystemId): DesignSystemProfile {
  return DESIGN_SYSTEM_PROFILES.require(id);
}

export function createDesignSystemContext(id: NativeDesignSystemId, icons?: IconLookup): StudioContext {
  // Only fields with a real source variable are exposed, each carrying the source's own design value.
  return { ...createStudioContext({ profile: getDesignSystemProfile(id), ...(icons ? { icons } : {}) }), foundations: nativeFoundationFields(id) };
}

function normalizeIcon(value: PropertyValue, dir: "ltr" | "rtl"): PropertyValue {
  if (typeof value !== "string") return value;
  if (value === "action.arrow-forward") return dir === "rtl" ? "arrow-left" : "arrow-right";
  return iconAliases[value] ?? value.replace(/^.*\./, "");
}

export function mapNativeComponentProps(
  systemId: NativeDesignSystemId,
  componentId: string,
  values: PropertyValues,
  dir: "ltr" | "rtl" = "ltr",
): AdaptedComponentProperties {
  const profile = getDesignSystemProfile(systemId);
  const binding = profile.components.find((candidate) => candidate.component === componentId);
  if (!binding || binding.renderer.kind === "composition") return { attributes: {}, properties: {} };
  const normalized = { ...values };
  for (const key of ["iconStart", "iconEnd"] as const) if (normalized[key] !== undefined) normalized[key] = normalizeIcon(normalized[key]!, dir);
  return adaptComponentProperties(binding, normalized);
}

export interface NativeShowcaseTarget {
  themeId: string;
  mode: "light" | "dark";
  density: "compact" | "comfortable" | "spacious";
  dir: "ltr" | "rtl";
  motion?: "system" | "reduce" | "no-preference";
  component?: "button" | "input";
  activeBreakpoint?: string;
}

export interface NativeShowcasePatch {
  settings: Record<string, string | boolean>;
  overrides: Record<string, string>;
  unsupported: string[];
}

const steps = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
const propertyValue = (effective: ReturnType<typeof effectiveProperties>, id: string) => effective[id]?.value;
const resolvedValue = (resolved: ReturnType<typeof compileTheme>, path: string) => resolvedCssValue(resolved, path);
const dimensionValue = (value: string | undefined) => value === "0" ? "0px" : value;

/** Maps authored Studio layers onto source-owned variables and showcase settings. */
export function compileNativeShowcasePatch(
  systemId: NativeDesignSystemId,
  target: NativeShowcaseTarget,
  configuration: StudioConfiguration | undefined,
  instance: PropertyValues = {},
): NativeShowcasePatch {
  const ctx = createDesignSystemContext(systemId);
  const resolved = compileTheme({ themeId: target.themeId, mode: target.mode, density: target.density }, configuration, ctx);
  const settings: Record<string, string | boolean> = {
    theme: target.mode,
    locale: target.dir === "rtl" ? "ar" : "en",
    density: target.density === "compact" ? "compact" : "comfortable",
    motion: target.motion ?? "system",
  };
  const overrides: Record<string, string> = {};
  const unsupported: string[] = [];
  const tokens = configuration?.tokens ?? {};

  if (tokens["accent-palette"] !== undefined) {
    for (const step of steps) {
      const value = resolvedValue(resolved, `brand.accent.${step}`);
      if (!value) continue;
      const nativeStep = step === "950" ? "1000" : step;
      overrides[`--brand-1-${nativeStep}`] = value;
    }
  }
  if (tokens["neutral-palette"] !== undefined) {
    if (systemId === "solid") {
      for (const step of steps) {
        const value = resolvedValue(resolved, `brand.neutral.${step}`);
        if (value) overrides[`--neutral-${step === "950" ? "1000" : step}`] = value;
      }
    }
  }
  for (const slot of ["control-shape", "surface-shape"] as const) {
    const choiceId = tokens[slot];
    const choice = typeof choiceId === "string" ? ctx.choices.get(choiceId) : undefined;
    if (choice?.tags?.includes("geometry")) unsupported.push(`${choice.label} geometry has no source-system equivalent; ${slot} uses its closest radius.`);
  }
  if (tokens["control-shape"] !== undefined) {
    const radius = dimensionValue(resolvedValue(resolved, "semantic.radius.control"));
    if (radius) overrides["--radius-md"] = radius;
  }
  if (tokens["surface-shape"] !== undefined) {
    const radius = dimensionValue(resolvedValue(resolved, "semantic.radius.surface"));
    if (radius) overrides[systemId === "solid" ? "--radius-lg" : "--design-system-card-radius"] = radius;
  }
  if (tokens["surface-elevation"] !== undefined) {
    const shadow = resolvedValue(resolved, "semantic.shadow.raised");
    if (shadow) overrides["--effect-shadow-md"] = shadow;
  }
  if (tokens["overlay-opacity"] !== undefined) {
    const opacity = resolvedValue(resolved, "semantic.opacity.overlay");
    if (opacity) overrides["--opacity-overlay"] = opacity;
  }
  // Foundation edits are literal source values, so they win over slot-derived ones.
  Object.assign(overrides, nativeFoundationOverrides(systemId, configuration?.foundations));
  if (tokens["brand-gradient"] !== undefined) unsupported.push("The source system has no registered gradient token binding for Studio brand-gradient.");

  if (target.component) {
    const component = ctx.components.require(target.component);
    const effective = effectiveProperties(component, target.themeId, configuration, instance, ctx, undefined, target.activeBreakpoint);
    const appearance = propertyValue(effective, "appearance");
    const size = propertyValue(effective, "size");
    const tone = propertyValue(effective, "tone");
    const start = propertyValue(effective, "iconStart");
    const end = propertyValue(effective, "iconEnd");
    const iconWeight = propertyValue(effective, "iconWeight");
    const label = propertyValue(effective, "label");
    if (typeof appearance === "string") settings.appearance = appearance === "solid" ? "filled" : appearance === "outline" ? "outlined" : appearance;
    if (typeof size === "string") settings.size = ({ sm: "small", md: "medium", lg: "large" } as Record<string, string>)[size] ?? size;
    if (typeof label === "string" && label) settings.label = label;
    if (typeof start === "string") {
      settings.leading = start !== "none";
      if (start !== "none") settings.leadingIcon = String(normalizeIcon(start, target.dir));
    }
    if (typeof end === "string") {
      settings.trailing = end !== "none";
      if (end !== "none") settings.trailingIcon = String(normalizeIcon(end, target.dir));
    }
    if (typeof iconWeight === "string") settings.iconWeight = iconWeight;
    if (target.component === "input") {
      const status = propertyValue(effective, "status");
      const description = propertyValue(effective, "description");
      const message = propertyValue(effective, "message");
      const inputType = propertyValue(effective, "inputType");
      if (typeof label === "string" && label) settings.fieldLabel = label;
      if (typeof description === "string") settings.helperText = description;
      if (typeof message === "string") settings.message = message;
      if (typeof inputType === "string") settings.type = inputType;
      if (propertyValue(effective, "disabled") === true) settings.fieldState = "disabled";
      else if (propertyValue(effective, "readOnly") === true) settings.fieldState = "readonly";
      else if (typeof status === "string") settings.fieldState = status;
    } else {
      if (propertyValue(effective, "loading") === true) settings.state = "loading";
      else if (propertyValue(effective, "disabled") === true) settings.state = "disabled";
    }
    if (typeof tone === "string") {
      const context = ({ "tone.accent": "brand", "tone.neutral": "neutral", "tone.success": "success", "tone.warning": "warning", "tone.danger": "danger" } as Record<string, string>)[tone] ?? "brand";
      const allowed = getDesignSystemProfile(systemId).contexts ?? [];
      if (allowed.includes(context)) settings.context = context;
      else if (tone !== "tone.accent") unsupported.push(`${tone} is unavailable in ${getDesignSystemProfile(systemId).name}; source brand context remains active.`);
    }
  }

  return { settings, overrides, unsupported };
}

export const PROFILE_COVERAGE = {
  solid: { foundationTokens: 206, nativeComponents: 6 },
} as const;
