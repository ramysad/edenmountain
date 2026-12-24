import React, { useEffect, useId, useState } from "react";
import { PlusIcon, RulerIcon, UndoIcon } from "@storybook/icons";
import { MAX_SPACE_MULTIPLIER, SEMANTIC_SPACING, nextSpaceMultiplier, spacingMultipliers, spacingScaleError, type SpacingOverrides } from "@uxms/token-registry";
import { NumericInput } from "./numeric-input.js";

export interface SpacingScaleControlProps {
  overrides?: SpacingOverrides;
  unit: number;
  onChange: (value: SpacingOverrides | undefined) => void;
}

function SpaceRow({ stepId, multiplier, semantic, description, unit, edited, onEdit, onReset }: {
  stepId: string; multiplier: number; semantic?: string; description?: string; unit: number; edited: boolean;
  onEdit: (value: number) => string | undefined; onReset: () => string | undefined;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(multiplier));
  const [error, setError] = useState("");
  useEffect(() => { setDraft(String(multiplier)); setError(""); }, [multiplier]);
  const commit = (text = draft) => {
    const value = text.trim() ? Number(text) : Number.NaN;
    const problem = onEdit(value);
    setError(problem ?? "");
    if (!problem) setDraft(String(value));
  };
  return <div className="designer-space-row" title={description}>
    <div className="designer-space-multiplier">
      <label htmlFor={id}>Space</label>
      {edited && <button className="designer-reset" type="button" aria-label={`Reset space ${stepId}`} title={`Reset space ${stepId}`}
        onClick={() => setError(onReset() ?? "")}><UndoIcon aria-hidden="true" /></button>}
      <NumericInput id={id} min={1} max={MAX_SPACE_MULTIPLIER} step={1} value={draft} aria-label={`Space ${stepId} multiplier`}
        aria-invalid={Boolean(error)} aria-describedby={[`${id}-description`, error ? `${id}-error` : ""].filter(Boolean).join(" ")}
        onChange={event => setDraft(event.target.value)} onBlur={() => commit()} onStep={value => commit(String(value))}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(); } }} />
    </div>
    <output aria-label={`Space ${stepId} value`}>{multiplier * unit}px</output>
    <span className="designer-space-semantic" title={description}>{semantic ? `spacing-${semantic}` : "—"}</span>
    <span id={`${id}-description`} className="designer-visually-hidden">{`space.${stepId}: ${multiplier} × ${unit}px. ${description ?? "Additional spacing step."}`}</span>
    {error && <span id={`${id}-error`} className="designer-error" role="alert">{error}</span>}
  </div>;
}

export function SpacingScaleControls({ overrides, unit, onChange, query = "" }: SpacingScaleControlProps & { query?: string }) {
  const [error, setError] = useState("");
  const problem = spacingScaleError(overrides);
  const next = problem ? undefined : nextSpaceMultiplier(overrides);
  const nextId = next === undefined ? undefined : Math.max(next, ...Object.keys(spacingMultipliers(overrides)).map(id => Number(id) + 1));
  const apply = (value: SpacingOverrides) => {
    const message = spacingScaleError(value);
    if (!message) onChange(value);
    return message;
  };
  return <div className="designer-space-scale">
    <div className="designer-category-header">
      <h3 className="designer-category"><RulerIcon aria-hidden="true" />Spaces</h3>
      <div className="designer-color-actions"><button type="button" className="designer-add-color" aria-label="+ Add space" disabled={nextId === undefined || nextId > MAX_SPACE_MULTIPLIER} onClick={() => {
        if (next !== undefined && nextId !== undefined) setError(apply({ ...overrides, [String(nextId)]: next }) ?? "");
      }}><PlusIcon aria-hidden="true" />Add space</button>
      {(problem || Object.keys(overrides ?? {}).length > 0) && <button type="button" aria-label="Reset spacing scale" title="Restore original spacing multipliers"
        onClick={() => { onChange(undefined); setError(""); }}><UndoIcon aria-hidden="true" /></button>}</div>
    </div>
    {(problem || error) && <p className="designer-error" role="alert">{problem || error}</p>}
    {!problem && <>
      {Object.entries(spacingMultipliers(overrides)).map(([stepId, multiplier]) => {
        const semantic = SEMANTIC_SPACING.find(item => String(item.step) === stepId);
        if (!`space ${stepId} ${multiplier} ${multiplier * unit}px spacing-${semantic?.name ?? ""} ${semantic?.description ?? ""}`.toLowerCase().includes(query.toLowerCase())) return null;
        return <SpaceRow key={stepId} stepId={stepId} multiplier={multiplier} semantic={semantic?.name} description={semantic?.description}
          unit={unit} edited={overrides?.[stepId] !== undefined}
          onEdit={value => apply({ ...overrides, [stepId]: value })}
          onReset={() => { const { [stepId]: _gone, ...rest } = overrides ?? {}; return apply(rest); }} />;
      })}
    </>}
  </div>;
}
