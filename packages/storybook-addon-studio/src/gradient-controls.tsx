import React, { useEffect, useId, useRef, useState } from "react";
import { ContrastIcon, TrashIcon, UndoIcon } from "@storybook/icons";
import {
  GRADIENT_DIRECTIONS,
  GRADIENT_INTENT_SEEDS,
  GRADIENT_INTENTS,
  gradientCss,
  gradientIntentShade,
  gradientIntentSource,
  readGradients,
  type GradientDirection,
  type GradientIntent,
  type GradientSource,
  type StudioGradient,
} from "@uxms/validation-engine";
import { NumericInput } from "./numeric-input.js";

type SourcePicker = (props: {
  id: string;
  label: string;
  sources: GradientSource[];
  value: string;
  onChange: (value: string) => void;
}) => React.ReactNode;

/** The shared Controls segmented selector (radio group), supplied by the panel. */
type SegmentPicker = (props: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) => React.ReactNode;

export const GRADIENT_INTENT_LABELS: Record<GradientIntent, string> = {
  accent: "Brand",
  neutral: "Neutral",
  success: "Success",
  warning: "Warning",
  danger: "Danger",
};

/** Intents whose seed is in the palette, each with its Main source (the swatch shown in the Intent menu). */
export function availableGradientIntents(sources: GradientSource[]): { intent: GradientIntent; main: GradientSource }[] {
  return GRADIENT_INTENTS.flatMap((intent) => {
    const main = sources.find((source) => source.id === GRADIENT_INTENT_SEEDS[intent]);
    return main ? [{ intent, main }] : [];
  });
}

/** The intent's Main color and calculated shades, in palette order. */
export function gradientIntentSources(intent: GradientIntent, sources: GradientSource[]): GradientSource[] {
  return sources.filter((source) => gradientIntentShade(intent, source.id) !== undefined);
}

/** Moves a custom gradient into an intent, keeping each endpoint's shade when it has one (else the Main color). */
export function withGradientIntent(gradient: StudioGradient, intent: GradientIntent, sources: GradientSource[]): StudioGradient {
  const remap = (source: string) => {
    if (gradient.intent) return gradientIntentSource(gradient.intent, intent, source);
    const shade = /\.shade-\d+$/.exec(source)?.[0] ?? "";
    return `${GRADIENT_INTENT_SEEDS[intent]}${shade}`;
  };
  const available = (source: string) => sources.some((item) => item.id === source) ? source : GRADIENT_INTENT_SEEDS[intent];
  return {
    ...gradient,
    intent,
    start: { ...gradient.start, source: available(remap(gradient.start.source)) },
    end: { ...gradient.end, source: available(remap(gradient.end.source)) },
  };
}

/** A grid cell: a linear direction, or the center (radial from the center). */
export type GridDirection = GradientDirection | "center";

/**
 * Directions on a 3×3 grid whose cells are the edge the gradient starts from, each arrow pointing inward
 * (top-left cell ↘ … bottom-right cell ↖). The center dot selects a radial gradient from the center.
 */
const DIRECTION_GRID: GridDirection[] = [
  "down-right", "down", "down-left",
  "right", "center", "left",
  "up-right", "up", "up-left",
];
const DIRECTION_ARROWS: Record<GradientDirection, string> = {
  "up-left": "↖", up: "↑", "up-right": "↗", left: "←", right: "→", "down-left": "↙", down: "↓", "down-right": "↘",
};
export const DIRECTION_NAMES: Record<GradientDirection, string> = {
  "up-left": "upper left", up: "up", "up-right": "upper right", left: "left", right: "right", "down-left": "lower left", down: "down", "down-right": "lower right",
};
const OPPOSITE: Record<GradientDirection, GradientDirection> = {
  "up-left": "down-right", up: "down", "up-right": "down-left", left: "right", right: "left", "down-left": "up-right", down: "up", "down-right": "up-left",
};

