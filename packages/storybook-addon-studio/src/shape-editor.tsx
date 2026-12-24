import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { PlusIcon, TrashIcon, UndoIcon } from "@storybook/icons";
import type { StudioStateStore } from "./store.js";
import type { ReleaseManager, ReleaseView } from "./releases.js";
import { actorFor } from "./admin.js";
import { useStudio } from "./controls.js";
import { usePersistentState, type StudioRole } from "./experience.js";
import { DesignerSurface } from "./designer-surface.js";
import { Segments } from "./designer-controls.js";
import { TokenNumberInput } from "./foundation-editors.js";
import {
  CORNER_NAMES, MAX_CORNER_RADIUS, MAX_POINTS, MIN_POINTS, SHAPE_PRESETS, insertPoint, movePoint, registeredShapes, removePoint, setCorner,
  shapeCss, shapeRegistration, shapeSlug, shapeSummary, shapeWarnings, type Corners, type ShapeDraft, type ShapePoint,
} from "./shape-geometry.js";

const FRAMES = {
  control: { label: "Control", title: "Control · 240 × 72", width: 240, height: 72 },
  surface: { label: "Surface", title: "Surface · 240 × 160", width: 240, height: 160 },
  square: { label: "Square", title: "Square · 160 × 160", width: 160, height: 160 },
} as const;
type Frame = keyof typeof FRAMES;
const PAD = 16;
const ID = /^[a-z][a-z0-9-]{1,31}$/;
const INWARD: ReadonlyArray<[number, number]> = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

function useReleaseView(releases: ReleaseManager | undefined): ReleaseView | undefined {
  const [view, setView] = useState(releases?.view);
  useEffect(() => { setView(releases?.view); return releases?.subscribe(setView); }, [releases]);
  return view;
}

function cornerPath(w: number, h: number, [a, b, c, d]: Corners): string {
  return `M${a},0 H${w - b} A${b},${b} 0 0 1 ${w},${b} V${h - c} A${c},${c} 0 0 1 ${w - c},${h} H${d} A${d},${d} 0 0 1 0,${h - d} V${a} A${a},${a} 0 0 1 ${a},0 Z`;
}

/** A small glyph of a shape, as used in the preset strip and the registered list. */
function ShapeGlyph({ draft, size = 28 }: { draft: ShapeDraft; size?: number }) {
  return <span className="designer-shape-editor-glyph" aria-hidden="true" style={{ width: size, height: Math.round(size * 0.7), ...shapeCss(draft.kind === "corners" ? { kind: "corners", corners: draft.corners.map(r => Math.min(r, 8)) as Corners } : draft) }} />;
}

/**
 * Figma-style shape editor: drag corner radii or polygon vertices on a canvas, type exact values, preview the shape on
 * a control and a surface, then add it to the shape foundations (an administrator registration), save and publish.
 */
