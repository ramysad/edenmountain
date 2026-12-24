import React, { useEffect, useState } from "react";
import { PlusIcon, TrashIcon } from "@storybook/icons";
import type { FoundationShadowLayer } from "@uxms/token-registry";
import { NumericInput } from "./numeric-input.js";
import { LayoutGlyph, type LayoutGlyphId } from "./layout-glyphs.js";
import { PaletteColorControl } from "./palette-color-control.js";
import { bezierCss, bezierSummary, roundValue, shadowCss, shadowSummary, splitColorAlpha, withAlpha, withColorKeepingAlpha } from "./foundation-values.js";

export interface NumberFieldType {
  control?: { type?: string; min?: number; max?: number; step?: number | "any" } | string | false;
  studioUnit?: string;
}

/**
 * Numeric field for a foundation token. Typing keeps a visible draft that applies on Enter or blur (a half-typed "2"
 * on the way to "20" must not touch the live preview); chevrons and arrow keys apply at once. A rejected value
 * (`error`) keeps the draft on screen instead of snapping back.
 */
export function TokenNumberInput({ id, label, type, value, onChange, describedBy, error, errorId: externalErrorId, glyph }: {
  id: string; label: string; type: NumberFieldType; value: number | undefined; onChange: (value: unknown) => void;
  /** Layout glyph id for the leading field icon (`studioFieldIcon`). */
  glyph?: LayoutGlyphId | undefined;
  describedBy?: string; error?: string;
  /** Id of the element that shows `error` when it is rendered elsewhere (the field row). */
  errorId?: string;
}) {
  const control = typeof type.control === "object" ? type.control : {};
  const [draft, setDraft] = useState<string | undefined>();
  const [localError, setLocalError] = useState("");
  useEffect(() => { setDraft(undefined); setLocalError(""); }, [value]);
  const commit = () => {
    if (draft === undefined) return;
    if (draft.trim() === "") { setDraft(undefined); setLocalError(""); return; }
    const next = Number(draft);
    if (!Number.isFinite(next)) { setLocalError("Enter a number."); return; }
    setLocalError("");
    onChange(next);
  };
  const message = localError || error;
  const errorId = localError ? `${id}-input-error` : error ? externalErrorId ?? `${id}-input-error` : undefined;
  return <><NumericInput id={id} aria-label={label} unit={type.studioUnit} glyph={glyph ? <LayoutGlyph id={glyph} className="designer-field-glyph" /> : undefined} min={control.min} max={control.max} step={control.step ?? "any"}
    aria-invalid={Boolean(message)} aria-describedby={[describedBy, errorId].filter(Boolean).join(" ") || undefined}
    value={draft ?? value ?? ""} onStep={next => { setDraft(undefined); setLocalError(""); onChange(roundValue(next)); }}
    onChange={event => { setDraft(event.currentTarget.value); setLocalError(""); }} onBlur={commit}
    onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(); } }} />
    {localError && <span id={`${id}-input-error`} className="designer-error" role="alert">{localError}</span>}</>;
}

/* Previews -------------------------------------------------------------------------------------- */

/** A small tile that carries the real shadow. */
export function ShadowChip({ shadow }: { shadow: string | undefined }) {
  return <span className="designer-shadow-chip" style={shadow ? { boxShadow: shadow } : undefined} aria-hidden="true" />;
}

const CURVE = { size: 100, pad: 10, rows: 3, minY: -1, maxY: 2 };
const curveX = (x: number) => CURVE.pad + x * (CURVE.size - 2 * CURVE.pad);
const curveY = (y: number) => CURVE.pad + (CURVE.maxY - y) * ((CURVE.size - 2 * CURVE.pad) / CURVE.rows);

/** The easing curve as an SVG: baseline y=0, y=1, control handles and the curve itself. */
export function CurveGlyph({ curve, large = false }: { curve: readonly number[]; large?: boolean }) {
  const [x1, y1, x2, y2] = curve as [number, number, number, number];
  const start = `${curveX(0)},${curveY(0)}`;
  const end = `${curveX(1)},${curveY(1)}`;
  return <svg className={large ? "designer-curve designer-curve-large" : "designer-curve"} viewBox={`0 0 ${CURVE.size} ${CURVE.size}`} aria-hidden="true" focusable="false">
    <path className="designer-curve-grid" d={`M${curveX(0)},${curveY(0)}H${curveX(1)}M${curveX(0)},${curveY(1)}H${curveX(1)}`} />
    {large && <path className="designer-curve-handle" d={`M${start}L${curveX(x1)},${curveY(y1)}M${end}L${curveX(x2)},${curveY(y2)}`} />}
    <path className="designer-curve-line" d={`M${start}C${curveX(x1)},${curveY(y1)} ${curveX(x2)},${curveY(y2)} ${end}`} />
    {large && <><circle className="designer-curve-point" cx={curveX(x1)} cy={curveY(y1)} r="3" /><circle className="designer-curve-point" cx={curveX(x2)} cy={curveY(y2)} r="3" /></>}
  </svg>;
}

