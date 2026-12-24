import React, { useMemo, useState, useSyncExternalStore } from "react";
import { Icon, StudioProvider } from "@uxms/components-react";
import { compileTheme, effectiveProperties, exportCss, configurationHash, type StudioContext } from "@uxms/configuration-compiler";
import { COMPONENT_LEVELS, type ComponentDefinition } from "@uxms/component-registry";
import { isVisible, type PropertyDefinition } from "@uxms/property-registry";
import { ADAPTERS, searchIcons, type IconPack, type IconWeight } from "@uxms/icon-engine";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import { BREAKPOINTS, RAMP_STEPS, type Actor, type TokenSlot } from "@uxms/token-registry";
import type { AuthoredComponentDefinition } from "@uxms/composition-engine";
import { LETTER_SPACINGS, LINE_HEIGHTS, TEXT_TRANSFORMS, TYPE_SCALE_BASES, TYPE_SCALE_RATIOS } from "@uxms/typography-engine";
import { FONT_ROLES, checkContrast, validateCompositionConfiguration, validateConfiguration, type FontRoleId, type ValidationIssue } from "@uxms/validation-engine";
import type { StudioParameters } from "./constants.js";
import type { StudioGlobals } from "./globals.js";
import type { StudioState, StudioStateStore } from "./store.js";
import type { ReleaseManager } from "./releases.js";
import { compositionJsx, instanceCss, instanceJsx } from "./code.js";
import { AdminRoleSwitch, BrandIconForm, FontForm, PaletteForm, RegistrationList, ShapeForm } from "./admin.js";
import { DiscreteControl, ToggleControl, PropertyControl, PropertyInspector, SlotControl, TokenInspector } from "./controls.js";
import { Segments } from "./designer-controls.js";
import { CompositionNodeEditor, createCompositionNode, renderCompositionNode, updateCompositionNode } from "./composition.js";
import { STEPS, fixFor, issuesForModule, useExperience, type StudioRole, type StudioStep } from "./experience.js";

export interface ModuleProps {
  store: StudioStateStore;
  state: StudioState;
  ctx: StudioContext;
  g: StudioGlobals;
  resolved: ResolveResult;
  actor: Actor;
  setActor: (actor: Actor) => void;
  componentId: string;
  setComponentId: (id: string) => void;
  availableComponents: ComponentDefinition[];
  supportsProperty: (componentId: string, property: string) => boolean;
  visibleTokenSlots: readonly TokenSlot[];
  args: Record<string, unknown>;
  params: StudioParameters;
  /** Release workflow for this store (absent in isolated renders). */
  releases?: ReleaseManager;
  /** Set by the panel, which owns the role switch; isolated renders keep each module's own switch. */
  role?: StudioRole;
  /** Opens another module (guided flow, "go to" links). */
  goTo?: (moduleId: string) => void;
  /** Updates Storybook globals (theme presets). */
  setGlobals?: (globals: Record<string, unknown>) => void;
}

export type ModuleFamily = "foundations" | "components" | "experience" | "quality";

export interface StudioModule {
  id: string;
  label: string;
  family: ModuleFamily;
  summary: string;
  /** Hidden for source systems whose adapters cannot express the module. */
  studioOnly?: boolean;
  /** Only shown for these profiles. */
  systems?: readonly string[];
  /** Guided-flow step the module belongs to. */
  step: StudioStep;
  /** Roles that see this module. */
  roles: readonly StudioRole[];
  /** Shown in Basic mode; the rest appear in Advanced. */
  essential?: boolean;
  /** Rendered as a component keyed by module id, so each module keeps its own hook state. */
  render: React.ComponentType<ModuleProps>;
}

export const MODULE_FAMILIES: Array<{ id: ModuleFamily; label: string }> = [
  { id: "foundations", label: "Foundations" },
  { id: "components", label: "Components" },
  { id: "experience", label: "Themes & context" },
  { id: "quality", label: "Quality & release" },
];

/* Shared pieces ------------------------------------------------------------------------------ */

function slotsOf(props: ModuleProps, ids: readonly string[]) {
  return props.visibleTokenSlots.filter((slot) => ids.includes(slot.id));
}

function Slots({ props, ids }: { props: ModuleProps; ids: readonly string[] }) {
  const slots = slotsOf(props, ids);
  if (!slots.length) return <p className="muted">This design system does not expose these global token slots.</p>;
  return (
    <>
      {slots.map((slot) => (
        <SlotControl key={slot.id} slot={slot} value={props.state.draft.tokens[slot.id]} onChange={(v) => props.store.setToken(slot.id, v)} resolved={props.resolved} />
      ))}
    </>
  );
}

