import type { RegistryExtensions, ShapeRegistration } from "@uxms/validation-engine";

/** A vertex as a percentage of the component's border box, so one shape fits every size. */
export interface ShapePoint { x: number; y: number }

/** Corner radii in px, clockwise from the top-left (the border-radius order). */
export type Corners = [number, number, number, number];

export type EdgeSlants = [number, number];
export interface CornerGeometry { radius: Corners; chamfer: Corners; slant?: EdgeSlants }

export function insetCornerGeometry(geometry: CornerGeometry, inset: number, radiusScale: readonly number[]): CornerGeometry {
  if (!Number.isFinite(inset) || inset < 0 || !radiusScale.length || radiusScale.some(n => !Number.isFinite(n) || n < 0)) throw new RangeError("A corner inset needs a non-negative distance and finite radius scale.");
  const scale = [...radiusScale].sort((a, b) => a - b);
  const vertices = boxVertices(2, 1, geometry.slant ?? [0, 0]);
  const chamferFactors = vertices.map((point, index) => {
    const previous = vertices[(index + vertices.length - 1) % vertices.length]!;
    const next = vertices[(index + 1) % vertices.length]!;
    const incoming = unit({ x: previous.x - point.x, y: previous.y - point.y });
    const outgoing = unit({ x: next.x - point.x, y: next.y - point.y });
    const half = Math.acos(Math.max(-1, Math.min(1, incoming.x * outgoing.x + incoming.y * outgoing.y))) / 2;
    const sine = Math.sin(half);
    const cosine = Math.cos(half);
    return (1 - sine) / (sine * cosine);
  }) as Corners;
  return {
    radius: geometry.radius.map(radius => {
      const target = Math.max(0, radius - inset);
      return scale.reduce((nearest, step) => Math.abs(step - target) < Math.abs(nearest - target) ? step : nearest);
    }) as Corners,
    chamfer: geometry.chamfer.map((cut, index) => Math.max(0, cut - chamferFactors[index]! * inset)) as Corners,
    ...(geometry.slant ? { slant: [...geometry.slant] as EdgeSlants } : {}),
  };
}

function unit(vector: ShapePoint): ShapePoint {
  const length = Math.hypot(vector.x, vector.y);
  return { x: vector.x / length, y: vector.y / length };
}

function boxVertices(width: number, height: number, slant: EdgeSlants): ShapePoint[] {
  const [left, right] = slant;
  if (slant.some(value => !Number.isFinite(value) || value < 0 || value >= 100)) throw new RangeError("Slant must be a finite percentage from 0 to less than 100.");
  const leftOffset = height * left / 100;
  const rightOffset = height * right / 100;
  if (Math.max(leftOffset, rightOffset) >= width) throw new RangeError("Slant offsets must fit inside the shape width.");
  return [
    { x: leftOffset, y: 0 },
    { x: width, y: 0 },
    { x: width - rightOffset, y: height },
    { x: 0, y: height },
  ];
}

interface OutlineJoin { start: ShapePoint; end: ShapePoint; radius: number }

/** Circular fillets at the two joins of a chamfer, or at the original corner when the cut is zero. */
export function cornerGeometryPath(width: number, height: number, geometry: CornerGeometry): string {
  const n = (value: number) => Number(value.toFixed(4));
  return cornerGeometryOutline(width, height, geometry).map(({ start, end, radius }, i) =>
    `${i ? "L" : "M"}${n(start.x)},${n(start.y)}${radius > 0 ? ` A${n(radius)},${n(radius)} 0 0 1 ${n(end.x)},${n(end.y)}` : ""}`).join(" ") + " Z";
}

/**
 * The geometry as a CSS `polygon()` for components: every vertex is anchored in px to its nearest box corner, so the
 * shape fits any width. Slant offsets are fixed at `height` (the Medium control height), where the angle is exact.
 */
