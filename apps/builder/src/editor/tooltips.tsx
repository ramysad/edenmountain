import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import "./tooltips.css";

/**
 * Hover help for Builder chrome, one tooltip at a time (WCAG 1.4.13). An element with `data-tip`, or a plain `title`
 * (taken over while hovered so the browser's own tooltip never doubles it), shows its text after a short hover and
 * at once on keyboard focus. It stays while the pointer is over the element or the tooltip, and Escape or a click
 * dismisses it. `data-tip-title`, `data-tip-meta` and `data-tip-hint` turn it into a documentation card; the nearest
 * `data-tip-placement` (top, bottom, left, right) is the preferred side.
 */
export type TipSide = "top" | "bottom" | "left" | "right";

export interface TipContent {
  text: string;
  side: TipSide;
  title?: string;
  meta?: string;
  hint?: string;
}

export const TIP_DELAY = 400;
/** After a tooltip closes, the next one within this time opens at once, as when moving along a toolbar. */
const WARM_MS = 800;
/** Grace period to move the pointer from the element onto its tooltip. */
const HIDE_MS = 150;
const GAP = 8;
const MARGIN = 8;
const SIDES: readonly TipSide[] = ["top", "bottom", "left", "right"];
const OPPOSITE: Record<TipSide, TipSide> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const TRIGGER = "[data-tip], [title], [data-tip-native]";
const WATCHED = ["title", "data-tip", "data-tip-title", "data-tip-meta", "data-tip-hint"];

const clean = (value: string | null | undefined) => value?.replace(/\s+/g, " ").trim() ?? "";

/** The tooltip an element asks for, if any. */
export function readTip(element: Element): TipContent | undefined {
  const data = element instanceof HTMLElement ? element.dataset : undefined;
  const text = (data?.tip ?? element.getAttribute("title") ?? data?.tipNative ?? "").trim();
  if (!text) return undefined;
  // Options in a list open beside it, so a tooltip never covers the next option.
  const container = element.closest<HTMLElement>("[data-tip-placement], [role='listbox'], [role='menu']");
  const preferred = container?.dataset.tipPlacement ?? (container ? "right" : undefined);
  return {
    text,
    side: SIDES.includes(preferred as TipSide) ? (preferred as TipSide) : "top",
    ...(data?.tipTitle ? { title: data.tipTitle } : {}),
    ...(data?.tipMeta ? { meta: data.tipMeta } : {}),
    ...(data?.tipHint ? { hint: data.tipHint } : {}),
  };
}

/**
 * Where a tooltip of `size` goes beside `anchor`: the preferred side, else the opposite one, else whichever fits,
 * kept inside the viewport. `scale` counter-scales it on a zoomed canvas.
 */
export function placeTip(anchor: { left: number; top: number; right: number; bottom: number }, size: { width: number; height: number }, side: TipSide, viewport: { width: number; height: number }, scale = 1): { left: number; top: number; side: TipSide } {
  const gap = GAP * scale;
  const margin = MARGIN * scale;
  const width = size.width * scale;
  const height = size.height * scale;
  const centerX = (anchor.left + anchor.right) / 2;
  const centerY = (anchor.top + anchor.bottom) / 2;
  // A card much taller than its row starts level with it, so the pointer can slide straight across onto it.
  const sideTop = height > (anchor.bottom - anchor.top) * 2 ? anchor.top - 4 * scale : centerY - height / 2;
  const at = (candidate: TipSide) =>
    candidate === "top" ? { left: centerX - width / 2, top: anchor.top - gap - height }
    : candidate === "bottom" ? { left: centerX - width / 2, top: anchor.bottom + gap }
    : candidate === "left" ? { left: anchor.left - gap - width, top: sideTop }
    : { left: anchor.right + gap, top: sideTop };
  const fits = (candidate: TipSide) => {
    const point = at(candidate);
    return candidate === "top" ? point.top >= margin
      : candidate === "bottom" ? point.top + height <= viewport.height - margin
      : candidate === "left" ? point.left >= margin
      : point.left + width <= viewport.width - margin;
  };
  const order = [side, OPPOSITE[side], ...SIDES.filter((candidate) => candidate !== side && candidate !== OPPOSITE[side])];
  const chosen = order.find(fits) ?? side;
  const point = at(chosen);
  const clamp = (value: number, room: number) => Math.min(Math.max(value, margin), Math.max(margin, room - margin));
  return { side: chosen, left: clamp(point.left, viewport.width - width), top: clamp(point.top, viewport.height - height) };
}

function addToken(element: Element, attribute: string, token: string) {
  const tokens = (element.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean);
  if (!tokens.includes(token)) element.setAttribute(attribute, [...tokens, token].join(" "));
}

