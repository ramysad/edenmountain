import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Internal helpers shared by the navigation and overlay primitives (not re-exported from the package). */

export { cx, mergeStyle } from "../primitives-display/internal.js";

/** Layout effect in the browser, plain effect during SSR (avoids the server warning). */
export const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(",");

export function firstFocusable(root: HTMLElement | null): HTMLElement | null {
  return root?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ?? null;
}

/**
 * Open state that is controlled only when both `open` and `onOpenChange` are given. Otherwise `open`
 * (the schema property) or `defaultOpen` is the initial state, re-applied when it changes.
 */
export function useOpenState(open: boolean | undefined, initial: boolean, onOpenChange: ((open: boolean) => void) | undefined) {
  const controlled = open !== undefined && onOpenChange !== undefined;
  const [internal, setInternal] = useState(initial);
  useEffect(() => {
    if (!controlled) setInternal(initial);
  }, [initial, controlled]);
  const isOpen = controlled ? open === true : internal;
  const latest = useRef({ isOpen, controlled, onOpenChange });
  latest.current = { isOpen, controlled, onOpenChange };
  const setOpen = useCallback((next: boolean) => {
    const { isOpen: current, controlled: isControlled, onOpenChange: notify } = latest.current;
    if (!isControlled) setInternal(next);
    if (next !== current) notify?.(next);
  }, []);
  return [isOpen, setOpen] as const;
}

/** Calls `onOutside` for a pointerdown outside every given element while `active`. */
export function useOutsidePointerDown(active: boolean, refs: Array<RefObject<HTMLElement | null>>, onOutside: () => void) {
  const callback = useRef(onOutside);
  callback.current = onOutside;
  const refList = useRef(refs);
  refList.current = refs;
  useEffect(() => {
    if (!active) return;
    const handler = (event: Event) => {
      const target = event.target as Node | null;
      if (target && refList.current.some((ref) => ref.current?.contains(target))) return;
      callback.current();
    };
    document.addEventListener("pointerdown", handler, true);
    return () => document.removeEventListener("pointerdown", handler, true);
  }, [active]);
}

export type OverlaySide = "top" | "bottom" | "start" | "end";
const OPPOSITE: Record<OverlaySide, OverlaySide> = { top: "bottom", bottom: "top", start: "end", end: "start" };
/** Distance kept between a panel and the viewport edge when nudging it back into view. */
const VIEWPORT_MARGIN = 8;

/**
 * Keeps an absolutely positioned panel in the viewport without a positioning library: picks the
 * preferred side, flips to the opposite side when the preferred one lacks room, and nudges the panel
 * along the inline axis (a physical px shift exposed as `--_shift`) when it would cross a viewport edge.
 * Fixed top-layer panels use viewport coordinates and expose the trigger's pointer offset after clamping.
 * A layout key remeasures a panel replaced or moved while the overlay stays open.
 */
export function useOverlayPlacement(open: boolean, anchorRef: RefObject<HTMLElement | null>, panelRef: RefObject<HTMLElement | null>, preferred: OverlaySide, gap = 8, fixed = false, layoutKey?: string) {
  const [side, setSide] = useState<OverlaySide>(preferred);
  const [shift, setShift] = useState(0);
  const [position, setPosition] = useState({ left: 0, top: 0, arrow: 0 });
  const shiftRef = useRef(0);

  const measure = useCallback(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel || typeof window === "undefined") return;
    const a = anchor.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    // Nothing to measure (jsdom, display: none).
    if (p.width === 0 && p.height === 0) return;
    const rtl = getComputedStyle(anchor).direction === "rtl";
    const room = { top: a.top, bottom: vh - a.bottom, left: a.left, right: vw - a.right };
    const fits = (candidate: OverlaySide) => {
      if (candidate === "top" || candidate === "bottom") return room[candidate] >= p.height + gap;
      const physical = (candidate === "start") !== rtl ? "left" : "right";
      return room[physical] >= p.width + gap;
    };
    if (fixed) {
      const candidates: OverlaySide[] = [preferred, OPPOSITE[preferred], "top", "bottom", "start", "end"];
      const clearance = (candidate: OverlaySide) => {
        if (candidate === "top" || candidate === "bottom") return room[candidate] - p.height - gap - VIEWPORT_MARGIN;
        return room[(candidate === "start") !== rtl ? "left" : "right"] - p.width - gap - VIEWPORT_MARGIN;
      };
      const next = candidates.find(candidate => clearance(candidate) >= 0)
        ?? candidates.reduce((best, candidate) => clearance(candidate) > clearance(best) ? candidate : best);
      const vertical = next === "top" || next === "bottom";
      const leftSide = (next === "start") !== rtl;
      const left = vertical ? a.left + (a.width - p.width) / 2 : leftSide ? a.left - p.width - gap : a.right + gap;
      const top = vertical ? next === "top" ? a.top - p.height - gap : a.bottom + gap : a.top + (a.height - p.height) / 2;
      const x = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - VIEWPORT_MARGIN - p.width));
      const y = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - VIEWPORT_MARGIN - p.height));
      const arrow = Math.max(10, Math.min(vertical ? a.left + a.width / 2 - x : a.top + a.height / 2 - y, (vertical ? p.width : p.height) - 10));
      setSide(next);
      setPosition(current => current.left === x && current.top === y && current.arrow === arrow ? current : { left: x, top: y, arrow });
      return;
    }
    let next = preferred;
    if (!fits(preferred)) {
      if (fits(OPPOSITE[preferred])) next = OPPOSITE[preferred];
      else if (preferred === "start" || preferred === "end") next = fits("top") && !fits("bottom") ? "top" : "bottom";
    }
    setSide(next);
  }, [anchorRef, panelRef, preferred, gap, fixed]);

  const nudge = useCallback(() => {
    const panel = panelRef.current;
    if (!panel || typeof window === "undefined") return;
    const p = panel.getBoundingClientRect();
    if (p.width === 0 && p.height === 0) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const baseLeft = p.left - shiftRef.current;
    const baseRight = baseLeft + p.width;
    let next = 0;
    if (baseRight > vw - VIEWPORT_MARGIN) next = vw - VIEWPORT_MARGIN - baseRight;
    if (baseLeft + next < VIEWPORT_MARGIN) next = VIEWPORT_MARGIN - baseLeft;
    next = Math.round(next);
    if (next !== shiftRef.current) {
      shiftRef.current = next;
      setShift(next);
    }
  }, [panelRef]);

  useIsomorphicLayoutEffect(() => {
    if (!open) {
      setSide(preferred);
      shiftRef.current = 0;
      setShift(0);
      return;
    }
    measure();
  }, [open, preferred, measure, layoutKey]);

  useIsomorphicLayoutEffect(() => {
    if (open && !fixed) nudge();
  }, [open, side, nudge, fixed, layoutKey]);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      measure();
      if (!fixed) nudge();
    };
    const observer = fixed && typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : undefined;
    if (anchorRef.current) observer?.observe(anchorRef.current);
    if (panelRef.current) observer?.observe(panelRef.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      observer?.disconnect();
    };
  }, [open, measure, nudge, fixed, anchorRef, panelRef]);

  return { side, shift, position };
}

/** Escape anywhere in the document while `active` (for overlays opened by hover, where focus may be elsewhere). */
export function useDocumentEscape(active: boolean, onEscape: () => void) {
  const callback = useRef(onEscape);
  callback.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") callback.current();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [active]);
}
