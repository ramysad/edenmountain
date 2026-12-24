import {
  ConfigurationStore,
  canonicalJson,
  configurationHash,
  compileTheme,
  exportConfigurationJson,
  extendStudioContext,
  importConfigurationJson,
  storageKeyForProfile,
  type KeyValueStorage,
  type SavedVersion,
  type StudioContext,
} from "@uxms/configuration-compiler";
import {
  createEmptyConfiguration,
  extendValidationContext,
  mergeRegistryExtensions,
  paletteExtension,
  removeRegistration,
  shapeExtension,
  validateConfiguration,
  type RegistryExtensions,
  type ShapeRegistration,
  type FontRoleId,
  type TypographyOverrides,
  type StudioConfiguration,
  type ValidationIssue,
  type StoryArgs,
  type StoryDocumentation,
  type PreviewTypography,
  GRADIENT_KEY, readGradients, gradientUsages, gradientSnapshot, replaceGradientRegistration, type GradientSnapshot,
} from "@uxms/validation-engine";
import { foundationValueAt, pruneFoundations, spacingScaleError, SPACE_MULTIPLIERS, withFoundationValue, type Actor, type FoundationOverrides, type FoundationValue, type SpacingOverrides } from "@uxms/token-registry";
import { scheduleFrame } from "./frame-batch.js";

/** Global palette slots and the colour seeds that define the same ramp; setting one clears the other. */
export const PALETTE_SLOT_SEEDS: Readonly<Record<string, string>> = { "accent-palette": "brand.accent.500", "neutral-palette": "brand.neutral.500" };
const PALETTE_SEED_SLOTS: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(PALETTE_SLOT_SEEDS).map(([slot, seed]) => [seed, slot]));
import type { FontDefinition } from "@uxms/typography-engine";
import type { BrandIconDefinition } from "@uxms/icon-engine";
import type { AuthoredComponentDefinition, CompositionNode } from "@uxms/composition-engine";
import type { PropertyValue } from "@uxms/property-registry";

export type LoadState = "default" | "restored" | "storage-error";

export interface StudioState {
  draft: StudioConfiguration;
  /** Last saved version (undefined when nothing has been saved yet). */
  saved: StudioConfiguration | undefined;
  dirty: boolean;
  loadState: LoadState;
  issues: ValidationIssue[];
  history: SavedVersion[];
  message: string | undefined;
}

export const DEFAULT_CONFIGURATION_ID = "studio";

function publishedGradientState(registry: RegistryExtensions | undefined) {
  const colors = registry?.tokens?.color;
  const gradients = registry?.tokens?.gradient;
  return {
    snapshot: registry?.gradientSnapshot,
    colors: colors && typeof colors === "object" && !("$value" in colors) ? colors["studio-gradient"] : undefined,
    gradients: gradients && typeof gradients === "object" && !("$value" in gradients) ? gradients.studio : undefined,
    choices: (registry?.choices ?? []).filter(choice => choice.id.startsWith("gradient.studio-") || choice.tags?.includes("studio-gradient")),
  };
}

/**
 * Framework-free state container for the Studio panel. The draft is the live configuration
 * broadcast to the preview; saving writes a new revision to versioned storage.
 */
export class StudioStateStore {
  #state: StudioState;
  #listeners = new Set<(state: StudioState) => void>();
  readonly #store: ConfigurationStore;

  #baseCtx: StudioContext;

  /** Registries without the draft's registrations (replaced when the system's token sets change). */
  get baseCtx(): StudioContext {
    return this.#baseCtx;
  }

  constructor(
    ctx: StudioContext,
    storage: KeyValueStorage,
    private readonly broadcast: (config: StudioConfiguration) => void = () => {},
  ) {
    this.#baseCtx = ctx;
    this.#store = new ConfigurationStore(storage, storageKeyForProfile(ctx.profile));
    let saved: StudioConfiguration | undefined;
    let loadState: LoadState = "default";
    try {
      saved = this.#store.loadActive();
      if (saved?.systemId && saved.systemId !== ctx.profile.id) throw new Error("stored profile mismatch");
      if (saved?.profileVersion !== undefined && saved.profileVersion !== ctx.profile.profileVersion) throw new Error("stored profile version mismatch");
      if (saved) saved = this.#scope(saved);
      if (saved) loadState = "restored";
    } catch {
      saved = undefined;
      loadState = "storage-error";
    }
    const draft = saved ?? this.#empty();
    this.#state = this.#derive({ draft, saved, loadState, message: undefined });
  }

