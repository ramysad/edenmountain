import React, { useDeferredValue, useEffect, useSyncExternalStore, type ComponentType, type ReactElement, type ReactNode } from "react";
import { addons } from "storybook/preview-api";
import { UPDATE_GLOBALS } from "storybook/internal/core-events";
import { StudioProvider } from "@uxms/components-react";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { CANVAS_ANNOTATIONS_KEY, EDIT_MODE_GLOBAL, EVENTS, PARAM_KEY, type MeasurementPart, type StudioParameters } from "./constants.js";
import { readPersistentState, useCanvasAnnotationPreference } from "./experience.js";
import { readStudioGlobals, type StudioGlobals } from "./globals.js";
import { MeasurementCanvas } from "./measurement-canvas.js";
import { PREVIEW_DEFAULTS, PREVIEW_SETTINGS, TYPOGRAPHY_ARG_TYPES, TYPOGRAPHY_CONTROL_GLOBALS, TYPOGRAPHY_DEFAULTS } from "./settings.js";
import { InspectionPreview } from "./inspection-preview.js";
import { ELEMENT_OVERRIDES_ARG } from "./nested-elements.js";
import { statePreviewArgTypesFor } from "./state-preview.js";

export { readStudioGlobals, MeasurementCanvas, type StudioGlobals };

/* Preview-side mirror of the manager's draft configuration. ---------------------------------- */

const current = new Map<string, StudioConfiguration>();
let connected = false;
const listeners = new Set<() => void>();

