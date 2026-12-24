import { createContext, useContext, useEffect, useId, useInsertionEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { type ContrastPreference, compileScopedCss, compileTheme, createDefaultStudioContext, effectiveProperties, compileInstanceStyle, extendStudioContext, themeFontFaceCss, type StudioContext } from "@uxms/configuration-compiler";
import { governComponentStyle } from "@uxms/composition-engine";
import type { ColorMode, Density } from "@uxms/token-registry";
import type { PropertyValues } from "@uxms/property-registry";
import type { EffectiveProperties } from "@uxms/recipe-engine";
import { BREAKPOINTS, DENSITY_SHIFT_PATH, foundationValueAt } from "@uxms/token-registry";
import { validateInstance, type StudioConfiguration, type ValidationIssue } from "@uxms/validation-engine";
import { StudioInspectionContext } from "./inspection.js";
import { scaleSizePx } from "@uxms/typography-engine";

export type Direction = "ltr" | "rtl";
export type MotionPreference = "system" | "reduce" | "no-preference";

export interface StudioTypographySettings {
  fontExpressive: string;
  fontInformative: string;
  typeScale: number;
  baselineFont: number;
  weights?: Record<string, number>;
}

export const DEFAULT_STUDIO_TYPOGRAPHY: StudioTypographySettings = {
  fontExpressive: "auto",
  fontInformative: "auto",
  typeScale: 1.25,
  baselineFont: 16,
};

const FONT_STACKS: Record<string, string> = {
  "Playfair Display": '"Playfair Display", Georgia, serif',
  Amiri: '"Amiri", serif',
  Tajawal: '"Tajawal", Tahoma, sans-serif',
  "system-ui": "system-ui, sans-serif",
  Verdana: "Verdana, sans-serif",
  Cairo: '"Cairo", sans-serif',
  Lato: '"Lato", Arial, sans-serif',
  "Noto Sans Arabic": '"Noto Sans Arabic", Tahoma, sans-serif',
};

function quoteFontFamily(family: string): string {
  return /^(serif|sans-serif|monospace|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|cursive|fantasy)$/i.test(family) || /^(?:["']).*(?:["'])$/.test(family)
    ? family
    : `"${family.replaceAll('"', '\\"')}"`;
}

function fontStackForSelection(selection: string, context: StudioContext): string | undefined {
  if (FONT_STACKS[selection]) return FONT_STACKS[selection];
  const font = context.fonts.list().find((candidate) => candidate.family === selection || candidate.label === selection || candidate.id === selection);
  if (!font || font.source.kind === "metadata-only") return undefined;
  return [font.family, ...font.fallback].map(quoteFontFamily).join(", ");
}

export function typographyStyle(settings: StudioTypographySettings, theme: string, context: StudioContext): Record<string, string> {
  const baseline = settings.baselineFont;
  const ratio = settings.typeScale;
  const values: Record<string, string> = {
    "--font-size-base": `${baseline}px`,
    "--font-ratio-active": String(ratio),
    "--uxms-typography-baseline": `${baseline}px`,
    "--uxms-typography-ratio": String(ratio),
  };
  const sizes: Array<[string, number]> = [
    ["tiny", -2], ["small", -1], ["p", 0], ["h6", 1], ["h5", 2], ["h4", 3], ["h3", 4], ["h2", 5], ["h1", 6],
    ["display-sm", 7], ["display-md", 8], ["display-lg", 9], ["display-xl", 10], ["display-2xl", 11],
  ];
  for (const [name, exponent] of sizes) values[`--font-size-${name}`] = `${scaleSizePx(baseline, ratio, exponent)}px`;
  values["--font-size-body-strong"] = "var(--font-size-p)";
  values["--font-size-small-strong"] = "var(--font-size-small)";
  values["--font-size-tiny-strong"] = "var(--font-size-tiny)";
  const semanticSizes: Array<[string, number]> = [["xs", -2], ["sm", -1], ["md", 0], ["lg", 1], ["xl", 2], ["2xl", 3], ["3xl", 4], ["4xl", 5]];
  for (const [name, exponent] of semanticSizes) values[`--uxms-semantic-font-size-${name}`] = `${scaleSizePx(baseline, ratio, exponent)}px`;
  for (let step = 1; step <= 6; step++) {
    const size = `${scaleSizePx(baseline, ratio, step)}px`;
    values[`--uxms-type-step-${step}`] = size;
    values[`--design-system-type-step-${step}`] = size;
  }
  for (const [style, weight] of Object.entries(settings.weights ?? {})) {
    if (/^[a-z0-9-]{1,32}$/.test(style) && Number.isInteger(weight) && weight >= 100 && weight <= 1000) {
      values[`--uxms-typography-weight-${style}`] = String(weight);
    }
  }
  const expressiveStack = settings.fontExpressive === "auto" ? undefined : fontStackForSelection(settings.fontExpressive, context);
  const informativeStack = settings.fontInformative === "auto" ? undefined : fontStackForSelection(settings.fontInformative, context);
  if (expressiveStack) {
    values["--font-family-expressive"] = expressiveStack;
    values["--uxms-typography-font-expressive"] = expressiveStack;
    values["--uxms-semantic-font-family-display"] = expressiveStack;
    values["--uxms-semantic-font-family-heading"] = expressiveStack;
  }
  if (informativeStack) {
    values["--font-family-informative"] = informativeStack;
    values["--uxms-typography-font-informative"] = informativeStack;
    values["--uxms-semantic-font-family-body"] = informativeStack;
    values["--uxms-semantic-font-family-label"] = informativeStack;
  }
  return values;
}

export interface StudioRuntime {
  themeId: string;
  mode: ColorMode;
  density: Density;
  dir: Direction;
  motion: MotionPreference;
  contrast: ContrastPreference;
  typography: StudioTypographySettings;
  variableModes: Readonly<Record<string, string>> | undefined;
  configuration: StudioConfiguration | undefined;
  context: StudioContext;
  onIssues: ((component: string, issues: ValidationIssue[]) => void) | undefined;
  /** Whether this runtime injects its compiled token CSS (popup dark scopes inject theirs the same way). */
  injectCss?: boolean;
}

let defaultContext: StudioContext | undefined;
function getDefaultContext(): StudioContext {
  return (defaultContext ??= createDefaultStudioContext());
}

const RuntimeContext = createContext<StudioRuntime | undefined>(undefined);

/** Components also work without a provider when the exported token CSS is loaded on the page. */
export function useStudioRuntime(): StudioRuntime {
  return (
    useContext(RuntimeContext) ?? {
      themeId: "corporate",
      mode: "light",
      density: "comfortable",
      dir: "ltr",
      motion: "system",
      contrast: "system",
      typography: DEFAULT_STUDIO_TYPOGRAPHY,
      variableModes: undefined,
      configuration: undefined,
      context: getDefaultContext(),
      onIssues: undefined,
    }
  );
}

export interface StudioProviderProps {
  theme?: string;
  variableModes?: Readonly<Record<string, string>>;
  mode?: ColorMode;
  density?: Density;
  dir?: Direction;
  lang?: string;
  motion?: MotionPreference;
  /** "system" follows prefers-contrast; "more" applies the high-contrast token layer. */
  contrast?: ContrastPreference;
  typography?: StudioTypographySettings;
  configuration?: StudioConfiguration;
  context?: StudioContext;
  /** Receives rule and value violations found while rendering (defaults to console.warn once per message). */
  onIssues?: (component: string, issues: ValidationIssue[]) => void;
  /** Set false when the exported CSS is already loaded and should not be injected again. */
  injectCss?: boolean;
  /** Where bundled webfont files are served (default "./fonts/", relative to the page). */
  fontBaseUrl?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * Scopes a theme/mode/density/configuration to a subtree. Compiled token CSS is injected into a
 * <style> element keyed to the scope, so several providers can coexist on one page.
 */
export function StudioProvider({
  theme = "corporate",
  variableModes,
  mode = "light",
  density = "comfortable",
  dir = "ltr",
  lang,
  motion = "system",
  contrast = "system",
  typography,
  configuration,
  context,
  onIssues,
  injectCss = true,
  fontBaseUrl,
  className,
  children,
}: StudioProviderProps) {
  const parentTypography = useContext(RuntimeContext)?.typography;
  // Only an explicit setting (this provider's or a parent's) writes typography variables; otherwise the compiled
  // `typography.scale` tokens stay in charge instead of being masked by the defaults.
  const explicitTypography = typography ?? parentTypography;
  const resolvedTypography = explicitTypography ?? DEFAULT_STUDIO_TYPOGRAPHY;
  const configuredDensity = foundationValueAt(configuration?.foundations, DENSITY_SHIFT_PATH);
  const densityShift = configuredDensity === -1 || configuredDensity === 0 || configuredDensity === 1
    ? configuredDensity
    : density === "compact" ? -1 : density === "spacious" ? 1 : 0;
  const ctx = useMemo(() => extendStudioContext(context ?? getDefaultContext(), configuration?.registry), [context, configuration?.registry]);
  const scope = `uxms${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const css = useMemo(
    () => (injectCss ? compileScopedCss({ themeId: theme, mode, density, ...(variableModes ? { variableModes } : {}) }, configuration, ctx, `[data-uxms-scope="${scope}"]`, motion, contrast) : ""),
    [injectCss, theme, mode, density, variableModes, configuration, ctx, scope, motion, contrast],
  );
  useInsertionEffect(() => {
    if (!css) return;
    const style = document.createElement("style");
    style.dataset["uxmsScope"] = scope;
    style.textContent = css;
    document.head.appendChild(style);
    return () => style.remove();
  }, [css, scope]);
  const fontCss = useMemo(() => (injectCss ? themeFontFaceCss([theme], ctx, fontBaseUrl, configuration?.typography) : ""), [injectCss, theme, ctx, fontBaseUrl, configuration?.typography]);
  useInsertionEffect(() => acquireFontFaces(fontCss), [fontCss]);
  const runtime = useMemo<StudioRuntime>(
    () => ({ themeId: theme, mode, density, dir, motion, contrast, typography: resolvedTypography, variableModes, configuration, context: ctx, onIssues: onIssues ?? warnOnce, injectCss }),
    [theme, mode, density, dir, motion, contrast, resolvedTypography, variableModes, configuration, ctx, onIssues, injectCss],
  );
  return (
    <RuntimeContext.Provider value={runtime}>
      <div
        className={["uxms-root", className].filter(Boolean).join(" ")}
        data-uxms-scope={scope}
        data-uxms-theme={theme}
        data-uxms-mode={mode}
        data-uxms-density={density}
        data-uxms-density-shift={densityShift}
        data-uxms-motion={motion}
        data-uxms-contrast={contrast}
        dir={dir}
        lang={lang}
        style={explicitTypography ? typographyStyle(explicitTypography, theme, ctx) : undefined}
      >
        {children}
      </div>
    </RuntimeContext.Provider>
  );
}

interface SharedScope {
  users: number;
  style: HTMLStyleElement | undefined;
}
const darkScopes = new Map<string, SharedScope>();
const identities = new WeakMap<object, number>();
let nextIdentity = 0;
const identity = (value: object | undefined) => {
  if (!value) return 0;
  let id = identities.get(value);
  if (id === undefined) identities.set(value, (id = ++nextIdentity));
  return id;
};
const hashKey = (key: string) => {
  let hash = 5381;
  for (let index = 0; index < key.length; index++) hash = ((hash << 5) + hash + key.charCodeAt(index)) | 0;
  return (hash >>> 0).toString(36);
};

/**
 * Renders popup surfaces (popovers, menus) in the dark mode of the surrounding theme and configuration, so popups stay
 * dark on light pages and the controls inside them keep dark-mode contrast. Popups with the same runtime settings share
 * one compiled stylesheet, removed with the last of them. The wrapper uses `display: contents`, so layout is unchanged.
 */
export function DarkSurface({ children }: { children?: ReactNode }) {
  const parent = useContext(RuntimeContext);
  const key = parent
    ? [parent.themeId, parent.density, parent.motion, parent.contrast, JSON.stringify(parent.variableModes ?? null), identity(parent.configuration), identity(parent.context)].join("|")
    : "";
  const scope = `uxms-dark-${hashKey(key)}`;
  const inject = Boolean(parent?.injectCss) && parent?.mode !== "dark";
  useInsertionEffect(() => {
    if (!parent || !inject) return;
    let shared = darkScopes.get(scope);
    if (!shared) {
      const css = compileScopedCss({ themeId: parent.themeId, mode: "dark", density: parent.density, ...(parent.variableModes ? { variableModes: parent.variableModes } : {}) }, parent.configuration, parent.context, `[data-uxms-scope="${scope}"]`, parent.motion, parent.contrast);
      const style = document.createElement("style");
      style.dataset["uxmsScope"] = scope;
      style.textContent = css;
      document.head.appendChild(style);
      darkScopes.set(scope, (shared = { users: 0, style }));
    }
    shared.users++;
    return () => {
      const current = darkScopes.get(scope);
      if (!current || --current.users > 0) return;
      current.style?.remove();
      darkScopes.delete(scope);
    };
  }, [scope, inject]);
  const runtime = useMemo<StudioRuntime | undefined>(() => (parent ? { ...parent, mode: "dark" } : undefined), [parent]);
  if (!parent || !runtime || parent.mode === "dark") return <>{children}</>;
  const style = parent.typography !== DEFAULT_STUDIO_TYPOGRAPHY ? typographyStyle(parent.typography, parent.themeId, parent.context) : undefined;
  return (
    <RuntimeContext.Provider value={runtime}>
      <div
        className="uxms-dark-surface"
        data-uxms-scope={inject ? scope : undefined}
        data-uxms-theme={parent.themeId}
        data-uxms-mode="dark"
        data-uxms-density={parent.density}
        data-uxms-motion={parent.motion}
        data-uxms-contrast={parent.contrast}
        style={style}
      >
        {children}
      </div>
    </RuntimeContext.Provider>
  );
}

/** @font-face rules are document-global, so providers share one reference-counted <style> per rule set. */
const fontFaceStyles = new Map<string, { element: HTMLStyleElement; users: number }>();
function acquireFontFaces(css: string): (() => void) | undefined {
  if (!css) return undefined;
  let entry = fontFaceStyles.get(css);
  if (!entry) {
    const element = document.createElement("style");
    element.dataset["uxmsFonts"] = "";
    element.textContent = css;
    document.head.appendChild(element);
    entry = { element, users: 0 };
    fontFaceStyles.set(css, entry);
  }
  entry.users += 1;
  const held = entry;
  return () => {
    held.users -= 1;
    if (held.users === 0) {
      held.element.remove();
      fontFaceStyles.delete(css);
    }
  };
}

const warned = new Set<string>();
function warnOnce(component: string, issues: ValidationIssue[]) {
  for (const issue of issues) {
    const key = `${component}:${issue.code}:${issue.path}`;
    if (warned.has(key)) continue;
    warned.add(key);
    console.warn(`[uxms] ${component}: ${issue.message}`);
  }
}

export interface ComponentResolution {
  values: PropertyValues;
  effective: EffectiveProperties;
  style: Record<string, string>;
  issues: ValidationIssue[];
  inspection?: { id: string; overridden: string[] };
}

function getActiveBreakpoint(): string | undefined {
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

/** Resolves instance props through every inheritance layer and returns component CSS variables. */
export function useComponentProps(componentId: string, instance: PropertyValues, recipe?: string): ComponentResolution {
  const runtime = useStudioRuntime();
  const reactId = useId();
  const inspectionId = `uxms-inspection-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const inspection = useContext(StudioInspectionContext);
  const breakpoint = useSyncExternalStore(subscribeToBreakpoints, getActiveBreakpoint, () => undefined);
  const { context: ctx, themeId, configuration } = runtime;
  const def = ctx.components.require(componentId);
  const declared = new Set(def.properties.map(({ property }) => property));
  const overrides = Object.fromEntries(Object.entries(inspection?.overrides[inspectionId] ?? {}).filter(([property, value]) =>
    declared.has(property) && ["string", "number", "boolean"].includes(typeof value) && !(property === "disabled" && instance["disabled"] === true && value !== true),
  )) as PropertyValues;
  const key = JSON.stringify(instance);
  const overrideKey = JSON.stringify(overrides);
  const inspecting = inspection !== undefined;
  const resolution = useMemo(() => {
    const effective = effectiveProperties(def, themeId, configuration, { ...instance, ...overrides }, ctx, recipe, breakpoint);
    const values = Object.fromEntries(Object.values(effective).map((e) => [e.property, e.value]));
    const issues = validateInstance(def, values, ctx);
    const style = compileInstanceStyle(def, effective, ctx);
    if (inspecting) style["--uxms-inspection-instance"] = inspectionId;
    return { values, effective, style, issues, ...(inspecting ? { inspection: { id: inspectionId, overridden: Object.keys(overrides) } } : {}) };
    // `key` stands in for `instance` so new object literals with equal content don't recompute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, componentId, themeId, configuration, key, recipe, breakpoint, overrideKey, inspecting, inspectionId]);
  const registered = useRef<string | undefined>(undefined);
  const unregister = useRef(inspection?.onUnregister);
  useEffect(() => {
    unregister.current = inspection?.onUnregister;
    if (!inspection) {
      registered.current = undefined;
      return;
    }
    const snapshot = { id: inspectionId, component: componentId, values: resolution.values, authored: instance };
    const signature = JSON.stringify(snapshot);
    if (registered.current === signature) return;
    registered.current = signature;
    inspection.onRegister(snapshot);
  });
  useEffect(() => {
    if (!inspecting) return;
    const initialUnregister = inspection.onUnregister;
    return () => {
      registered.current = undefined;
      (unregister.current ?? initialUnregister)(inspectionId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspecting, inspectionId]);
  const { onIssues } = runtime;
  useEffect(() => {
    if (resolution.issues.length && onIssues) onIssues(componentId, resolution.issues);
  }, [resolution.issues, onIssues, componentId]);
  return resolution;
}

/** Drops undefined props so they inherit from lower layers instead of overriding with `undefined`. */
export function definedProps(props: Record<string, unknown>): PropertyValues {
  return Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) as PropertyValues;
}

const GEOMETRY_STYLE = /^(?:padding(?:[A-Z]|$)|border(?:[A-Z][a-z]*)*Radius$)/;
const camel = (name: string) => name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());

/** Custom Button padding and corner radii go through the same interceptor as generated component payloads. */
export function useGeometryGuard(component: string, props: PropertyValues, style: CSSProperties | undefined): CSSProperties | undefined {
  const runtime = useStudioRuntime();
  const reported = useRef("");
  const governed = useMemo(() => {
    const declarations: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(style ?? {})) if (GEOMETRY_STYLE.test(name) && (typeof value === "number" || typeof value === "string")) declarations[name] = value;
    if (!Object.keys(declarations).length) return undefined;
    const result = compileTheme({ themeId: runtime.themeId, mode: runtime.mode, density: runtime.density }, runtime.configuration, runtime.context);
    const hasPadding = Object.keys(declarations).some(name => name.startsWith("padding"));
    const output = governComponentStyle({ kind: "component", component, props }, declarations, result, runtime.dir);
    // Padding is emitted only when authored; the component's own CSS already applies its structural default.
    return { snaps: output.snaps, style: Object.fromEntries(Object.entries(output.style).filter(([name]) => hasPadding || !name.startsWith("padding")).map(([name, value]) => [camel(name), value])) };
  }, [component, props, style, runtime]);
  useEffect(() => {
    if (!governed?.snaps.length) { reported.current = ""; return; }
    const key = JSON.stringify(governed.snaps);
    if (reported.current === key) return;
    reported.current = key;
    (runtime.onIssues ?? warnOnce)(component, governed.snaps.map(snap => {
      const radius = snap.property.endsWith("radius");
      return {
        severity: "warning", code: radius ? "radius-snap" : "padding-snap", path: `style.${snap.property}`,
        message: `${radius ? "Radius" : "Padding"} "${snap.from}" was replaced by ${snap.token}.`,
      };
    }));
  }, [component, governed, runtime.onIssues]);
  if (!governed) return style;
  return {
    ...Object.fromEntries(Object.entries(style ?? {}).filter(([name]) => !GEOMETRY_STYLE.test(name))),
    ...governed.style,
  };
}