/** The value cell of a shadow or easing row: live preview, compact summary and an expand toggle. */
export const EditorSummary = React.forwardRef<HTMLButtonElement, {
  id: string; label: string; kind: "shadow" | "bezier"; value: unknown; open: boolean; panelId: string; describedBy?: string; onToggle: () => void;
}>(function EditorSummary({ id, label, kind, value, open, panelId, describedBy, onToggle }, ref) {
  const summaryId = `${id}-summary`;
  const layers = kind === "shadow" && Array.isArray(value) ? value as FoundationShadowLayer[] : undefined;
  const curve = kind === "bezier" && Array.isArray(value) ? value as number[] : undefined;
  const summary = layers ? shadowSummary(layers) : curve ? bezierSummary(curve) : "—";
  return <button id={id} ref={ref} type="button" className="designer-editor-summary" aria-expanded={open} aria-controls={panelId}
    aria-describedby={[summaryId, describedBy].filter(Boolean).join(" ")} title={`${label}: ${summary}`} onClick={onToggle}>
    {layers ? <ShadowChip shadow={shadowCss(layers)} /> : curve ? <CurveGlyph curve={curve} /> : null}
    <span id={summaryId} className="designer-editor-summary-text">{summary}</span>
    <span className="designer-dropdown-chevron" aria-hidden="true" />
  </button>;
});

/* Shadow ---------------------------------------------------------------------------------------- */

const NEW_LAYER: FoundationShadowLayer = { x: 0, y: 2, blur: 4, spread: 0, color: "#12121226" };
const SHADOW_FIELDS = [["x", "X", -64, 64], ["y", "Y", -64, 64], ["blur", "Blur", 0, 128], ["spread", "Spread", -64, 64]] as const;
const POLICY_FIELDS = [["y", "Y offset", 0, 48], ["blur", "Blur", 0, 96], ["spread", "Spread", -32, 32]] as const;

type ShadowPolicy = { color: string; alpha: { min: number; max: number } };

/** A layer brought inside the elevation policy: near-black at a bounded alpha, no horizontal offset, never inset. */
export function policyLayer(layer: FoundationShadowLayer, policy: ShadowPolicy): FoundationShadowLayer {
  const alpha = Math.min(policy.alpha.max, Math.max(policy.alpha.min, splitColorAlpha(layer.color)?.alpha ?? policy.alpha.max));
  return { x: 0, y: layer.y, blur: layer.blur, spread: layer.spread, color: withAlpha(policy.color, alpha) };
}

/**
 * Editor for one shadow step: up to `maxLayers` layers, each with offsets, blur, spread, a color with an alpha
 * percentage and an inset switch. With an elevation `policy` the editor offers only Y offset, blur, spread and an
 * opacity within the policy; the colour is the near-black anchor. `onChange` receives the whole next layer list; the
 * owner validates and may reject it, in which case `error` is shown and every typed draft stays on screen.
 */