export function cornerGeometryPolygon(height: number, geometry: CornerGeometry, segments = 6): string {
  const width = height * 24;
  const points: ShapePoint[] = [];
  for (const { start, end, radius } of cornerGeometryOutline(width, height, geometry)) {
    points.push(start);
    if (radius <= 0) continue;
    // The arc's centre lies inward of the incoming edge; the outline runs clockwise, so inward is to its right.
    const chord = Math.hypot(end.x - start.x, end.y - start.y);
    if (chord < 0.000001) continue;
    const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const toCentre = Math.sqrt(Math.max(0, radius * radius - (chord / 2) ** 2));
    const centre = { x: middle.x - (end.y - start.y) / chord * toCentre, y: middle.y + (end.x - start.x) / chord * toCentre };
    const from = Math.atan2(start.y - centre.y, start.x - centre.x);
    let sweep = Math.atan2(end.y - centre.y, end.x - centre.x) - from;
    while (sweep <= -Math.PI) sweep += 2 * Math.PI;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    for (let step = 1; step < segments; step++) {
      const angle = from + sweep * step / segments;
      points.push({ x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) });
    }
    points.push(end);
  }
  const length = (value: number) => `${Number(value.toFixed(2))}px`;
  const axis = (value: number, size: number) => value <= size / 2
    ? (Math.abs(value) < 0.005 ? "0" : length(value))
    : (Math.abs(size - value) < 0.005 ? "100%" : `calc(100% - ${length(size - value)})`);
  const unique = points.filter((point, index) => {
    const next = points[(index + 1) % points.length]!;
    return Math.hypot(point.x - next.x, point.y - next.y) > 0.01;
  });
  return `polygon(${unique.map(point => `${axis(point.x, width)} ${axis(point.y, height)}`).join(", ")})`;
}

function cornerGeometryOutline(width: number, height: number, geometry: CornerGeometry): OutlineJoin[] {
  if (![width, height].every(n => Number.isFinite(n) && n > 0) || [...geometry.radius, ...geometry.chamfer].some(n => !Number.isFinite(n) || n < 0)) throw new RangeError("Corner geometry requires a positive box and non-negative finite amounts.");
  const corners = boxVertices(width, height, geometry.slant ?? [0, 0]);
  const fit = Math.min(1, ...corners.map((point, index) => {
    const next = corners[(index + 1) % corners.length]!;
    const edgeLength = Math.hypot(next.x - point.x, next.y - point.y);
    const amount = geometry.chamfer[index]! + geometry.chamfer[(index + 1) % corners.length]!;
    return amount > 0 ? edgeLength / amount : 1;
  }));
  const cuts = geometry.chamfer.map(n => n * fit) as Corners;
  const vertices: Array<{ x: number; y: number; radius: number }> = [];
  const add = (index: number, x: number, y: number) => vertices.push({ x, y, radius: geometry.radius[index]! });
  corners.forEach((point, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length]!;
    const next = corners[(index + 1) % corners.length]!;
    const incoming = unit({ x: point.x - previous.x, y: point.y - previous.y });
    const outgoing = unit({ x: next.x - point.x, y: next.y - point.y });
    add(index, point.x - incoming.x * cuts[index]!, point.y - incoming.y * cuts[index]!);
    if (cuts[index]) add(index, point.x + outgoing.x * cuts[index]!, point.y + outgoing.y * cuts[index]!);
  });
  const points = vertices.filter((p, i) => {
    const next = vertices[(i + 1) % vertices.length]!;
    return Math.hypot(p.x - next.x, p.y - next.y) > 0.000001;
  });
  const joins = points.map((p, i) => {
    const before = points[(i + points.length - 1) % points.length]!;
    const after = points[(i + 1) % points.length]!;
    const incoming = Math.hypot(before.x - p.x, before.y - p.y);
    const outgoing = Math.hypot(after.x - p.x, after.y - p.y);
    const u = { x: (before.x - p.x) / incoming, y: (before.y - p.y) / incoming };
    const v = { x: (after.x - p.x) / outgoing, y: (after.y - p.y) / outgoing };
    const half = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2;
    return { p, u, v, outgoing, trim: p.radius / Math.tan(half) };
  });
  const roundingFit = Math.min(1, ...joins.map((join, i) => {
    const total = join.trim + joins[(i + 1) % joins.length]!.trim;
    return total > 0 ? join.outgoing / total : 1;
  }));
  return joins.map(({ p, u, v, trim }) => {
    const distance = trim * roundingFit;
    return {
      start: { x: p.x + u.x * distance, y: p.y + u.y * distance },
      end: { x: p.x + v.x * distance, y: p.y + v.y * distance },
      radius: p.radius * roundingFit,
    };
  });
}

