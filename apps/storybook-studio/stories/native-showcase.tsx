import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Meta } from "@storybook/react";
import type { PropertyValue, PropertyValues } from "@uxms/property-registry";
import { BREAKPOINTS } from "@uxms/token-registry";
import { compileNativeShowcasePatch, createDesignSystemContext, getDesignSystemProfile, nativeFoundationFields, type NativeDesignSystemId } from "@uxms/design-system-profiles";
import type { StudioContext } from "@uxms/configuration-compiler";
import { argTypesFromSchema, foundationArgTypes } from "@uxms/storybook-addon-studio";
import type { FoundationFamily } from "@uxms/token-registry";
import { useStudioConfiguration } from "@uxms/storybook-addon-studio/preview";
import { globalsWithAppearance, storyGlobals, studio } from "./support.js";
import { foundationPalette, foundationValues } from "../../../src/showcase/foundations.js";
import { paletteControlArgs, paletteControlTypes, type PaletteControlArgs } from "../../../src/showcase/palette-controls.js";

// The source-owned Lit bridge stays outside the React package; React only hosts the element.
import "../../../src/components/system-showcase/system-showcase.js";

export type ShowcaseSection = "Overview" | "Foundations" | "Components" | "Patterns" | "Review";

export interface NativeShowcaseView {
  section: ShowcaseSection;
  category?: "Colors" | "Typography" | "Spacing" | "Radius" | "Borders" | "Shadows" | "Overlays" | "Source tokens";
  component?: string;
  variant?: string;
}

export interface NativeShowcaseArgs extends Partial<PaletteControlArgs> {
  example?: string;
  value?: string;
  placeholder?: string;
  iconName?: string;
  iconSize?: "sm" | "md" | "lg";
  typographyVariant?: string;
  typographyAs?: string;
  orientation?: "horizontal" | "vertical";
  rounded?: boolean;
  groupLabel?: string;
  previewState?: "none" | "default" | "disabled" | "loading" | "readonly" | "error" | "warning" | "success";
  studioAppearance?: "default" | "light" | "dark";
  studioDevice?: "responsive" | "mobile" | "tablet" | "desktop";
  label?: string;
  appearance?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  context?: "brand" | "secondary" | "tertiary" | "system" | "neutral" | "success" | "warning" | "danger" | "focus";
  iconStart?: string;
  iconEnd?: string;
  iconWeight?: "light" | "regular" | "bold" | "fill";
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  status?: "default" | "error" | "warning" | "success";
  description?: string;
  message?: string;
  inputType?: "text" | "email" | "url" | "tel" | "search" | "password";
}

export function nativeStateSettings(component: string, state: NativeShowcaseArgs["previewState"]): Record<string, string> {
  if (!state || state === "none") return {};
  if (["Button", "Icon button", "Button group"].includes(component) && ["default", "disabled", "loading"].includes(state)) return { state };
  if (component === "Input" && ["default", "disabled", "readonly", "error", "warning", "success"].includes(state)) return { fieldState: state };
  return {};
}

export function nativeInstanceSettings(component: string, args: NativeShowcaseArgs): Record<string, unknown> {
  const settings: Record<string, unknown> = {};
  if (["Button", "Icon button", "Button group", "Input"].includes(component)) {
    if (args.disabled === true) settings.nativeDisabled = true;
    if (args.loading === true && component !== "Input") settings.nativeLoading = true;
    if (component === "Input") {
      if (args.readOnly === true) settings.nativeReadOnly = true;
      if (args.status !== undefined) settings.nativeStatus = args.status;
    }
    if (Object.keys(nativeStateSettings(component, args.previewState)).length > 0) {
      settings.nativeDisabled = args.previewState === "disabled";
      if (component === "Input") {
        settings.nativeReadOnly = args.previewState === "readonly";
        settings.nativeStatus = ["error", "warning", "success"].includes(args.previewState!) ? args.previewState : "default";
      } else settings.nativeLoading = args.previewState === "loading";
    }
  }
  const properties = component === "Input" ? ["value", "placeholder"]
    : component === "Icon" ? ["iconName", "iconSize", "iconWeight"]
    : component === "Typography" ? ["label", "typographyVariant", "typographyAs"]
    : component === "Icon button" ? ["rounded"]
    : component === "Button group" ? ["orientation", "groupLabel"] : [];
  for (const property of properties) {
    const value = args[property as keyof NativeShowcaseArgs];
    if (value !== undefined) settings[property] = value;
  }
  return { ...settings, ...nativeStateSettings(component, args.previewState) };
}

