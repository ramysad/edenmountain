import React, { createContext, useContext, useState, useSyncExternalStore } from "react";
import { createDefaultStudioContext, effectiveProperties, type StudioContext } from "@uxms/configuration-compiler";
import { INHERIT, stepValues, type PropertyDefinition, type PropertyValue, type PropertyValues } from "@uxms/property-registry";
import { hasIconAlias, searchIcons } from "@uxms/icon-engine";
import { resolvedCssValue, type ResolveResult } from "@uxms/token-resolver";
import type { ChoiceCategory, TokenSlot } from "@uxms/token-registry";
import type { EffectiveProperty } from "@uxms/recipe-engine";
import type { StudioStateStore, StudioState } from "./store.js";
import { boundTokenPath, describeValue, designValueLabel } from "./design-values.js";
import { useExperience } from "./experience.js";
import { NumericInput } from "./numeric-input.js";

const BASIC_CHOICE_LIMIT = 6;

export const ctx: StudioContext = createDefaultStudioContext({ has: hasIconAlias });
const COLOR_CATEGORIES = new Set<ChoiceCategory>(["palette", "neutral-palette", "tone", "surface"]);
/** Registries for the active panel, including the draft's administrator registrations. */
export const PanelContext = createContext<StudioContext>(ctx);

export function useStudio(store: StudioStateStore): StudioState {
  return useSyncExternalStore(
    (l) => store.subscribe(l),
    () => store.state,
  );
}

/* Controls ----------------------------------------------------------------------------------- */

interface ControlProps<T> {
  id: string;
  label: string;
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}

function swatchFor(context: StudioContext, choiceId: string, resolved: ResolveResult): string | undefined {
  const choice = context.choices.get(choiceId);
  if (!choice || !COLOR_CATEGORIES.has(choice.category)) return undefined;
  const role = choice.previewRole ?? (choice.tokens["bg"] ? "bg" : Object.keys(choice.tokens)[0]);
  const path = role ? choice.tokens[role] : undefined;
  return path ? resolvedCssValue(resolved, path) : undefined;
}

export function ChoiceControl({ id, label, value, onChange, category, resolved, unsetLabel }: ControlProps<string> & { category: ChoiceCategory; resolved: ResolveResult; unsetLabel: string }) {
  const context = useContext(PanelContext);
  const { advanced } = useExperience();
  const choices = context.choices.list(category);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  // Basic mode offers the first few approved choices (plus the current one) before the full list.
  const shortened = !advanced && !showAll && choices.length > BASIC_CHOICE_LIMIT + 2;
  const searchable = choices.length > 8 && !shortened;
  const filtered = query ? choices.filter((c) => `${c.label} ${c.id} ${(c.tags ?? []).join(" ")}`.toLowerCase().includes(query.toLowerCase())) : choices;
  const visible = shortened ? choices.filter((c, index) => index < BASIC_CHOICE_LIMIT || c.id === value) : filtered;
  const swatch = value ? swatchFor(context, value, resolved) : undefined;
  const choiceName = (choice: typeof choices[number]) => {
    const role = choice.previewRole ?? (choice.tokens["bg"] ? "bg" : Object.keys(choice.tokens)[0]);
    const path = role ? choice.tokens[role] : undefined;
    const css = path ? resolvedCssValue(resolved, path) : undefined;
    return `${choice.label}${path ? ` · ${path}` : ""}${css ? ` · ${css}` : ""}`;
  };
  if (choices.length <= BASIC_CHOICE_LIMIT || COLOR_CATEGORIES.has(category)) {
    return <div className="row" role="radiogroup" aria-label={label}>
      <span className="label">{label}</span>
      <div className="control choice-tiles">
        <label className={value === undefined ? "on" : ""}><input type="radio" name={id} checked={value === undefined} onChange={() => onChange(undefined)} />Default<span className="choice-detail">{unsetLabel}</span></label>
        {visible.map(choice => <label key={choice.id} className={value === choice.id ? "on" : ""} title={choiceName(choice)}>
          <input type="radio" name={id} checked={value === choice.id} onChange={() => onChange(choice.id)} />
          {swatchFor(context, choice.id, resolved) && <span className="swatch" style={{ background: swatchFor(context, choice.id, resolved) }} aria-hidden="true" />}
          {choice.label}<span className="choice-detail">{choiceName(choice).slice(choice.label.length).replace(/^ · /, "")}</span>
        </label>)}
        {shortened && <button type="button" className="link-button" onClick={() => setShowAll(true)} aria-label={`Show all ${choices.length} options for ${label}`}>Show all {choices.length}</button>}
      </div>
    </div>;
  }
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <div className="control">
        {searchable && <input type="search" aria-label={`Filter ${label}`} placeholder="Filter…" value={query} onChange={(e) => setQuery(e.target.value)} />}
        <span className="select-with-swatch">
          {swatch && <span className="swatch" style={{ background: swatch }} aria-hidden="true" />}
          <select id={id} value={value ?? INHERIT} onChange={(e) => onChange(e.target.value === INHERIT ? undefined : e.target.value)}>
            <option value={INHERIT}>{unsetLabel}</option>
            {visible.map((c) => (
              <option key={c.id} value={c.id}>
                {choiceName(c)}
              </option>
            ))}
          </select>
        </span>
        {shortened && <button type="button" className="link-button" onClick={() => setShowAll(true)} aria-label={`Show all ${choices.length} options for ${label}`}>Show all {choices.length}</button>}
      </div>
    </div>
  );
}