export type ShapeDraft = { kind: "corners"; corners: Corners } | { kind: "polygon"; points: ShapePoint[] };

export const CORNER_NAMES = ["Top left", "Top right", "Bottom right", "Bottom left"] as const;
export const MAX_CORNER_RADIUS = 64;
export const MIN_POINTS = 3;
export const MAX_POINTS = 24;

const poly = (...pairs: Array<[number, number]>): ShapeDraft => ({ kind: "polygon", points: pairs.map(([x, y]) => ({ x, y })) });

export const SHAPE_PRESETS: ReadonlyArray<{ id: string; label: string; draft: ShapeDraft }> = [
  { id: "rectangle", label: "Rectangle", draft: { kind: "corners", corners: [0, 0, 0, 0] } },
  { id: "rounded", label: "Rounded", draft: { kind: "corners", corners: [12, 12, 12, 12] } },
  { id: "leaf", label: "Leaf", draft: { kind: "corners", corners: [24, 0, 24, 0] } },
  { id: "tab", label: "Tab", draft: { kind: "corners", corners: [12, 12, 0, 0] } },
  { id: "cut-corner", label: "Cut corner", draft: poly([0, 0], [100, 0], [100, 70], [90, 100], [0, 100]) },
  { id: "chamfer", label: "Chamfer", draft: poly([6, 0], [94, 0], [100, 20], [100, 80], [94, 100], [6, 100], [0, 80], [0, 20]) },
  { id: "tag", label: "Tag", draft: poly([0, 0], [88, 0], [100, 50], [88, 100], [0, 100]) },
  { id: "chevron", label: "Chevron", draft: poly([0, 0], [90, 0], [100, 50], [90, 100], [0, 100], [10, 50]) },
  { id: "hexagon", label: "Hexagon", draft: poly([10, 0], [90, 0], [100, 50], [90, 100], [10, 100], [0, 50]) },
  { id: "slant", label: "Slant", draft: poly([10, 0], [100, 0], [90, 100], [0, 100]) },
];

const round = (value: number, step: number) => Math.round(value / step) * step;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const tidy = (value: number) => Number(value.toFixed(2));
const percent = (value: number) => `${tidy(value)}%`;

export function cornersCss(corners: Corners): string {
  return corners.every(r => r === corners[0]) ? `${corners[0]}px` : corners.map(r => `${r}px`).join(" ");
}

export function polygonCss(points: readonly ShapePoint[]): string {
  return `polygon(${points.map(p => `${percent(p.x)} ${percent(p.y)}`).join(", ")})`;
}

/** The CSS a component receives for this shape. */
export function shapeCss(draft: ShapeDraft): { borderRadius?: string; clipPath?: string } {
  return draft.kind === "corners" ? { borderRadius: cornersCss(draft.corners) } : { clipPath: polygonCss(draft.points) };
}

/** Readable summary: `12px` or `polygon(…)` with its vertex count. */
export function shapeSummary(draft: ShapeDraft): string {
  return draft.kind === "corners" ? cornersCss(draft.corners) : `${draft.points.length} vertices`;
}

export const shapeSlug = (label: string) => label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

const approximateRadius = (corners: Corners) => {
  const largest = Math.max(...corners);
  return largest === 0 ? "radius.none" : largest >= 16 ? "radius.lg" : largest >= 8 ? "radius.md" : "radius.sm";
};

