import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject, type SyntheticEvent } from "react";

/** Internal helpers shared by the complex-navigation family (not re-exported from the package). */
export { cx, mergeStyle } from "../primitives-display/internal.js";
import { firstFocusable, useIsomorphicLayoutEffect } from "../primitives-navigation/internal.js";
export { useIsomorphicLayoutEffect };
export { useOpenState, useOutsidePointerDown, useOverlayPlacement } from "../primitives-navigation/internal.js";
export { LiveRegion, isRtl, useAnnouncer, useControllableState, useScrollActiveIntoView } from "../composites/internal.js";

export type HeadingTag = "h1" | "h2" | "h3" | "h4";
export function headingTag(value: unknown, fallback: HeadingTag = "h2"): HeadingTag {
  return value === "h1" || value === "h2" || value === "h3" || value === "h4" ? value : fallback;
}
/** One level below `tag` (capped at h6) for section titles inside a titled region. */
export function subHeadingTag(tag: HeadingTag): "h2" | "h3" | "h4" | "h5" {
  return (["h2", "h3", "h4", "h5"] as const)[Number(tag.slice(1)) - 1] ?? "h5";
}

/** Case- and accent-insensitive form of a string for matching. */
export function foldText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

/**
 * Match quality of `query` (already folded) in `text`: 0 prefix, 1 start of a word, 2 anywhere; undefined
 * when it does not occur.
 */
export function matchRank(text: string, query: string): 0 | 1 | 2 | undefined {
  if (!query) return 0;
  const folded = foldText(text);
  if (folded.startsWith(query)) return 0;
  let index = folded.indexOf(query, 1);
  let found = false;
  while (index > 0) {
    found = true;
    if (!/[\p{L}\p{N}]/u.test(folded[index - 1] ?? "")) return 1;
    index = folded.indexOf(query, index + 1);
  }
  return found ? 2 : undefined;
}

/** Current width of an element (undefined until measured, and where ResizeObserver is unavailable, e.g. jsdom). */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined);
  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const next = element.getBoundingClientRect().width;
      if (next > 0) setWidth((current) => (current === next ? current : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Root font size in px (16 outside the browser). */
export function remInPx(): number {
  if (typeof document === "undefined") return 16;
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

/**
 * Exposes a scroll area to keyboard users only while it actually overflows and holds nothing focusable:
 * returns props to spread (tabIndex 0 + region role and name) or nothing.
 */
export function useScrollRegion(ref: RefObject<HTMLElement | null>, label: string, active = true) {
  const [needsFocus, setNeedsFocus] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !active || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const scrolls = element.scrollHeight > element.clientHeight + 1;
      const focusable = element.querySelector("a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex='-1'])");
      setNeedsFocus(scrolls && !focusable);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const child of Array.from(element.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [ref, label, active]);
  return needsFocus ? ({ tabIndex: 0, role: "region", "aria-label": label } as const) : {};
}

/**
 * The modal mechanics of the core Dialog for components that render their own <dialog>: showModal() when
 * `isOpen` turns true (remembering the focused element), close() when it turns false, focus returned on
 * close (to `fallbackFocus` when nothing was focused before), Escape handled here as well as by the
 * browser's close watcher, and backdrop clicks. `onClosed` runs whenever the dialog closes.
 */
export function useModalDialog({
  isOpen,
  dismissible,
  onClosed,
  onOpened,
  onEscape,
  fallbackFocus,
}: {
  isOpen: boolean;
  dismissible: boolean;
  onClosed: () => void;
  onOpened?: (dialog: HTMLDialogElement) => void;
  /** Return true when Escape was handled without closing (e.g. clearing a search). */
  onEscape?: () => boolean;
  fallbackFocus?: () => HTMLElement | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const latest = useRef({ onClosed, onOpened, onEscape, fallbackFocus, dismissible });
  latest.current = { onClosed, onOpened, onEscape, fallbackFocus, dismissible };

  const restoreFocus = useCallback(() => {
    const target = returnFocus.current;
    returnFocus.current = null;
    const fallback = latest.current.fallbackFocus?.() ?? null;
    const usable = target && target !== document.body && target.isConnected ? target : fallback;
    usable?.focus?.();
  }, []);

  const handleClose = useCallback(() => {
    restoreFocus();
    latest.current.onClosed();
  }, [restoreFocus]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      // showModal() focuses the first control; environments without it (or that skip it) get the same.
      if (!dialog.contains(document.activeElement)) firstFocusable(dialog)?.focus();
      latest.current.onOpened?.(dialog);
    } else if (!isOpen && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else {
        dialog.removeAttribute("open");
        handleClose();
      }
    }
  }, [isOpen, handleClose]);

  const requestClose = useCallback(() => {
    const dialog = ref.current;
    if (dialog && typeof dialog.close === "function") dialog.close();
    else {
      dialog?.removeAttribute("open");
      handleClose();
    }
  }, [handleClose]);

  const dialogProps = {
    ref,
    onClose: handleClose,
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      // The close watcher (Escape, back gesture) goes through the same path as the Escape key below.
      event.preventDefault();
      if (latest.current.onEscape?.()) return;
      if (latest.current.dismissible) requestClose();
    },
    // Browsers may skip the close watcher (no recent user activation, embedded browsers), so Escape is handled here too.
    onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (latest.current.onEscape?.()) return;
      if (latest.current.dismissible) requestClose();
    },
    // The dialog element itself only receives clicks on its backdrop; content sits in an inner surface.
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      if (latest.current.dismissible && event.target === event.currentTarget) requestClose();
    },
  };
  return { ref, dialogProps, requestClose };
}