function connect() {
  if (connected) return;
  connected = true;
  const channel = addons.getChannel();
  // Option/Alt-click picks the component under the pointer for the Studio panel.
  document.addEventListener(
    "click",
    (event) => {
      if (!event.altKey || !(event.target instanceof Element)) return;
      const candidates: string[] = [];
      for (let node: Element | null = event.target; node; node = node.parentElement) {
        for (const name of node.classList) {
          const match = /^uxms-([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(name);
          if (match && !candidates.includes(match[1]!)) candidates.push(match[1]!);
        }
      }
      if (!candidates.length) return;
      event.preventDefault();
      event.stopPropagation();
      channel.emit(EVENTS.PICK, { candidates });
    },
    true,
  );
  channel.on(EVENTS.CONFIG, (message: StudioConfiguration | { systemId: string; configuration: StudioConfiguration }) => {
    const envelope = "configuration" in message ? message : { systemId: message.systemId ?? "studio", configuration: message };
    current.set(envelope.systemId, envelope.configuration);
    listeners.forEach((l) => l());
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The configuration currently authored in the Studio panel (undefined outside Storybook). */
export function useStudioConfiguration(systemId = "studio"): StudioConfiguration | undefined {
  useEffect(() => {
    connect();
    addons.getChannel().emit(EVENTS.REQUEST_CONFIG, { systemId });
  }, [systemId]);
  // Deferred, so a stream of foundation edits never blocks input: React renders the newest configuration when idle.
  return useDeferredValue(useSyncExternalStore(subscribe, () => current.get(systemId), () => undefined));
}

/* Toolbar globals --------------------------------------------------------------------------- */

/** Declared without `toolbar`: the six switches live in the single "Preview as" menu (toolbar.tsx). */
export const studioGlobalTypes = Object.fromEntries(
  [
    [EDIT_MODE_GLOBAL, { name: "Edit elements", description: "Enable canvas selection of nested primitives.", defaultValue: false }] as const,
    ...PREVIEW_SETTINGS.map((setting) => [setting.global, { name: setting.label, description: setting.description, defaultValue: PREVIEW_DEFAULTS[setting.global] }] as const),
    ...Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).map(([key, global]) => {
      const setting = TYPOGRAPHY_ARG_TYPES[key as keyof typeof TYPOGRAPHY_ARG_TYPES];
      return [global, { name: setting.name, description: "Shared typography setting", defaultValue: TYPOGRAPHY_DEFAULTS[global] }] as const;
    }),
  ],
);

export const studioInitialGlobals = {
  ...PREVIEW_DEFAULTS, ...TYPOGRAPHY_DEFAULTS,
  [EDIT_MODE_GLOBAL]: false,
  measureEnabled: readPersistentState(CANVAS_ANNOTATIONS_KEY, "off", ["off", "on"]) === "on",
};
export const studioPreviewArgs = { studioAppearance: "default", studioDevice: "responsive", [ELEMENT_OVERRIDES_ARG]: "{}" };
/** Preview-only args belong to the Studio frame; a component rendered straight from story args must not receive them. */
export function withoutStudioPreviewArgs<T extends Record<string, unknown>>(args: T): Omit<T, keyof typeof studioPreviewArgs> {
  const rest: Record<string, unknown> = { ...args };
  for (const key of Object.keys(studioPreviewArgs)) delete rest[key];
  return rest as Omit<T, keyof typeof studioPreviewArgs>;
}
export const studioPreviewArgTypes = {
  [ELEMENT_OVERRIDES_ARG]: { name: "Nested element overrides", control: { type: "text" as const }, studioNestedElements: true, table: { category: "Elements" } },
  studioAppearance: { name: "Appearance", options: ["default", "light", "dark"], table: { disable: true } },
  studioDevice: { name: "Viewport", control: { type: "inline-radio" as const, labels: { responsive: "Responsive", mobile: "Mobile · 375", tablet: "Tablet · 768", desktop: "Desktop · 1440" } }, options: ["responsive", "mobile", "tablet", "desktop"], table: { disable: true } },
};

/* Decorator --------------------------------------------------------------------------------- */

function StudioFrame({ globals, systemId, args, measurementTarget, measurementParts, measurementAnnotations = false, backgrounds, standalonePreferences = false, children }: { globals: StudioGlobals; systemId: string; args: Record<string, unknown>; measurementTarget?: string; measurementParts?: MeasurementPart[]; measurementAnnotations?: boolean; backgrounds?: object; standalonePreferences?: boolean; children?: ReactElement }) {
  const configuration = useStudioConfiguration(systemId);
  const setAnnotations = (enabled: boolean) => addons.getChannel().emit(UPDATE_GLOBALS, { globals: { measureEnabled: enabled } });
  useCanvasAnnotationPreference(measurementAnnotations, setAnnotations, standalonePreferences && window.parent === window);
  const device = React.createElement("div", { style: { width: args.studioDevice === "mobile" ? 375 : args.studioDevice === "tablet" ? 768 : args.studioDevice === "desktop" ? 1440 : "100%", maxWidth: "100%", minWidth: 0, marginInline: "auto" }, className: "uxms-motion-frame", "data-studio-device": String(args.studioDevice ?? "responsive") }, children);
  return React.createElement(
    StudioProvider,
    {
      theme: globals.theme,
      mode: args.studioAppearance === "light" || args.studioAppearance === "dark" ? args.studioAppearance : globals.mode,
      density: globals.density,
      dir: globals.dir,
      lang: globals.dir === "rtl" ? "ar" : "en",
      motion: globals.motion,
      contrast: globals.contrast,
      // The system's own saved typography wins; toolbar globals only stand in until its configuration arrives
      // (or when it has none), so another system's settings can never reach this one.
      typography: configuration?.previewTypography ?? {
        fontExpressive: globals.fontExpressive,
        fontInformative: globals.fontInformative,
        typeScale: globals.typeScale,
        baselineFont: globals.baselineFont,
        weights: globals.fontWeights,
      },
      ...(configuration ? { configuration } : {}),
      className: "uxms-canvas",
    },
    measurementTarget ? React.createElement(MeasurementCanvas, {
      target: measurementTarget, parts: measurementParts, direction: globals.dir, children: device, annotations: measurementAnnotations,
      gridEnabled: backgrounds !== undefined && "grid" in backgrounds && backgrounds.grid === true,
      onGridChange: (enabled: boolean) => addons.getChannel().emit(UPDATE_GLOBALS, { globals: { backgrounds: { ...backgrounds, grid: enabled } } }),
    }) : device,
  );
}

function measurementPartsFor(context: Pick<DecoratorContext, "parameters">): MeasurementPart[] | undefined {
  const canvas = (context.parameters[PARAM_KEY] as StudioParameters | undefined)?.measurementCanvas;
  return canvas ? canvas.parts : undefined;
}

/**
 * Themes a whole Docs page with the Studio system (its own theme, mode, density, contrast and saved configuration),
 * so the page chrome uses semantic System surfaces instead of Storybook's white Docs page. Reading direction stays
 * with each preview: the documentation copy itself is English.
 */
export function StudioDocsProvider({ globals, className, children }: { globals: Record<string, unknown>; className?: string; children?: ReactNode }): ReactElement {
  const studioGlobals = readStudioGlobals(globals);
  const configuration = useStudioConfiguration("studio");
  return React.createElement(StudioProvider, {
    theme: studioGlobals.theme, mode: studioGlobals.mode, density: studioGlobals.density, motion: studioGlobals.motion, contrast: studioGlobals.contrast,
    typography: configuration?.previewTypography ?? {
      fontExpressive: studioGlobals.fontExpressive, fontInformative: studioGlobals.fontInformative, typeScale: studioGlobals.typeScale,
      baselineFont: studioGlobals.baselineFont, weights: studioGlobals.fontWeights,
    },
    ...(configuration ? { configuration } : {}),
    ...(className ? { className } : {}),
  }, children);
}

export function measurementTargetFor(context: Pick<DecoratorContext, "parameters" | "viewMode">): string | undefined {
  const params = context.parameters[PARAM_KEY] as StudioParameters | undefined;
  if (params?.disable || context.viewMode !== "story" || (params?.system ?? "studio") !== "studio" || params?.measurementCanvas === false) return undefined;
  return params?.measurementCanvas?.target ?? (params?.component ? `.uxms-${params.component}` : undefined);
}

interface DecoratorContext {
  id?: string;
  viewMode?: string;
  globals: Record<string, unknown>;
  args: Record<string, unknown>;
  parameters: Record<string, unknown>;
}

type StatePreviewArgTypes = Record<string, { studioStateArgs?: Record<string, Record<string, unknown>>; studioDefaultValue?: unknown }>;

export function statePreviewArgs(args: Record<string, unknown>, argTypes: StatePreviewArgTypes | undefined): Record<string, unknown> {
  const result = { ...args };
  for (const [key, type] of Object.entries(argTypes ?? {})) {
    if (!type.studioStateArgs) continue;
    const selection = args[key] ?? type.studioDefaultValue ?? "none";
    delete result[key];
    if (typeof selection === "string" && Object.hasOwn(type.studioStateArgs, selection)) Object.assign(result, type.studioStateArgs[selection]);
  }
  return result;
}

/** Wraps every story in a StudioProvider driven by the toolbar globals and the Studio panel draft. */
export function withStudio(Story: ComponentType, context: DecoratorContext): ReactElement {
  const params = context.parameters[PARAM_KEY] as StudioParameters | undefined;
  if (params?.disable) return React.createElement(Story);
  const systemId = params?.system ?? "studio";
  const args = statePreviewArgs(context.args, statePreviewArgTypesFor(params?.component));
  const measurementTarget = measurementTargetFor(context);
  const backgrounds = context.globals.backgrounds;
  const frame = React.createElement(StudioFrame, {
    globals: readStudioGlobals(context.globals), systemId, args, measurementTarget, measurementParts: measurementPartsFor(context),
    measurementAnnotations: context.globals.measureEnabled === true, standalonePreferences: context.viewMode === "story",
    backgrounds: typeof backgrounds === "object" && backgrounds !== null && !Array.isArray(backgrounds) ? backgrounds : undefined,
  },
    // The frame consumes the preview-only args; the story (and anything it spreads onto the DOM) receives the rest.
    React.createElement(Story as ComponentType<{ args: Record<string, unknown> }>, { args: withoutStudioPreviewArgs(args) }));
  return context.viewMode === "story" && context.id && params?.inspection !== false ? React.createElement(InspectionPreview, {
    storyId: context.id,
    editing: context.globals[EDIT_MODE_GLOBAL] === true,
    scene: String(context.args.scenario ?? context.args.example ?? "default"),
    serialized: context.args[ELEMENT_OVERRIDES_ARG],
    children: frame,
  }) : frame;
}