/** The registration the Studio validates and stores: corner radii, or a clip-path polygon. */
export function shapeRegistration(label: string, draft: ShapeDraft): ShapeRegistration {
  const id = shapeSlug(label);
  if (draft.kind === "corners") {
    return { id, label: label.trim(), kind: "corners", corners: cornersCss(draft.corners), approximateRadius: approximateRadius(draft.corners) };
  }
  return { id, label: label.trim(), kind: "clip", clip: polygonCss(draft.points) };
}

/**
 * A custom shape from the Foundations > Shapes factors. Radius alone stays a border radius (borders and focus rings
 * follow it); any chamfer or slant becomes a corner-anchored polygon whose slant is exact at `referenceHeight`.
 */
export function customShapeRegistration(label: string, geometry: CornerGeometry, referenceHeight: number): ShapeRegistration {
  const id = shapeSlug(label);
  const flat = geometry.chamfer.every(cut => cut === 0) && (geometry.slant ?? [0, 0]).every(slant => slant === 0);
  if (flat) return { id, label: label.trim(), kind: "corners", corners: cornersCss(geometry.radius), approximateRadius: approximateRadius(geometry.radius), custom: true };
  return { id, label: label.trim(), kind: "clip", clip: cornerGeometryPolygon(referenceHeight, geometry), custom: true };
}

const CORNER_POSITIONS = ["top-left", "top-right", "bottom-right", "bottom-left"] as const;

/** The minimal argType shape the factor controls declare (`studioCorner` / `studioEdge` with their scale tokens). */
export interface ShapeFactorArgType {
  studioCorner?: (typeof CORNER_POSITIONS)[number];
  studioEdge?: "left" | "right";
  studioOptionTokens?: Record<string, string>;
}

/**
 * Reads the corner and edge factor controls (radius.*, chamfer.*, slant.*) and their resolved values into a geometry.
 * Returns undefined when the story has no factor controls or a value does not resolve.
 */
export function customShapeGeometry(argTypes: Record<string, ShapeFactorArgType>, args: Record<string, unknown>, resolve: (path: string) => string | undefined): CornerGeometry | undefined {
  const geometry: CornerGeometry = { radius: [0, 0, 0, 0], chamfer: [0, 0, 0, 0], slant: [0, 0] };
  let found = false;
  for (const [key, type] of Object.entries(argTypes)) {
    const token = type.studioOptionTokens?.[String(args[key])];
    if (!token || (!type.studioCorner && !type.studioEdge)) continue;
    const factor = token.split(".")[0];
    const value = Number.parseFloat(resolve(token) ?? "");
    if (!Number.isFinite(value)) return undefined;
    if (type.studioCorner && (factor === "radius" || factor === "chamfer")) geometry[factor][CORNER_POSITIONS.indexOf(type.studioCorner)] = value;
    else if (type.studioEdge && factor === "slant") geometry.slant![type.studioEdge === "left" ? 0 : 1] = value;
    else continue;
    found = true;
  }
  return found ? geometry : undefined;
}

/** Reads `polygon(x% y%, …)` or a px border-radius shorthand back into an editable shape; anything else is not editable. */
export function parseShape(value: string): ShapeDraft | undefined {
  const text = value.trim();
  const polygon = /^polygon\((.+)\)$/i.exec(text);
  if (polygon) {
    const points = polygon[1]!.split(",").map(pair => {
      const match = /^\s*(-?[\d.]+)%?\s+(-?[\d.]+)%?\s*$/.exec(pair);
      return match ? { x: Number(match[1]), y: Number(match[2]) } : undefined;
    });
    if (points.length < MIN_POINTS || points.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y))) return undefined;
    return { kind: "polygon", points: points as ShapePoint[] };
  }
  const lengths = text.split(/\s+/).map(part => /^(\d+(?:\.\d+)?)(?:px)?$/.exec(part)).map(match => (match ? Number(match[1]) : NaN));
  if (!lengths.length || lengths.length > 4 || lengths.some(n => !Number.isFinite(n))) return undefined;
  const [a, b = a, c = a, d = b] = lengths as [number, number?, number?, number?];
  return { kind: "corners", corners: [a, b!, c!, d!] };
}