/** Next cell for an arrow key on the 3×3 grid, wrapping at the edges. */
export function nextDirection(current: GridDirection, key: string): GridDirection | undefined {
  const index = DIRECTION_GRID.indexOf(current);
  const delta = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[key];
  if (index < 0 || !delta) return undefined;
  const row = (Math.floor(index / 3) + delta[0]! + 3) % 3;
  const column = (index % 3 + delta[1]! + 3) % 3;
  return DIRECTION_GRID[row * 3 + column];
}

/** Reverses color stops and their positions (p → 100 − p); stops without a position are spread evenly. */
function mirrorStops(stops: string[]): string[] {
  return stops.map((stop, index) => {
    const match = /^(.*\S)\s+(-?[\d.]+)%$/.exec(stop);
    const position = match ? Number(match[2]) : stops.length > 1 ? (index / (stops.length - 1)) * 100 : 0;
    return `${match ? match[1] : stop} ${Number((100 - position).toFixed(4))}%`;
  }).reverse();
}

/** Redraws a CSS linear/radial gradient in a grid direction, keeping its color stops. */
export function redrawGradient(css: string, direction: GridDirection): string {
  const open = css.indexOf("(");
  if (open < 0 || !css.trimEnd().endsWith(")")) return css;
  const parts: string[] = [];
  let depth = 0;
  let start = open + 1;
  const body = css.trimEnd();
  for (let index = start; index < body.length - 1; index++) {
    const char = body[index];
    if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (char === "," && depth === 0) { parts.push(body.slice(start, index).trim()); start = index + 1; }
  }
  parts.push(body.slice(start, body.length - 1).trim());
  let stops = /^(-?[\d.]+(deg|turn|rad)|to |ellipse|circle|closest|farthest|at )/.test(parts[0] ?? "") ? parts.slice(1) : parts;
  // Radial gradients are drawn inward (start color on the edges): their stops are mirrored to and from that form.
  if (css.trimStart().startsWith("radial-gradient")) stops = mirrorStops(stops);
  return direction === "center"
    ? `radial-gradient(ellipse farthest-corner at center, ${mirrorStops(stops).join(", ")})`
    : `linear-gradient(${GRADIENT_DIRECTIONS.indexOf(direction) * 45}deg, ${stops.join(", ")})`;
}

/** The shared 3×3 direction selector (gradient editor and component overlay Direction). */
export function DirectionGrid({ value, onChange, label = "Gradient direction", describedBy, id }: {
  value: GridDirection | undefined;
  onChange: (direction: GridDirection) => void;
  label?: string;
  describedBy?: string;
  id?: string;
}) {
  const refs = useRef<Partial<Record<GridDirection, HTMLButtonElement | null>>>({});
  const focusable = value && DIRECTION_GRID.includes(value) ? value : DIRECTION_GRID[0];
  return (
    <div id={id} className="designer-gradient-directions" role="radiogroup" aria-label={label} aria-describedby={describedBy}>
      {DIRECTION_GRID.map((direction) => (
        <button
          key={direction}
          ref={(node) => { refs.current[direction] = node; }}
          type="button"
          role="radio"
          aria-label={direction === "center" ? "Radial from center" : `Point ${direction}`}
          title={direction === "center" ? "Radial: from the center toward the edges" : `From ${DIRECTION_NAMES[OPPOSITE[direction]]} toward ${DIRECTION_NAMES[direction]}`}
          aria-checked={value === direction}
          tabIndex={focusable === direction ? 0 : -1}
          onClick={() => onChange(direction)}
          onKeyDown={(event) => {
            const next = nextDirection(direction, event.key);
            if (!next) return;
            event.preventDefault();
            onChange(next);
            refs.current[next]?.focus();
          }}
        >
          {direction === "center"
            ? <span className="designer-gradient-origin" aria-hidden="true" />
            : <span aria-hidden="true">{DIRECTION_ARROWS[direction]}</span>}
        </button>
      ))}
    </div>
  );
}