export function ShadowEditor({ id, label, value, onChange, error, errorId, maxLayers = 3, policy }: {
  id: string; label: string; value: readonly FoundationShadowLayer[]; onChange: (layers: FoundationShadowLayer[]) => void; error?: string; errorId?: string; maxLayers?: number; policy?: ShadowPolicy;
}) {
  const [edited, setEdited] = useState("");
  const [problem, setProblem] = useState("");
  useEffect(() => { setProblem(""); }, [value]);
  const update = (index: number, patch: Partial<FoundationShadowLayer>, field: string) => {
    setEdited(field);
    setProblem("");
    onChange(value.map((layer, at) => {
      if (at !== index) return policy ? policyLayer(layer, policy) : layer;
      const next = { ...layer, ...patch };
      return policy ? { ...policyLayer(next, policy), ...(patch.color ? { color: patch.color } : {}) } : next;
    }));
  };
  const remove = (index: number) => { setEdited(""); onChange(value.filter((_, at) => at !== index)); };
  const fieldError = (field: string) => (error && edited === field ? error : problem && edited === field ? problem : undefined);
  return <div className="designer-shadow-editor">
    {value.map((layer, index) => {
      const n = index + 1;
      const color = splitColorAlpha(layer.color);
      const base = `${id}-layer-${n}`;
      const name = maxLayers > 1 ? `${label} layer ${n}` : label;
      const alphaRange = policy?.alpha ?? { min: 0, max: 100 };
      return <fieldset key={index} className="designer-editor-layer">
        <legend>{maxLayers > 1 ? `Layer ${n}` : "Shadow"}</legend>
        {maxLayers > 1 && <button type="button" className="designer-layer-remove" aria-label={`Remove ${name}`} title={`Remove ${name}`} disabled={value.length <= 1} onClick={() => remove(index)}><TrashIcon aria-hidden="true" /></button>}
        <div className="designer-editor-grid">
          {(policy ? POLICY_FIELDS : SHADOW_FIELDS).map(([key, text, min, max]) => <div key={key} className="designer-editor-cell">
            <label htmlFor={`${base}-${key}`}>{text}</label>
            <TokenNumberInput id={`${base}-${key}`} label={`${name} ${text}`} type={{ control: { type: "number", min, max, step: 1 }, studioUnit: "px" }}
              value={layer[key]} error={fieldError(`${index}.${key}`)} errorId={errorId} onChange={next => update(index, { [key]: next } as Partial<FoundationShadowLayer>, `${index}.${key}`)} />
          </div>)}
        </div>
        {color ? <div className="designer-editor-grid designer-editor-color-row">
          <div className="designer-editor-cell designer-editor-cell-color">
            <span className="designer-editor-cell-label">Color</span>
            {policy ? <span className="designer-readonly" title="Elevation shadows use the near-black anchor.">Near-black {policy.color}</span>
              : <PaletteColorControl nameless label={`${name} color`} value={color.hex} onChange={hex => update(index, { color: withColorKeepingAlpha(layer.color, hex) }, `${index}.color`)} />}
          </div>
          <div className="designer-editor-cell">
            <label htmlFor={`${base}-alpha`}>Opacity</label>
            <TokenNumberInput id={`${base}-alpha`} label={`${name} opacity`} type={{ control: { type: "number", min: alphaRange.min, max: alphaRange.max, step: 1 }, studioUnit: "%" }}
              value={policy ? Math.min(alphaRange.max, Math.max(alphaRange.min, color.alpha)) : color.alpha} error={fieldError(`${index}.alpha`)} errorId={errorId} onChange={next => {
                if (typeof next !== "number" || next < alphaRange.min || next > alphaRange.max || !Number.isInteger(next)) { setEdited(`${index}.alpha`); setProblem(`${name} opacity: use a whole percentage from ${alphaRange.min} to ${alphaRange.max}.`); return; }
                update(index, { color: withAlpha(policy?.color ?? color.hex, next) }, `${index}.alpha`);
              }} />
          </div>
        </div> : <p className="designer-hint">Color <code>{layer.color}</code> follows the palette. Reset this step to edit it as a hex color.</p>}
        {problem && edited.startsWith(`${index}.`) && <p className="designer-error" role="alert">{problem}</p>}
        {!policy && <button type="button" className="designer-switch" role="switch" aria-label={`${name} inset`} aria-checked={layer.inset === true}
          onClick={() => update(index, layer.inset ? { inset: false } : { inset: true }, `${index}.inset`)}>
          <span className="designer-switch-track" aria-hidden="true"><span className="designer-switch-thumb" /></span><span className="designer-switch-state">Inset {layer.inset ? "on" : "off"}</span>
        </button>}
      </fieldset>;
    })}
    {maxLayers > 1 && <>
      <button type="button" className="designer-add-layer" disabled={value.length >= maxLayers} onClick={() => { setEdited(""); onChange([...value, { ...NEW_LAYER }]); }}>
        <PlusIcon aria-hidden="true" />Add layer<span className="designer-visually-hidden"> to {label}</span>
      </button>
      {value.length >= maxLayers && <p className="designer-hint">A shadow has at most {maxLayers} layers.</p>}
    </>}
  </div>;
}

/* Easing ---------------------------------------------------------------------------------------- */

const BEZIER_FIELDS = [["x1", 0], ["y1", 1], ["x2", 2], ["y2", 3]] as const;

/** Editor for a cubic-bezier easing: a curve preview and the four control-point coordinates, each bounded by the field. */
export function BezierEditor({ id, label, value, bounds, onChange, error, errorId }: {
  id: string; label: string; value: readonly number[];
  bounds: { x: { min: number; max: number }; y: { min: number; max: number } };
  onChange: (curve: number[]) => void; error?: string; errorId?: string;
}) {
  const [edited, setEdited] = useState(-1);
  return <div className="designer-bezier-editor">
    <CurveGlyph curve={value} large />
    <div className="designer-editor-grid">
      {BEZIER_FIELDS.map(([name, at]) => {
        const range = at % 2 === 0 ? bounds.x : bounds.y;
        return <div key={name} className="designer-editor-cell">
          <label htmlFor={`${id}-${name}`}>{name}</label>
          <TokenNumberInput id={`${id}-${name}`} label={`${label} ${name}`} type={{ control: { type: "number", min: range.min, max: range.max, step: 0.05 } }}
            value={value[at]} error={edited === at ? error : undefined} errorId={errorId} onChange={next => { setEdited(at); onChange(value.map((n, i) => (i === at ? next as number : n))); }} />
        </div>;
      })}
    </div>
    <code className="designer-bezier-css">{bezierCss(value)}</code>
  </div>;
}
