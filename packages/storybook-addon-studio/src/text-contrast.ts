import { useEffect, useState } from "react";
import { parseHex, relativeLuminance, type Rgba } from "@uxms/validation-engine";

export interface TextContrastTarget { selector: string; expandedText?: boolean }
export interface TextBackdrop { background?: Rgba; large: boolean; reason?: string; note?: string }
export interface TextContrast { ratio?: number; rating: "AAA" | "AA" | "Fail" | "N/A"; description: string }

function over(front: Rgba, back: Rgba): Rgba {
  const a = front.a + back.a * (1 - front.a);
  if (!a) return { r: 0, g: 0, b: 0, a: 0 };
  const channel = (key: "r" | "g" | "b") => (front[key] * front.a + back[key] * back.a * (1 - front.a)) / a;
  return { r: channel("r"), g: channel("g"), b: channel("b"), a };
}

function cssColor(value: string): Rgba | undefined {
  const hex = parseHex(value);
  if (hex) return hex;
  const match = /^rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/.exec(value);
  return match ? { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: Number(match[4] ?? 1) } : undefined;
}

export function textBackdrop(element: Element, expandedText = false): TextBackdrop {
  const view = element.ownerDocument.defaultView!;
  const text = view.getComputedStyle(element);
  const size = parseFloat(text.fontSize);
  const large = size >= 24 || size * 3 >= 56 && Number(text.fontWeight) >= 700;
  let background: Rgba = { r: 0, g: 0, b: 0, a: 0 };
  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    const collapsed = expandedText && node.closest("[hidden]") !== null && style.opacity === "0";
    if (!collapsed && style.opacity !== "" && Number(style.opacity) < 1 || style.filter !== "none" && style.filter !== "" || style.mixBlendMode && style.mixBlendMode !== "normal") {
      return { large, reason: "Contrast unavailable for opacity, filters or blend modes." };
    }
    // Measurement dots belong to the editor, not the component's design surface.
    if (background.a < 1 && !node.classList.contains("uxms-measurement-plot")) {
      if (style.backgroundImage && style.backgroundImage !== "none") return { large, reason: "Contrast unavailable over an image or gradient." };
      const color = cssColor(style.backgroundColor);
      if (!color) return { large, reason: "Unsupported background color." };
      background = over(background, color);
    }
  }
  return background.a === 1 ? { background, large, ...(expandedText && element.closest("[hidden]") ? { note: "Expanded text; content is currently collapsed." } : {}) } : { large, reason: "No opaque preview background is available." };
}

export function textContrast(foreground: string, backdrop: TextBackdrop | undefined): TextContrast {
  const color = parseHex(foreground);
  if (!color) return { rating: "N/A", description: "Unsupported text color; contrast is unavailable." };
  if (!backdrop?.background) return { rating: "N/A", description: backdrop?.reason ?? "Waiting for the text preview background." };
  const fg = relativeLuminance(over(color, backdrop.background)), bg = relativeLuminance(backdrop.background);
  const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  const minimum = backdrop.large ? 3 : 4.5;
  const rating = ratio >= (backdrop.large ? 4.5 : 7) ? "AAA" : ratio >= minimum ? "AA" : "Fail";
  return { ratio, rating, description: `${rating} · ${ratio.toFixed(3)}:1 against the current preview background; AA requires ${minimum}:1${backdrop.large ? " for large text" : ""}.${backdrop.note ? ` ${backdrop.note}` : ""}` };
}

export function useTextBackdrops(selectors: Record<string, TextContrastTarget>, storyId: string): Record<string, TextBackdrop> {
  const [state, setState] = useState<{ storyId: string; values: Record<string, TextBackdrop> }>({ storyId, values: {} });
  const signature = JSON.stringify(selectors);
  useEffect(() => {
    if (!Object.keys(selectors).length) return;
    let frame: HTMLIFrameElement | null = null, observer: MutationObserver | undefined, resize: ResizeObserver | undefined;
    let raf = 0, stopped = false;
    let detach = () => {};
    const sample = () => {
      const doc = frame?.contentDocument;
      if (!doc) return;
      const values = Object.fromEntries(Object.entries(selectors).map(([key, target]) => {
        const element = doc.querySelector(target.selector);
        return [key, element ? textBackdrop(element, target.expandedText) : { large: false, reason: "Text preview is not available." }];
      }));
      setState(previous => previous.storyId === storyId && JSON.stringify(previous.values) === JSON.stringify(values) ? previous : { storyId, values });
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sample); };
    const connect = () => {
      observer?.disconnect(); resize?.disconnect(); detach();
      const doc = frame?.contentDocument;
      if (!doc?.body) return;
      observer = new MutationObserver(schedule);
      observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
      resize = new ResizeObserver(schedule); resize.observe(doc.documentElement);
      const events = ["pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout", "transitionend", "animationend"];
      events.forEach(event => doc.addEventListener(event, schedule, true));
      doc.fonts?.addEventListener("loadingdone", schedule);
      detach = () => { events.forEach(event => doc.removeEventListener(event, schedule, true)); doc.fonts?.removeEventListener("loadingdone", schedule); };
      schedule();
    };
    const find = () => {
      if (stopped) return;
      frame = document.querySelector<HTMLIFrameElement>("#storybook-preview-iframe");
      if (!frame) { raf = requestAnimationFrame(find); return; }
      frame.addEventListener("load", connect); connect();
    };
    find();
    return () => { stopped = true; cancelAnimationFrame(raf); observer?.disconnect(); resize?.disconnect(); detach(); frame?.removeEventListener("load", connect); };
  // Selectors are declarative metadata, not authored values.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, storyId]);
  return state.storyId === storyId ? state.values : {};
}