function GradientEditor({
  gradient,
  sources,
  steps,
  onChange,
  names,
  sourcePicker,
  segmentPicker,
}: {
  gradient: StudioGradient;
  sources: GradientSource[];
  steps: number[];
  names: StudioGradient[];
  onChange: (gradient: StudioGradient) => void;
  sourcePicker: SourcePicker;
  segmentPicker: SegmentPicker;
}) {
  const [draft, setDraft] = useState(gradient);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const id = useId();
  useEffect(() => {
    setDraft(gradient);
    setError("");
  }, [gradient]);
  const commit = (next: StudioGradient) => {
    setDraft(next);
    try {
      readGradients(
        JSON.stringify(
          names.map((item) => (item.id === next.id ? next : item)),
        ),
      );
      setError("");
      onChange(next);
    } catch (cause) {
      setError((cause as Error).message);
    }
  };
  const palette = draft.intent ? gradientIntentSources(draft.intent, sources) : sources;
  let preview = "";
  try { preview = gradientCss(draft, sources); } catch { /* unresolved sources show the empty preview */ }
  return (
    <div className="designer-gradient-editor">
      <span className="designer-gradient-label">Type</span>
      {segmentPicker({
        label: "Gradient type",
        value: draft.kind,
        options: [{ value: "linear", label: "Linear" }, { value: "radial", label: "Radial" }],
        onChange: (kind) => commit({ ...draft, kind: kind as StudioGradient["kind"] }),
      })}
      <span className="designer-gradient-label">Direction</span>
      <div className="designer-gradient-stage">
        <span className="designer-gradient-preview" role="img" aria-label={`${draft.name} preview`} style={{ backgroundImage: preview }} />
        {/* The center dot is Radial; an arrow is Linear in that direction (a radial gradient keeps its last linear direction). */}
        <DirectionGrid value={draft.kind === "radial" ? "center" : draft.direction}
          onChange={(direction) => commit(direction === "center" ? { ...draft, kind: "radial" } : { ...draft, kind: "linear", direction })} />
      </div>
      {!draft.intent && (
        <input
          type="search"
          aria-label="Find gradient color"
          placeholder="Find a color or shade…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {(["start", "end"] as const).map((key) => {
        const endpoint = draft[key];
        const label = key === "start" ? "Start" : "End";
        const change = (patch: Partial<typeof endpoint>) =>
          commit({ ...draft, [key]: { ...endpoint, ...patch } });
        return (
          <fieldset key={key}>
            <legend>{label}</legend>
            <div className="designer-gradient-source">
              <span
                className="designer-color-chip"
                aria-hidden="true"
                style={{
                  background: sources.find(
                    (source) => source.id === endpoint.source,
                  )?.value,
                }}
              />
              {sourcePicker({
                id: `${id}-${key}-color`,
                label: `${label} color`,
                sources: palette.filter(
                  (source) =>
                    draft.intent ||
                    source.id === endpoint.source ||
                    `${source.label} ${source.token ?? source.id}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                ),
                value: endpoint.source,
                onChange: (source) => change({ source }),
              })}
            </div>
            <label htmlFor={`${id}-${key}-opacity`}>Opacity</label>
            <select
              id={`${id}-${key}-opacity`}
              value={endpoint.opacity}
              onChange={(event) =>
                change({ opacity: Number(event.target.value) })
              }
            >
              {steps.map((step) => (
                <option key={step} value={step}>
                  {step}%
                </option>
              ))}
            </select>
            <label htmlFor={`${id}-${key}-position`}>Position</label>
            <NumericInput
              id={`${id}-${key}-position`}
              aria-label={`${label} position`}
              min={0}
              max={100}
              step={1}
              increment={5}
              unit="%"
              value={endpoint.position}
              onStep={(position) => change({ position })}
              onChange={(event) =>
                change({ position: event.currentTarget.valueAsNumber })
              }
            />
          </fieldset>
        );
      })}
      {error && (
        <p className="designer-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** One gradient: its swatch (opens the editor), editable name and intent, without visible labels. */
function GradientRow({
  gradient,
  position,
  gradients,
  sources,
  open,
  onToggle,
  onChange,
  sourcePicker,
}: {
  gradient: StudioGradient;
  position: number;
  gradients: StudioGradient[];
  sources: GradientSource[];
  open: boolean;
  onToggle: () => void;
  onChange: (gradient: StudioGradient) => void;
  sourcePicker: SourcePicker;
}) {
  const [name, setName] = useState(gradient.name);
  const [error, setError] = useState("");
  const id = useId();
  useEffect(() => setName(gradient.name), [gradient.name]);
  const commit = (next: StudioGradient) => {
    try {
      readGradients(JSON.stringify(gradients.map((item) => (item.id === next.id ? next : item))));
      setError("");
      onChange(next);
    } catch (cause) {
      setError((cause as Error).message);
    }
  };
  const startColor = sources.find((source) => source.id === gradient.start.source)?.value ?? "#000000";
  // Intent menu entries reuse the color picker: each intent is shown by its Main color.
  const intentSources: GradientSource[] = [
    ...(gradient.intent ? [] : [{ id: "custom", label: "Custom", group: "", token: "any palette color", value: startColor, seed: startColor }]),
    ...availableGradientIntents(sources).map(({ intent, main }) => ({ ...main, id: intent, label: GRADIENT_INTENT_LABELS[intent], group: "" })),
  ];
  let swatch = "";
  try { swatch = gradientCss(gradient, sources); } catch { /* unresolved sources show the empty chip */ }
  return (
    <div className="designer-gradient-row">
      <button
        type="button"
        className="designer-gradient-chip"
        aria-label={`Edit ${gradient.name}`}
        title={`Edit ${gradient.name}`}
        aria-expanded={open}
        onClick={onToggle}
        style={{ backgroundImage: swatch }}
      />
      <input
        className="designer-color-name"
        aria-label={`Gradient ${position} name`}
        title={name}
        value={name}
        maxLength={80}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => {
          setName(event.target.value);
          commit({ ...gradient, name: event.target.value });
        }}
        onBlur={() => {
          if (error) { setName(gradient.name); setError(""); }
        }}
      />
      <div className="designer-gradient-intent">
        {sourcePicker({
          id: `${id}-intent`,
          label: `${gradient.name} intent`,
          sources: intentSources,
          value: gradient.intent ?? "custom",
          onChange: (intent) => {
            if (intent !== "custom" && intent !== gradient.intent) commit(withGradientIntent(gradient, intent as GradientIntent, sources));
          },
        })}
      </div>
      {error && <span className="designer-gradient-row-error designer-error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
}

export function GradientControls({
  value,
  sources,
  steps,
  onChange,
  onDelete,
  sourcePicker,
  segmentPicker,
}: {
  value: unknown;
  sources: GradientSource[];
  steps: number[];
  onChange: (value: string) => void;
  onDelete: (ids: string[]) => string | undefined;
  sourcePicker: SourcePicker;
  segmentPicker: SegmentPicker;
}) {
  const [open, setOpen] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  let gradients: StudioGradient[] = [];
  let parseError = "";
  try {
    gradients = readGradients(value);
  } catch (cause) {
    parseError = (cause as Error).message;
  }
  const update = (next: StudioGradient[]) => onChange(JSON.stringify(next));
  const remove = (ids: string[]) => {
    const blocked = onDelete(ids);
    if (blocked) {
      setError(blocked);
      return;
    }
    setError("");
    setDeleting(false);
    update(gradients.filter((gradient) => !ids.includes(gradient.id)));
  };
  return (
    <section className="designer-group" aria-label="Gradient controls">
      <div className="designer-category-header">
        <h3 className="designer-category">
          <ContrastIcon aria-hidden="true" />
          Gradient
        </h3>
        <div className="designer-color-actions">
          <button
            className="designer-add-color"
            type="button"
            aria-label="+ Add Gradient"
            disabled={!sources.length}
            onClick={() => {
              let index = 1;
              while (
                gradients.some(
                  (gradient) =>
                    gradient.name.toLowerCase() === `gradient ${index}`,
                )
              )
                index++;
              // New gradients start in the first available intent (Brand): its Main color to its darkest shade.
              const intent = availableGradientIntents(sources)[0]?.intent;
              const first = intent
                ? sources.find((source) => source.id === GRADIENT_INTENT_SEEDS[intent])!
                : sources.find((source) => source.group === "Brand colors") ?? sources[0]!;
              const end =
                sources.find(
                  (source) => source.id === `${first.id}.shade-1000`,
                ) ??
                sources.find(
                  (source) => source.id === `${first.id}.shade-950`,
                ) ??
                first;
              const opacity = Math.max(...steps);
              const gradient: StudioGradient = {
                id: `g-${crypto.randomUUID()}`,
                name: `Gradient ${index}`,
                kind: "linear",
                direction: "right",
                ...(intent ? { intent } : {}),
                start: { source: first.id, opacity, position: 0 },
                end: { source: end.id, opacity, position: 100 },
              };
              update([...gradients, gradient]);
              setOpen(gradient.id);
              setDeleting(false);
              setError("");
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M8 5v6M5 8h6" />
            </svg>
            Add Gradient
          </button>
          {gradients.length > 0 && (
            <>
              <button
                type="button"
                aria-label="Reset gradients"
                onClick={() => remove(gradients.map((gradient) => gradient.id))}
              >
                <UndoIcon aria-hidden="true" />
              </button>
              <span
                className="designer-color-action-divider"
                aria-hidden="true"
              />
              <button
                type="button"
                aria-label="Delete a gradient"
                aria-pressed={deleting}
                onClick={() => setDeleting(!deleting)}
              >
                <TrashIcon aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
      {deleting && (
        <p className="designer-hint">
          Select a gradient to delete.{" "}
          <button type="button" onClick={() => setDeleting(false)}>
            Cancel
          </button>
        </p>
      )}
      {gradients.map((gradient, index) => (
        <div key={gradient.id}>
          {deleting ? (
            <button
              type="button"
              className="designer-gradient-row designer-gradient-row-delete"
              aria-label={`Delete ${gradient.name}`}
              onClick={() => remove([gradient.id])}
            >
              <span
                className="designer-gradient-chip"
                aria-hidden="true"
                style={{ backgroundImage: gradientCss(gradient, sources) }}
              />
              <span className="designer-gradient-name" title={gradient.name}>{gradient.name}</span>
              <TrashIcon aria-hidden="true" />
            </button>
          ) : (
            <GradientRow
              gradient={gradient}
              position={index + 1}
              gradients={gradients}
              sources={sources}
              open={open === gradient.id}
              onToggle={() => setOpen(open === gradient.id ? "" : gradient.id)}
              sourcePicker={sourcePicker}
              onChange={(next) => update(gradients.map((item) => (item.id === next.id ? next : item)))}
            />
          )}
          {!deleting && open === gradient.id && (
            <GradientEditor
              gradient={gradient}
              names={gradients}
              sources={sources}
              steps={steps}
              sourcePicker={sourcePicker}
              segmentPicker={segmentPicker}
              onChange={(next) =>
                update(
                  gradients.map((item) => (item.id === next.id ? next : item)),
                )
              }
            />
          )}
        </div>
      ))}
      {(error || parseError) && (
        <p className="designer-error" role="alert">
          {error || parseError}
        </p>
      )}
    </section>
  );
}