export function SegmentedControl({ id, label, value, onChange, options, unsetLabel }: ControlProps<string> & { options: Array<{ value: string; label: string }>; unsetLabel: string }) {
  const all = [{ value: INHERIT, label: unsetLabel }, ...options];
  return (
    <div className="row" role="radiogroup" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`} className="label">
        {label}
      </span>
      <div className="control segmented">
        {all.map((o) => (
          <label key={o.value} className={(value ?? INHERIT) === o.value ? "on" : ""}>
            <input type="radio" name={id} value={o.value} checked={(value ?? INHERIT) === o.value} onChange={() => onChange(o.value === INHERIT ? undefined : o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function StepControl({ id, label, value, onChange, min, max, step, unit, unsetNote, current }: ControlProps<number> & { min: number; max: number; step: number; unit: string; unsetNote: string; current: number | undefined }) {
  const shown = value ?? current ?? min;
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <div className="control step">
        <input id={id} type="range" min={min} max={max} step={step} list={`${id}-ticks`} value={shown} aria-valuetext={`${shown}${unit}`} onChange={(e) => onChange(Number(e.target.value))} />
        <datalist id={`${id}-ticks`}>
          {stepValues({ min, max, step }).map((v) => (
            <option key={v} value={v} label={`${v}${unit}`} />
          ))}
        </datalist>
        <output htmlFor={id}>
          {shown}
          {unit}
          {value === undefined ? ` · ${unsetNote}` : ""}
        </output>
        <NumericInput aria-label={`${label} value`} min={min} max={max} step={step} value={shown} onStep={onChange}
          onChange={event => { if (event.currentTarget.validity.valid && Number.isFinite(event.currentTarget.valueAsNumber)) onChange(event.currentTarget.valueAsNumber); else event.currentTarget.reportValidity(); }} />
        {value !== undefined && <button type="button" className="link-button" onClick={() => onChange(undefined)}>Default</button>}
      </div>
    </div>
  );
}

export function ToggleControl({ id, label, value, onChange, unsetLabel }: ControlProps<boolean> & { unsetLabel: string }) {
  return <div title={unsetLabel}><SegmentedControl id={id} label={label} value={value === undefined ? undefined : String(value)}
    onChange={next => onChange(next === undefined ? undefined : next === "true")}
    options={[{ value: "true", label: "On" }, { value: "false", label: "Off" }]} unsetLabel="Default" /></div>;
}

export function DiscreteControl({ id, label, value, current, options, unit, onChange }: ControlProps<number> & { current: number; options: readonly number[]; unit: string }) {
  const index = Math.max(0, options.indexOf(value ?? current));
  return <div className="row"><label htmlFor={id}>{label}</label><div className="control step">
    <input id={id} type="range" min={0} max={options.length - 1} step={1} value={index} aria-valuetext={`${options[index]}${unit}`}
      onChange={event => onChange(options[event.currentTarget.valueAsNumber])} />
    <output htmlFor={id}>{options[index]}{unit}{value === undefined ? " · Default" : ""}</output>
    <button type="button" className="link-button" onClick={() => onChange(undefined)}>Default</button>
  </div></div>;
}

export function IconControl({ id, label, value, onChange, allowNone, unsetLabel }: ControlProps<string> & { allowNone: boolean; unsetLabel: string }) {
  const [query, setQuery] = useState("");
  const results = searchIcons(query);
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <div className="control">
        <input type="search" aria-label={`Search ${label}`} placeholder="Search icons…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select id={id} value={value ?? INHERIT} onChange={(e) => onChange(e.target.value === INHERIT ? undefined : e.target.value)}>
          <option value={INHERIT}>{unsetLabel}</option>
          {allowNone && <option value="none">None</option>}
          {results.map((a) => (
            <option key={a.alias} value={a.alias}>
              {a.label} ({a.alias})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** Generates the right control from the central property schema. Text/content stays in native Controls. */
/** `current` is the value this layer shows through when unset; `componentId` lets an unset choice resolve through its component token. */
export function PropertyControl({ def, id, value, onChange, resolved, current, componentId }: { def: PropertyDefinition; id: string; value: PropertyValue | undefined; onChange: (v: PropertyValue | undefined) => void; resolved: ResolveResult; current?: PropertyValue | undefined; componentId?: string }) {
  const context = useContext(PanelContext);
  const unsetLabel = designValueLabel(describeValue(def, current, context, resolved, boundTokenPath(componentId, def.id, context)));
  if (def.kind === "text") return null;
  const token = boundTokenPath(componentId, def.id, context);
  return <Technical name={componentId ? `${componentId}.${def.id}` : def.id} token={token}>{propertyControl(def, id, value, onChange, resolved, current, unsetLabel)}</Technical>;
}

/** Keep token identity visible; resolved values supplement it rather than replacing it. */
function Technical({ name, token, children }: { name: string; token?: string | undefined; children: React.ReactNode }) {
  const { role } = useExperience();
  const technical = token ? `${name} · ${token}` : name;
  return (
    <div className="technical" title={technical}>
      {children}
      <code className="dev-id">{role === "developer" ? technical : token ?? name}</code>
    </div>
  );
}

function propertyControl(def: PropertyDefinition, id: string, value: PropertyValue | undefined, onChange: (v: PropertyValue | undefined) => void, resolved: ResolveResult, current: PropertyValue | undefined, unsetLabel: string) {
  switch (def.kind) {
    case "choice":
      return <ChoiceControl id={id} label={def.label} value={value as string | undefined} onChange={onChange} category={def.category as ChoiceCategory} resolved={resolved} unsetLabel={unsetLabel} />;
    case "enum":
      return def.control === "segmented" || def.options.length <= 6 ? (
        <SegmentedControl id={id} label={def.label} value={value as string | undefined} onChange={onChange} options={def.options} unsetLabel={unsetLabel} />
      ) : (
        <ChoiceLikeSelect id={id} label={def.label} value={value as string | undefined} onChange={onChange} options={def.options} unsetLabel={unsetLabel} />
      );
    case "step":
      return <StepControl id={id} label={def.label} value={value as number | undefined} onChange={onChange} min={def.min} max={def.max} step={def.step} unit={def.unit} unsetNote="design value" current={typeof current === "number" ? current : undefined} />;
    case "boolean":
      return <ToggleControl id={id} label={def.label} value={value as boolean | undefined} onChange={onChange} unsetLabel={unsetLabel} />;
    case "icon":
      return <IconControl id={id} label={def.label} value={value as string | undefined} onChange={onChange} allowNone={def.allowNone} unsetLabel={unsetLabel} />;
    case "text":
      return null;
  }
}

export function ChoiceLikeSelect({ id, label, value, onChange, options, unsetLabel }: ControlProps<string> & { options: Array<{ value: string; label: string }>; unsetLabel: string }) {
  if (options.length <= 6) return <SegmentedControl id={id} label={label} value={value} onChange={onChange} options={options} unsetLabel={unsetLabel} />;
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <div className="control">
        <select id={id} value={value ?? INHERIT} onChange={(e) => onChange(e.target.value === INHERIT ? undefined : e.target.value)}>
          <option value={INHERIT}>{unsetLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function SlotControl({ slot, value, onChange, resolved }: { slot: TokenSlot; value: string | number | undefined; onChange: (v: string | number | undefined) => void; resolved: ResolveResult }) {
  const id = `uxms-slot-${slot.id}`;
  if (slot.kind === "choice") {
    const target = slot.targets["bg"] ?? Object.values(slot.targets)[0];
    const css = target ? resolvedCssValue(resolved, target) : undefined;
    return <Technical name={`tokens.${slot.id}`} token={target}><ChoiceControl id={id} label={slot.label} value={value as string | undefined} onChange={onChange} category={slot.category} resolved={resolved} unsetLabel={target ? `${target}${css ? ` · ${css}` : ""} · theme value` : "Theme value"} /></Technical>;
  }
  const token = resolved.tokens.get(slot.target);
  const current = typeof token?.value === "number" ? Math.round(token.value * 100) : undefined;
  return <Technical name={`tokens.${slot.id}`} token={slot.target}><StepControl id={id} label={slot.label} value={value as number | undefined} onChange={onChange} min={slot.min} max={slot.max} step={slot.step} unit={slot.unit} unsetNote="theme value" current={current} /></Technical>;
}

/* Inspectors --------------------------------------------------------------------------------- */

/** Provenance chain with unset layers written as the value the design gives. */
function chainText(entry: EffectiveProperty, designValue: string): string {
  return entry.chain.map((c) => `${c.layer}${c.detail ? `:${c.detail}` : ""}=${c.value === INHERIT ? designValue : String(c.value)}`).join(" → ");
}

export function PropertyInspector({ componentId, args, theme, state, resolved, context }: { componentId: string; args: Record<string, unknown>; theme: string; state: StudioState; resolved: ResolveResult; context: StudioContext }) {
  const { advanced } = useExperience();
  const def = context.components.get(componentId);
  if (!def) return <p className="muted">This story is not linked to a registry component.</p>;
  const instance = Object.fromEntries(Object.entries(args).flatMap(([property, raw]) => {
    if (raw === undefined || raw === INHERIT || !def.properties.some((candidate) => candidate.property === property)) return [];
    const propertyDefinition = context.properties.require(property);
    if (context.profile.id !== "studio" && raw === "") return [];
    if (context.profile.id !== "studio" && propertyDefinition.kind === "boolean" && (raw === "on" || raw === "off")) return [[property, raw === "on"]];
    return [[property, raw]];
  })) as PropertyValues;
  const effective = effectiveProperties(def, theme, state.draft, instance, context, typeof args["recipe"] === "string" && args["recipe"] ? (args["recipe"] as string) : undefined);
  const binding = context.profile.components.find((candidate) => candidate.component === componentId);
  const inspectedProperties = context.profile.id === "studio" || binding?.passthroughProperties
    ? def.properties
    : def.properties.filter((property) => binding?.properties?.[property.property]);
  const themeLabel = context.themes.find((t) => t.id === theme)?.label ?? theme;
  const sentence: Record<string, string> = {
    default: "Design default",
    global: "Set for all components",
    theme: `Set by the ${themeLabel} theme`,
    component: `Set for every ${def.name}`,
    recipe: "Set by a recipe",
    instance: "Set on this story (Controls)",
  };
  const full = (
    <table className="inspector">
      <caption>
        {def.name}: effective values and provenance (default &lt; global &lt; theme &lt; component &lt; recipe &lt; instance)
      </caption>
      <thead>
        <tr>
          <th scope="col">Property</th>
          <th scope="col">Effective</th>
          <th scope="col">Source</th>
          <th scope="col">Resolved token</th>
          <th scope="col">Chain</th>
        </tr>
      </thead>
      <tbody>
        {inspectedProperties.map((p) => {
          const e = effective[p.property]!;
          const tokenPath = p.binds ? `component.${def.id}.${Object.values(p.binds)[0]}` : undefined;
          const token = tokenPath ? resolved.tokens.get(tokenPath) : undefined;
          const propertyDefinition = context.properties.require(p.property);
          const designValue = describeValue(propertyDefinition, INHERIT, context, resolved, tokenPath) ?? "design value";
          const shown = e.value === INHERIT ? designValue : describeValue(propertyDefinition, e.value as PropertyValue, context, resolved) ?? String(e.value);
          return (
            <tr key={p.property}>
              <th scope="row">{context.properties.get(p.property)?.label ?? p.property}</th>
              <td>
                <code>{shown}</code>
              </td>
              <td>
                <span className={`badge layer-${e.source}`}>{e.source}</span>
              </td>
              <td>{token ? <code title={token.aliasChain.join(" → ")}>{tokenPath}{e.source === "default" || e.value === INHERIT ? ` = ${resolvedCssValue(resolved, token.path) ?? "?"}` : " (re-aliased inline)"}</code> : <span className="muted">structure/behavior</span>}</td>
              <td className="chain">{chainText(e, designValue)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  if (advanced) return full;
  return (
    <>
      <table className="inspector">
        <caption>{def.name}: what each setting is right now</caption>
        <thead>
          <tr><th scope="col">Setting</th><th scope="col">Value</th><th scope="col">Why</th></tr>
        </thead>
        <tbody>
          {inspectedProperties.map((p) => {
            const e = effective[p.property]!;
            const propertyDefinition = context.properties.require(p.property);
            const shown = e.value === INHERIT ? "Design value" : describeValue(propertyDefinition, e.value as PropertyValue, context, resolved) ?? String(e.value);
            return (
              <tr key={p.property}>
                <th scope="row">{propertyDefinition.label}</th>
                <td>{shown}</td>
                <td>{sentence[e.source] ?? e.source}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <details>
        <summary>Where does each value come from?</summary>
        {full}
      </details>
    </>
  );
}

export function TokenInspector({ resolved }: { resolved: ResolveResult }) {
  const [query, setQuery] = useState("semantic.color.accent");
  const matches = [...resolved.tokens.values()].filter((t) => t.path.includes(query.trim())).slice(0, 40);
  return (
    <div>
      <div className="row">
        <label htmlFor="uxms-token-query">Token path</label>
        <div className="control">
          <input id="uxms-token-query" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <table className="inspector">
        <caption>Resolved tokens for the current theme, mode and density ({resolved.tokens.size} total, showing {matches.length})</caption>
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col">Value</th>
            <th scope="col">Defined in</th>
            <th scope="col">Alias chain</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((t) => {
            const css = resolvedCssValue(resolved, t.path);
            return (
              <tr key={t.path}>
                <th scope="row">
                  <code>{t.path}</code>
                </th>
                <td>
                  {t.type === "color" && css && <span className="swatch" style={{ background: css }} aria-hidden="true" />}
                  <code>{css ?? "unresolved"}</code>
                </td>
                <td>
                  <span className={`badge layer-${t.layer}`}>{t.setId}</span>
                  {t.overridden.length ? <span className="muted"> overrides {t.overridden.join(", ")}</span> : null}
                </td>
                <td className="chain">{t.aliasChain.length ? t.aliasChain.join(" → ") : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