export function setCorner(corners: Corners, index: number, radius: number, linked: boolean, limit = MAX_CORNER_RADIUS): Corners {
  const value = clamp(Math.round(radius), 0, Math.min(MAX_CORNER_RADIUS, limit));
  return linked ? [value, value, value, value] : corners.map((r, i) => (i === index ? value : r)) as Corners;
}

/** Moves a vertex inside the box; with `snap` it lands on the 5% grid, otherwise on 0.5%. */
export function movePoint(points: readonly ShapePoint[], index: number, x: number, y: number, snap: boolean): ShapePoint[] {
  const step = snap ? 5 : 0.5;
  return points.map((point, i) => (i === index ? { x: tidy(clamp(round(x, step), 0, 100)), y: tidy(clamp(round(y, step), 0, 100)) } : point));
}

/** Adds a vertex at the midpoint of the edge that starts at `edge`. */
export function insertPoint(points: readonly ShapePoint[], edge: number): ShapePoint[] {
  if (points.length >= MAX_POINTS) return [...points];
  const a = points[edge]!;
  const b = points[(edge + 1) % points.length]!;
  return [...points.slice(0, edge + 1), { x: tidy((a.x + b.x) / 2), y: tidy((a.y + b.y) / 2) }, ...points.slice(edge + 1)];
}

export function removePoint(points: readonly ShapePoint[], index: number): ShapePoint[] {
  return points.length <= MIN_POINTS ? [...points] : points.filter((_, i) => i !== index);
}

/** Shoelace area as a share of the box (0–1). */
export function polygonArea(points: readonly ShapePoint[]): number {
  let sum = 0;
  points.forEach((a, i) => { const b = points[(i + 1) % points.length]!; sum += a.x * b.y - b.x * a.y; });
  return Math.abs(sum) / 2 / 10000;
}

function crosses(a: ShapePoint, b: ShapePoint, c: ShapePoint, d: ShapePoint): boolean {
  const side = (p: ShapePoint, q: ShapePoint, r: ShapePoint) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Advisory problems: crossing edges or a silhouette too small to hold content. They never block registration. */
export function shapeWarnings(draft: ShapeDraft): string[] {
  if (draft.kind === "corners") return [];
  const { points } = draft;
  const warnings: string[] = [];
  const n = points.length;
  outer: for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (crosses(points[i]!, points[(i + 1) % n]!, points[j]!, points[(j + 1) % n]!)) { warnings.push("Edges cross, so parts of the shape fold over each other."); break outer; }
  }
  if (polygonArea(points) < 0.5) warnings.push("The shape covers less than half of the component, so text and icons may be cut off.");
  return warnings;
}

export interface RegisteredShape { id: string; choiceId: string; label: string; draft?: ShapeDraft; css: { borderRadius?: string; clipPath?: string } }

/** Shapes added through the Studio, read back from the configuration's registry. */
export function registeredShapes(registry: RegistryExtensions | undefined): RegisteredShape[] {
  const tokenAt = (path: string): unknown => path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Record<string, unknown>)[key] : undefined), registry?.tokens);
  return (registry?.choices ?? []).filter(choice => choice.category === "shape").map(choice => {
    const id = choice.id.replace(/^shape\./, "");
    const clipPath = choice.tokens["clip"];
    const cornersPath = choice.tokens["corners"];
    const clip = clipPath && clipPath !== "geometry.clip.none" ? (tokenAt(clipPath) as { $value?: unknown } | undefined)?.$value : undefined;
    const corners = cornersPath ? (tokenAt(cornersPath) as { $value?: unknown } | undefined)?.$value : undefined;
    const radius = corners && typeof corners === "object" && "value" in corners ? `${(corners as { value: number }).value}px` : corners;
    const draft = typeof clip === "string" ? parseShape(clip) : typeof radius === "string" ? parseShape(radius) : undefined;
    return { id, choiceId: choice.id, label: choice.label, ...(draft ? { draft } : {}), css: draft ? shapeCss(draft) : typeof clip === "string" ? { clipPath: clip } : {} };
  });
}
