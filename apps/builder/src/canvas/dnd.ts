import { containerSlots, findNode, slotAccepts, slotChildren, type DragItem, type EditorNode, type StructureDocument } from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import { parseMarker, type DropTarget } from "../protocol.js";

/** Placeholder id of the document root (an empty page). */
export const ROOT_DROP = "@root";

/** Geometry helpers for canvas markers. Elements with `display: contents` measure through their children. */
export function elementRect(element: Element): DOMRect | undefined {
  if (getComputedStyle(element).display === "contents") return unionRects([...element.children].map(elementRect));
  const rect = element.getBoundingClientRect();
  return rect.width || rect.height ? rect : undefined;
}

export function unionRects(rects: ReadonlyArray<DOMRect | undefined>): DOMRect | undefined {
  const present = rects.filter((rect): rect is DOMRect => rect !== undefined);
  if (!present.length) return undefined;
  const left = Math.min(...present.map((rect) => rect.left));
  const top = Math.min(...present.map((rect) => rect.top));
  const right = Math.max(...present.map((rect) => rect.right));
  const bottom = Math.max(...present.map((rect) => rect.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

const escape = (value: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&"));

/** Rect of a page node: its marker element(s), or every root element of a pattern instance. */
export function nodeRect(marker: string): DOMRect | undefined {
  const elements = [...document.querySelectorAll(`[data-editor-node="${escape(marker)}"]`)];
  const instance = elements.length ? [] : [...document.querySelectorAll(`[data-editor-instance="${escape(marker)}"]`)];
  return unionRects([...elements, ...instance].map(elementRect));
}

export type Axis = "vertical" | "horizontal";

/** Children laid out side by side read as horizontal; a single child follows its container's flow. */
export function slotAxis(childRects: ReadonlyArray<DOMRect | undefined>, container?: Element | null): Axis {
  const rects = childRects.filter((rect): rect is DOMRect => rect !== undefined);
  if (rects.length >= 2) {
    const [a, b] = rects as [DOMRect, DOMRect];
    return Math.abs(b.top - a.top) < Math.min(a.height, b.height) / 2 ? "horizontal" : "vertical";
  }
  if (container) {
    const style = getComputedStyle(container);
    if ((style.display.includes("flex") && style.flexDirection.startsWith("row")) || (style.display.includes("grid") && style.gridTemplateColumns.trim().split(/\s+/).length > 1)) return "horizontal";
  }
  return "vertical";
}

const isAfter = (rect: DOMRect, x: number, y: number, axis: Axis, rtl: boolean) =>
  axis === "vertical" ? y > rect.top + rect.height / 2 : rtl ? x < rect.left + rect.width / 2 : x > rect.left + rect.width / 2;

export interface DropPreview {
  target: DropTarget;
  /** Insertion line or highlighted region, in viewport coordinates. */
  rect: DOMRect;
  kind: "line" | "region";
}

export interface DropContext {
  ctx: StudioContext;
  doc: StructureDocument;
  rtl: boolean;
}

function line(reference: DOMRect, after: boolean, axis: Axis, rtl: boolean): DOMRect {
  if (axis === "vertical") return new DOMRect(reference.left, after ? reference.bottom - 1 : reference.top - 1, reference.width, 2);
  const atRight = after !== rtl;
  return new DOMRect(atRight ? reference.right - 1 : reference.left - 1, reference.top, 2, reference.height);
}

/** Index and indicator for inserting among `children` at the pointer. */
function placeAmong(children: readonly EditorNode[], x: number, y: number, rtl: boolean, container: DOMRect, containerElement?: Element | null): { index: number; rect: DOMRect } {
  const rects = children.map((child) => nodeRect(child.id));
  const axis = slotAxis(rects, containerElement);
  for (const [index, rect] of rects.entries()) {
    if (rect && !isAfter(rect, x, y, axis, rtl)) return { index, rect: line(rect, false, axis, rtl) };
  }
  const last = [...rects].reverse().find((rect): rect is DOMRect => rect !== undefined);
  return { index: children.length, rect: last ? line(last, true, axis, rtl) : new DOMRect(container.left, container.top, container.width, 2) };
}

/** The page node a marker belongs to (an instance for nodes inside a pattern). */
function pageNodeId(element: Element): string | undefined {
  const marker = element.getAttribute("data-editor-node");
  return marker ? parseMarker(marker).nodeId : undefined;
}

/**
 * Where a drop at (x, y) lands: an empty region placeholder, inside the container under the pointer,
 * before or after the node under the pointer, or walking outward until a slot accepts the item.
 */
export function resolveDrop(x: number, y: number, item: DragItem, context: DropContext): DropPreview | { refused: string } | undefined {
  const { ctx, doc, rtl } = context;
  const hit = document.elementFromPoint(x, y);
  if (!hit) return undefined;
  let refused: string | undefined;
  const placeholder = hit.closest("[data-editor-drop]");
  if (placeholder) {
    const [rawParent = "", slot = ""] = (placeholder.getAttribute("data-editor-drop") ?? "").split("|");
    const parentId = rawParent === ROOT_DROP ? null : rawParent;
    const accepted = slotAccepts(ctx, doc, parentId, slot, item);
    if (accepted.ok) return { target: { parentId, slot, index: slotChildren(doc.nodes, parentId, slot).length }, rect: placeholder.getBoundingClientRect(), kind: "region" };
    refused = accepted.reason;
  }
  const markerElement = hit.closest("[data-editor-node]");
  let candidateId = markerElement ? pageNodeId(markerElement) : undefined;
  let first = true;
  while (candidateId) {
    const found = findNode(doc.nodes, candidateId);
    if (!found) break;
    const rect = nodeRect(candidateId);
    // Over a container's own padding or gap: insert inside it.
    if (first && found.node.type === "component" && rect && !(markerElement && parseMarker(markerElement.getAttribute("data-editor-node")!).innerId)) {
      for (const region of containerSlots(ctx, doc.patterns, found.node)) {
        const accepted = slotAccepts(ctx, doc, found.node.id, region.name, item);
        if (!accepted.ok) {
          refused ??= accepted.reason;
          continue;
        }
        const children = slotChildren(doc.nodes, found.node.id, region.name);
        const placed = placeAmong(children, x, y, rtl, rect, markerElement);
        return { target: { parentId: found.node.id, slot: region.name, index: placed.index }, rect: children.length ? placed.rect : rect, kind: children.length ? "line" : "region" };
      }
    }
    first = false;
    const { parentId, slot, index } = found.location;
    const accepted = slotAccepts(ctx, doc, parentId, slot, item);
    if (accepted.ok && rect) {
      const siblings = slotChildren(doc.nodes, parentId, slot);
      const axis = slotAxis(siblings.map((sibling) => nodeRect(sibling.id)), parentId ? document.querySelector(`[data-editor-node="${escape(parentId)}"]`) : null);
      const after = isAfter(rect, x, y, axis, rtl);
      return { target: { parentId, slot, index: after ? index + 1 : index }, rect: line(rect, after, axis, rtl), kind: "line" };
    }
    if (!accepted.ok) refused ??= accepted.reason;
    candidateId = parentId ?? undefined;
  }
  const root = slotAccepts(ctx, doc, null, "root", item);
  if (!root.ok) return { refused: refused ?? root.reason };
  const page = document.querySelector(".edc-page")?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, 2);
  const placed = placeAmong(doc.nodes, x, y, rtl, page);
  return { target: { parentId: null, slot: "root", index: placed.index }, rect: placed.rect, kind: "line" };
}