export function nativeShowcaseGlobals(args: unknown): Pick<NativeShowcaseArgs, "studioAppearance" | "studioDevice"> {
  const values = args && typeof args === "object" ? args as Record<string, unknown> : {};
  return {
    studioAppearance: values.studioAppearance === "default" || values.studioAppearance === "light" || values.studioAppearance === "dark"
      ? values.studioAppearance
      : undefined,
    studioDevice: values.studioDevice === "responsive" || values.studioDevice === "mobile" || values.studioDevice === "tablet" || values.studioDevice === "desktop"
      ? values.studioDevice
      : undefined,
  };
}

interface ShowcaseElement extends HTMLElement {
  systemId: string;
  previewPath: string;
  storySettings: Record<string, unknown>;
  initialView: NativeShowcaseView;
  tokenOverrides: Record<string, string>;
  paletteArgs: Partial<PaletteControlArgs>;
}

/** A switch is an override only when it differs from the design value (the registry default). */
function switchValue(componentId: string, property: string, value: boolean | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const design = studio.components.require(componentId).properties.find((p) => p.property === property)?.default === true;
  return value === design ? undefined : value;
}

function activeBreakpoint(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return BREAKPOINTS.filter(({ minWidth }) => window.innerWidth >= minWidth).at(-1)?.id;
}

function subscribeToBreakpoints(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  if (typeof window.matchMedia !== "function") {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
  }
  const queries = BREAKPOINTS.map(({ minWidth, unit }) => window.matchMedia(`(min-width: ${minWidth}${unit})`));
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => queries.forEach((query) => query.removeEventListener("change", onChange));
}

function canonicalInstance(args: NativeShowcaseArgs, componentId: string): PropertyValues {
  const values: Record<string, PropertyValue | undefined> = {
    label: args.label || undefined,
    appearance: args.appearance,
    size: args.size,
    iconStart: args.iconStart,
    iconEnd: args.iconEnd,
    iconWeight: args.iconWeight,
    disabled: switchValue(componentId, "disabled", args.disabled),
    readOnly: switchValue(componentId, "readOnly", args.readOnly),
    loading: switchValue(componentId, "loading", args.loading),
    status: args.status,
    description: args.description || undefined,
    message: args.message || undefined,
    inputType: args.inputType,
  };
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== "inherit" && value !== "")) as PropertyValues;
}

