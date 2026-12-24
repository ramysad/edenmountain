import React, { useEffect, useMemo, useRef, useState } from "react";
import { addons, types, useArgs, useChannel, useGlobals, useParameter, useStorybookState } from "storybook/manager-api";
import { AddonPanel, Button } from "storybook/internal/components";
import { UndoIcon } from "@storybook/icons";
import { styled } from "storybook/theming/emotion";
import "@uxms/components-react/styles.css";
import { canonicalJson, compileTheme, configurationHash, foundationDesignValues, type KeyValueStorage, type StudioContext } from "@uxms/configuration-compiler";
import { createDesignSystemContext, NATIVE_SOURCE_FONTS, type DesignSystemId as ProfileSystemId } from "@uxms/design-system-profiles";
import { hasIconAlias, type IconPack, type IconWeight } from "@uxms/icon-engine";
import { DENSITY_HEIGHT_SIZES, DENSITY_PADDING_LADDER, DENSITY_SHIFT_PATH, DENSITY_STATES, FOUNDATION_FIELDS, densityDefaultPaddingIndices, densityHeightOverridePath, densityPaddingOverridePath, densityStateOf, foundationValueAt, pruneFoundations, withFoundationValue, type Actor, type DensityState, type FoundationValue } from "@uxms/token-registry";
import { frameBatched } from "./frame-batch.js";
import { sameFoundationValue } from "./foundation-values.js";
import { strongTypographyWeight } from "./typography-controls.js";
import { resolveTokenRoles, densityOverridePresentation, boundFoundationArgs, boundFoundationPaths, boundSlotArgs, boundSlotIds, checkFoundationEdit, checkSlotEdit, foundationFieldErrors, foundationFieldWarnings, optionTokenPresentation, slotChoicePresentation, slotDesign, storyArgTypes, type SlotDesign } from "./foundation-controls.js";
import { ADDON_ID, CONTENT_PANEL_ID, DOCUMENTATION_PANEL_ID, EVENTS, PANEL_ID, PARAM_KEY, type StudioParameters } from "./constants.js";
import { readStudioGlobals } from "./globals.js";
import { createStoreSwitchTracker, typographyArgsFrom, typographyArgsPatch, typographyPatchOnVisit } from "./typography-sync.js";
import { TYPOGRAPHY_ARG_TYPES, TYPOGRAPHY_CONTROL_GLOBALS, TYPOGRAPHY_DEFAULTS, TYPOGRAPHY_STYLE_WEIGHTS } from "./settings.js";
import { StudioStateStore } from "./store.js";
import { DEFAULT_CONFIG_SERVER_URL, ReleaseManager } from "./releases.js";
import { LivePublisher } from "./live.js";
import { actorFor } from "./admin.js";
import { PanelContext, ctx, useStudio } from "./controls.js";
import { ModuleChecks, STUDIO_MODULES, modulesFor, type ModuleProps } from "./modules.js";
import { ExperienceContext, ROLES, START_MODULE, STEPS, configurationChanges, hasCollapsibleControls, usePersistentState, type StudioLevel, type StudioRole, type StudioStep } from "./experience.js";
import { EDIT_TOOL_ID, EditElementsTool, GRID_TOOL_ID, GridTool, LANGUAGE_TOOL_ID, MEASURE_TOOL_ID, MeasureTool, MODE_TOOL_ID, PREVIEW_TOOL_ID, PreviewAsTool, PreviewLanguageTool, PreviewModeTool } from "./toolbar.js";
import { applyArgsPatch, editableStoryArgs, exampleControlKeys, latestStoryArgs, resetStoryArgs, StoryControlsSync, type EditableArgType } from "./story-controls.js";
import { DesignerControls, gradientSourcesFromControls, Segments, type DesignerArgType } from "./designer-controls.js";
import { DocumentationPanel, type DocumentationStory } from "./documentation-panel.js";
import { NestedControls } from "./nested-controls.js";
import { ShapeEditorPanel } from "./shape-editor.js";
import type { ShapeRegistration, StudioConfiguration } from "@uxms/validation-engine";
import { GRADIENT_KEY, readGradients, gradientSnapshot, gradientSnapshotSignature, validateGradientSources } from "@uxms/validation-engine";
import { OPACITY_SCALE_KEY, readOpacityScale } from "../../../src/showcase/palette-controls.js";
import { DesignerSurface } from "./designer-surface.js";
import { AddShapeAction } from "./custom-shape-action.js";
import { customShapeGeometry, customShapeRegistration } from "./shape-geometry.js";
import { boundTokenPath } from "./design-values.js";
import { dependentsOf, resolvedCssValue } from "@uxms/token-resolver";
import { shadeTokenPath } from "./argtypes.js";
import { liveSchemaArgType, liveTokenArgType, type LiveControlsContext } from "./component-controls.js";
import { useTextBackdrops } from "./text-contrast.js";

/* Panel -------------------------------------------------------------------------------------- */
const MODULE_STORAGE_KEY = "uxms.studio.module";

const typographyVisits = createStoreSwitchTracker<StudioStateStore>();

function StoryContentControls({ store, initialArgs, argTypes }: { store: StudioStateStore; initialArgs: Record<string, unknown>; argTypes: Record<string, EditableArgType> }) {
  const { storyId } = useStorybookState();
  const [args = {}, updateArgs] = useArgs();
  const [, updateGlobals] = useGlobals();
  const state = useStudio(store);
  useEffect(() => {
    // The tool remounts per story, so the store switch is tracked at module level: another design system's saved
    // typography - or the defaults - replaces the previous system's instead of carrying over.
    const visit = typographyVisits.visit(store);
    const explicit = new Set((new URLSearchParams(window.location.search).get("globals") ?? "").split(";").map(entry => entry.split(":")[0]!));
    const patch = typographyPatchOnVisit(visit, state.draft.previewTypography, explicit);
    if (patch) updateGlobals(patch);
  }, [store, state.draft.previewTypography]);
  const sync = useRef(new StoryControlsSync());
  useEffect(() => {
    const result = sync.current.sync(args, initialArgs, argTypes, state.draft.stories?.[storyId]);
    if (result && "restore" in result) updateArgs(result.restore);
    if (result && "capture" in result) store.setStoryArgs(storyId, result.capture);
  }, [args, initialArgs, argTypes, state.draft.stories, storyId, store, updateArgs]);
  return <Button variant="ghost" ariaLabel={false} tooltip={state.message ?? "Save this story's controls and content with the Studio revision"} data-testid="uxms-save-content"
    disabled={!state.dirty || state.issues.some((issue) => issue.severity === "error")} onClick={() => store.save()}>
    {state.message?.startsWith("Save failed:") ? "Save failed" : state.dirty ? "Save content" : state.saved ? "Content saved" : "Save content"}
  </Button>;
}

function initialModule() {
  try {
    return window.sessionStorage.getItem(MODULE_STORAGE_KEY) ?? START_MODULE;
  } catch {
    return START_MODULE;
  }
}

type DesignSystemId = ProfileSystemId;

/**
 * Theme compiled for the panel readouts.
 */