function removeToken(element: Element, attribute: string, token: string) {
  const tokens = (element.getAttribute(attribute) ?? "").split(/\s+/).filter((entry) => entry && entry !== token);
  if (tokens.length) element.setAttribute(attribute, tokens.join(" "));
  else element.removeAttribute(attribute);
}

function hasOwnName(element: HTMLElement): boolean {
  if (clean(element.getAttribute("aria-label")) || element.hasAttribute("aria-labelledby") || clean(element.textContent)) return true;
  return (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && Boolean(element.labels?.length);
}

/** Elements a title can name; generic ones (span, div) take no accessible name. */
const NAMEABLE = "button, a[href], input, select, textarea, summary, [role]:not([role='generic']):not([role='presentation']):not([role='none'])";

/** A `title` set aside while its tooltip is up; the name and description it gave are kept meanwhile. */
interface Borrowed {
  element: HTMLElement;
  title?: string;
  label?: string;
  describes: boolean;
}

function takeTitle(borrowed: Borrowed) {
  const { element } = borrowed;
  const title = element.getAttribute("title");
  if (title === null) return;
  borrowed.title = title;
  element.setAttribute("data-tip-native", title);
  element.removeAttribute("title");
  const named = borrowed.label !== undefined ? element.getAttribute("aria-label") === borrowed.label : !hasOwnName(element);
  if (named && element.matches(NAMEABLE)) {
    element.setAttribute("aria-label", title);
    borrowed.label = title;
  }
}

function giveBack(borrowed: Borrowed, tipId: string) {
  const { element } = borrowed;
  if (borrowed.title !== undefined) {
    // A title React set meanwhile wins over the one taken.
    if (!element.hasAttribute("title")) element.setAttribute("title", element.getAttribute("data-tip-native") ?? borrowed.title);
    element.removeAttribute("data-tip-native");
  }
  if (borrowed.label !== undefined && element.getAttribute("aria-label") === borrowed.label) element.removeAttribute("aria-label");
  if (borrowed.describes) removeToken(element, "aria-describedby", tipId);
}

interface Shown {
  target: HTMLElement;
  content: TipContent;
}

interface LayerState {
  borrowed?: Borrowed;
  shown?: Shown;
  via: "pointer" | "focus";
  showTimer?: number;
  hideTimer?: number;
  hiddenAt: number;
  /** Dismissed with Escape or a click: it stays closed until the pointer or focus leaves it. */
  dismissed?: HTMLElement;
  keyboard: boolean;
}

/**
 * Mount once per document. `scope` limits it to matching chrome (the canvas keeps page content's own titles);
 * `scale` counter-scales tooltips on a zoomed canvas.
 */
export function TooltipLayer({ scope, scale = 1 }: { scope?: string; scale?: number }) {
  const tipId = `ed-tip-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const [shown, setShown] = useState<Shown | undefined>();
  const [position, setPosition] = useState<{ left: number; top: number; side: TipSide } | undefined>();
  const bubble = useRef<HTMLDivElement>(null);
  const live = useRef<LayerState>({ via: "pointer", hiddenAt: 0, keyboard: false });

  useEffect(() => {
    const state = live.current;
    const clearTimers = () => {
      window.clearTimeout(state.showTimer);
      window.clearTimeout(state.hideTimer);
    };
    const triggerOf = (node: EventTarget | null): HTMLElement | undefined => {
      if (!(node instanceof Element) || bubble.current?.contains(node)) return undefined;
      const element = node.closest<HTMLElement>(TRIGGER);
      if (!element || element.tagName === "IFRAME" || element.closest("[data-tip-off]")) return undefined;
      if (scope && !element.closest(scope)) return undefined;
      return readTip(element) ? element : undefined;
    };
    const close = () => {
      clearTimers();
      if (state.borrowed) giveBack(state.borrowed, tipId);
      state.borrowed = undefined;
      if (state.shown) state.hiddenAt = Date.now();
      state.shown = undefined;
      setShown(undefined);
    };
    const reveal = (target: HTMLElement) => {
      const content = readTip(target);
      const borrowed = state.borrowed;
      if (!content || borrowed?.element !== target) return;
      // A title also described the element: the visible tooltip does while it is up.
      if (borrowed.title !== undefined && !borrowed.describes && clean(content.text) !== clean(target.getAttribute("aria-label") ?? target.textContent)) {
        addToken(target, "aria-describedby", tipId);
        borrowed.describes = true;
      }
      state.shown = { target, content };
      setPosition(undefined);
      setShown(state.shown);
    };
    const open = (target: HTMLElement, via: "pointer" | "focus") => {
      clearTimers();
      if (state.borrowed?.element !== target) {
        if (state.borrowed) giveBack(state.borrowed, tipId);
        state.borrowed = { element: target, describes: false };
        takeTitle(state.borrowed);
      }
      state.via = via;
      const warm = Boolean(state.shown) || Date.now() - state.hiddenAt < WARM_MS;
      if (via === "focus" || warm) reveal(target);
      else state.showTimer = window.setTimeout(() => reveal(target), TIP_DELAY);
    };
    const closeSoon = () => {
      window.clearTimeout(state.showTimer);
      if (!state.shown) close();
      else {
        window.clearTimeout(state.hideTimer);
        state.hideTimer = window.setTimeout(close, HIDE_MS);
      }
    };

    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons) return;
      const node = event.target as Node;
      if (bubble.current?.contains(node)) {
        window.clearTimeout(state.hideTimer);
        return;
      }
      if (state.dismissed && !state.dismissed.contains(node)) state.dismissed = undefined;
      const trigger = triggerOf(node);
      if (trigger && trigger === state.dismissed) return;
      if (trigger && trigger === state.borrowed?.element) {
        window.clearTimeout(state.hideTimer);
        return;
      }
      if (trigger) open(trigger, "pointer");
      else if (state.borrowed && state.via === "pointer") closeSoon();
    };
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget && state.via === "pointer") closeSoon();
    };
    const onDown = (event: PointerEvent) => {
      state.keyboard = false;
      const trigger = triggerOf(event.target);
      if (state.borrowed) close();
      state.dismissed = trigger;
    };
    const onFocus = (event: FocusEvent) => {
      if (!state.keyboard) return;
      const trigger = triggerOf(event.target);
      if (trigger && trigger === event.target && trigger !== state.dismissed) open(trigger, "focus");
    };
    const onBlur = (event: FocusEvent) => {
      if (state.dismissed === event.target) state.dismissed = undefined;
      if (state.via === "focus" && state.borrowed?.element === event.target) close();
    };
    const onKey = (event: KeyboardEvent) => {
      state.keyboard = true;
      if (event.key !== "Escape" || !state.borrowed) return;
      const wasShown = Boolean(state.shown);
      state.dismissed = state.borrowed.element;
      close();
      // Only the tooltip closes; the next Escape reaches the editor (clear selection, close a menu).
      if (wasShown) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onScroll = () => {
      if (state.borrowed) close();
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") close();
    };

    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
      close();
    };
  }, [scope, tipId]);

  // A shown element that re-renders keeps its tooltip current; one that leaves the page takes it along.
  useEffect(() => {
    if (!shown) return;
    const state = live.current;
    const observer = new MutationObserver(() => {
      if (state.borrowed?.element === shown.target && shown.target.hasAttribute("title")) takeTitle(state.borrowed);
      const content = readTip(shown.target);
      if (content && JSON.stringify(content) !== JSON.stringify(shown.content)) {
        state.shown = { target: shown.target, content };
        setShown(state.shown);
      }
    });
    observer.observe(shown.target, { attributes: true, attributeFilter: WATCHED });
    const detached = window.setInterval(() => {
      if (shown.target.isConnected) return;
      if (state.borrowed) giveBack(state.borrowed, tipId);
      state.borrowed = undefined;
      state.shown = undefined;
      setShown(undefined);
    }, 300);
    return () => {
      observer.disconnect();
      window.clearInterval(detached);
    };
  }, [shown, tipId]);

  useLayoutEffect(() => {
    if (!shown || !bubble.current) return;
    const rect = shown.target.getBoundingClientRect();
    setPosition(placeTip(rect, { width: bubble.current.offsetWidth, height: bubble.current.offsetHeight }, shown.content.side, { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight }, scale));
  }, [shown, scale]);

  if (!shown) return null;
  const { content } = shown;
  const style: CSSProperties = {
    left: position?.left ?? 0,
    top: position?.top ?? 0,
    ...(position ? {} : { visibility: "hidden" }),
    ...(scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: "0 0" } : {}),
  };
  // Inside a modal dialog the tooltip must sit in the dialog, above its backdrop.
  const container = shown.target.closest("dialog[open]") ?? document.body;
  return createPortal(
    <div ref={bubble} id={tipId} role="tooltip" className={content.title ? "ed-tip ed-tip--doc" : "ed-tip"} data-side={position?.side ?? content.side} style={style}>
      {content.title ? <strong className="ed-tip__title">{content.title}</strong> : null}
      {content.meta ? <span className="ed-tip__meta">{content.meta}</span> : null}
      <span className="ed-tip__text">{content.text}</span>
      {content.hint ? <span className="ed-tip__hint">{content.hint}</span> : null}
    </div>,
    container,
  );
}