  /** Registries including the draft's administrator registrations. */
  get ctx(): StudioContext {
    return extendStudioContext(this.baseCtx, this.#state?.draft.registry);
  }

  #empty(name = `${this.ctx.profile.name} configuration`): StudioConfiguration {
    return this.#scope(createEmptyConfiguration(DEFAULT_CONFIGURATION_ID, name));
  }

  #scope(config: StudioConfiguration): StudioConfiguration {
    return { ...config, systemId: this.ctx.profile.id, profileVersion: this.ctx.profile.profileVersion };
  }

  #derive(partial: Pick<StudioState, "draft" | "saved" | "loadState" | "message">): StudioState {
    const { draft, saved } = partial;
    let history: SavedVersion[] = [];
    try {
      history = this.#store.history(draft.id);
    } catch {
      history = [];
    }
    return {
      ...partial,
      dirty: configurationHash(draft) !== (saved ? configurationHash(saved) : configurationHash(this.#empty())),
      issues: validateConfiguration(draft, this.ctx),
      history,
    };
  }

  get state(): StudioState {
    return this.#state;
  }

  subscribe(listener: (state: StudioState) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #set(partial: Partial<Pick<StudioState, "draft" | "saved" | "loadState" | "message">>) {
    const next = { draft: this.#state.draft, saved: this.#state.saved, loadState: this.#state.loadState, message: undefined, ...partial };
    const draftChanged = next.draft !== this.#state.draft;
    this.#state = this.#derive(next);
    if (draftChanged) this.broadcast(this.#state.draft);
    this.#listeners.forEach((l) => l(this.#state));
  }

  /** Re-sends the draft (e.g. when a preview iframe boots). */
  publish() {
    this.broadcast(this.#state.draft);
  }

  /**
   * Swaps the registries for the same profile, for example when a token set is added at runtime. The draft is kept
   * and re-validated against the new themes; listeners are notified so the panel re-renders.
   */
  replaceContext(ctx: StudioContext) {
    if (ctx === this.#baseCtx) return;
    if (ctx.profile.id !== this.#baseCtx.profile.id) throw new Error(`replaceContext expects profile "${this.#baseCtx.profile.id}", got "${ctx.profile.id}"`);
    this.#baseCtx = ctx;
    this.#state = this.#derive({ draft: this.#state.draft, saved: this.#state.saved, loadState: this.#state.loadState, message: this.#state.message });
    this.#listeners.forEach((l) => l(this.#state));
  }

  update(mutate: (draft: StudioConfiguration) => StudioConfiguration) {
    this.#set({ draft: mutate(this.#state.draft) });
  }

  setToken(slotId: string, value: string | number | undefined) {
    const seed = value === undefined ? undefined : PALETTE_SLOT_SEEDS[slotId] ?? (slotId.startsWith("icon-size-") ? `size.icon.${slotId.slice("icon-size-".length)}` : undefined);
    if (seed) this.#pendingFoundations.delete(seed);
    this.update((d) => {
      const tokens = { ...d.tokens };
      if (value === undefined) delete tokens[slotId];
      else tokens[slotId] = value;
      // Palette choice and seed colour are alternatives for the same ramp: choosing one drops the other.
      const foundations = seed && foundationValueAt(d.foundations, seed) !== undefined ? withFoundationValue(d.foundations, seed, undefined) : d.foundations;
      if (foundations === d.foundations) return { ...d, tokens };
      const { foundations: _previous, ...rest } = d;
      return foundations ? { ...rest, tokens, foundations } : { ...rest, tokens };
    });
  }

  setGlobalProperty(property: string, value: PropertyValue | undefined) {
    this.update((d) => {
      const global = { ...d.properties.global };
      if (value === undefined) delete global[property];
      else global[property] = value;
      return { ...d, properties: { ...d.properties, global } };
    });
  }

  setSpacing(value: SpacingOverrides | undefined) {
    const problem = spacingScaleError(value);
    if (problem) throw new Error(problem);
    const defaults = new Set<number>(SPACE_MULTIPLIERS);
    const spacing = Object.fromEntries(Object.entries(value ?? {}).filter(([id, multiplier]) => !defaults.has(Number(id)) || Number(id) !== multiplier));
    if (canonicalJson(spacing) === canonicalJson(this.#state.draft.spacing ?? {})) return;
    this.update(({ spacing: _previous, ...draft }) => Object.keys(spacing).length ? { ...draft, spacing } : draft);
  }

  discardSpacing() {
    this.setSpacing(this.baseline.spacing);
  }

  setComponentProperty(componentId: string, property: string, value: PropertyValue | undefined) {
    this.update((d) => {
      const current = { ...(d.properties.components[componentId] ?? {}) };
      if (value === undefined) delete current[property];
      else current[property] = value;
      const components = { ...d.properties.components, [componentId]: current };
      if (!Object.keys(current).length) delete components[componentId];
      return { ...d, properties: { ...d.properties, components } };
    });
  }

  setResponsiveGlobalProperty(breakpoint: string, property: string, value: PropertyValue | undefined) {
    this.update((d) => {
      const breakpoints = { ...(d.properties.breakpoints ?? {}) };
      const current = { ...(breakpoints[breakpoint]?.global ?? {}) };
      if (value === undefined) delete current[property];
      else current[property] = value;
      const override = { ...(breakpoints[breakpoint] ?? {}) };
      if (Object.keys(current).length) override.global = current;
      else delete override.global;
      if (override.global || override.components) breakpoints[breakpoint] = override;
      else delete breakpoints[breakpoint];
      return { ...d, properties: { ...d.properties, breakpoints } };
    });
  }

  setResponsiveComponentProperty(breakpoint: string, componentId: string, property: string, value: PropertyValue | undefined) {
    this.update((d) => {
      const breakpoints = { ...(d.properties.breakpoints ?? {}) };
      const override = { ...(breakpoints[breakpoint] ?? {}) };
      const components = { ...(override.components ?? {}) };
      const current = { ...(components[componentId] ?? {}) };
      if (value === undefined) delete current[property];
      else current[property] = value;
      if (Object.keys(current).length) components[componentId] = current;
      else delete components[componentId];
      if (Object.keys(components).length) override.components = components;
      else delete override.components;
      if (override.global || override.components) breakpoints[breakpoint] = override;
      else delete breakpoints[breakpoint];
      return { ...d, properties: { ...d.properties, breakpoints } };
    });
  }

  setRecipe(componentId: string, recipeId: string | undefined) {
    this.update((d) => {
      const recipes = { ...d.recipes };
      if (recipeId) recipes[componentId] = recipeId;
      else delete recipes[componentId];
      return { ...d, recipes };
    });
  }

  setComposition(composition: CompositionNode | undefined) {
    this.update((d) => {
      const { composition: _current, ...withoutComposition } = d;
      return composition ? { ...withoutComposition, composition } : withoutComposition;
    });
  }

  setAuthoredComponent(id: string, definition: AuthoredComponentDefinition | undefined) {
    this.update((draft) => {
      const authoredComponents = { ...(draft.authoredComponents ?? {}) };
      if (definition) authoredComponents[id] = definition;
      else delete authoredComponents[id];
      return Object.keys(authoredComponents).length ? { ...draft, authoredComponents } : (({ authoredComponents: _current, ...rest }) => rest)(draft);
    });
  }

  setStoryArgs(storyId: string, args: StoryArgs) {
    if (canonicalJson(this.#state.draft.stories?.[storyId]) === canonicalJson(args)) return;
    this.update((draft) => ({ ...draft, stories: { ...draft.stories, [storyId]: args } }));
  }

  setStoryDocumentation(storyId: string, documentation: StoryDocumentation | undefined) {
    const current = this.#state.draft.storyDocumentation ?? {};
    const next = { ...current };
    if (documentation && Object.keys(documentation).length) next[storyId] = { ...documentation };
    else delete next[storyId];
    if (canonicalJson(current) === canonicalJson(next)) return;
    this.update(({ storyDocumentation: _previous, ...draft }) => Object.keys(next).length
      ? { ...draft, storyDocumentation: next }
      : draft);
  }

  /** Sets (or clears, with `undefined`) one foundation override by token path; clearing the last one drops `foundations`. */
  setFoundation(path: string, value: FoundationValue | undefined) {
    this.#pendingFoundations.delete(path);
    this.#applyFoundations([[path, value]]);
  }

  /**
   * Live edit (chevron, arrow key, slider): edits queue and apply as one draft update per animation frame, so the
   * preview recompiles once per frame however fast the user steps. Save, discard and reset flush the queue first.
   */
  setFoundationLive(path: string, value: FoundationValue | undefined) {
    this.#pendingFoundations.set(path, value);
    this.#cancelFrame ??= scheduleFrame(() => { this.#cancelFrame = undefined; this.flushFoundations(); });
  }

  /** Applies queued live edits now. */
  flushFoundations() {
    this.#cancelFrame?.();
    this.#cancelFrame = undefined;
    if (!this.#pendingFoundations.size) return;
    const edits = [...this.#pendingFoundations];
    this.#pendingFoundations.clear();
    this.#applyFoundations(edits);
  }

  #applyFoundations(edits: Array<[string, FoundationValue | undefined]>) {
    const before = this.#state.draft.foundations;
    let foundations = before;
    for (const [path, value] of edits) foundations = withFoundationValue(foundations, path, value);
    // Setting a seed colour clears the palette slot that picks the same ramp (see PALETTE_SLOT_SEEDS).
    const cleared = edits.flatMap(([path, value]) => (value !== undefined ? [PALETTE_SEED_SLOTS[path] ?? (path.startsWith("size.icon.") ? `icon-size-${path.slice("size.icon.".length)}` : undefined)] : [])).filter((slot): slot is string => slot !== undefined);
    const clearsSlot = cleared.some((slot) => this.#state.draft.tokens[slot] !== undefined);
    if (!clearsSlot && canonicalJson(foundations) === canonicalJson(before)) return;
    this.update(({ foundations: _previous, ...draft }) => {
      const tokens = clearsSlot ? Object.fromEntries(Object.entries(draft.tokens).filter(([id]) => !cleared.includes(id))) : draft.tokens;
      return foundations ? { ...draft, tokens, foundations } : { ...draft, tokens };
    });
  }

  #pendingFoundations = new Map<string, FoundationValue | undefined>();
  #cancelFrame: (() => void) | undefined;

  /** The draft's foundations with queued live edits applied: what the panel validates new edits against. */
  get foundationsWithPending(): FoundationOverrides | undefined {
    let foundations = this.#state.draft.foundations;
    for (const [path, value] of this.#pendingFoundations) foundations = withFoundationValue(foundations, path, value);
    return foundations;
  }

  /** Puts every foundation back to the last saved revision (or the design values), keeping other layers. */
  discardFoundations() {
    this.#pendingFoundations.clear();
    this.#cancelFrame?.();
    this.#cancelFrame = undefined;
    const saved = this.baseline.foundations;
    if (canonicalJson(pruneFoundations(saved)) === canonicalJson(pruneFoundations(this.#state.draft.foundations))) return;
    this.update(({ foundations: _previous, ...draft }) => saved ? { ...draft, foundations: structuredClone(saved) } : draft);
  }

  /** Puts the given slots back to their last saved values (or none), keeping every other layer. */
  discardTokens(slotIds: readonly string[]) {
    const saved = this.baseline.tokens;
    this.update((d) => {
      const tokens = { ...d.tokens };
      for (const id of slotIds) {
        if (saved[id] === undefined) delete tokens[id];
        else tokens[id] = saved[id]!;
      }
      return canonicalJson(tokens) === canonicalJson(d.tokens) ? d : { ...d, tokens };
    });
  }

  setPreviewTypography(previewTypography: PreviewTypography | undefined) {
    if (canonicalJson(this.#state.draft.previewTypography) === canonicalJson(previewTypography)) return;
    this.update(({ previewTypography: _previous, ...draft }) => previewTypography ? { ...draft, previewTypography } : draft);
  }

  /** Adds administrator registrations to the draft; rejected entries leave the draft unchanged. */
  register(addition: RegistryExtensions, actor: Actor, label: string): boolean {
    if (actor.role !== "admin") {
      this.#set({ message: `Only administrators can register ${label}.` });
      return false;
    }
    const problem = this.#registrationError(addition);
    if (problem) {
      this.#set({ message: `Not registered: ${problem}` });
      return false;
    }
    this.update((d) => ({ ...d, registry: mergeRegistryExtensions(d.registry, addition) }));
    this.#set({ message: `Registered ${label}. Save to keep.` });
    return true;
  }

  #registrationError(addition: RegistryExtensions): string | undefined {
    const current = this.#state.draft.registry;
    const next = mergeRegistryExtensions(current, addition);
    const before = new Set((extendValidationContext(this.baseCtx, current).registryExtensions?.issues ?? []).map((i) => `${i.code}:${i.message}`));
    const introduced = (extendValidationContext(this.baseCtx, next).registryExtensions?.issues ?? []).filter((i) => !before.has(`${i.code}:${i.message}`));
    return introduced.length ? introduced.map((i) => i.message).join("; ") : undefined;
  }

  /**
   * Why a custom shape cannot be added, or undefined. Like a new gradient, any role may add a new shape; its name must
   * not match a built-in or existing shape, because replacing a shape other people use is an administrator change.
   */
  customShapeError(input: ShapeRegistration): string | undefined {
    if (!input.label.trim()) return "Enter a name for the shape.";
    if (!/^[a-z][a-z0-9-]{1,31}$/.test(input.id)) return "Use a name that starts with a letter (2–32 letters, digits or hyphens).";
    const choiceId = `shape.${input.id}`;
    if (this.baseCtx.choices.get(choiceId)) return "A built-in shape already uses this name.";
    if (this.#state.draft.registry?.choices?.some(choice => choice.id === choiceId)) return "A shape with this name already exists.";
    const label = input.label.trim().toLowerCase();
    if (this.ctx.choices.list("shape").some(choice => choice.label.trim().toLowerCase() === label)) return "A shape with this name already exists.";
    try {
      return this.#registrationError(shapeExtension({ ...input, custom: true }));
    } catch (error) {
      return (error as Error).message;
    }
  }

  /** Adds a new custom shape choice; it joins every shape menu under "Custom shapes". `save` also saves the draft. */
  addCustomShape(input: ShapeRegistration, { save = false }: { save?: boolean } = {}): boolean {
    const problem = this.customShapeError(input);
    if (problem) {
      this.#set({ message: `Not added: ${problem}` });
      return false;
    }
    this.update((d) => ({ ...d, registry: mergeRegistryExtensions(d.registry, shapeExtension({ ...input, custom: true })) }));
    if (save && !this.save()) return false;
    this.#set({ message: `Added custom shape "${input.label.trim()}"${save ? " to the shape menus" : ". Save to keep"}.` });
    return true;
  }

  #build(build: () => RegistryExtensions, actor: Actor, label: string): boolean {
    try {
      return this.register(build(), actor, label);
    } catch (error) {
      this.#set({ message: `Not registered: ${(error as Error).message}` });
      return false;
    }
  }

  registerPalette(input: { id: string; label: string; base: string; neutral?: boolean }, actor: Actor): boolean {
    return this.#build(() => paletteExtension(input), actor, `palette "${input.label}"`);
  }

  registerShape(input: ShapeRegistration, actor: Actor): boolean {
    return this.#build(() => shapeExtension(input), actor, `shape "${input.label}"`);
  }

  registerFont(font: FontDefinition, actor: Actor): boolean {
    return this.register({ fonts: [font] }, actor, `font "${font.label}"`);
  }

  registerBrandIcon(icon: BrandIconDefinition, actor: Actor): boolean {
    return this.register({ icons: [icon] }, actor, `icon "${icon.label}"`);
  }

  unregister(kind: "choice" | "font" | "icon", id: string, actor: Actor): boolean {
    if (actor.role !== "admin") {
      this.#set({ message: "Only administrators can remove registrations." });
      return false;
    }
    if (kind === "choice" && this.#state.draft.registry?.choices?.find(choice => choice.id === id)?.tags?.includes("studio-gradient")) {
      this.#set({ message: this.gradientDeletionError([id.replace(/^gradient\.studio-/, "")]) ?? "Remove this gradient in Foundations > Color and save as administrator." });
      return false;
    }
    this.update((d) => {
      const registry = removeRegistration(d.registry, kind, id);
      const { registry: _old, ...rest } = d;
      return registry ? { ...rest, registry } : rest;
    });
    this.#set({ message: `Removed ${id}. Save to keep.` });
    return true;
  }

  /** Assigns an approved font to a typography role in every theme; undefined restores the theme font. */
  setTypographyRole(role: FontRoleId, script: "latin" | "arabic", fontId: string | undefined) {
    this.#updateTypography((t) => {
      const roles = { ...(t.roles ?? {}) };
      const current = { ...(roles[role] ?? {}) };
      if (fontId === undefined) delete current[script];
      else current[script] = fontId;
      if (Object.keys(current).length) roles[role] = current;
      else delete roles[role];
      return { ...t, roles };
    });
  }

  /** Sets an approved role style (letter spacing, line height or text transform); undefined restores the theme value. */
  setTypographyRoleStyle<K extends "letterSpacing" | "lineHeight" | "textTransform">(role: FontRoleId, key: K, value: string | undefined) {
    this.#updateTypography((t) => {
      const roles = { ...(t.roles ?? {}) };
      const current: Record<string, string | undefined> = { ...(roles[role] ?? {}) };
      if (value === undefined) delete current[key];
      else current[key] = value;
      if (Object.keys(current).length) roles[role] = current;
      else delete roles[role];
      return { ...t, roles };
    });
  }

  setTypographyScale(key: "base" | "ratio", value: number | undefined) {
    this.#updateTypography((t) => {
      const scale = { ...(t.scale ?? {}) };
      if (value === undefined) delete scale[key];
      else scale[key] = value;
      const { scale: _old, ...rest } = t;
      return Object.keys(scale).length ? { ...rest, scale } : rest;
    });
  }

  setTypographyFluid(fluid: boolean | undefined) {
    this.#updateTypography((t) => {
      const { fluid: _old, ...rest } = t;
      return fluid === undefined ? rest : { ...rest, fluid };
    });
  }

  #updateTypography(change: (typography: TypographyOverrides) => TypographyOverrides) {
    this.update((d) => {
      const next = change(d.typography ?? {});
      if (next.roles && !Object.keys(next.roles).length) delete next.roles;
      const { typography: _old, ...rest } = d;
      return Object.keys(next).length ? { ...rest, typography: next } : rest;
    });
  }

  rename(name: string) {
    this.update((d) => ({ ...d, name }));
  }

  /** What "unsaved changes" are measured against: the last saved revision, or the defaults. */
  get baseline(): StudioConfiguration {
    return this.#state.saved ?? this.#empty(this.#state.draft.name);
  }

  /** Sets (or clears, with `undefined`) one dotted configuration path; empty optional containers are dropped. */
  setPath(path: string, value: unknown) {
    const keys = path.split(".").filter(Boolean);
    if (!keys.length) return;
    this.update((d) => setIn(d as unknown as Record<string, unknown>, keys, value) as unknown as StudioConfiguration);
  }

  /** Puts one path back to its baseline value (per-change undo). */
  revertPath(path: string) {
    const value = path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Record<string, unknown>)[key] : undefined), this.baseline);
    this.setPath(path, value === undefined ? undefined : structuredClone(value));
  }

  save(): boolean {
    this.flushFoundations();
    if (this.#state.issues.some((i) => i.severity === "error")) {
      this.#set({ message: "Fix validation errors before saving." });
      return false;
    }

    try {
      const saved = this.#store.save(this.#scope(this.#state.draft));
      this.#set({ draft: saved, saved, message: `Saved revision ${saved.revision}.` });
      return true;
    } catch (error) {
      this.#set({ message: `Save failed: ${(error as Error).message}` });
      return false;
    }
  }

  gradientDeletionError(ids: string[]): string | undefined {
    if (!ids.length) return undefined;
    const usages = gradientUsages({
      ...this.#state.draft,
      authoredRecipes: this.baseCtx.recipes.list(),
      authoredComponents: this.baseCtx.components.list(),
    }, ids);
    return usages.length ? `Gradient is used by ${usages.join(", ")}. Remove these bindings first.` : undefined;
  }

  saveGradients(storyId: string, snapshot: GradientSnapshot, actor: Actor, publish = false): boolean {
    try {
      if (this.baseCtx.profile.id !== "studio") throw new Error("Gradient authoring is available only in Studio.");
      if (publish && actor.role !== "admin") throw new Error("Only administrators can publish gradients.");
      const definitions = readGradients(this.#state.draft.stories?.[storyId]?.[GRADIENT_KEY]);
      if (canonicalJson(definitions) !== canonicalJson(snapshot.definitions)) throw new Error("Save the current gradient definitions before publishing.");
      if (publish && this.#state.dirty) throw new Error("Save changes before publishing.");
      const previous = this.#state.draft.registry?.gradientSnapshot;
      const removed = previous?.definitions.filter(old => !definitions.some(next => next.id === old.id)).map(g => g.id) ?? [];
      const blocked = this.gradientDeletionError(removed);
      if (blocked) throw new Error(blocked);
      let candidate = this.#state.draft;
      // Saving makes every new gradient a reusable choice for any role. Changing or removing an already
      // registered gradient changes choices other people may use, so only an administrator's save applies it.
      if (actor.role === "admin" && (publish || previous || definitions.length)) {
        candidate = { ...candidate, registry: replaceGradientRegistration(candidate.registry, gradientSnapshot(definitions, snapshot.sources)) };
      } else if (definitions.some(g => !previous?.definitions.some(old => old.id === g.id))) {
        const added = definitions.filter(g => !previous?.definitions.some(old => old.id === g.id));
        const kept = previous?.sources ?? [];
        const sources = [...kept, ...snapshot.sources.filter(source => !kept.some(old => old.id === source.id))];
        candidate = { ...candidate, registry: replaceGradientRegistration(candidate.registry, gradientSnapshot([...(previous?.definitions ?? []), ...added], sources)) };
      }
      const issues = validateConfiguration(candidate, this.baseCtx);
      if (issues.some(issue => issue.severity === "error")) throw new Error(issues.filter(issue => issue.severity === "error").map(issue => issue.message).join("; "));
      for (const theme of this.baseCtx.themes) for (const mode of ["light", "dark"] as const) {
        const compiled = compileTheme({ themeId: theme.id, mode, density: "comfortable" }, candidate, this.baseCtx);
        const errors = compiled.issues.filter(issue => issue.severity === "error");
        if (errors.length) throw new Error(errors.map(issue => issue.message).join("; "));
      }
      const saved = this.#store.save(this.#scope(candidate));
      this.#set({ draft: saved, saved, message: publish ? "Gradients published as reusable choices." : `Saved revision ${saved.revision}.` });
      return true;
    } catch (cause) {
      this.#set({ message: `Save failed: ${(cause as Error).message}` });
      return false;
    }
  }

  discard() {
    this.#pendingFoundations.clear();
    this.flushFoundations();
    this.#set({ draft: this.#state.saved ?? this.#empty(), message: "Unsaved changes discarded." });
  }

  /** Clears every layer in the draft back to registry/theme defaults (not saved until Save). Registrations are kept. */
  resetAll() {
    this.#pendingFoundations.clear();
    this.flushFoundations();
    const d = this.#state.draft;
    this.#set({ draft: { ...this.#empty(d.name), id: d.id, revision: d.revision, updatedAt: d.updatedAt, ...(d.registry ? { registry: d.registry } : {}) }, message: "All layers reset to inherit. Save to keep." });
  }

  restoreRevision(revision: number) {
    const version = this.#store.load(this.#state.draft.id, revision);
    if (version) this.#set({ draft: version, message: `Loaded revision ${revision} into the draft. Save to make it current.` });
  }

  exportJson(): string {
    return exportConfigurationJson(this.#state.draft);
  }

  importJson(json: string, actor?: Actor): ValidationIssue[] {
    let config: StudioConfiguration;
    try {
      config = importConfigurationJson(json);
    } catch (error) {
      const issues: ValidationIssue[] = [{ severity: "error", code: "import", path: "", message: (error as Error).message }];
      this.#set({ message: `Import failed: ${(error as Error).message}` });
      return issues;
    }
    if (config.systemId && config.systemId !== this.ctx.profile.id) {
      const issues: ValidationIssue[] = [{ severity: "error", code: "profile-mismatch", path: "systemId", message: `Configuration belongs to ${config.systemId}; this panel edits ${this.ctx.profile.id}.` }];
      this.#set({ message: `Import rejected: configuration belongs to ${config.systemId}.` });
      return issues;
    }
    if (config.profileVersion !== undefined && config.profileVersion !== this.ctx.profile.profileVersion) {
      const issues: ValidationIssue[] = [{ severity: "error", code: "profile-version-mismatch", path: "profileVersion", message: `Configuration targets profile version ${config.profileVersion}; this panel requires ${this.ctx.profile.profileVersion}.` }];
      this.#set({ message: `Import rejected: profile version ${config.profileVersion} is incompatible with ${this.ctx.profile.profileVersion}.` });
      return issues;
    }
    if (canonicalJson(publishedGradientState(config.registry)) !== canonicalJson(publishedGradientState(this.#state.draft.registry)) && actor?.role !== "admin") {
      const message = "Only administrators can import changed published gradients.";
      this.#set({ message: `Import rejected: ${message}` });
      return [{ severity: "error", code: "gradient-permission", path: "registry.gradientSnapshot", message }];
    }
    const removed = this.#state.draft.registry?.gradientSnapshot?.definitions.filter(old => !config.registry?.gradientSnapshot?.definitions.some(next => next.id === old.id)).map(g => g.id) ?? [];
    const blocked = this.gradientDeletionError(removed);
    if (blocked) {
      this.#set({ message: `Import rejected: ${blocked}` });
      return [{ severity: "error", code: "gradient-usage", path: "registry.gradientSnapshot", message: blocked }];
    }
    const issues = validateConfiguration(config, this.ctx);
    if (issues.some((i) => i.severity === "error")) {
      this.#set({ message: `Import rejected: ${issues.filter((i) => i.severity === "error").length} validation error(s).` });
      return issues;
    }
    this.#set({ draft: this.#scope({ ...config, id: this.#state.draft.id }), message: `Imported "${config.name}". Save to keep.` });
    return issues;
  }
}

/** Containers every configuration keeps, even when empty. */
const REQUIRED_CONTAINERS = new Set(["tokens", "properties", "properties.global", "properties.components", "recipes"]);

function setIn(node: Record<string, unknown>, keys: string[], value: unknown, prefix = ""): Record<string, unknown> {
  const [key, ...rest] = keys as [string, ...string[]];
  const path = prefix ? `${prefix}.${key}` : key;
  const next = { ...node };
  if (!rest.length) {
    if (value === undefined) delete next[key];
    else next[key] = value;
    return next;
  }
  const child = next[key] && typeof next[key] === "object" ? (next[key] as Record<string, unknown>) : {};
  const updated = setIn(child, rest, value, path);
  if (!Object.keys(updated).length && !REQUIRED_CONTAINERS.has(path)) delete next[key];
  else next[key] = updated;
  return next;
}