function panelTheme(context: StudioContext, globalTheme: string): string {
  return context.themes.some(theme => theme.id === globalTheme) ? globalTheme : context.profile.defaultTheme ?? context.themes[0]?.id ?? globalTheme;
}
/** Story-level light/dark override. */
function appearanceOverride(args: Record<string, unknown>): { uxmsMode?: string } {
  const value = args.studioAppearance === "light" || args.studioAppearance === "dark" ? args.studioAppearance : undefined;
  return value === "light" || value === "dark" ? { uxmsMode: value } : {};
}
function StudioPanel({ store, releases }: { store: StudioStateStore; releases: ReleaseManager | undefined }) {
  const state = useStudio(store);
  const ctx = store.ctx;
  const [role, setRole] = usePersistentState<StudioRole>("uxms.studio.role", "designer", ["designer", "developer", "admin"]);
  const [level, setLevel] = usePersistentState<StudioLevel>("uxms.studio.level", "basic", ["basic", "advanced"]);
  const advanced = level === "advanced";
  const actor = useMemo(() => actorFor(role === "admin" ? "admin" : "designer"), [role]);
  const setActor = (next: Actor) => setRole(next.role === "admin" ? "admin" : "designer");
  useEffect(() => {
    void releases?.ensureInit();
  }, [releases]);
  const [globals, updateGlobals] = useGlobals();
  const [args = {}] = useArgs();
  const params = useParameter<StudioParameters>(PARAM_KEY, {});
  const readGlobals = readStudioGlobals({ ...globals, ...appearanceOverride(args) });
  const g = { ...readGlobals, theme: panelTheme(ctx, readGlobals.theme) };
  const availableComponents = ctx.components.list().filter((candidate) => ctx.profile.id === "studio" || ctx.profile.components.some((binding) => binding.component === candidate.id));
  const supportsProperty = (candidateId: string, property: string) => {
    if (ctx.profile.id === "studio") return true;
    const binding = ctx.profile.components.find((candidate) => candidate.component === candidateId);
    return Boolean(binding?.passthroughProperties || binding?.properties?.[property]);
  };
  const supportedTokenSlots = ctx.profile.supportedTokenSlots ? new Set(ctx.profile.supportedTokenSlots) : undefined;
  const visibleTokenSlots = supportedTokenSlots ? ctx.slots.filter((slot) => supportedTokenSlots.has(slot.id)) : ctx.slots;
  const requestedComponent = params.component && availableComponents.some((candidate) => candidate.id === params.component) ? params.component : availableComponents[0]?.id ?? "button";
  const [componentId, setComponentId] = useState(requestedComponent);
  useEffect(() => {
    setComponentId(requestedComponent);
  }, [requestedComponent]);
  const resolved = useMemo(() => compileTheme({ themeId: g.theme, mode: g.mode, density: g.density, contrast: g.contrast === "more" ? "more" : "standard" }, state.draft, ctx), [g.theme, g.mode, g.density, g.contrast, state.draft, ctx]);
  const modules = modulesFor(role, advanced, ctx.profile.id);
  const [moduleId, setModuleId] = useState(initialModule);
  const active = moduleId === START_MODULE ? undefined : modules.find((m) => m.id === moduleId) ?? STUDIO_MODULES.find((m) => m.id === moduleId && (!m.studioOnly || ctx.profile.id === "studio") && (!m.systems || m.systems.includes(ctx.profile.id)));
  const selectModule = (id: string) => {
    setModuleId(id);
    try {
      window.sessionStorage.setItem(MODULE_STORAGE_KEY, id);
    } catch {
      // Session storage is optional; the module still switches.
    }
  };
  const currentStep = active?.step;
  const stepModules = (step: StudioStep) => modules.filter((module) => module.step === step);
  const steps = STEPS.filter((step) => stepModules(step.id).length > 0);
  const openStep = (step: StudioStep) => {
    const members = stepModules(step);
    const preferred = STEPS.find((s) => s.id === step)?.start;
    selectModule(members.find((m) => m.id === preferred)?.id ?? members[0]!.id);
  };
  const nextStep = currentStep ? steps[steps.findIndex((s) => s.id === currentStep) + 1] : undefined;
  const siblings = currentStep ? stepModules(currentStep) : [];
  const nextModule = active ? siblings[siblings.findIndex((m) => m.id === active.id) + 1] : undefined;
  // Option/Alt-click in the preview selects the clicked component.
  useChannel({
    [EVENTS.PICK]: (pick: { candidates?: string[] }) => {
      const picked = pick.candidates?.find((candidate) => availableComponents.some((c) => c.id === candidate));
      if (!picked) return;
      setComponentId(picked);
      selectModule("component");
    },
  }, [availableComponents]);
  const errors = state.issues.filter((i) => i.severity === "error");
  const changes = useMemo(() => configurationChanges(store.baseline, state.draft, ctx), [store, state.draft, state.saved, ctx]);
  const [showChanges, setShowChanges] = useState(false);
  const moduleProps: ModuleProps = {
    store, state, ctx, g, resolved, actor, setActor, componentId, setComponentId, availableComponents, supportsProperty, visibleTokenSlots, args, params, releases,
    role, goTo: selectModule, setGlobals: updateGlobals,
  };
  const ActiveModule = active?.render;

  return (
    <PanelContext.Provider value={ctx}>
      <ExperienceContext.Provider value={{ role, advanced }}>
      <Root data-uxms-motion={g.motion}>
        <header className="bar" aria-label="Configuration">
          <div>
            <label htmlFor="uxms-config-name" className="sr-only">
              Configuration name
            </label>
            <input id="uxms-config-name" className="name" value={state.draft.name} onChange={(e) => store.rename(e.target.value)} />
            <span className="meta" title={`${ctx.profile.name} · revision ${state.draft.revision} · hash ${configurationHash(state.draft)}`}>
              {ctx.profile.name} · revision {state.draft.revision}
              {(role === "developer" || advanced) && <> · hash {configurationHash(state.draft)}</>} ·{" "}
              <strong data-testid="uxms-save-state">{state.dirty ? "Unsaved changes" : state.saved ? "Saved" : "Defaults (not saved)"}</strong>
              {state.loadState === "restored" && !state.dirty && <> · restored from browser storage</>}
              {state.loadState === "storage-error" && <> · stored configuration unreadable; using defaults</>}
              {errors.length > 0 && <> · <button type="button" className="link" onClick={() => selectModule("qa")}>{errors.length} validation error(s)</button></>}
            </span>
          </div>
          <div className="actions">
            {changes.length > 0 && (
              <button type="button" className="changes-badge" aria-expanded={showChanges} aria-controls="uxms-changes" onClick={() => setShowChanges(!showChanges)} data-testid="uxms-changes-toggle">
                {changes.length} {changes.length === 1 ? "change" : "changes"}
              </button>
            )}
            <button type="button" className="primary" onClick={() => store.save()} disabled={!state.dirty || errors.length > 0}>
              Save revision
            </button>
            <button type="button" onClick={() => store.discard()} disabled={!state.dirty}>
              Discard changes
            </button>
            <details className="overflow">
              <summary aria-label="More configuration actions">More</summary>
              <button type="button" onClick={() => store.resetAll()}>
                Reset all to design values
              </button>
            </details>
          </div>
          <p className="status" role="status" aria-live="polite">
            {state.message ?? ""}
          </p>
          {showChanges && changes.length > 0 && (
            <section id="uxms-changes" className="changes" aria-label="Unsaved changes">
              <ul>
                {changes.map((change) => (
                  <li key={change.path}>
                    <span><strong>{change.label}</strong>: {change.before} → {change.after}</span>
                    <button type="button" onClick={() => store.revertPath(change.path)} aria-label={`Undo ${change.label}`}>Undo</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="experience">
            <Segments label="Working as" value={role} options={ROLES.map(r => ({ value: r.id, label: r.label }))}
              onChange={value => { const selected = ROLES.find(r => r.id === value); if (selected) setRole(selected.id); }} />
            <div className="segmented" role="radiogroup" aria-label="Detail level">
              {(["basic", "advanced"] as const).map((value) => (
                <label key={value} className={level === value ? "on" : ""}>
                  <input type="radio" name="uxms-level" value={value} checked={level === value} onChange={() => setLevel(value)} />
                  {value === "basic" ? "Basic" : "Advanced"}
                </label>
              ))}
            </div>
          </div>
        </header>

        <div className="workspace">
          <nav className="modules" aria-label="Studio modules">
            <button type="button" className="home" data-module={START_MODULE} aria-current={!active ? "true" : undefined} onClick={() => selectModule(START_MODULE)}>
              Start
            </button>
            <ol className="steps">
              {steps.map((step, index) => (
                <li key={step.id}>
                  <button type="button" data-step={step.id} aria-current={step.id === currentStep ? "step" : undefined} onClick={() => openStep(step.id)}>
                    <span className="step-number" aria-hidden="true">{index + 1}</span> {step.label}
                  </button>
                  {step.id === currentStep && (
                    <ul aria-label={`${step.label} modules`}>
                      {stepModules(step.id).map((m) => (
                        <li key={m.id}>
                          <button type="button" data-module={m.id} aria-current={m.id === active?.id ? "true" : undefined} title={m.summary} onClick={() => selectModule(m.id)}>
                            {m.label.replace(/ Studio$/, "")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            {!advanced && <p className="muted hint">Switch to Advanced to see every module.</p>}
          </nav>
          {active && ActiveModule ? (
            <section key={active.id} className="module" aria-labelledby="uxms-module-title" data-testid="uxms-module">
              <h2 id="uxms-module-title">{active.label}</h2>
              <p className="muted">{active.summary}</p>
              <ActiveModule key={active.id} {...moduleProps} />
              <ModuleChecks moduleId={active.id} props={moduleProps} />
              {(nextModule || nextStep) && (
                <p className="next-step">
                  {nextModule ? (
                    <button type="button" onClick={() => selectModule(nextModule.id)}>Next: {nextModule.label.replace(/ Studio$/, "")} →</button>
                  ) : (
                    <button type="button" onClick={() => openStep(nextStep!.id)}>Next step: {nextStep!.label} →</button>
                  )}
                </p>
              )}
            </section>
          ) : (
            <section className="module start" aria-labelledby="uxms-module-title" data-testid="uxms-module">
              <h2 id="uxms-module-title">What do you want to do?</h2>
              <p className="muted">Pick a task. You will only see the settings it needs, and you can move to the next step when you are ready.</p>
              <ul className="tasks">
                {steps.map((step, index) => (
                  <li key={step.id}>
                    <button type="button" data-task={step.id} onClick={() => openStep(step.id)}>
                      <span className="step-number" aria-hidden="true">{index + 1}</span>
                      <strong>{step.task}</strong>
                      <span className="muted">{step.summary}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted">Tip: hold Option (Alt) and click any component in the preview to edit it.</p>
            </section>
          )}
        </div>
      </Root>
      </ExperienceContext.Provider>
    </PanelContext.Provider>
  );
}

function StudioPanelRouter({ stores, releases }: { stores: Record<DesignSystemId, StudioStateStore>; releases: Record<DesignSystemId, ReleaseManager> }) {
  const params = useParameter<StudioParameters>(PARAM_KEY, {});
  const system = params.system ?? "studio";
  return <StudioPanel key={system} store={stores[system] ?? stores.studio!} releases={releases[system] ?? releases.studio} />;
}

function DesignerControlsRouter({ store, story, args, globals, updateArgs, resetArgs, updateGlobals, category, excludeCategory }: {
  store: StudioStateStore;
  story: { id: string; title?: string; initialArgs?: Record<string, unknown>; argTypes?: Record<string, DesignerArgType>; parameters?: Record<string, unknown> };
  args: Record<string, unknown>; globals: Record<string, unknown>;
  updateArgs: (args: Record<string, unknown>) => void; resetArgs: (keys?: string[]) => void; updateGlobals: (globals: Record<string, unknown>) => void;
  category?: string; excludeCategory?: string;
}) {
  const state = useStudio(store);
  const [role] = usePersistentState<StudioRole>("uxms.studio.role", "designer", ["designer", "developer", "admin"]);
  const [gradientError, setGradientError] = useState("");
  // The system's Foundations > Color opacity scale (live draft) drives every opacity-step dropdown.
  const scaleArg = Object.values(state.draft.stories ?? {}).find(stored => stored?.[OPACITY_SCALE_KEY] !== undefined)?.[OPACITY_SCALE_KEY];
  const opacityScale = useMemo(() => {
    try { return readOpacityScale(scaleArg) as number[]; } catch { return readOpacityScale(undefined) as number[]; }
  }, [scaleArg]);
  const params = story.parameters?.[PARAM_KEY] as StudioParameters | undefined;
  const foundationFields = store.ctx.foundations ?? FOUNDATION_FIELDS;
  // Foundation-bound controls edit the store's `foundations` layer; a design system that does not expose a token hides it.
  const exampleKeys = exampleControlKeys(story.parameters, args);
  const g = readStudioGlobals({ ...globals, ...appearanceOverride(args) });
  const defaultDensityConfig = { ...state.draft, foundations: withFoundationValue(state.draft.foundations, DENSITY_SHIFT_PATH, undefined) };
  const defaultDensityResolved = useMemo(() => compileTheme({
    themeId: panelTheme(store.ctx, g.theme), mode: g.mode, density: "comfortable",
  }, defaultDensityConfig, store.ctx), [store.ctx, defaultDensityConfig, g.theme, g.mode, args]);
  // The system Default (no density shift or density overrides) that every state's Auto value is derived from.
  const hasDensityOverrides = Object.values(story.argTypes ?? {}).some(type => (type as DesignerArgType).studioDensityOverride);
  const systemDensityResolved = useMemo(() => {
    if (!hasDensityOverrides) return defaultDensityResolved;
    let foundations = defaultDensityConfig.foundations;
    for (const density of DENSITY_STATES) for (const size of DENSITY_HEIGHT_SIZES) {
      foundations = withFoundationValue(foundations, densityHeightOverridePath(density, size), undefined);
      foundations = withFoundationValue(foundations, densityPaddingOverridePath(density, size), undefined);
    }
    return compileTheme({ themeId: panelTheme(store.ctx, g.theme), mode: g.mode, density: "comfortable" }, { ...defaultDensityConfig, foundations }, store.ctx);
  }, [hasDensityOverrides, defaultDensityResolved, store.ctx, defaultDensityConfig, g.theme, g.mode, args]);
  // Default Small/Medium/Large heights remain editable through their existing role controls.
  const hasRoles = Object.values(story.argTypes ?? {}).some(type => type.studioTokenRole);
  const roleResolutions = hasRoles ? { comfortable: defaultDensityResolved } : {};
  const roleBound = resolveTokenRoles(Object.fromEntries(Object.entries(story.argTypes ?? {}).filter(([key]) => !exampleKeys || exampleKeys.has(key))), roleResolutions, "comfortable", foundationFields);
  const declaredTypes = Object.fromEntries(Object.entries(roleBound)
    .filter(([, type]) => (!type.studioToken || foundationFields.has(type.studioToken)) && (!type.studioTokenSlot || store.ctx.slots.some(slot => slot.id === type.studioTokenSlot))));
  const boundPaths = boundFoundationPaths(declaredTypes);
  const boundSlots = boundSlotIds(declaredTypes);
  const hasPaletteControls = Object.values(declaredTypes).some(type => type.studioColorLabelKey);
  const hasSpacingScale = Object.values(declaredTypes).some(type => type.studioSpacingScale) && category !== "Content";
  const resolved = useMemo(() => compileTheme({ themeId: panelTheme(store.ctx, g.theme), mode: g.mode, density: g.density }, state.draft, store.ctx), [store.ctx, state.draft, g.theme, g.mode, g.density]);
  const densityPx = (path: string) => {
    const value = resolvedCssValue(systemDensityResolved, path);
    return value && /^\d+(?:\.\d+)?px$/.test(value) ? Number.parseFloat(value) : undefined;
  };
  const defaultControlHeights = DENSITY_HEIGHT_SIZES.map(size => densityPx(`semantic.size.control.${size}`)) as [number | undefined, number | undefined, number | undefined];
  const controlHeightLadder = [...systemDensityResolved.tokens.keys()]
    .filter(path => /^size\.control\.\d+$/.test(path))
    .map(path => densityPx(path))
    .filter((value): value is number => value !== undefined)
    .sort((a, b) => a - b);
  const resolvedDefaultHeights = defaultControlHeights.every((value): value is number => value !== undefined)
    ? defaultControlHeights as [number, number, number]
    : undefined;
  const spaceUnit = densityPx("grid.space-unit") ?? 4;
  const spacePx = (index: number) => densityPx(`space.${index}`) ?? index * spaceUnit;
  const defaultPaddingIndices = hasDensityOverrides ? densityDefaultPaddingIndices(step => spacePx(step)) : undefined;
  const densityOverrideValues = (kind: "height" | "padding", density: DensityState) => DENSITY_HEIGHT_SIZES.map(size => {
    const value = foundationValueAt(state.draft.foundations, kind === "height" ? densityHeightOverridePath(density, size) : densityPaddingOverridePath(density, size));
    return typeof value === "number" ? value : undefined;
  }) as [number | undefined, number | undefined, number | undefined];
  const themeId = panelTheme(store.ctx, g.theme);
  const boundCount = Object.keys(boundPaths).length;
  const draft = state.draft;
  // Design values ignore the foundations layer, so the memo only reruns when another layer or the target changes.
  const designValues = useMemo(() => boundCount ? foundationDesignValues({ themeId, mode: g.mode, density: g.density, contrast: g.contrast === "more" ? "more" : "standard" }, draft, store.ctx) : new Map<string, FoundationValue>(),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [boundCount, themeId, g.mode, g.density, g.contrast, draft.tokens, draft.properties, draft.recipes, draft.registry, draft.typography, draft.composition, store.ctx]);
  // Slot design values come from a compile without the bound slots' own values: the choice or step the design gives.
  const slotCount = Object.keys(boundSlots).length;
  const slotDesigns = useMemo(() => {
    const designs = new Map<string, SlotDesign>();
    if (!slotCount) return designs;
    const ids = new Set(Object.values(boundSlots));
    const tokens = Object.fromEntries(Object.entries(draft.tokens).filter(([id]) => !ids.has(id)));
    const base = compileTheme({ themeId, mode: g.mode, density: g.density, contrast: g.contrast === "more" ? "more" : "standard" }, { ...draft, tokens }, store.ctx);
    for (const slot of store.ctx.slots) if (ids.has(slot.id)) designs.set(slot.id, slotDesign(slot, base, slot.kind === "choice" ? store.ctx.choices.list(slot.category) : []));
    return designs;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotCount, themeId, g.mode, g.density, g.contrast, draft, store.ctx, args]);
  const backdrops = useTextBackdrops(Object.fromEntries(Object.entries(declaredTypes).flatMap(([key, type]) => type.studioTextContrast ? [[key, type.studioTextContrast]] : [])), story.id);
  const component = params?.component ? store.ctx.components.get(params.component) : undefined;
  const argTypes: Record<string, DesignerArgType> = useMemo(() => Object.fromEntries(Object.entries(declaredTypes).map(([key, declared]) => {
    // Schema-generated fields re-resolve live: the theme, mode and Studio draft decide the design default, token
    // values and swatches, and published gradients join the gradient choices.
    const live: LiveControlsContext = { ctx: store.ctx, component, resolved, themeId, configuration: state.draft, globals: g, args };
    let type = liveSchemaArgType(key, declared, live);
    if (type.studioDensityOverride) {
      const { kind, shift, size } = type.studioDensityOverride;
      const density = densityStateOf(shift);
      const overrides = { default: densityOverrideValues(kind, "default"), state: densityOverrideValues(kind, density) };
      const current = type.studioToken ? foundationValueAt(state.draft.foundations, type.studioToken) : undefined;
      if (kind === "height") {
        if (!resolvedDefaultHeights) throw new Error("Density height controls require all three Default control heights to resolve.");
        type = { ...type, ...densityOverridePresentation({ kind, shift, size }, resolvedDefaultHeights, controlHeightLadder, overrides, current, value => ({
          label: `size.control.${value} · ${value}px`, trigger: `${value}px`, description: `Primitive size.control.${value} · ${value}px.`,
        })) };
      } else {
        type = { ...type, ...densityOverridePresentation({ kind, shift, size }, defaultPaddingIndices!, DENSITY_PADDING_LADDER, overrides, current, value => ({
          label: `Space ${value} · ${spacePx(value)}px`, trigger: `${spacePx(value)}px`, description: `Space ${value} · ${value} × base unit · ${spacePx(value)}px horizontal padding.`,
        })) };
      }
    }
    if (type.studioToken) {
      const design = designValues.has(type.studioToken) ? { studioDefaultValue: designValues.get(type.studioToken) as number | readonly unknown[] } : {};
      // Dark mode expresses elevation through surface lightness, so shadow inputs are disabled there.
      const dark = g.mode === "dark" && type.studioEditor === "shadow"
        ? { studioReadOnly: true, description: "Dark mode shows elevation as surface lightness, not shadow. Switch to light mode to edit shadows." } : {};
      return [key, { ...type, ...design, ...dark }];
    }
    if (type.studioTokenSlot) {
      const slot = store.ctx.slots.find(candidate => candidate.id === type.studioTokenSlot)!;
      const design = slotDesigns.get(slot.id);
      if (slot.kind === "step") return [key, { ...type, ...(typeof design?.key === "number" ? { studioDefaultValue: design.key } : {}) }];
      return [key, { ...type, ...slotChoicePresentation(store.ctx.choices.list(slot.category), resolved), ...(type.studioOptionTokens ? optionTokenPresentation(type, resolved) : {}),
        ...(design?.key !== undefined ? { studioDefaultValue: design.key }
          : design?.label ? { studioDefaultLabel: design.label, studioDefaultTitle: `Design value · ${slot.targets["radius"] ?? Object.values(slot.targets)[0] ?? slot.id} · ${design.label}`, ...(design.shape ? { studioDefaultShape: design.shape } : {}), ...(design.shadow ? { studioDefaultShadow: design.shadow } : {}) } : {}) }];
    }
    return [key, liveTokenArgType(key, type, declaredTypes, live, backdrops[key])];
  })), [declaredTypes, component, store.ctx, resolved, themeId, state.draft, args, designValues, slotDesigns, defaultControlHeights.join(","), controlHeightLadder.join(","), defaultPaddingIndices?.join(","), spaceUnit, g.dir, g.fontExpressive, g.fontInformative, g.baselineFont, g.typeScale, JSON.stringify(g.fontWeights), backdrops]);
  const iconContext = {
    pack: (typeof state.draft.properties.global["iconPack"] === "string" ? state.draft.properties.global["iconPack"] : "lucide") as IconPack,
    weight: (typeof state.draft.properties.global["iconWeight"] === "string" ? state.draft.properties.global["iconWeight"] : "regular") as IconWeight,
  };
  const tokenHints = Object.fromEntries(Object.keys(argTypes).flatMap(key => {
    const foundation = boundPaths[key];
    if (foundation) {
      const value = resolvedCssValue(resolved, foundation);
      const roles = dependentsOf(resolved, foundation).length;
      return [[key, `${foundation}${value ? ` · ${value}` : ""} · used by ${roles} ${roles === 1 ? "role" : "roles"}`]];
    }
    const slot = boundSlots[key] ? store.ctx.slots.find(candidate => candidate.id === boundSlots[key]) : undefined;
    if (slot) {
      const target = slot.kind === "step" ? slot.target : slot.targets["radius"] ?? Object.values(slot.targets)[0]!;
      const value = resolvedCssValue(resolved, target);
      return [[key, `${target}${value ? ` · ${value}` : ""}`]];
    }
    const path = argTypes[key]?.studioSemanticColor?.token ?? (argTypes[key]?.studioShadeToken ? shadeTokenPath(argTypes[key]!.studioShadeToken!, args) : boundTokenPath(params?.component, key, store.ctx));
    const value = path ? resolvedCssValue(resolved, path) : undefined;
    return path ? [[key, `${path}${value ? ` · ${value}` : ""}`]] : [];
  }));
  const typographyTheme = store.ctx.themes.find(theme => theme.id === themeId) ?? store.ctx.themes[0]!;
  const typographyInitialArgs = Object.fromEntries(Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).map(([key, global]) => [key, TYPOGRAPHY_DEFAULTS[global]]));
  const typographyArgs = Object.fromEntries(Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).map(([key, global]) => [key, globals[global] ?? TYPOGRAPHY_DEFAULTS[global]]));
  const typographyArgTypes: Record<string, DesignerArgType> = { ...TYPOGRAPHY_ARG_TYPES };
  const availableFonts = store.ctx.fonts.list().filter(font => font.source.kind !== "metadata-only");
  const legacyFontOptions = [...(TYPOGRAPHY_ARG_TYPES.fontExpressive.options ?? []), ...(TYPOGRAPHY_ARG_TYPES.fontInformative.options ?? [])]
    .map(String).filter(value => value !== "auto");
  const fontOptions = ["auto", ...new Set([...legacyFontOptions, ...availableFonts.map(font => font.family)])];
  const fontLabels = Object.fromEntries(fontOptions.map(option => [option, option === "auto"
    ? "System default"
    : availableFonts.find(font => font.family === option)?.label ?? option]));
  for (const key of ["fontExpressive", "fontInformative"] as const) {
    typographyArgTypes[key] = { ...TYPOGRAPHY_ARG_TYPES[key], options: fontOptions, control: { type: "select", labels: fontLabels }, studioDropdown: true, studioFloatingDropdown: true };
  }
  const script = g.dir === "rtl" ? "arabic" : "latin";
  const roleFont = (role: string, setting: unknown) => {
    const selected = String(setting ?? "auto");
    const themeFontId = typographyTheme.typography.roles[role as keyof typeof typographyTheme.typography.roles][script];
    return selected === "auto"
      ? store.ctx.fonts.get(themeFontId)
      : availableFonts.find(font => font.family === selected || font.label === selected || font.id === selected);
  };
  const nativeSystem = store.ctx.profile.id === "solid" ? "solid" : undefined;
  const sourceFont = (kind: string) => nativeSystem && (kind === "expressive" || kind === "informative") ? NATIVE_SOURCE_FONTS[nativeSystem][script][kind] : undefined;
  for (const key of ["fontExpressive", "fontInformative"] as const) {
    const defaultFont = sourceFont(key === "fontExpressive" ? "expressive" : "informative") ?? roleFont(key === "fontExpressive" ? "display" : "body", "auto")?.family;
    typographyArgTypes[key] = { ...typographyArgTypes[key], studioDefaultValue: defaultFont };
  }
  const weightNames: Record<number, string> = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
  for (const style of TYPOGRAPHY_STYLE_WEIGHTS) {
    const fontSetting = style.fontKind === "expressive" || (themeId === "eden-mountain" && /^h[1-6]$/.test(style.id)) ? typographyArgs.fontExpressive : style.fontKind === "informative" ? typographyArgs.fontInformative : "auto";
    const strong = style.id.endsWith("-strong");
    const font = roleFont(style.role, String(fontSetting ?? "auto") === "auto" ? sourceFont(style.fontKind) ?? "auto" : fontSetting);
    const defaultWeight = strong ? strongTypographyWeight(g, store.ctx) : style.defaultWeight;
    const weights = [...new Set(font?.weights ?? [400, style.defaultWeight, 700])].sort((a, b) => a - b);
    const options = weights;
    const labels = Object.fromEntries(weights.map(weight => [String(weight), `${weightNames[weight] ?? "Weight"} · ${weight}`]));
    typographyArgTypes[style.key] = { name: style.label, options, control: { type: "select", labels }, studioDropdown: true, studioFloatingDropdown: true,
      studioDefaultValue: weights.includes(defaultWeight) ? defaultWeight : weights[0], table: { category: "Style weights" } };
  }
  const updateTypography = (next: Record<string, unknown>) => {
    const nextArgs = typographyArgsPatch(next, typographyArgs, themeId);
    const patch = Object.fromEntries(Object.entries(nextArgs).flatMap(([key, value]) => {
      const global = TYPOGRAPHY_CONTROL_GLOBALS[key as keyof typeof TYPOGRAPHY_CONTROL_GLOBALS];
      return global ? [[global, value]] : [];
    }));
    const { fontExpressive, fontInformative, typeScale, baselineFont, fontWeights } = readStudioGlobals({ ...globals, ...patch });
    store.setPreviewTypography({ fontExpressive, fontInformative, typeScale, baselineFont, ...(Object.keys(fontWeights).length ? { weights: fontWeights } : {}) });
    updateGlobals(patch);
  };
  const resetTypography = (keys?: string[]) => updateTypography(Object.fromEntries(
    Object.entries(typographyInitialArgs).filter(([key]) => !keys?.length || keys.includes(key))));
  const showTypography = !category && !hasPaletteControls && params?.typographyControls === true;
  const savedArgs = { ...story.initialArgs, ...state.saved?.stories?.[story.id] };
  const savedTypography: Record<string, unknown> = state.saved?.previewTypography ? typographyArgsFrom(state.saved.previewTypography, typographyInitialArgs) : typographyInitialArgs;
  // Bound keys never reach `config.stories`: their value lives in `foundations`.
  const storyTypes = storyArgTypes(argTypes);
  const { args: boundArgs, initialArgs: boundInitialArgs } = boundFoundationArgs(boundPaths, state.draft.foundations, designValues);
  const slotDesignKeys = new Map([...slotDesigns].flatMap(([id, design]) => design.key === undefined ? [] : [[id, design.key] as const]));
  const { args: slotArgs, initialArgs: slotInitialArgs } = boundSlotArgs(boundSlots, state.draft.tokens, slotDesignKeys);
  const fieldErrors = foundationFieldErrors(boundPaths, state.issues);
  const fieldWarnings = foundationFieldWarnings(boundPaths, state.issues);
  const validateField = (key: string, value: unknown): string | undefined => {
    const slot = boundSlots[key] ? store.ctx.slots.find(candidate => candidate.id === boundSlots[key]) : undefined;
    if (slot) return checkSlotEdit(slot, value, store.ctx.choices);
    const path = boundPaths[key];
    return path ? checkFoundationEdit(path, value, { fields: foundationFields, foundations: store.foundationsWithPending, tokens: store.state.draft.tokens, design: designValues }) : undefined;
  };
  const slotsUnsaved = Object.values(boundSlots).some(id => state.draft.tokens[id] !== store.baseline.tokens[id]);
  const foundationsUnsaved = slotsUnsaved || canonicalJson(pruneFoundations(state.draft.foundations)) !== canonicalJson(pruneFoundations(store.baseline.foundations)) ||
    canonicalJson(state.draft.spacing ?? {}) !== canonicalJson(store.baseline.spacing ?? {});
  const setStoryArgs = (next: ReturnType<typeof editableStoryArgs>) => {
    if (!Object.keys(next).length && !store.state.draft.stories?.[story.id]) return;
    store.setStoryArgs(story.id, next);
  };
  // Palette stories keep their args in the store draft (current synchronously); Storybook mirrors them through
  // StoryControlsSync. Other stories read Storybook's args as before.
  const latestBound = () => boundFoundationArgs(boundPaths, store.foundationsWithPending, designValues).args;
  const latestArgs = () => latestStoryArgs(store.state.draft.stories?.[story.id], args, storyTypes);
  const isPaletteKey = (key: string) => hasPaletteControls && key.startsWith("color_") && Boolean(storyTypes[key]);
  const currentStoryArgs = hasPaletteControls ? latestStoryArgs(state.draft.stories?.[story.id], args, storyTypes) : editableStoryArgs(args, storyTypes);
  const paletteDisplayArgs = hasPaletteControls ? Object.fromEntries(Object.keys(storyTypes).filter(isPaletteKey).map(key => [key, currentStoryArgs[key] ?? story.initialArgs?.[key]])) : {};
  const savedStoryArgs = editableStoryArgs(savedArgs, storyTypes);
  const saveFailed = Boolean(state.message?.startsWith("Save failed:"));
  const unsaved = foundationsUnsaved || canonicalJson(currentStoryArgs) !== canonicalJson(savedStoryArgs) ||
    (showTypography && canonicalJson(typographyArgs) !== canonicalJson(savedTypography));
  const saveChanges = () => {
    const next = hasPaletteControls ? latestArgs() : currentStoryArgs;
    if (argTypes[GRADIENT_KEY]?.studioGradients) {
      try {
        const definitions = readGradients(next[GRADIENT_KEY]);
        const sources = gradientSourcesFromControls({ ...next, ...latestBound() }, argTypes);
        validateGradientSources(definitions, sources, readOpacityScale(next.color_opacity_scale));
        store.setStoryArgs(story.id, next);
        store.saveGradients(story.id, gradientSnapshot(definitions, sources), actorFor(role === "admin" ? "admin" : "designer"));
        setGradientError("");
      } catch (cause) { setGradientError((cause as Error).message); }
      return;
    }
    setStoryArgs(next);
    if (showTypography) updateTypography(typographyArgs);
    store.save();
  };
  let savedGradientSnapshot: ReturnType<typeof gradientSnapshot> | undefined;
  let savedGradientError = "";
  if (argTypes[GRADIENT_KEY]?.studioGradients) {
    try { savedGradientSnapshot = gradientSnapshot(readGradients(savedArgs[GRADIENT_KEY]), gradientSourcesFromControls({ ...savedArgs, ...boundFoundationArgs(boundPaths, state.saved?.foundations, designValues).args }, argTypes)); }
    catch (cause) { savedGradientError = (cause as Error).message; }
  }
  const published = state.saved?.registry?.gradientSnapshot;
  const unpublished = savedGradientSnapshot?.definitions.some(g => !published?.definitions.some(old => old.id === g.id));
  const publishedUpdates = published && savedGradientSnapshot && gradientSnapshotSignature(published) !== gradientSnapshotSignature(gradientSnapshot(savedGradientSnapshot.definitions.filter(g => published.definitions.some(old => old.id === g.id)), savedGradientSnapshot.sources));
  const discardChanges = () => {
    const keys = new Set([...Object.keys(currentStoryArgs), ...Object.keys(savedStoryArgs)]);
    store.discardFoundations();
    store.discardSpacing();
    store.discardTokens(Object.values(boundSlots));
    setStoryArgs(savedStoryArgs);
    if (!hasPaletteControls) updateArgs(Object.fromEntries([...keys].map(key => [key, savedStoryArgs[key]])));
    if (showTypography) {
      store.setPreviewTypography(state.saved?.previewTypography);
      updateGlobals(Object.fromEntries(Object.entries(TYPOGRAPHY_CONTROL_GLOBALS).map(([key, global]) => [global, savedTypography[key]])));
    }
  };
  // "Add new shape" is the alternative to Save changes: the edited factors become a named custom shape and the global
  // factors return to their saved values.
  const customGeometry = params?.customShapes ? customShapeGeometry(argTypes, args, path => resolvedCssValue(resolved, path)) : undefined;
  const addCustomShape = (label: string): string | undefined => {
    if (!customGeometry) return "This story has no shape factors to add.";
    const height = Number.parseFloat(resolvedCssValue(resolved, "semantic.size.control.md") ?? "");
    if (!Number.isFinite(height) || height <= 0) return "The Medium control height does not resolve to a length.";
    let registration: ShapeRegistration;
    try { registration = customShapeRegistration(label, customGeometry, height); } catch (cause) { return (cause as Error).message; }
    const problem = store.customShapeError(registration);
    if (problem) return problem;
    discardChanges();
    return store.addCustomShape(registration, { save: true }) ? undefined : store.state.message;
  };
  return <DesignerSurface className="designer-controls-panel" data-testid="designer-controls-panel">
    <div className="designer-controls-scroll">
    <DesignerControls key={story.id} opacityScale={opacityScale} args={{ ...args, ...paletteDisplayArgs, ...boundArgs, ...slotArgs }} initialArgs={{ ...story.initialArgs, ...boundInitialArgs, ...slotInitialArgs }} argTypes={argTypes} globals={globals}
      spacingScale={hasSpacingScale ? { overrides: state.draft.spacing, unit: Number(resolvedCssValue(resolved, "grid.space-unit")?.replace("px", "") ?? 4), onChange: value => store.setSpacing(value) } : undefined}
      fieldErrors={fieldErrors} fieldWarnings={fieldWarnings} validateField={validateField}
      category={category} excludeCategory={excludeCategory} title={category} caption={category ? "" : undefined} hideCategoryHeadings={Boolean(category)}
      collapsibleCategories={hasCollapsibleControls(story.title)}
      resetLabel={category ? `Reset ${category.toLowerCase()}` : undefined} emptyMessage={category === "Content" ? "No editable content in this story." : undefined}
      onChange={allPatch => {
        const patch = Object.fromEntries(Object.entries(allPatch).filter(([key]) => !boundPaths[key] && !boundSlots[key]));
        for (const [key, value] of Object.entries(allPatch)) {
          const slotId = boundSlots[key];
          if (slotId) store.setToken(slotId, slotDesignKeys.get(slotId) === value ? undefined : value as string | number);
          const path = boundPaths[key];
          if (path) {
            const stored = typeof value === "string" ? value.toLowerCase() : value;
            store.setFoundationLive(path, sameFoundationValue(designValues.get(path), stored) ? undefined : stored as FoundationValue);
          }
        }
        if (!Object.keys(patch).length) return;
        // Palette edits go to the store draft only, computed from its latest state; StoryControlsSync mirrors them to
        // Storybook's args. Everything else is a plain Storybook args update that the sync captures.
        const palettePatch = Object.fromEntries(Object.entries(patch).filter(([key]) => isPaletteKey(key)));
        const otherPatch = Object.fromEntries(Object.entries(patch).filter(([key]) => !isPaletteKey(key)));
        if (Object.keys(palettePatch).length) setStoryArgs(applyArgsPatch(latestArgs(), palettePatch, storyTypes));
        if (Object.keys(otherPatch).length) updateArgs(otherPatch);
      }} onReset={allKeys => {
        const keys = allKeys?.filter(key => !boundPaths[key] && !boundSlots[key]);
        for (const key of allKeys ?? []) {
          if (boundPaths[key]) store.setFoundation(boundPaths[key]!, undefined);
          if (boundSlots[key]) store.setToken(boundSlots[key]!, undefined);
        }
        if (allKeys && !keys?.length) return;
        if (hasPaletteControls) {
          try {
            const base = latestArgs();
            const next: Record<string, unknown> = resetStoryArgs(base, keys, story.initialArgs ?? {}, storyTypes);
            if (argTypes[GRADIENT_KEY]?.studioGradients) {
              const sources = gradientSourcesFromControls({ ...next, ...latestBound() }, argTypes);
              const steps = readOpacityScale(next.color_opacity_scale);
              const definitions = readGradients(next[GRADIENT_KEY]);
              const valid = definitions.filter(g => [g.start, g.end].every(e => sources.some(s => s.id === e.source) && steps.includes(e.opacity)));
              const previous = readGradients(base[GRADIENT_KEY]);
              const blocked = store.gradientDeletionError(previous.filter(g => !valid.some(v => v.id === g.id)).map(g => g.id));
              if (blocked) { setGradientError(blocked); return; }
              next[GRADIENT_KEY] = JSON.stringify(valid);
            }
            setStoryArgs(editableStoryArgs(next, storyTypes));
            setGradientError(""); return;
          } catch (cause) { setGradientError((cause as Error).message); return; }
        }
        resetArgs(keys);
      }} tokenHints={tokenHints} onDeleteGradients={ids => store.gradientDeletionError(ids)} role={role} iconContext={iconContext} hideResetAction />
    {showTypography && <DesignerControls key={`typography-${story.id}`} args={typographyArgs} initialArgs={typographyInitialArgs}
      argTypes={typographyArgTypes} globals={globals} resetLabel="Reset typography" onChange={updateTypography} onReset={resetTypography}
      role={role} hideResetAction hideSearch />}
    </div>
    {!unsaved && (unpublished || publishedUpdates) && <div className="designer-panel-footer">
      <div className="designer-category-actions designer-gradient-publication-actions"><span className="designer-hint">{publishedUpdates ? "Saved preview differs from published choices." : "Save gradients, then publish reusable choices."}{role !== "admin" ? " New gradients are available once saved; an administrator must apply changes to existing ones." : ""}</span>
        <button type="button" className="designer-category-save" disabled={role !== "admin" || state.dirty} onClick={() => {
          if (!savedGradientSnapshot) return;
          store.saveGradients(story.id, savedGradientSnapshot, actorFor("admin"), Boolean(unpublished));
        }}>{unpublished ? "Publish" : "Save changes"}</button>
      </div>
    </div>}
    {(gradientError || savedGradientError) && <p className="designer-error" role="alert">{gradientError || savedGradientError}</p>}
    {unsaved && <div className="designer-panel-footer">
      {customGeometry && <AddShapeAction onAdd={addCustomShape} />}
      <div className="designer-category-actions">
        <button className="designer-category-reset" type="button" onClick={discardChanges}><UndoIcon aria-hidden="true" />Reset</button>
        <button className="designer-category-save" type="button" disabled={state.issues.some(issue => issue.severity === "error")} onClick={saveChanges}>Save changes</button>
      </div>
      {saveFailed && <p className="designer-hint" role="alert">{state.message}</p>}
    </div>}
    {!unsaved && saveFailed && <p className="designer-hint" role="alert">{state.message}</p>}
    {/* Success is announced politely; the action bar leaving and the toolbar's "Content saved" already show it visually. */}
    <p className="designer-visually-hidden" role="status" aria-live="polite">{saveFailed ? "" : state.message ?? ""}</p>
  </DesignerSurface>;
}

const Root = styled(DesignerSurface)(({ theme }) => ({
  "@keyframes uxms-controller-enter": {
    from: { opacity: 0, translate: "0 6px" },
    to: { opacity: 1, translate: "0 0" },
  },
  ".module, .changes, .composition-node, .code-block": { animation: "uxms-controller-enter 220ms cubic-bezier(.22, 1, .36, 1) both" },
  "button, select, input, textarea, .segmented label, .swatch": { transition: "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease, translate 160ms ease" },
  "button:not(:disabled):active": { translate: "0 1px" },
  "input:focus, textarea:focus, select:focus": { boxShadow: `0 0 0 1px ${theme.color.secondary}` },
  '&[data-uxms-motion="reduce"], &[data-uxms-motion="reduce"] *': { animation: "none !important", transition: "none !important", translate: "none !important" },
  "@media (prefers-reduced-motion: reduce)": {
    '&:not([data-uxms-motion="no-preference"]), &:not([data-uxms-motion="no-preference"]) *': { animation: "none !important", transition: "none !important", translate: "none !important" },
  },
  padding: "12px 16px 32px",
  fontSize: 13,
  color: theme.color.defaultText,
  h2: { fontSize: 13, fontWeight: 700, margin: "20px 0 8px", textTransform: "uppercase", letterSpacing: "0.04em" },
  ".bar": { display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", paddingBottom: 12, borderBottom: `1px solid ${theme.appBorderColor}` },
  ".name": { fontSize: 15, fontWeight: 700, border: "1px solid transparent", background: "transparent", color: "inherit", padding: "2px 4px" },
  ".name:hover, .name:focus": { borderColor: theme.appBorderColor },
  ".meta": { marginInlineStart: 8, color: theme.textMutedColor },
  ".status": { flexBasis: "100%", margin: 0, minHeight: 18, color: theme.textMutedColor },
  ".actions": { display: "flex", flexWrap: "wrap", gap: 8 },
  "button, select, input, textarea": { font: "inherit", color: theme.color.defaultText, background: theme.background.content, border: `1px solid ${theme.appBorderColor}`, borderRadius: 4, padding: "4px 8px", maxWidth: "100%", transition: "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease, translate 160ms ease" },
  "button:not(:disabled)": { cursor: "pointer" },
  "button:disabled": { opacity: 0.5 },
  "button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible, pre:focus-visible": { outline: `2px solid ${theme.color.secondary}`, outlineOffset: 1 },
  ".grid": { display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))" },
  ".row": { display: "grid", gridTemplateColumns: "minmax(110px, 140px) 1fr", gap: 8, alignItems: "center", padding: "4px 0" },
  ".row > label, .row > .label": { color: theme.textMutedColor },
  ".control": { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", minWidth: 0 },
  ".control select, .control input[type=search]": { flex: "1 1 140px", minWidth: 0 },
  ".segmented": { gap: 4, padding: 4, borderRadius: 12, border: "1px solid var(--studio-line)" },
  ".segmented label": { border: `1px solid ${theme.appBorderColor}`, padding: "3px 8px", cursor: "pointer", marginInlineEnd: -1 },
  ".segmented label.on": { background: theme.color.secondary, color: theme.color.lightest, borderColor: theme.color.secondary },
  ".segmented input": { position: "absolute", opacity: 0, width: 1, height: 1 },
  ".segmented label:focus-within": { outline: `2px solid ${theme.color.secondary}`, outlineOffset: 1 },
  ".step input[type=range]": { flex: "1 1 140px", padding: 0, border: 0, accentColor: "#174ea6" },
  ".step input[type=number]": { width: 84 },
  ".step output": { minWidth: 90, fontVariantNumeric: "tabular-nums" },
  ".select-with-swatch": { display: "flex", alignItems: "center", gap: 6, flex: "1 1 160px", minWidth: 0 },
  ".swatch": { display: "inline-block", width: 16, height: 16, borderRadius: 3, border: `1px solid ${theme.appBorderColor}`, flex: "none", verticalAlign: "middle", marginInlineEnd: 6 },
  ".muted": { color: theme.textMutedColor },
  ".inspector": { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  ".inspector caption": { textAlign: "start", color: theme.textMutedColor, padding: "4px 0" },
  ".inspector th, .inspector td": { textAlign: "start", padding: "4px 8px 4px 0", borderBottom: `1px solid ${theme.appBorderColor}`, verticalAlign: "top" },
  ".chain": { color: theme.textMutedColor, wordBreak: "break-word" },
  ".badge": { display: "inline-block", padding: "0 6px", borderRadius: 8, border: `1px solid ${theme.appBorderColor}`, fontSize: 11 },
  ".layer-instance, .layer-override": { background: theme.color.secondary, color: theme.color.lightest },
  ".issues": { paddingInlineStart: 18 },
  ".issues .error, .error": { color: theme.color.negativeText },
  ".issues .warning": { color: theme.color.warningText },
  ".code": { maxHeight: 280, overflow: "auto", background: theme.background.hoverable, padding: 8, fontSize: 11 },
  ".composition-workspace": { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20, alignItems: "start" },
  ".composition-workspace h3, section > div > h3": { fontSize: 12, margin: "12px 0 8px" },
  ".composition-node": { border: `1px solid ${theme.appBorderColor}`, borderRadius: 5, padding: 10, margin: "8px 0", minWidth: 0 },
  ".composition-node > header": { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
  ".composition-slot": { border: `1px solid ${theme.appBorderColor}`, borderRadius: 4, padding: 8, margin: "8px 0 0", minWidth: 0 },
  ".composition-slot legend": { padding: "0 4px", fontWeight: 600 },
  ".composition-slot p": { margin: "2px 0 6px" },
  ".composition-node label, .composition-add label": { display: "grid", gap: 4, minWidth: 0, color: theme.textMutedColor },
  ".composition-node textarea, .composition-node input, .composition-node select, .composition-add select": { width: "100%", boxSizing: "border-box" },
  ".composition-add": { display: "flex", alignItems: "end", gap: 8, marginTop: 8 },
  ".composition-add label": { flex: "1 1 auto" },
  ".composition-preview": { minHeight: 150, padding: 16, border: `1px solid ${theme.appBorderColor}`, borderRadius: 5, background: theme.background.hoverable, overflow: "auto" },
  ".composition-preview .uxms-root": { minHeight: 110, padding: 8 },
  ".composition-preview .uxms-card": { maxWidth: 420 },
  ".composition-preview .uxms-input": { maxWidth: 420 },
  ".composition-media": { minHeight: 120, aspectRatio: "16 / 9", borderRadius: 4, background: "var(--uxms-semantic-gradient-brand)" },
  ".composition-layout": { display: "flex", gap: 12, flexWrap: "wrap" },
  ".composition-layout--stack": { flexDirection: "column" },
  ".composition-layout--grid": { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" },
  ".composition-layout-node": { borderStyle: "dashed" },
  ".composition-layout-node > legend": { fontWeight: 600, padding: "0 4px" },
  ".node-actions": { display: "inline-flex", gap: 4, flexWrap: "wrap" },
  ".node-actions button": { padding: "0 6px" },
  ".node-properties": { margin: "6px 0" },
  ".node-properties > summary": { cursor: "pointer", color: theme.textMutedColor },
  ".composition-unknown": { padding: 12, border: `1px dashed ${theme.appBorderColor}`, color: theme.textMutedColor },
  ".success": { color: theme.color.positiveText },
  ".warning": { color: theme.color.warningText },
  ".code-block": { margin: "8px 0" },
  ".code-block figcaption": { display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 600, marginBottom: 4 },
  ".release-published": { background: theme.color.positive, color: theme.color.lightest, borderColor: theme.color.positive },
  ".release-approved": { borderColor: theme.color.positive, color: theme.color.positiveText },
  ".release-rejected": { borderColor: theme.color.negative, color: theme.color.negativeText },
  "td.actions": { display: "flex", flexWrap: "wrap", gap: 4 },
  ".workspace": { display: "grid", gridTemplateColumns: "minmax(150px, 190px) minmax(0, 1fr)", gap: 20, alignItems: "start", marginTop: 12 },
  ".module, .modules, .bar": { border: "1px solid var(--studio-line)", borderRadius: 16, padding: 16, background: "var(--studio-surface)", boxShadow: "0 8px 28px #142c5912, inset 0 1px 0 #ffffff66" },
  "@supports (backdrop-filter: blur(20px))": { ".module, .modules, .bar": { background: theme.base === "dark" ? "#172033e8" : "#fffffff0", backdropFilter: "blur(18px) saturate(140%)" } },
  "@media (prefers-reduced-transparency: reduce)": { ".module, .modules, .bar": { background: "var(--studio-surface)", backdropFilter: "none" } },
  "@media (forced-colors: active)": { ".module, .modules, .bar": { background: "Canvas", color: "CanvasText", boxShadow: "none", backdropFilter: "none" } },
  ".choice-tiles": { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,150px),1fr))", width: "100%", gap: 8 },
  ".choice-tiles label": { position: "relative", display: "block", cursor: "pointer", border: "1px solid var(--studio-line)", borderRadius: 10, padding: 10, minHeight: 44, overflowWrap: "anywhere" },
  ".choice-tiles label.on": { outline: "2px solid #174ea6", outlineOffset: 1 },
  ".choice-tiles label:focus-within": { outline: "2px solid #0969da", outlineOffset: 3 },
  ".choice-tiles input": { position: "absolute", opacity: 0, width: 1, height: 1, padding: 0, margin: 0 },
  ".choice-detail": { display: "block", fontSize: 10, lineHeight: 1.5, marginTop: 4, overflowWrap: "anywhere" },
  "@container (max-width: 640px)": { ".workspace": { gridTemplateColumns: "1fr" }, ".row": { gridTemplateColumns: "minmax(0, 1fr)" } },
  ".modules": { position: "sticky", top: 0, display: "grid", gap: 10 },
  ".module-family h2": { margin: "0 0 4px", fontSize: 11, color: theme.textMutedColor },
  ".module-family ul": { listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 2 },
  ".module-family button": { width: "100%", textAlign: "start", border: "1px solid transparent", background: "transparent" },
  ".module-family button:hover": { background: theme.background.hoverable },
  ".module-family button[aria-current=true]": { background: theme.color.secondary, color: theme.color.lightest, borderColor: theme.color.secondary, fontWeight: 700 },
  ".module > h2": { marginTop: 0 },
  ".module > h2 + p": { marginTop: 0 },
  ".link": { border: 0, padding: 0, background: "transparent", color: theme.color.negativeText, textDecoration: "underline" },
  ".palettes td": { padding: 2 },
  ".palettes .swatch": { width: 20, height: 20, margin: 0 },
  ".icon-grid, .shape-grid": { listStyle: "none", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 },
  ".icon-grid li, .shape-grid li": { display: "grid", justifyItems: "center", gap: 4, padding: 8, border: `1px solid ${theme.appBorderColor}`, borderRadius: 4, textAlign: "center", fontSize: 11, minWidth: 0 },
  ".icon-grid code, .shape-grid code": { wordBreak: "break-all" },
  ".shape-sample": { display: "block", width: 72, height: 48, background: theme.color.secondary },
  "details.admin": { marginTop: 20, borderTop: `1px solid ${theme.appBorderColor}`, paddingTop: 8 },
  "details.admin > summary": { fontWeight: 700, cursor: "pointer" },
  "tr[aria-current=true] th": { fontWeight: 700 },
  ".admin-grid": { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 20, alignItems: "start" },
  ".admin-form": { border: `1px solid ${theme.appBorderColor}`, borderRadius: 5, padding: 12, minWidth: 0 },
  ".admin-form h3": { fontSize: 12, margin: "0 0 8px" },
  ".admin-form fieldset": { border: 0, padding: "4px 0", margin: 0 },
  ".ramp": { listStyle: "none", padding: 0, margin: "8px 0", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 4, fontSize: 11 },
  ".shape-preview": { width: 160, height: 72, margin: "8px 0", background: theme.color.secondary },
  ".icon-preview": { minHeight: 36, color: theme.color.defaultText },
  textarea: { width: "100%", display: "block", margin: "6px 0" },
  ".sr-only": { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" },
  /* Simplified shell: experience switch, steps, start tasks, changes, main/more. */
  ".primary:not(:disabled)": { background: theme.color.secondary, color: theme.color.lightest, borderColor: theme.color.secondary, fontWeight: 700 },
  ".experience": { flexBasis: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, color: theme.textMutedColor },
  ".experience select": { maxWidth: 360 },
  ".experience .segmented": { display: "inline-flex" },
  ".overflow": { position: "relative" },
  ".overflow > summary": { listStyle: "none", cursor: "pointer", border: `1px solid ${theme.appBorderColor}`, borderRadius: 4, padding: "4px 8px" },
  ".overflow > summary::-webkit-details-marker": { display: "none" },
  ".overflow[open] > button": { position: "absolute", insetInlineEnd: 0, top: "calc(100% + 4px)", zIndex: 2, whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(0,0,0,.15)" },
  ".changes-badge": { borderRadius: 12, fontWeight: 700, borderColor: theme.color.secondary, color: theme.color.secondary },
  ".changes": { flexBasis: "100%", border: `1px solid ${theme.appBorderColor}`, borderRadius: 5, padding: "4px 12px", maxHeight: 220, overflow: "auto" },
  ".changes ul": { listStyle: "none", margin: 0, padding: 0 },
  ".changes li": { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "4px 0", borderBottom: `1px solid ${theme.appBorderColor}` },
  ".changes li:last-child": { borderBottom: 0 },
  ".home": { width: "100%", textAlign: "start", fontWeight: 700 },
  ".home[aria-current=true]": { background: theme.color.secondary, color: theme.color.lightest, borderColor: theme.color.secondary },
  ".steps": { listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4 },
  ".steps > li > button": { width: "100%", textAlign: "start", border: "1px solid transparent", background: "transparent", fontWeight: 600 },
  ".steps > li > button[aria-current=step]": { borderColor: theme.appBorderColor, background: theme.background.hoverable },
  ".steps ul": { listStyle: "none", margin: "2px 0 6px", padding: 0, paddingInlineStart: 26, display: "grid", gap: 2 },
  ".steps ul button": { width: "100%", textAlign: "start", border: "1px solid transparent", background: "transparent" },
  ".steps ul button:hover": { background: theme.background.hoverable },
  ".steps ul button[aria-current=true]": { background: theme.color.secondary, color: theme.color.lightest, borderColor: theme.color.secondary, fontWeight: 700 },
  ".step-number": { display: "inline-grid", placeItems: "center", width: 18, height: 18, borderRadius: 9, border: `1px solid currentColor`, fontSize: 11, marginInlineEnd: 4 },
  ".hint": { fontSize: 11, margin: 0 },
  ".tasks": { listStyle: "none", padding: 0, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))" },
  ".tasks button": { width: "100%", height: "100%", display: "grid", gap: 6, alignContent: "start", textAlign: "start", padding: 14, borderRadius: 6 },
  ".tasks button:hover": { borderColor: theme.color.secondary },
  ".tasks strong": { fontSize: 14 },
  ".next-step": { marginTop: 24, paddingTop: 12, borderTop: `1px solid ${theme.appBorderColor}`, display: "flex", justifyContent: "flex-end" },
  ".module-checks": { marginTop: 20, paddingTop: 8, borderTop: `1px solid ${theme.appBorderColor}` },
  ".module-checks h3": { fontSize: 12, margin: "4px 0" },
  ".fix": { marginInlineStart: 6, padding: "0 6px" },
  "details.more": { margin: "8px 0" },
  "details.more > summary, details > summary": { cursor: "pointer", color: theme.textMutedColor, padding: "4px 0" },
  ".link-button": { border: 0, padding: 0, background: "transparent", color: theme.color.secondary, textDecoration: "underline" },
  ".following": { margin: "4px 0 8px" },
  ".technical .dev-id": { display: "block", fontSize: 10, color: theme.textMutedColor, margin: "-2px 0 4px", wordBreak: "break-all" },
  ".presets": { border: `1px solid ${theme.appBorderColor}`, borderRadius: 6, padding: "8px 12px 12px", margin: "0 0 12px" },
  ".presets legend": { fontWeight: 700, padding: "0 4px" },
  ".preset-grid": { display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))" },
  ".preset": { display: "grid", gap: 4, justifyItems: "start", textAlign: "start", padding: 10, borderRadius: 6 },
  ".preset[aria-pressed=true]": { borderColor: theme.color.secondary, boxShadow: `inset 0 0 0 1px ${theme.color.secondary}` },
  ".preset-sample": { width: 48, height: 24, border: `1px solid ${theme.appBorderColor}` },
}));

addons.register(ADDON_ID, (api) => {
  const channel = api.getChannel?.() ?? addons.getChannel();
  let storage: KeyValueStorage;
  try {
    storage = window.localStorage;
  } catch {
    storage = {
      getItem: () => null,
      setItem: () => { throw new Error("Browser storage is unavailable. Export JSON to keep this configuration."); },
      removeItem: () => { throw new Error("Browser storage is unavailable."); },
    };
  }
  const iconLookup = { has: hasIconAlias };
  // localStorage "uxms.configServer" overrides the server URL; an empty value disables detection.
  let serverUrl: string | undefined = DEFAULT_CONFIG_SERVER_URL;
  try {
    const override = storage.getItem("uxms.configServer");
    if (override !== null) serverUrl = override || undefined;
  } catch {
    // Storage may be unavailable; keep the default URL.
  }
  // Drafts also go to the config server live channel.
  const live = new LivePublisher(serverUrl);
  const contexts: Record<DesignSystemId, StudioContext> = {
    studio: ctx,
    solid: createDesignSystemContext("solid", iconLookup),
  };
  // A drag edits many times a second; the preview and the config server get the latest draft once per frame.
  const broadcasts = frameBatched<string, StudioConfiguration>((systemId, configuration) => {
    channel.emit(EVENTS.CONFIG, { systemId, configuration });
    live.push(systemId, configuration);
  });
  const stores = Object.fromEntries(Object.entries(contexts).map(([systemId, context]) => [
    systemId,
    new StudioStateStore(context, storage, (configuration) => broadcasts.push(systemId, configuration)),
  ])) as Record<DesignSystemId, StudioStateStore>;
  const releases = Object.fromEntries(Object.entries(stores).map(([systemId, store]) => {
    // Connected lazily by the panel, so only the design system in view probes for the server.
    return [systemId, ReleaseManager.forBrowser(store, storage, serverUrl)];
  })) as Record<DesignSystemId, ReleaseManager>;
  channel.on(EVENTS.REQUEST_CONFIG, (request?: { systemId?: DesignSystemId }) => (stores[request?.systemId ?? "studio"] ?? stores.studio!).publish());
  addons.add(GRID_TOOL_ID, {
    type: types.TOOL,
    title: "Grid",
    match: ({ viewMode }) => viewMode === "story",
    render: () => <GridTool />,
  });
  addons.add(MEASURE_TOOL_ID, {
    type: types.TOOL,
    title: "Measure",
    match: ({ viewMode }) => viewMode === "story",
    render: () => <MeasureTool />,
  });
  addons.add(MODE_TOOL_ID, {
    type: types.TOOL,
    title: "Preview mode",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => <PreviewModeTool />,
  });
  addons.add(LANGUAGE_TOOL_ID, {
    type: types.TOOL,
    title: "Preview language",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => <PreviewLanguageTool />,
  });
  addons.add(PREVIEW_TOOL_ID, {
    type: types.TOOL,
    title: "Preview as",
    match: ({ viewMode }) => viewMode === "story" || viewMode === "docs",
    render: () => <PreviewAsTool />,
  });
  addons.add(EDIT_TOOL_ID, {
    type: types.TOOL,
    title: "Edit elements",
    match: ({ viewMode }) => viewMode === "story",
    render: () => <EditElementsTool />,
  });
  addons.add("controls", {
    type: types.PANEL,
    title: "Controls",
    match: ({ viewMode }) => viewMode === "story",
    render: ({ active }) => {
      useStorybookState();
      const [args = {}, updateArgs, resetArgs] = useArgs();
      const [globals, updateGlobals] = useGlobals();
      const story = api.getCurrentStoryData();
      if (!story || story.type !== "story" || !story.prepared) return null;
      const params = story.parameters?.[PARAM_KEY] as StudioParameters | undefined;
      const store = stores[params?.system ?? "studio"] ?? stores.studio;
      return <AddonPanel active={Boolean(active)}><NestedControls store={store} story={story} args={args} globals={globals} updateArgs={updateArgs}
        onPick={() => api.setSelectedPanel("controls")}><DesignerControlsRouter store={store} story={story} args={args} globals={globals}
  updateArgs={updateArgs} resetArgs={resetArgs} updateGlobals={updateGlobals} excludeCategory="Content" /></NestedControls></AddonPanel>;
    },
  });
  addons.add(`${ADDON_ID}/shape-editor`, {
    type: types.PANEL,
    title: "Shape editor",
    match: ({ viewMode }) => viewMode === "story" && (api.getCurrentStoryData()?.parameters?.[PARAM_KEY] as StudioParameters | undefined)?.shapeEditor === true,
    render: ({ active }) => {
      useStorybookState();
      const story = api.getCurrentStoryData();
      const params = story?.parameters?.[PARAM_KEY] as StudioParameters | undefined;
      if (!story || story.type !== "story" || !params?.shapeEditor) return null;
      const system = params.system ?? "studio";
      return <AddonPanel active={Boolean(active)}><ShapeEditorPanel store={stores[system] ?? stores.studio} releases={releases[system]} /></AddonPanel>;
    },
  });
  addons.add(CONTENT_PANEL_ID, {
    type: types.PANEL,
    title: "Content",
    match: ({ viewMode }) => viewMode === "story",
    render: ({ active }) => {
      useStorybookState();
      const [args = {}, updateArgs, resetArgs] = useArgs();
      const [globals, updateGlobals] = useGlobals();
      const story = api.getCurrentStoryData();
      if (!story || story.type !== "story" || !story.prepared) return null;
      const params = story.parameters?.[PARAM_KEY] as StudioParameters | undefined;
      const store = stores[params?.system ?? "studio"] ?? stores.studio;
      return <AddonPanel active={Boolean(active)}><DesignerControlsRouter store={store} story={story} args={args} globals={globals}
        updateArgs={updateArgs} resetArgs={resetArgs} updateGlobals={updateGlobals} category="Content" /></AddonPanel>;
    },
  });
  addons.add(DOCUMENTATION_PANEL_ID, {
    type: types.PANEL,
    title: "Documentation",
    match: ({ viewMode }) => viewMode === "story",
    render: ({ active }) => {
      useStorybookState();
      const story = api.getCurrentStoryData();
      if (!story || story.type !== "story" || !story.prepared) return null;
      const params = story.parameters?.[PARAM_KEY] as StudioParameters | undefined;
      const store = stores[params?.system ?? "studio"] ?? stores.studio;
      const documentationStory: DocumentationStory = {
        id: story.id,
        title: story.title,
        name: story.name,
        args: story.initialArgs,
        parameters: story.parameters,
        argTypes: story.argTypes as DocumentationStory["argTypes"],
      };
      return <AddonPanel active={Boolean(active)}><DocumentationPanel key={`${store.baseCtx.profile.id}:${story.id}`} store={store} story={documentationStory} active={Boolean(active)} /></AddonPanel>;
    },
  });
  addons.add(`${ADDON_ID}/save-content`, {
    type: types.TOOL,
    title: "Save content",
    match: ({ viewMode }) => viewMode === "story",
    render: () => {
      useStorybookState();
      const story = api.getCurrentStoryData();
      if (!story || story.type !== "story" || !story.prepared) return null;
      const params = story.parameters?.[PARAM_KEY] as StudioParameters | undefined;
      if (params?.disable) return null;
      const store = stores[params?.system ?? "studio"] ?? stores.studio;
      return <StoryContentControls key={`${store.baseCtx.profile.id}:${story.id}`} store={store} initialArgs={story.initialArgs ?? {}} argTypes={storyArgTypes((story.argTypes ?? {}) as Record<string, DesignerArgType>)} />;
    },
  });
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: "Studio",
    paramKey: PARAM_KEY,
    match: ({ viewMode }) => viewMode === "story",
    render: ({ active }) => (
      <AddonPanel active={Boolean(active)}>
        <StudioPanelRouter stores={stores} releases={releases} />
      </AddonPanel>
    ),
  });
});