export function NativeShowcase({
  systemId,
  view,
  args = {},
  globals,
}: {
  systemId: NativeDesignSystemId;
  view: NativeShowcaseView;
  args?: NativeShowcaseArgs;
  globals: Record<string, unknown>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const configuration = useStudioConfiguration(systemId);
  const studioGlobals = storyGlobals(globalsWithAppearance(globals, args.studioAppearance));
  const viewportBreakpoint = useSyncExternalStore(subscribeToBreakpoints, activeBreakpoint, () => undefined);
  const [previewWidth, setPreviewWidth] = useState<number>();
  useEffect(() => {
    const element = host.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setPreviewWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const breakpoint = previewWidth === undefined
    ? viewportBreakpoint
    : BREAKPOINTS.filter(({ minWidth }) => previewWidth >= minWidth).at(-1)?.id;
  const component = ["Button", "Icon button", "Button group"].includes(view.component ?? "") ? "button" : view.component === "Input" ? "input" : undefined;
  const instance = useMemo(() => canonicalInstance(args, component ?? "button"), [args, component]);
  const patch = useMemo(
    () => compileNativeShowcasePatch(systemId, {
      themeId: studioGlobals.theme,
      mode: studioGlobals.mode,
      density: studioGlobals.density,
      dir: studioGlobals.dir,
      motion: studioGlobals.motion,
      activeBreakpoint: breakpoint,
      ...(component ? { component } : {}),
    }, configuration, instance),
    [breakpoint, component, configuration, instance, studioGlobals.density, studioGlobals.dir, studioGlobals.mode, studioGlobals.motion, studioGlobals.theme, systemId],
  );

  useEffect(() => {
    if (!host.current) return;
    let element = host.current.querySelector("system-showcase") as ShowcaseElement | null;
    if (!element) {
      element = document.createElement("system-showcase") as ShowcaseElement;
      element.dataset.testid = `${systemId}-native-showcase`;
      host.current.replaceChildren(element);
    }
    const settings = {
      ...patch.settings,
        locale: studioGlobals.dir === "rtl" ? "ar" : "en",
        fontExpressive: studioGlobals.fontExpressive === "auto" ? "" : studioGlobals.fontExpressive,
        fontInformative: studioGlobals.fontInformative === "auto" ? "" : studioGlobals.fontInformative,
        fontArabicExpressive: studioGlobals.fontExpressive === "auto" ? "" : studioGlobals.fontExpressive,
        fontArabicInformative: studioGlobals.fontInformative === "auto" ? "" : studioGlobals.fontInformative,
        baseSize: String(studioGlobals.baselineFont),
        ratio: String(studioGlobals.typeScale),
        fontWeights: studioGlobals.fontWeights,
      ...(view.component ? { component: view.component } : {}),
      ...(args.context ? { context: args.context } : {}),
      ...nativeInstanceSettings(view.component ?? "", args),
    };
    element.systemId = systemId;
    element.previewPath = "native-preview.html";
    element.storySettings = settings;
    element.initialView = view;
    element.tokenOverrides = patch.overrides;
    element.paletteArgs = Object.fromEntries(Object.entries(args).filter(([key]) => key.startsWith("color_")));
  }, [args, patch.overrides, patch.settings, studioGlobals.baselineFont, studioGlobals.dir, studioGlobals.fontExpressive, studioGlobals.fontInformative, studioGlobals.typeScale, systemId, view]);

  return (
    <div className="native-showcase" data-system={systemId}>
      <div ref={host} />
      {patch.unsupported.length > 0 && (
        <p className="native-showcase__issues" role="status">
          {patch.unsupported.join(" ")}
        </p>
      )}
    </div>
  );
}

export function nativeColorControls(systemId: NativeDesignSystemId) {
  const colors = foundationPalette(systemId, foundationValues(systemId));
  const args = paletteControlArgs(colors);
  const argTypes = paletteControlTypes(colors);
  return {
    args,
    argTypes,
    controls: { disable: false, include: ["studioDevice", "Viewport", ...Object.keys(args), ...Object.values(argTypes).map(type => type.name)] },
  };
}

type NativeArgType = Record<string, unknown>;
type NativeArgTypes = NonNullable<Meta<NativeShowcaseArgs>["argTypes"]>;
const nativeContexts: Partial<Record<NativeDesignSystemId, StudioContext>> = {};
const nativeContext = (systemId: NativeDesignSystemId) => (nativeContexts[systemId] ??= createDesignSystemContext(systemId));

/**
 * One native argType from the same generator as every Studio Playground (`argTypesFromSchema`), so an unedited field
 * shows the effective design value as its selected option (`studioDefaultValue`), booleans are switches, and a choice
 * of four or fewer is one row of segments. `options` keeps the values the native source supports; nothing is "inherit".
 */
function nativeArgType(systemId: NativeDesignSystemId, componentId: string, property: string, name: string, category: string, options?: readonly string[]): NativeArgType {
  const generated = argTypesFromSchema(componentId, nativeContext(systemId))[property] as unknown as Record<string, unknown> | undefined;
  if (!generated) throw new Error(`${componentId} has no "${property}" property`);
  const keep = options ? new Set(options) : undefined;
  const restrict = (value: unknown): unknown => {
    if (!keep || !value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => keep.has(key)));
  };
  const out: Record<string, unknown> = { ...generated, name, studioAuthoredPresentation: true, table: { category } };
  if (keep) {
    out["options"] = (generated["options"] as string[] | undefined)?.filter((option) => keep.has(option)) ?? [...keep];
    for (const key of Object.keys(generated)) if (/^studio(Option|Swatches)/.test(key)) out[key] = restrict(generated[key]);
    const control = generated["control"] as Record<string, unknown> | undefined;
    if (control && typeof control === "object") out["control"] = { ...control, labels: restrict(control["labels"]) };
  }
  return out as unknown as NativeArgType;
}

const text = (name: string, category: string): NativeArgType => ({ name, control: "text", table: { category } });
const SIZES = ["sm", "md", "lg"] as const;
const ICON_WEIGHTS = ["light", "regular", "bold", "fill"] as const;

const choice = (name: string, category: string, options: readonly string[], defaultValue?: string): NativeArgType => ({
  name, options: [...options], control: { type: "select" }, studioAuthoredPresentation: true,
  studioFloatingDropdown: options.length > 4, studioSearchableDropdown: options.length > 6,
  ...(defaultValue === undefined ? {} : { studioDefaultValue: defaultValue }), table: { category },
});

export const nativeStateArgType = (component: string): NativeArgType => {
  const states = component === "Input" ? ["none", "default", "error", "warning", "success", "disabled", "readonly"] : ["none", "default", "disabled", "loading"];
  return { ...choice("State", "State", states, "none"), control: { type: "select", labels: { none: "No state", default: "Default", disabled: "Disabled", loading: "Loading", readonly: "Read only", error: "Error", warning: "Warning", success: "Success" } } };
};

export const nativeButtonArgTypes = (systemId: NativeDesignSystemId): NativeArgTypes => {
  const field = (property: string, name: string, category: string, options?: readonly string[]) => nativeArgType(systemId, "button", property, name, category, options);
  const contexts = getDesignSystemProfile(systemId).contexts ?? [];
  const labels = Object.fromEntries(contexts.map((context) => [context, context.charAt(0).toUpperCase() + context.slice(1)]));
  return {
    label: text("Label", "Content"),
    appearance: field("appearance", "Button style", "Component style", ["solid", "outline", "ghost"]),
    size: field("size", "Size", "Layout", SIZES),
    // The source brand context is the design value; native contexts are source choices, not Studio tones.
    context: { name: "Context", options: [...contexts], control: { type: "select", labels }, studioFloatingDropdown: true, studioDefaultValue: "brand", table: { category: "Color" } },
    iconStart: field("iconStart", "Leading icon", "Icons", ["none", "action.add", "object.mail", "action.settings"]),
    iconEnd: field("iconEnd", "Trailing icon", "Icons", ["none", "action.arrow-forward", "status.check"]),
    iconWeight: field("iconWeight", "Icon weight", "Icons", ICON_WEIGHTS),
    previewState: nativeStateArgType("Button"),
  };
};

export const nativeInputArgTypes = (systemId: NativeDesignSystemId): NativeArgTypes => {
  const field = (property: string, name: string, category: string, options?: readonly string[]) => nativeArgType(systemId, "input", property, name, category, options);
  return {
    label: text("Label", "Content"),
    description: text("Helper text", "Content"),
    message: text("Status message", "Content"),
    value: text("Value", "Content"),
    placeholder: text("Placeholder", "Content"),
    inputType: field("inputType", "Input type", "Behavior", ["text", "email", "url", "tel", "search", "password"]),
    size: field("size", "Size", "Layout", SIZES),
    previewState: nativeStateArgType("Input"),
    iconStart: field("iconStart", "Leading icon", "Icons", ["none", "object.mail", "object.user", "action.search"]),
    iconWeight: field("iconWeight", "Icon weight", "Icons", ICON_WEIGHTS),
  };
};

export function nativeComponentArgTypes(systemId: NativeDesignSystemId, component: string): NativeArgTypes {
  if (component === "Icon button" || component === "Button group") {
    const fields = { ...nativeButtonArgTypes(systemId) };
    if (component === "Icon button") {
      delete fields.iconEnd;
      return { ...fields, label: text("Accessible label", "Content"), rounded: { name: "Rounded", control: "boolean", studioDefaultValue: false, table: { category: "Component style" } } };
    }
    return { ...fields, groupLabel: text("Group label", "Content"), ...(systemId === "solid" ? { orientation: choice("Orientation", "Layout", ["horizontal", "vertical"], "horizontal") } : {}) };
  }
  if (component === "Icon") return {
    iconName: text("Icon name", "Content"),
    iconSize: choice("Size", "Layout", ["sm", "md", "lg"], "lg"),
    ...(systemId === "solid" ? { iconWeight: choice("Weight", "Component style", ICON_WEIGHTS, "regular") } : {}),
  };
  if (component === "Typography") return {
    label: text("Text", "Content"),
    typographyVariant: choice("Text style", "Component style", ["h1", "h2", "h3", "h4", "h5", "h6", "body", "caption", "label", "small", "tiny", "p", "code", "display-sm", "display-md", "display-lg", "display-xl", "display-2xl"], "h2"),
    example: { ...choice("Example", "Preview", ["", "hierarchy"], ""), control: { type: "select", labels: { "": "Playground", hierarchy: "Hierarchy" } } },
  };
  return {};
}

/** Text starts empty (the source shows its own copy); switches start at the design value so reset restores them. Only the component's own args exist, so no stray control appears. */
export const nativeDefaultArgs = (component: "button" | "input"): NativeShowcaseArgs =>
  component === "button"
    ? { label: "", disabled: false, loading: false, previewState: "none" }
    : { label: "", description: "", message: "", disabled: false, readOnly: false, previewState: "none" };

/**
 * Studio foundation controls for a native system's page. Only fields with a real source variable exist
 * (`nativeFoundationFields`); the store owns each value (`studioToken`), so edits are live in the native preview,
 * saved per design system and never reach another system. A page with no mapped field has its Controls disabled.
 */
export function nativeFoundationControls(systemId: NativeDesignSystemId, families: readonly FoundationFamily[]) {
  const foundations = nativeFoundationFields(systemId);
  const argTypes = Object.assign({}, ...families.map((family) => foundationArgTypes(family, { foundations })));
  return { argTypes, parameters: { controls: { disable: Object.keys(argTypes).length === 0 } } };
}