export function ShapeEditorPanel({ store, releases }: { store: StudioStateStore; releases?: ReleaseManager }) {
  const state = useStudio(store);
  const releaseView = useReleaseView(releases);
  const [role, setRole] = usePersistentState<StudioRole>("uxms.studio.role", "designer", ["designer", "developer", "admin"]);
  const actor = useMemo(() => actorFor(role === "admin" ? "admin" : "designer"), [role]);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState<ShapeDraft>(SHAPE_PRESETS[4]!.draft);
  const [editing, setEditing] = useState<string | undefined>();
  const [selected, setSelected] = useState(0);
  const [frame, setFrame] = useState<Frame>("control");
  const [snap, setSnap] = useState(true);
  const [linked, setLinked] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ kind: "corner" | "point"; index: number; startX: number; startY: number; start: number } | undefined>();
  const focusPoint = useRef<number | undefined>();
  const baseId = useId();
  const { width: w, height: h } = FRAMES[frame];
  const registered = registeredShapes(state.draft.registry);
  const slug = shapeSlug(name);
  const builtIn = !editing && store.baseCtx.choices.get(`shape.${slug}`) !== undefined;
  const taken = !editing && registered.some(shape => shape.id === slug);
  const nameError = !name.trim() ? "" : !ID.test(slug) ? "Use a name that starts with a letter (2–32 letters, digits or hyphens)." : builtIn ? "A built-in shape already uses this name." : taken ? "A shape with this name exists; edit it from the list below." : "";
  const warnings = shapeWarnings(draft);
  const css = shapeCss(draft);
  const cssText = draft.kind === "corners" ? `border-radius: ${css.borderRadius};` : `clip-path: ${css.clipPath};`;
  const isAdmin = actor.role === "admin";
  const limit = Math.floor(Math.min(w, h) / 2);

  useEffect(() => {
    if (focusPoint.current === undefined) return;
    svg.current?.querySelector<SVGElement>(`[data-point="${focusPoint.current}"]`)?.focus();
    focusPoint.current = undefined;
  });

  const toCanvas = (event: { clientX: number; clientY: number }) => {
    const matrix = svg.current?.getScreenCTM()?.inverse();
    if (!matrix) return { x: 0, y: 0 };
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: point.x - PAD, y: point.y - PAD };
  };
  const setCorners = (index: number, radius: number) => draft.kind === "corners" && setDraft({ kind: "corners", corners: setCorner(draft.corners, index, snap ? Math.round(radius / 2) * 2 : radius, linked, limit) });
  const setPoints = (points: ShapePoint[]) => setDraft({ kind: "polygon", points });

  const onPointerDown = (kind: "corner" | "point", index: number) => (event: React.PointerEvent<SVGElement>) => {
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    const at = toCanvas(event);
    setSelected(index);
    drag.current = { kind, index, startX: at.x, startY: at.y, start: draft.kind === "corners" ? draft.corners[index]! : 0 };
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const active = drag.current;
    if (!active) return;
    const at = toCanvas(event);
    if (active.kind === "corner" && draft.kind === "corners") {
      const [ix, iy] = INWARD[active.index]!;
      setCorners(active.index, active.start + ((at.x - active.startX) * ix + (at.y - active.startY) * iy) / 2);
    } else if (active.kind === "point" && draft.kind === "polygon") {
      setPoints(movePoint(draft.points, active.index, (at.x / w) * 100, (at.y / h) * 100, snap));
    }
  };
  const endDrag = () => { drag.current = undefined; };

  const onCornerKey = (index: number) => (event: React.KeyboardEvent) => {
    if (draft.kind !== "corners") return;
    const delta = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    setCorners(index, draft.corners[index]! + delta * (event.shiftKey ? 8 : snap ? 2 : 1));
  };
  const onPointKey = (index: number) => (event: React.KeyboardEvent) => {
    if (draft.kind !== "polygon") return;
    const point = draft.points[index]!;
    const step = event.shiftKey ? 5 : snap ? 5 : 0.5;
    const moves: Record<string, [number, number]> = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] };
    if (moves[event.key]) {
      event.preventDefault();
      setPoints(movePoint(draft.points, index, point.x + moves[event.key]![0], point.y + moves[event.key]![1], false));
    } else if ((event.key === "Delete" || event.key === "Backspace") && draft.points.length > MIN_POINTS) {
      event.preventDefault();
      setPoints(removePoint(draft.points, index));
      const next = Math.max(0, index - 1);
      setSelected(next);
      focusPoint.current = next;
    }
  };
  const addPoint = (edge: number) => {
    if (draft.kind !== "polygon") return;
    setPoints(insertPoint(draft.points, edge));
    setSelected(edge + 1);
    focusPoint.current = edge + 1;
  };

  const numberField = (key: string, label: string, value: number, min: number, max: number, unit: string, apply: (value: number) => void) => (
    <div className="designer-editor-cell">
      <label htmlFor={`${baseId}-${key}`}>{label}</label>
      <TokenNumberInput id={`${baseId}-${key}`} label={label} type={{ control: { type: "number", min, max, step: unit === "%" ? 0.5 : 1 }, studioUnit: unit }} value={value}
        error={fieldErrors[key]} errorId={`${baseId}-${key}-error`}
        onChange={next => {
          const n = Number(next);
          if (!Number.isFinite(n) || n < min || n > max) { setFieldErrors(errors => ({ ...errors, [key]: `${label}: enter ${min}–${max}${unit}.` })); return; }
          setFieldErrors(({ [key]: _removed, ...rest }) => rest);
          apply(n);
        }} />
      {fieldErrors[key] && <span id={`${baseId}-${key}-error`} className="designer-error" role="alert">{fieldErrors[key]}</span>}
    </div>
  );

  const loadPreset = (preset: ShapeDraft) => { setDraft(preset); setSelected(0); setFieldErrors({}); };
  const startNew = () => { setEditing(undefined); setName(""); loadPreset(SHAPE_PRESETS[4]!.draft); };
  const addShape = () => {
    const registration = shapeRegistration(name, draft);
    if (editing) {
      const previous = registered.find(shape => shape.id === editing);
      // Switching between corners and vertices replaces the old geometry token instead of leaving it behind.
      if (previous?.draft && previous.draft.kind !== draft.kind) store.unregister("choice", previous.choiceId, actor);
    }
    if (store.registerShape(editing ? { ...registration, id: editing } : registration, actor)) setEditing(editing ?? registration.id);
  };
  const publish = async () => {
    if (!releases) return;
    setBusy(true);
    try {
      if (store.state.dirty && !store.save()) return;
      await releases.ensureInit();
      if (!await releases.submit(actor, `Shape foundations: ${registered.map(shape => shape.label).join(", ") || "update"}`)) return;
      const id = releases.view.state.releases.at(-1)?.id;
      if (id && await releases.approve(id, actor)) await releases.publish(id, actor);
    } finally {
      setBusy(false);
    }
  };

  const status = releaseView?.message ?? state.message;
  const geometry = draft.kind === "corners" ? "corners" : "polygon";

  return (
    <DesignerSurface className="designer-controls-panel designer-shape-editor" data-testid="shape-editor">
      <div className="designer-controls-scroll">
        <div className="designer-shape-editor-body">
          <header>
            <h2 className="designer-heading">{editing ? `Edit shape · ${registered.find(shape => shape.id === editing)?.label ?? editing}` : "New shape"}</h2>
            <p className="designer-caption">Drag the handles or type exact values. Shapes you add become choices for Control shape and Surface shape on every component.</p>
          </header>

          <section aria-labelledby={`${baseId}-start`}>
            <h3 id={`${baseId}-start`} className="designer-category">Start from</h3>
            <div className="designer-shape-editor-presets">
              {SHAPE_PRESETS.map(preset => (
                <button key={preset.id} type="button" className="designer-shape-editor-preset" title={`${preset.label} · ${shapeSummary(preset.draft)}`} onClick={() => loadPreset(preset.draft)}>
                  <ShapeGlyph draft={preset.draft} /><span>{preset.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby={`${baseId}-canvas`} className="designer-shape-editor-stage">
            <div className="designer-category-header">
              <h3 id={`${baseId}-canvas`} className="designer-category">Canvas</h3>
              <button type="button" className="designer-switch" role="switch" aria-checked={snap} onClick={() => setSnap(!snap)} title={draft.kind === "corners" ? "Radii move in 2px steps" : "Vertices land on the 5% grid"}>
                <span className="designer-switch-track" aria-hidden="true"><span className="designer-switch-thumb" /></span><span className="designer-switch-state">Snap</span>
              </button>
            </div>
            <Segments label="Canvas frame" value={frame} onChange={value => setFrame(value as Frame)} options={Object.entries(FRAMES).map(([value, f]) => ({ value, label: f.label, title: f.title }))} />
            <svg ref={svg} className="designer-shape-editor-canvas" viewBox={`0 0 ${w + PAD * 2} ${h + PAD * 2}`} role="group" aria-label={`Shape canvas, ${FRAMES[frame].title}`}
              onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
              <defs>
                <pattern id={`${baseId}-grid`} width={w / 20} height={h / 20} patternUnits="userSpaceOnUse" x={PAD} y={PAD}>
                  <path d={`M${w / 20},0 V${h / 20} M0,${h / 20} H${w / 20}`} className="designer-shape-editor-gridline" />
                </pattern>
              </defs>
              <rect x={PAD} y={PAD} width={w} height={h} className="designer-shape-editor-box" fill={snap && draft.kind === "polygon" ? `url(#${baseId}-grid)` : undefined} />
              <g transform={`translate(${PAD} ${PAD})`}>
                {draft.kind === "corners" ? <>
                  <path d={cornerPath(w, h, draft.corners.map(r => Math.min(r, limit)) as Corners)} className="designer-shape-editor-fill" />
                  {draft.corners.map((r, index) => {
                    const [ix, iy] = INWARD[index]!;
                    const offset = Math.max(Math.min(r, limit), 8);
                    const x = (ix > 0 ? 0 : w) + ix * offset * 0.7071;
                    const y = (iy > 0 ? 0 : h) + iy * offset * 0.7071;
                    return <circle key={index} data-point={index} cx={x} cy={y} r={6} tabIndex={0} role="slider" className="designer-shape-editor-handle" data-selected={selected === index || undefined}
                      aria-label={`${CORNER_NAMES[index]} radius`} aria-valuemin={0} aria-valuemax={Math.min(MAX_CORNER_RADIUS, limit)} aria-valuenow={r} aria-valuetext={`${r}px`}
                      onPointerDown={onPointerDown("corner", index)} onFocus={() => setSelected(index)} onKeyDown={onCornerKey(index)} />;
                  })}
                </> : <>
                  <polygon points={draft.points.map(p => `${(p.x / 100) * w},${(p.y / 100) * h}`).join(" ")} className="designer-shape-editor-fill" />
                  {draft.points.length < MAX_POINTS && draft.points.map((a, index) => {
                    const b = draft.points[(index + 1) % draft.points.length]!;
                    const x = ((a.x + b.x) / 200) * w;
                    const y = ((a.y + b.y) / 200) * h;
                    return <g key={`add-${index}`} className="designer-shape-editor-add" role="button" tabIndex={0} aria-label={`Add a vertex after vertex ${index + 1}`}
                      onClick={() => addPoint(index)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); addPoint(index); } }}>
                      <circle cx={x} cy={y} r={5} /><path d={`M${x - 2.5},${y} H${x + 2.5} M${x},${y - 2.5} V${y + 2.5}`} />
                    </g>;
                  })}
                  {draft.points.map((p, index) => (
                    <rect key={index} data-point={index} x={(p.x / 100) * w - 5} y={(p.y / 100) * h - 5} width={10} height={10} rx={2} tabIndex={0} role="button"
                      className="designer-shape-editor-handle" aria-pressed={selected === index}
                      aria-label={`Vertex ${index + 1} of ${draft.points.length}: ${p.x}% across, ${p.y}% down. Arrow keys move it${draft.points.length > MIN_POINTS ? ", Delete removes it" : ""}.`}
                      onPointerDown={onPointerDown("point", index)} onFocus={() => setSelected(index)} onKeyDown={onPointKey(index)} />
                  ))}
                </>}
              </g>
            </svg>
          </section>

          <section aria-labelledby={`${baseId}-geometry`}>
            <h3 id={`${baseId}-geometry`} className="designer-category">Geometry</h3>
            <Segments label="Geometry type" value={geometry} onChange={value => loadPreset(value === "corners" ? SHAPE_PRESETS[1]!.draft : SHAPE_PRESETS[4]!.draft)}
              options={[{ value: "corners", label: "Corners", title: "Rounded corners (border-radius)" }, { value: "polygon", label: "Vertices", title: "Free polygon (clip-path)" }]} />
            {draft.kind === "corners" ? <>
              <button type="button" className="designer-switch" role="switch" aria-checked={linked} onClick={() => { const next = !linked; setLinked(next); if (next && draft.kind === "corners") setCorners(0, draft.corners[0]); }}>
                <span className="designer-switch-track" aria-hidden="true"><span className="designer-switch-thumb" /></span><span className="designer-switch-state">Same radius on every corner</span>
              </button>
              <div className="designer-editor-grid">
                {draft.corners.map((r, index) => numberField(`corner-${index}`, CORNER_NAMES[index]!, r, 0, Math.min(MAX_CORNER_RADIUS, limit), "px", value => setCorners(index, value)))}
              </div>
            </> : <>
              <div className="designer-editor-grid">
                {numberField(`x-${selected}`, `Vertex ${selected + 1} X`, draft.points[selected]?.x ?? 0, 0, 100, "%", value => setPoints(movePoint(draft.points, selected, value, draft.points[selected]!.y, false)))}
                {numberField(`y-${selected}`, `Vertex ${selected + 1} Y`, draft.points[selected]?.y ?? 0, 0, 100, "%", value => setPoints(movePoint(draft.points, selected, draft.points[selected]!.x, value, false)))}
              </div>
              <div className="designer-shape-editor-row">
                <span className="designer-readonly">{draft.points.length} vertices · select one on the canvas</span>
                <button type="button" className="designer-add-layer" disabled={draft.points.length <= MIN_POINTS}
                  onClick={() => { setPoints(removePoint(draft.points, selected)); setSelected(Math.max(0, selected - 1)); }}>
                  <TrashIcon aria-hidden="true" />Remove vertex {selected + 1}
                </button>
              </div>
            </>}
            {warnings.map(warning => <p key={warning} className="designer-warning" role="status">{warning}</p>)}
            {draft.kind === "polygon" && <p className="designer-caption">Vertex shapes clip shadows and outer borders, so components draw their focus ring inside.</p>}
          </section>

          <section aria-labelledby={`${baseId}-preview`}>
            <h3 id={`${baseId}-preview`} className="designer-category">Preview</h3>
            <div className="designer-shape-editor-preview">
              <span className="designer-shape-editor-sample-control" style={css}>Continue</span>
              <span className="designer-shape-editor-sample-surface" style={css}><strong>Card title</strong><span>Surface content</span></span>
            </div>
            <code className="designer-bezier-css">{cssText}</code>
          </section>

          <section aria-labelledby={`${baseId}-save`}>
            <h3 id={`${baseId}-save`} className="designer-category">Foundation</h3>
            <div className="designer-editor-cell">
              <label htmlFor={`${baseId}-name`}>Name</label>
              <input id={`${baseId}-name`} value={name} onChange={event => setName(event.currentTarget.value)} placeholder="Ticket" disabled={Boolean(editing)}
                aria-invalid={Boolean(nameError)} aria-describedby={nameError ? `${baseId}-name-error` : `${baseId}-name-token`} />
              {nameError ? <span id={`${baseId}-name-error`} className="designer-error" role="alert">{nameError}</span>
                : <span id={`${baseId}-name-token`} className="designer-readonly">{slug ? `shape.${editing ?? slug}` : "Choice id appears here"}</span>}
            </div>
            {!isAdmin && (
              <p className="designer-warning" role="status">
                Adding foundations is an administrator step.{" "}
                <button type="button" className="designer-add-layer" onClick={() => setRole("admin")}>Switch to Administrator</button>
              </p>
            )}
          </section>

          {registered.length > 0 && (
            <section aria-labelledby={`${baseId}-registered`}>
              <h3 id={`${baseId}-registered`} className="designer-category">Your shapes</h3>
              <ul className="designer-shape-editor-list">
                {registered.map(shape => (
                  <li key={shape.id} aria-current={editing === shape.id || undefined}>
                    {shape.draft ? <ShapeGlyph draft={shape.draft} /> : <span className="designer-shape-editor-glyph" aria-hidden="true" />}
                    <span><strong>{shape.label}</strong> <code>{shape.choiceId}</code></span>
                    <button type="button" disabled={!shape.draft} title={shape.draft ? undefined : "This shape's value can only be edited as text"}
                      onClick={() => { if (!shape.draft) return; setEditing(shape.id); setName(shape.label); loadPreset(shape.draft); }}>Edit</button>
                    <button type="button" aria-label={`Remove ${shape.label}`} disabled={!isAdmin} onClick={() => { store.unregister("choice", shape.choiceId, actor); if (editing === shape.id) startNew(); }}><TrashIcon aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
              {editing && <button type="button" className="designer-add-layer" onClick={startNew}><PlusIcon aria-hidden="true" />New shape</button>}
            </section>
          )}
          {status && <p className="designer-readonly" role="status" aria-live="polite">{status}</p>}
        </div>
      </div>
      <div className="designer-panel-footer">
        <div className="designer-category-actions">
          <button type="button" className="designer-category-reset" disabled={!state.dirty || busy} onClick={() => store.discard()}><UndoIcon aria-hidden="true" />Discard</button>
          <span className="designer-shape-editor-actions">
            <button type="button" className="designer-category-save" disabled={!isAdmin || busy || !name.trim() || Boolean(nameError)} onClick={addShape}>{editing ? "Update shape" : "Add shape"}</button>
            <button type="button" className="designer-category-save" disabled={!state.dirty || busy} onClick={() => store.save()}>Save</button>
            <button type="button" className="designer-category-save" disabled={!isAdmin || busy || !releases} onClick={() => void publish()}>Publish</button>
          </span>
        </div>
      </div>
    </DesignerSurface>
  );
}