function ComponentPicker({ props, only }: { props: ModuleProps; only?: (c: ComponentDefinition) => boolean }) {
  const { advanced } = useExperience();
  const [choosing, setChoosing] = useState(false);
  const options = only ? props.availableComponents.filter(only) : props.availableComponents;
  const value = options.some((c) => c.id === props.componentId) ? props.componentId : options[0]?.id ?? "";
  const following = !advanced && !choosing && value === props.params.component;
  if (following) {
    return (
      <p className="following" data-testid="uxms-following">
        Editing <strong>{props.ctx.components.get(value)?.name ?? value}</strong>, the component in the open story.{" "}
        <button type="button" className="link-button" onClick={() => setChoosing(true)}>Change component</button>
      </p>
    );
  }
  return (
    <div className="row">
      <label htmlFor="uxms-component">Component</label>
      <div className="control">
        <select id="uxms-component" value={value} onChange={(e) => props.setComponentId(e.target.value)}>
          {COMPONENT_LEVELS.map((level) => {
            const members = options.filter((c) => c.level === level.id);
            return members.length ? (
              <optgroup key={level.id} label={level.label}>
                {members.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </optgroup>
            ) : null;
          })}
        </select>
      </div>
    </div>
  );
}

/** Component-layer controls generated from the property schema, optionally filtered. */
function ComponentLayer({ props, componentId, filter }: { props: ModuleProps; componentId: string; filter?: (def: PropertyDefinition) => boolean }) {
  const { ctx, state, store, g, resolved } = props;
  const component = ctx.components.get(componentId);
  if (!component) return null;
  const values = state.draft.properties.components[componentId] ?? {};
  const withoutLayer = { ...state.draft, properties: { ...state.draft.properties, components: { ...state.draft.properties.components, [componentId]: {} } } };
  const below = effectiveProperties(component, g.theme, withoutLayer, {}, ctx);
  const visibleValues = Object.fromEntries(Object.values(effectiveProperties(component, g.theme, state.draft, {}, ctx)).map((e) => [e.property, e.value]));
  const ordered = component.properties
    .filter((property) => props.supportsProperty(componentId, property.property))
    .map((p) => ({ p, def: ctx.properties.require(p.property) }))
    .filter(({ def }) => def.kind !== "text" && isVisible(def, visibleValues) && (!filter || filter(def)))
    .sort((a, b) => groupRank(a.def) - groupRank(b.def));
  const controls = ordered.map(({ p, def }) => {
    return [
      <PropertyControl
        key={p.property}
        def={def}
        id={`uxms-component-${componentId}-${p.property}`}
        value={values[p.property]}
        onChange={(v) => store.setComponentProperty(componentId, p.property, v)}
        resolved={resolved}
        current={below[p.property]?.value}
        componentId={componentId}
      />,
    ];
  }).flat();
  if (!controls.length) return <p className="muted">{component.name} has no properties in this module for the current profile.</p>;
  return <MainAndMore main={controls.slice(0, MAIN_OPTIONS)} more={controls.slice(MAIN_OPTIONS)} />;
}

/** How many controls show before "More options". */
const MAIN_OPTIONS = 5;
const GROUP_ORDER = ["appearance", "color", "shape", "layout", "icon", "content", "state", "behavior", "accessibility"];
const groupRank = (def: PropertyDefinition) => {
  const rank = GROUP_ORDER.indexOf(def.group ?? "");
  return rank === -1 ? GROUP_ORDER.length : rank;
};

/** The same shape in every module: the key decisions, then everything else folded away in Basic mode. */
function MainAndMore({ main, more, label = "More options" }: { main: React.ReactNode; more: React.ReactNode[]; label?: string }) {
  const { advanced } = useExperience();
  return (
    <>
      {main}
      {more.length > 0 && (
        <details className="more" open={advanced}>
          <summary>{label} ({more.length})</summary>
          {more}
        </details>
      )}
    </>
  );
}

export function IssueList({ issues, empty, props }: { issues: ValidationIssue[]; empty: string; props?: ModuleProps }) {
  const { advanced } = useExperience();
  if (!issues.length) return <p className="success">{empty}</p>;
  return (
    <ul className="issues">
      {issues.map((i, index) => {
        const fix = props ? fixFor(i, props.ctx) : undefined;
        return (
          <li key={`${i.path}:${i.code}:${index}`} className={i.severity}>
            <strong>{i.severity === "error" ? "Must fix" : "Check"}</strong> {i.message} {advanced && <code>{i.path}</code>}
            {fix && props && <> <button type="button" className="fix" onClick={() => props.store.setPath(fix.path, undefined)}>{fix.label}</button></>}
          </li>
        );
      })}
    </ul>
  );
}

/** Each module ends with its own checks, so problems show up where they are made. */
export function ModuleChecks({ moduleId, props }: { moduleId: string; props: ModuleProps }) {
  const issues = issuesForModule(moduleId, props.state.issues, props.componentId);
  if (!issues.length) return null;
  return (
    <section className="module-checks" aria-labelledby="uxms-module-checks">
      <h3 id="uxms-module-checks">Checks for this module</h3>
      <IssueList issues={issues} empty="" props={props} />
    </section>
  );
}

/** Registration forms. Inside the panel they appear only for the Administrator role. */
const Admin = ({ props, children }: { props: ModuleProps; children: React.ReactNode }) => {
  if (props.ctx.profile.id !== "studio") return null;
  if (props.role !== undefined && props.role !== "admin") return null;
  return (
    <details className="admin" open={props.actor.role === "admin"}>
      <summary>Administration</summary>
      {props.role === undefined && <AdminRoleSwitch actor={props.actor} onChange={props.setActor} />}
      {children}
    </details>
  );
};

function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CodeBlock({ title, code, testId }: { title: string; code: string; testId: string }) {
  return (
    <figure className="code-block">
      <figcaption>
        {title}{" "}
        <button type="button" onClick={() => void navigator.clipboard?.writeText(code)} aria-label={`Copy ${title}`}>Copy</button>
      </figcaption>
      <pre className="code" tabIndex={0} data-testid={testId}>{code}</pre>
    </figure>
  );
}

/** Generated code for the selected story: the props set in Controls plus the inline component layer. */
function StoryCode(props: ModuleProps) {
  const componentId = props.params.component;
  if (!componentId || !props.ctx.components.get(componentId) || props.ctx.profile.id !== "studio") {
    return <p className="muted">Select a Studio component story to see its code.</p>;
  }
  return (
    <>
      <CodeBlock title="JSX" testId="uxms-code-jsx" code={instanceJsx(componentId, props.args, props.ctx)} />
      <CodeBlock title="Component CSS" testId="uxms-code-css" code={instanceCss(componentId, props.args, props.ctx, props.g.theme, props.state.draft)} />
      <p className="muted">Load the exported tokens (Release Studio) and <code>@uxms/components-react/styles.css</code>; pass this configuration to <code>StudioProvider</code> to keep component and recipe layers.</p>
    </>
  );
}

/* Foundations -------------------------------------------------------------------------------- */

function TokenStudio(props: ModuleProps) {
  const { advanced } = useExperience();
  return (
    <>
      <p className="muted">
        Theme <strong>{props.g.theme}</strong> · {props.g.mode}. Global density and slots resolve from the active configuration, so every component follows.
      </p>
      {props.visibleTokenSlots.map((slot) => (
        <SlotControl key={slot.id} slot={slot} value={props.state.draft.tokens[slot.id]} onChange={(v) => props.store.setToken(slot.id, v)} resolved={props.resolved} />
      ))}
      <details className="more" open={advanced}>
        <summary>Token inspector</summary>
        <TokenInspector resolved={props.resolved} />
      </details>
      <Admin props={props}>
        <RegistrationList store={props.store} actor={props.actor} />
      </Admin>
    </>
  );
}

function ColorStudio(props: ModuleProps) {
  const { ctx, resolved } = props;
  const contrast = useMemo(() => checkContrast((p) => resolvedCssValue(resolved, p)), [resolved]);
  const palettes = [...ctx.choices.list("palette"), ...ctx.choices.list("neutral-palette")];
  return (
    <>
      <Slots props={props} ids={["accent-palette", "neutral-palette"]} />
      <p>{contrast.filter((c) => c.passes).length} of {contrast.length} text and control pairs meet WCAG minimums in this theme and mode.</p>
      <table className="inspector palettes">
        <caption>Approved palettes. Designers choose a palette; raw colours are rejected.</caption>
        <thead>
          <tr><th scope="col">Palette</th>{RAMP_STEPS.map((s) => <th key={s} scope="col">{s}</th>)}</tr>
        </thead>
        <tbody>
          {palettes.map((p) => (
            <tr key={p.id}>
              <th scope="row">{p.label}{p.tags?.includes("registered") ? <span className="badge">registered</span> : null}</th>
              {RAMP_STEPS.map((s) => {
                const path = p.tokens[s];
                const css = path ? resolvedCssValue(resolved, path) : undefined;
                return <td key={s}>{css && <span className="swatch" style={{ background: css }} title={`${path} = ${css}`} />}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Admin props={props}>
        <PaletteForm store={props.store} actor={props.actor} />
      </Admin>
    </>
  );
}

function TypographyStudio(props: ModuleProps) {
  const { ctx, state, store, g, resolved } = props;
  const { advanced } = useExperience();
  const theme = ctx.themes.find((t) => t.id === g.theme) ?? ctx.themes[0]!;
  const fonts = ctx.fonts.list();
  return (
    <>
      <p className="muted">Assign approved fonts and text styles to roles. Assignments apply in every theme; anything left on the theme default keeps the theme's value. Fonts only appear for the scripts they support.</p>
      <h3>Type scale</h3>
      <DiscreteControl id="uxms-type-base" label="Base size" value={state.draft.typography?.scale?.base} current={theme.typography.scale.base}
        options={TYPE_SCALE_BASES} unit="px" onChange={value => store.setTypographyScale("base", value)} />
      <DiscreteControl id="uxms-type-ratio" label="Scale ratio" value={state.draft.typography?.scale?.ratio} current={theme.typography.scale.ratio}
        options={TYPE_SCALE_RATIOS} unit="" onChange={value => store.setTypographyScale("ratio", value)} />
      <ToggleControl id="uxms-type-fluid" label="Fluid sizes" value={state.draft.typography?.fluid} unsetLabel={`Theme default (${theme.typography.fluid ? "on" : "off"})`}
        onChange={value => store.setTypographyFluid(value)} />
      <p className="muted">Resolved: lg <code>{resolvedCssValue(resolved, "semantic.font.size.lg")}</code> · 3xl <code>{resolvedCssValue(resolved, "semantic.font.size.3xl")}</code></p>
      <table className="inspector">
        <caption>Role fonts ({theme.label} defaults shown)</caption>
        <thead>
          <tr><th scope="col">Role</th><th scope="col">Latin</th><th scope="col">Arabic</th><th scope="col">Letter spacing</th><th scope="col">Line height</th><th scope="col">Transform</th><th scope="col">Resolved stack</th></tr>
        </thead>
        <tbody>
          {FONT_ROLES.map((role: FontRoleId) => (
            <tr key={role}>
              <th scope="row">{role}</th>
              {(["latin", "arabic"] as const).map((script) => {
                const themeFont = ctx.fonts.get(theme.typography.roles[role][script]);
                const id = `uxms-type-${role}-${script}`;
                return (
                  <td key={script}>
                    <label htmlFor={id} className="sr-only">{role} {script} font</label>
                    <select id={id} value={state.draft.typography?.roles?.[role]?.[script] ?? ""} onChange={(e) => store.setTypographyRole(role, script, e.target.value || undefined)}>
                      <option value="">Theme default ({themeFont?.label ?? "?"})</option>
                      {fonts.filter((f) => f.scripts.includes(script)).map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </td>
                );
              })}
              {([
                ["letterSpacing", Object.keys(LETTER_SPACINGS)],
                ["lineHeight", Object.keys(LINE_HEIGHTS)],
                ["textTransform", TEXT_TRANSFORMS],
              ] as const).map(([key, options]) => {
                const id = `uxms-type-${role}-${key}`;
                const themeValue = theme.typography.roles[role][key];
                return (
                  <td key={key}>
                    <label htmlFor={id} className="sr-only">{role} {key}</label>
                    <select id={id} value={state.draft.typography?.roles?.[role]?.[key] ?? ""} onChange={(e) => store.setTypographyRoleStyle(role, key, e.target.value || undefined)}>
                      <option value="">Theme{themeValue ? ` (${themeValue})` : ""}</option>
                      {options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </td>
                );
              })}
              <td className="chain"><span style={{ fontFamily: resolvedCssValue(resolved, `semantic.font.family.${role}`) }}>{resolvedCssValue(resolved, `semantic.font.family.${role}`)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="more" open={advanced}>
      <summary>Font registry ({fonts.length} fonts)</summary>
      <table className="inspector">
        <caption>Font registry</caption>
        <thead>
          <tr><th scope="col">Font</th><th scope="col">Scripts</th><th scope="col">Weights</th><th scope="col">Source</th><th scope="col">Licence</th></tr>
        </thead>
        <tbody>
          {fonts.map((f) => (
            <tr key={f.id}>
              <th scope="row">{f.label}</th>
              <td>{f.scripts.join(", ")}</td>
              <td>{f.weights.length > 4 ? `${f.weights[0]}–${f.weights.at(-1)}` : f.weights.join(", ")}</td>
              <td>{f.source.kind}</td>
              <td>{f.license.spdx}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </details>
      <Admin props={props}>
        <FontForm store={store} actor={props.actor} />
      </Admin>
    </>
  );
}

function IconStudio(props: ModuleProps) {
  const { ctx, state, store, resolved } = props;
  const [query, setQuery] = useState("");
  const pack = (state.draft.properties.global["iconPack"] as IconPack | undefined) ?? "lucide";
  const weight = (state.draft.properties.global["iconWeight"] as IconWeight | undefined) ?? "regular";
  const supported = (property: string) => props.availableComponents.some((c) => c.properties.some((p) => p.property === property) && props.supportsProperty(c.id, property));
  return (
    <>
      {(["iconPack", "iconWeight"] as const).filter(supported).map((pid) => (
        <PropertyControl key={pid} def={ctx.properties.require(pid)} id={`uxms-icon-global-${pid}`} value={state.draft.properties.global[pid]} onChange={(v) => store.setGlobalProperty(pid, v)} resolved={resolved} />
      ))}
      <p className="muted">{ADAPTERS[pack].label} weights: {ADAPTERS[pack].weights.join(", ")}. Unsupported weights fall back to the library default.</p>
      <div className="row">
        <label htmlFor="uxms-icon-search">Search aliases</label>
        <div className="control"><input id="uxms-icon-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      </div>
      <ul className="icon-grid" aria-label="Icon aliases">
        {searchIcons(query).map((a) => (
          <li key={a.alias}>
            <Icon name={a.alias} pack={pack} weight={weight} size="1.5rem" />
            <span>{a.label}</span>
            <code>{a.alias}</code>
          </li>
        ))}
      </ul>
      <Admin props={props}>
        <BrandIconForm store={store} actor={props.actor} />
      </Admin>
    </>
  );
}

function ShapeStudio(props: ModuleProps) {
  const { ctx, resolved } = props;
  return (
    <>
      <Slots props={props} ids={["control-shape", "surface-shape"]} />
      <ul className="shape-grid" aria-label="Approved shapes">
        {ctx.choices.list("shape").map((shape) => {
          const corners = shape.tokens["corners"] ?? shape.tokens["radius"];
          const clip = shape.tokens["clip"];
          return (
            <li key={shape.id}>
              <span
                className="shape-sample"
                aria-hidden="true"
                style={{ borderRadius: corners ? resolvedCssValue(resolved, corners) : undefined, clipPath: clip ? resolvedCssValue(resolved, clip) : undefined }}
              />
              <span>{shape.label}</span>
              <code>{shape.id}</code>
              {shape.tags?.includes("clipped") && <small className="muted">clipped</small>}
            </li>
          );
        })}
      </ul>
      <Admin props={props}>
        <ShapeForm store={props.store} actor={props.actor} />
      </Admin>
    </>
  );
}

function SurfaceStudio(props: ModuleProps) {
  const hasCard = props.availableComponents.some((c) => c.id === "card");
  return (
    <>
      <h3>Global surface tokens</h3>
      <Slots props={props} ids={["surface-elevation", "brand-gradient", "overlay-opacity"]} />
      {hasCard && (
        <>
          <h3>Card surfaces, borders and overlays</h3>
          <ComponentLayer props={props} componentId="card" filter={(def) => ["surface", "elevation", "border", "padding", "mediaFill", "gradientFill", "gradientOverlay", "overlay", "overlayOpacity"].includes(def.id)} />
        </>
      )}
      <p className="muted">Glass, gradient and image-overlay surfaces pair their foreground tokens with the background so text contrast is checked per theme.</p>
    </>
  );
}

function MotionStudio(props: ModuleProps) {
  const { ctx, resolved } = props;
  return (
    <>
      <p className="muted">Motion presets reference approved durations and easing. The toolbar's Motion setting and the OS reduced-motion preference zero every duration and remove animations.</p>
      <ComponentLayer props={props} componentId="card" filter={(def) => def.id === "motion"} />
      <table className="inspector">
        <caption>Motion presets</caption>
        <thead>
          <tr><th scope="col">Preset</th><th scope="col">Duration</th><th scope="col">Easing</th><th scope="col">Effect</th></tr>
        </thead>
        <tbody>
          {ctx.choices.list("motion").map((m) => (
            <tr key={m.id}>
              <th scope="row">{m.label}</th>
              <td><code>{resolvedCssValue(resolved, m.tokens["duration"]!)}</code></td>
              <td><code>{resolvedCssValue(resolved, m.tokens["easing"]!)}</code></td>
              <td>{m.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/* Components --------------------------------------------------------------------------------- */

function ComponentStudio(props: ModuleProps) {
  const { role, advanced } = useExperience();
  return (
    <>
      <p className="muted">Changes here apply to every {props.ctx.components.get(props.componentId)?.name ?? "instance of this component"}, in every story and page.</p>
      <ComponentPicker props={props} />
      <ComponentLayer props={props} componentId={props.componentId} />
      {role === "designer" && !advanced ? null : (
        <>
          <h3>Code preview · selected story</h3>
          <StoryCode {...props} />
        </>
      )}
    </>
  );
}

function RecipeStudio(props: ModuleProps) {
  const { ctx, state, store, componentId } = props;
  const recipes = ctx.recipes.list(componentId);
  return (
    <>
      <p className="muted">Recipes are named property bundles applied above the component layer; story Controls still win.</p>
      <ComponentPicker props={props} />
      <div className="row">
        <label htmlFor="uxms-recipe">Recipe</label>
        <div className="control">
          <select id="uxms-recipe" value={state.draft.recipes[componentId] ?? ""} onChange={(e) => store.setRecipe(componentId, e.target.value || undefined)}>
            <option value="">None</option>
            {recipes.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
      </div>
      {recipes.length === 0 ? <p className="muted">No recipes are registered for this component.</p> : (
        <table className="inspector">
          <caption>{recipes.length} recipe(s)</caption>
          <thead>
            <tr><th scope="col">Recipe</th><th scope="col">Description</th><th scope="col">Values</th></tr>
          </thead>
          <tbody>
            {recipes.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.label}</th>
                <td>{r.description}</td>
                <td className="chain">{Object.entries(r.values).map(([k, v]) => `${k}=${String(v)}`).join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function LayoutStudio(props: ModuleProps) {
  const { ctx, state, store, g, availableComponents } = props;
  const compositionDefault = availableComponents.find((c) => c.id === "card")?.id ?? availableComponents[0]?.id ?? "button";
  const composition = state.draft.composition ?? createCompositionNode(compositionDefault);
  const issues = validateCompositionConfiguration(composition, ctx).map((issue) => ({
    ...issue,
    code: issue.code.replace(/^composition:/, ""),
    path: issue.path.replace(/^composition\./, ""),
  }));
  const rootValue = composition.kind === "component" ? composition.component : composition.kind === "layout" ? `layout:${composition.layout}` : compositionDefault;
  return (
    <>
      <p className="muted">Assemble registered components from their declared slots, inside stack, cluster or grid layouts that use approved spacing. Changes are part of this configuration draft.</p>
      <div className="row">
        <label htmlFor="uxms-composition-root">Root</label>
        <div className="control">
          <select id="uxms-composition-root" value={rootValue} onChange={(event) => store.setComposition(createCompositionNode(event.target.value))}>
            <optgroup label="Components">
              {availableComponents.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </optgroup>
            <optgroup label="Layouts">
              <option value="layout:stack">Stack layout</option>
              <option value="layout:cluster">Cluster layout</option>
              <option value="layout:grid">Grid layout</option>
            </optgroup>
          </select>
          <button type="button" onClick={() => store.setComposition(undefined)} disabled={!state.draft.composition}>
            Reset composition
          </button>
        </div>
      </div>
      <div className="composition-workspace">
        <div>
          <h3>Structure</h3>
          <CompositionNodeEditor
            node={composition}
            path={[]}
            resolved={props.resolved}
            accepts={composition.kind === "layout" ? [...availableComponents.map((c) => c.id), "text", "icon", "media"] : undefined}
            onChange={(path, update) => store.setComposition(updateCompositionNode(composition, path, update))}
          />
        </div>
        {ctx.profile.id === "studio" && (
          <div>
            <h3>Live component preview</h3>
            <div className="composition-preview" data-testid="uxms-composition-preview">
              <StudioProvider theme={g.theme} mode={g.mode} density={g.density} dir={g.dir} configuration={state.draft} context={ctx}>
                {renderCompositionNode(composition, "composition-preview")}
              </StudioProvider>
            </div>
          </div>
        )}
      </div>
      {ctx.profile.id === "studio" && <CodeBlock title="Composition JSX" testId="uxms-code-composition" code={compositionJsx(composition, ctx)} />}
      <div aria-live="polite">
        <h3>Composition validation</h3>
        {issues.length === 0 ? <p className="success">No composition issues.</p> : (
          <ul className="issues">
            {issues.map((issue, index) => (
              <li className={issue.severity} key={`${issue.code}-${issue.path}-${index}`}>
                <strong>{issue.severity}</strong> · <code>{issue.code}</code> at <code>{issue.path}</code>: {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function authoredComponentId(name: string, existing: Record<string, AuthoredComponentDefinition>) {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "component";
  let id = base;
  for (let suffix = 2; existing[id]; suffix++) id = `${base}-${suffix}`;
  return id;
}

function ComponentBuilder(props: ModuleProps) {
  const { ctx, state, store, g, resolved } = props;
  const authored = state.draft.authoredComponents ?? {};
  const [selectedId, setSelectedId] = useState(() => Object.keys(authored)[0] ?? "");
  const [definition, setDefinition] = useState<AuthoredComponentDefinition | undefined>(() => authored[selectedId]);
  const candidate = definition ? { ...authored, [definition.id]: definition } : authored;
  const issues = definition
    ? validateConfiguration({ ...state.draft, authoredComponents: candidate }, ctx).filter(issue => issue.path.startsWith(`authoredComponents.${definition.id}`))
    : [];
  const create = (source?: AuthoredComponentDefinition) => {
    const name = source ? `${source.name} copy` : "New component";
    const id = authoredComponentId(name, { ...authored, ...(definition ? { [definition.id]: definition } : {}) });
    const next: AuthoredComponentDefinition = source
      ? { ...source, id, name }
      : { schemaVersion: 1, id, name, description: "", root: createCompositionNode("layout:stack"), properties: [], slots: [], runtimes: ["react", "custom-element"] };
    setSelectedId(id);
    setDefinition(next);
  };
  const select = (id: string) => {
    setSelectedId(id);
    setDefinition(authored[id]);
  };
  const save = () => {
    if (definition && !issues.some(issue => issue.severity === "error")) store.setAuthoredComponent(definition.id, definition);
  };
  const remove = () => {
    if (!definition || !authored[definition.id]) return;
    store.setAuthoredComponent(definition.id, undefined);
    const remaining = Object.keys(authored).filter(id => id !== definition.id);
    select(remaining[0] ?? "");
  };
  return (
    <>
      <div className="row">
        <label htmlFor="uxms-authored-component">Reusable component</label>
        <div className="control">
          <select id="uxms-authored-component" value={selectedId} onChange={event => select(event.target.value)}>
            <option value="">Select a saved component</option>
            {Object.values(candidate).map(component => <option key={component.id} value={component.id}>{component.name}</option>)}
          </select>
          <button type="button" onClick={() => create()}>Create component</button>
          <button type="button" onClick={() => definition && create(definition)} disabled={!definition}>Duplicate</button>
          <button type="button" onClick={remove} disabled={!definition || !authored[definition.id]}>Delete</button>
        </div>
      </div>
      {definition && (
        <>
          <label className="row">
            <span className="label">Component name</span>
            <input value={definition.name} maxLength={80} onChange={event => {
              const name = event.target.value;
              const id = authored[definition.id] ? definition.id : authoredComponentId(name, authored);
              setSelectedId(id);
              setDefinition({ ...definition, id, name });
            }} />
          </label>
          <label className="row">
            <span className="label">Description</span>
            <input value={definition.description} maxLength={1000} onChange={event => setDefinition({ ...definition, description: event.target.value })} />
          </label>
          <div className="composition-workspace">
            <div>
              <h3>Structure</h3>
              <CompositionNodeEditor
                node={definition.root}
                path={[]}
                resolved={resolved}
                accepts={definition.root.kind === "layout" ? [...props.availableComponents.map(component => component.id), "text", "icon", "media"] : undefined}
                onChange={(path, update) => setDefinition(current => current ? { ...current, root: updateCompositionNode(current.root, path, update) } : current)}
              />
              <p className="muted">The structure uses registered components and their declared slots.</p>
              <button type="button" onClick={save} disabled={issues.some(issue => issue.severity === "error")}>Save component to configuration draft</button>
              {authored[definition.id] && <button type="button" onClick={() => setDefinition(authored[definition.id])}>Discard component edits</button>}
              {issues.length > 0 && <ul className="issues">{issues.map((issue, index) => <li className={issue.severity} key={`${issue.code}-${index}`}>{issue.message}</li>)}</ul>}
            </div>
            {ctx.profile.id === "studio" && (
              <div>
                <h3>Live component preview</h3>
                <div className="composition-preview" data-testid="uxms-authored-component-preview">
                  <StudioProvider theme={g.theme} mode={g.mode} density={g.density} dir={g.dir} configuration={state.draft} context={ctx}>
                    {renderCompositionNode(definition.root, `authored-${definition.id}`)}
                  </StudioProvider>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

function InteractionStudio(props: ModuleProps) {
  const component = props.ctx.components.get(props.componentId);
  return (
    <>
      <p className="muted">States and behaviours set here apply to every instance at the component layer. Illegal combinations are reported in QA Studio.</p>
      <ComponentPicker props={props} />
      <ComponentLayer props={props} componentId={props.componentId} filter={(def) => def.group === "state" || def.group === "behavior"} />
      {component && (
        <>
          <h3>{component.name} contract</h3>
          <p>States: {component.states.map((s) => <span key={s} className="badge">{s}</span>)}</p>
          <ul className="issues">
            {component.rules.map((rule) => <li key={rule.id} className={rule.severity}><code>{rule.id}</code> {rule.message}</li>)}
          </ul>
        </>
      )}
    </>
  );
}

/* Themes & context --------------------------------------------------------------------------- */

function ThemeStudio(props: ModuleProps) {
  const { ctx, state, store, g, resolved, availableComponents } = props;
  const { advanced } = useExperience();
  const theme = ctx.themes.find((t) => t.id === g.theme) ?? ctx.themes[0]!;
  const comparison = useMemo(
    () =>
      ctx.themes.map((t) => {
        const r = compileTheme({ themeId: t.id, mode: g.mode, density: g.density }, state.draft, ctx);
        return { theme: t, accent: resolvedCssValue(r, "semantic.color.accent.bg"), radius: resolvedCssValue(r, "semantic.radius.control"), heading: resolvedCssValue(r, "semantic.font.family.heading"), easing: resolvedCssValue(r, "semantic.motion.easing") };
      }),
    [ctx, g.mode, g.density, state.draft],
  );
  const inheritable = [...new Set(availableComponents.flatMap((c) => c.properties.filter((p) => p.inheritable && props.supportsProperty(c.id, p.property)).map((p) => p.property)))];
  const selected = ctx.components.get(props.componentId);
  const withoutGlobal = { ...state.draft, properties: { ...state.draft.properties, global: {} } };
  const belowGlobal = selected ? effectiveProperties(selected, g.theme, withoutGlobal, {}, ctx) : undefined;
  const globalControl = (pid: string) => (
    <PropertyControl key={pid} def={ctx.properties.require(pid)} id={`uxms-global-${pid}`} value={state.draft.properties.global[pid]} onChange={(v) => store.setGlobalProperty(pid, v)} resolved={resolved} current={belowGlobal?.[pid]?.value} {...(selected ? { componentId: selected.id } : {})} />
  );
  return (
    <>
      <fieldset className="presets">
        <legend>Start from a look</legend>
        <p className="muted">Pick the closest starting point, then fine-tune colour, type and shape in the next modules.</p>
        <div className="preset-grid">
          {comparison.map((row) => (
            <button
              key={row.theme.id}
              type="button"
              className="preset"
              aria-pressed={row.theme.id === theme.id}
              disabled={!props.setGlobals}
              onClick={() => props.setGlobals?.({ uxmsTheme: row.theme.id })}
            >
              <span className="preset-sample" aria-hidden="true" style={{ background: row.accent, borderRadius: row.radius }} />
              <strong>{row.theme.label}</strong>
              <span className="muted">{row.theme.description}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <details className="more" open={advanced}>
      <summary>Compare themes side by side</summary>
      <table className="inspector">
        <caption>The same components under every theme ({g.mode})</caption>
        <thead>
          <tr><th scope="col">Theme</th><th scope="col">Accent</th><th scope="col">Control radius</th><th scope="col">Heading font</th><th scope="col">Easing</th></tr>
        </thead>
        <tbody>
          {comparison.map((row) => (
            <tr key={row.theme.id} aria-current={row.theme.id === theme.id || undefined}>
              <th scope="row">{row.theme.label}</th>
              <td>{row.accent && <span className="swatch" style={{ background: row.accent }} aria-hidden="true" />}<code>{row.accent}</code></td>
              <td><code>{row.radius}</code></td>
              <td className="chain">{row.heading}</td>
              <td><code>{row.easing}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
      </details>
      <h3>Global properties</h3>
      <p className="muted">Applied to every component that accepts the property; theme defaults sit below these. Unset controls show the value the design gives{selected ? ` for ${selected.name}` : ""}.</p>
      <MainAndMore
        main={inheritable.slice(0, MAIN_OPTIONS).map((pid) => globalControl(pid))}
        more={inheritable.slice(MAIN_OPTIONS).map((pid) => globalControl(pid))}
      />
      {Object.keys(theme.propertyDefaults.components ?? {}).length > 0 && (
        <p className="muted">Theme defaults: {Object.entries(theme.propertyDefaults.components ?? {}).map(([c, v]) => `${c} ${Object.entries(v).map(([k, x]) => `${k}=${String(x)}`).join(", ")}`).join("; ")}</p>
      )}
    </>
  );
}

function ResponsiveStudio(props: ModuleProps) {
  const { ctx, state, store, resolved, componentId, availableComponents } = props;
  const [breakpointId, setBreakpointId] = useState(BREAKPOINTS[0]?.id ?? "");
  const component = ctx.components.require(componentId);
  const responsiveValues = state.draft.properties.breakpoints?.[breakpointId];
  const inheritable = [...new Set(availableComponents.flatMap((c) => c.properties.filter((p) => p.inheritable && props.supportsProperty(c.id, p.property)).map((p) => p.property)))];
  const atBase = effectiveProperties(component, props.g.theme, state.draft, {}, ctx);
  const visibleValues = Object.fromEntries(Object.values(atBase).map((e) => [e.property, e.value]));
  return (
    <>
      <p className="muted">Overrides use the checked-in breakpoint tokens and update at the matching Storybook preview width. Story Controls retain higher precedence.</p>
      <div className="row">
        <span className="label">Breakpoint</span>
        <div className="control">
          <Segments label="Breakpoint" value={breakpointId} onChange={setBreakpointId}
            options={BREAKPOINTS.map(({ id, minWidth }) => ({ value: id, label: `${id} · ${minWidth}px+` }))} />
        </div>
      </div>
      <h3>Global properties</h3>
      {inheritable.map((pid) => (
        <PropertyControl key={`responsive-global-${pid}`} def={ctx.properties.require(pid)} id={`uxms-responsive-global-${breakpointId}-${pid}`} value={responsiveValues?.global?.[pid]} onChange={(v) => store.setResponsiveGlobalProperty(breakpointId, pid, v)} resolved={resolved} current={atBase[pid]?.value} componentId={componentId} />
      ))}
      <ComponentPicker props={props} />
      <h3>{component.name} properties</h3>
      {component.properties.filter((property) => props.supportsProperty(componentId, property.property)).map((p) => {
        const def = ctx.properties.require(p.property);
        if (def.kind === "text" || !isVisible(def, visibleValues)) return null;
        return (
          <PropertyControl key={`responsive-component-${p.property}`} def={def} id={`uxms-responsive-component-${breakpointId}-${componentId}-${p.property}`} value={responsiveValues?.components?.[componentId]?.[p.property]} onChange={(v) => store.setResponsiveComponentProperty(breakpointId, componentId, p.property, v)} resolved={resolved} current={atBase[p.property]?.value} componentId={componentId} />
        );
      })}
    </>
  );
}

/* Quality & release -------------------------------------------------------------------------- */

const A11Y_RULES = /label|contrast|nested|heading|icon-only|toggle|expandable|circle/;

function AccessibilityStudio(props: ModuleProps) {
  const { resolved, state, g } = props;
  const contrast = useMemo(() => checkContrast((p) => resolvedCssValue(resolved, p)), [resolved]);
  const ruleIssues = state.issues.filter((i) => i.code.startsWith("rule:") && A11Y_RULES.test(i.code));
  return (
    <>
      <p className="muted">Automated checks for {g.theme} / {g.mode}. They support, but do not replace, keyboard, screen-reader and real-device review (target: WCAG 2.2 AA).</p>
      <table className="inspector">
        <caption>Token contrast pairs ({contrast.filter((c) => c.passes).length} of {contrast.length} pass)</caption>
        <thead>
          <tr><th scope="col">Usage</th><th scope="col">Ratio</th><th scope="col">Minimum</th><th scope="col">Result</th></tr>
        </thead>
        <tbody>
          {contrast.map((c) => (
            <tr key={c.usage}>
              <th scope="row">{c.usage}</th>
              <td>{c.ratio ?? "n/a"}:1</td>
              <td>{c.minimum}:1</td>
              <td className={c.passes ? "success" : "error"}>{c.passes ? "Pass" : "Fail"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Accessibility rules in this configuration</h3>
      <IssueList issues={ruleIssues} empty="No accessibility rule violations at the configuration layers." props={props} />
      <ul className="muted">
        <li>Direction: the toolbar switches LTR/RTL and Arabic content; email, URL and phone fields stay LTR.</li>
        <li>Motion: reduced motion removes animations and zeroes durations.</li>
        <li>Focus: clipped shapes draw focus rings inside the silhouette.</li>
        <li>Contrast: the toolbar's Contrast setting (or the OS prefers-contrast preference) applies a high-contrast layer with stronger secondary text, borders and 4px focus rings. Currently: <strong>{g.contrast}</strong>.</li>
      </ul>
    </>
  );
}

function QAStudio(props: ModuleProps) {
  const { state, resolved, g, args, params, ctx } = props;
  return (
    <>
      <h3>Configuration validation</h3>
      <IssueList issues={state.issues} empty="No configuration issues." props={props} />
      {resolved.issues.length > 0 && <p className="error">Token graph issues: {resolved.issues.map((i) => i.message).join("; ")}</p>}
      <h3>Selected story · provenance</h3>
      <PropertyInspector componentId={params.component ?? ""} args={args} theme={g.theme} state={state} resolved={resolved} context={ctx} />
    </>
  );
}

const STATUS_LABEL = { submitted: "Awaiting approval", approved: "Approved", rejected: "Rejected", published: "Live", superseded: "Superseded" } as const;

function ReleaseWorkflow({ manager, props }: { manager: ReleaseManager; props: ModuleProps }) {
  const view = useSyncExternalStore((l) => manager.subscribe(l), () => manager.view);
  const { actor, state } = props;
  const [note, setNote] = useState("");
  const [review, setReview] = useState("");
  const admin = actor.role === "admin";
  const releases = [...view.state.releases].reverse();
  const saved = state.saved;
  const savedHash = saved ? configurationHash(saved) : undefined;
  const inFlight = view.state.releases.find((r) => r.hash === savedHash && (r.status === "submitted" || r.status === "approved" || r.id === view.state.publishedId));
  const downloadRelease = (id: string) => {
    const files = manager.artifacts(id);
    if (!files) return;
    download(`uxms-${id}-tokens.css`, files["tokens.css"], "text/css");
    download(`uxms-${id}-manifest.json`, files["manifest.json"], "application/json");
  };
  return (
    <section aria-labelledby="uxms-release-workflow">
      <h3 id="uxms-release-workflow">Release workflow</h3>
      <p className="muted">
        Storage: <strong data-testid="uxms-release-backend">{view.backendLabel}</strong>.{" "}
        {view.backend === "server"
          ? "Release history and published files are written to the configuration directory (Git-tracked when the server runs with --git)."
          : "Run npm run config-server to store releases and published files as Git-tracked JSON."}
      </p>
      {props.role === undefined && <AdminRoleSwitch actor={actor} onChange={props.setActor} />}
      <div className="row">
        <label htmlFor="uxms-release-note">Release note</label>
        <div className="control">
          <input id="uxms-release-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changes for product teams?" />
          <button type="button" disabled={view.busy || view.loading || !saved || state.dirty || Boolean(inFlight)} onClick={() => void manager.submit(actor, note).then((ok) => ok && setNote(""))}>
            {!saved ? "Save a revision to submit" : inFlight ? `Revision ${saved.revision} is ${inFlight.id === view.state.publishedId ? "live" : "in review"} (${inFlight.id})` : `Submit revision ${saved.revision} for approval`}
          </button>
        </div>
      </div>
      {state.dirty && <p className="warning">Save or discard draft changes first; releases are made from saved revisions.</p>}
      <p className="status" role="status" aria-live="polite">{view.loading ? "Loading releases…" : view.message ?? ""}</p>
      {releases.length === 0 ? <p className="muted">No releases yet.</p> : (
        <>
          {admin && (
            <div className="row">
              <label htmlFor="uxms-review-note">Review note</label>
              <div className="control"><input id="uxms-review-note" value={review} onChange={(e) => setReview(e.target.value)} placeholder="Required to reject; recorded with approvals and rollbacks" /></div>
            </div>
          )}
          <table className="inspector">
            <caption>Releases (live: {view.state.publishedId ?? "none"})</caption>
            <thead>
              <tr><th scope="col">Release</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Impact</th><th scope="col">Actions</th></tr>
            </thead>
            <tbody>
              {releases.map((r) => (
                <tr key={r.id} aria-current={r.id === view.state.publishedId || undefined}>
                  <th scope="row"><code>{r.id}</code> · rev {r.revision}<br /><small className="muted">{r.note || "No note"}</small></th>
                  <td><span className={`badge release-${r.status}`}>{STATUS_LABEL[r.status]}</span>{r.reviewNote && <><br /><small className="muted">{r.reviewNote}</small></>}</td>
                  <td>{r.submittedBy}<br /><small className="muted">{new Date(r.submittedAt).toLocaleString()}</small></td>
                  <td>
                    <details>
                      <summary>{r.impact.changedSettings.length} settings · {r.impact.changedTokens} tokens · {r.impact.affectedComponents.length} components</summary>
                      <p className="muted">Compared with {r.impact.baseline ?? "the defaults"} across {r.impact.themesCompared} theme/mode combinations.</p>
                      <p>Components: {r.impact.affectedComponents.join(", ") || "none"}</p>
                      <ul className="chain">{r.impact.changedSettings.map((s) => <li key={s}><code>{s}</code></li>)}</ul>
                    </details>
                  </td>
                  <td className="actions">
                    {admin && r.status === "submitted" && <button type="button" disabled={view.busy} onClick={() => void manager.approve(r.id, actor, review)}>Approve</button>}
                    {admin && (r.status === "submitted" || r.status === "approved") && <button type="button" disabled={view.busy || !review.trim()} onClick={() => void manager.reject(r.id, actor, review)}>Reject</button>}
                    {admin && r.status === "approved" && <button type="button" disabled={view.busy} onClick={() => void manager.publish(r.id, actor)}>Publish</button>}
                    {admin && r.publishedAt && r.id !== view.state.publishedId && <button type="button" disabled={view.busy} onClick={() => void manager.rollback(r.id, actor, review)}>Roll back to {r.id}</button>}
                    <button type="button" onClick={() => downloadRelease(r.id)} aria-label={`Download ${r.id} files`}>Download</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <details>
            <summary>Audit history ({view.state.history.length})</summary>
            <ol className="history">
              {[...view.state.history].reverse().map((e, i) => (
                <li key={i}>{new Date(e.at).toLocaleString()} · <strong>{e.action}</strong> {e.releaseId} by {e.by}{e.note ? ` — ${e.note}` : ""}</li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}

function ReleaseStudio(props: ModuleProps) {
  const { state, store, ctx } = props;
  const css = useMemo(() => exportCss(state.draft, ctx), [state.draft, ctx]);
  const [importText, setImportText] = useState("");
  return (
    <>
      {props.releases && <ReleaseWorkflow manager={props.releases} props={props} />}
      <h3>Versions</h3>
      {state.history.length === 0 ? <p className="muted">No saved revisions yet. Saving stores the configuration in this browser (localStorage).</p> : (
        <ol className="history">
          {[...state.history].reverse().map((v) => (
            <li key={v.revision}>
              Revision {v.revision} · {new Date(v.savedAt).toLocaleString()} · <code>{v.hash}</code>{" "}
              <button type="button" onClick={() => store.restoreRevision(v.revision)}>Load into draft</button>
            </li>
          ))}
        </ol>
      )}
      <h3>Export</h3>
      <p className="muted">
        Exports the draft for all themes and modes, including registrations and @font-face rules. Output is deterministic (hash <code>{configurationHash(state.draft)}</code>, {css.length.toLocaleString()} characters). Exports never write to repository files.
      </p>
      <div className="actions">
        <button type="button" onClick={() => download(`uxms-tokens-${state.draft.id}-r${state.draft.revision}.css`, css, "text/css")}>Download CSS variables</button>
        <button type="button" onClick={() => void navigator.clipboard?.writeText(css)}>Copy CSS</button>
        <button type="button" onClick={() => download(`uxms-config-${state.draft.id}-r${state.draft.revision}.json`, store.exportJson(), "application/json")}>Download configuration JSON</button>
      </div>
      <details>
        <summary>CSS preview</summary>
        <pre className="code" data-testid="uxms-css-preview" tabIndex={0}>{css}</pre>
      </details>
      <details>
        <summary>Import configuration JSON</summary>
        <label htmlFor="uxms-import" className="label">Paste an exported configuration</label>
        <textarea id="uxms-import" rows={6} value={importText} onChange={(e) => setImportText(e.target.value)} />
        <button type="button" onClick={() => store.importJson(importText, props.actor)} disabled={!importText.trim()}>Validate and import into draft</button>
      </details>
    </>
  );
}

const DESIGN: readonly StudioRole[] = ["designer", "admin"];
const EVERYONE: readonly StudioRole[] = ["designer", "developer", "admin"];
const BUILD: readonly StudioRole[] = ["developer", "admin"];

/** Ordered by guided-flow step; `family` is kept for the documentation's module families. */
export const STUDIO_MODULES: readonly StudioModule[] = [
  { id: "theme", label: "Theme Studio", family: "experience", step: "brand", roles: EVERYONE, essential: true, summary: "Start from a look, then set values for all components", render: ThemeStudio },
  { id: "color", label: "Color Studio", family: "foundations", step: "brand", roles: DESIGN, essential: true, summary: "Palettes, ramps and contrast", render: ColorStudio },
  { id: "typography", label: "Typography Studio", family: "foundations", step: "brand", roles: DESIGN, essential: true, summary: "Fonts, roles and scripts", studioOnly: true, render: TypographyStudio },
  { id: "shape", label: "Shape Studio", family: "foundations", step: "brand", roles: DESIGN, essential: true, summary: "Corner roundness and registered shapes", render: ShapeStudio },
  { id: "surface", label: "Surface Studio", family: "foundations", step: "brand", roles: DESIGN, summary: "Surfaces, elevation, gradients and overlays", render: SurfaceStudio },
  { id: "icon", label: "Icon Studio", family: "foundations", step: "brand", roles: DESIGN, summary: "Libraries, weights, aliases and brand icons", render: IconStudio },
  { id: "motion", label: "Motion Studio", family: "foundations", step: "brand", roles: DESIGN, summary: "Motion presets and reduced motion", studioOnly: true, render: MotionStudio },
  { id: "token", label: "Token Studio", family: "foundations", step: "brand", roles: BUILD, essential: true, summary: "Global token slots, resolved tokens and registrations", render: TokenStudio },
  { id: "component", label: "Component Studio", family: "components", step: "components", roles: EVERYONE, essential: true, summary: "How one component looks everywhere, plus its code", render: ComponentStudio },
  { id: "recipe", label: "Recipe Studio", family: "components", step: "components", roles: DESIGN, summary: "Named property bundles", render: RecipeStudio },
  { id: "interaction", label: "Interaction Studio", family: "components", step: "components", roles: DESIGN, summary: "States, behaviours and rules", render: InteractionStudio },
  { id: "layout", label: "Layout Studio", family: "components", step: "components", roles: DESIGN, summary: "Slot composition and layouts", render: LayoutStudio },
  { id: "component-builder", label: "Component Builder", family: "components", step: "components", roles: DESIGN, studioOnly: true, summary: "Create and save reusable compositions", render: ComponentBuilder },
  { id: "responsive", label: "Responsive Studio", family: "experience", step: "components", roles: DESIGN, summary: "Breakpoint overrides", render: ResponsiveStudio },
  { id: "accessibility", label: "Accessibility Studio", family: "quality", step: "check", roles: EVERYONE, essential: true, summary: "Contrast and accessibility rules", render: AccessibilityStudio },
  { id: "qa", label: "QA Studio", family: "quality", step: "check", roles: BUILD, essential: true, summary: "Validation and provenance", render: QAStudio },
  { id: "release", label: "Release Studio", family: "quality", step: "release", roles: EVERYONE, essential: true, summary: "Approval, publishing, rollback, revisions and export", render: ReleaseStudio },
];

/** Modules a role sees at a level, in guided-flow order. */
export function modulesFor(role: StudioRole, advanced: boolean, profileId: string): StudioModule[] {
  const order = STEPS.map((step) => step.id);
  return STUDIO_MODULES
    .filter((m) => !m.studioOnly || profileId === "studio")
    .filter((m) => !m.systems || m.systems.includes(profileId))
    .filter((m) => role === "admin" ? advanced || m.essential : m.roles.includes(role) && (advanced || m.essential))
    .sort((a, b) => order.indexOf(a.step) - order.indexOf(b.step));
}
