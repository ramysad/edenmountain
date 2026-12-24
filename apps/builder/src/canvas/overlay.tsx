import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { nodeRect } from "./dnd.js";

/**
 * Editor chrome drawn over the page: hover and selection outlines, the selection toolbar and the
 * drop indicator. It lives outside the design-system scope so token edits never restyle it, and it
 * re-measures on scroll, resize and layout changes.
 */
export interface OverlayTarget {
  marker: string;
  label: string;
}

export interface OverlayProps {
  hover?: OverlayTarget | undefined;
  selection?: OverlayTarget | undefined;
  drop?: { rect: DOMRect; kind: "line" | "region" } | undefined;
  refused?: string | undefined;
  /** Bumps on every document change so outlines follow re-rendered nodes. */
  version: number;
  toolbar?: ReactNode;
  rtl: boolean;
  /** Canvas zoom; chrome is counter-scaled so it keeps its size on screen. */
  zoom: number;
}

function useLayoutTick(active: boolean): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setTick((value) => value + 1);
      });
    };
    // rAF pauses in hidden documents; a slow timer keeps outlines correct after fonts or images load.
    const timer = window.setInterval(() => setTick((value) => value + 1), 400);
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      resize.disconnect();
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [active]);
  return tick;
}

const sameRect = (a: DOMRect | undefined, b: DOMRect | undefined) => a?.x === b?.x && a?.y === b?.y && a?.width === b?.width && a?.height === b?.height;

function useMarkerRect(marker: string | undefined, tick: number): DOMRect | undefined {
  const [rect, setRect] = useState<DOMRect | undefined>();
  useLayoutEffect(() => {
    const next = marker ? nodeRect(marker) : undefined;
    setRect((current) => (sameRect(current, next) ? current : next));
  }, [marker, tick]);
  return rect;
}

const box = (rect: DOMRect) => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });

export function Overlay({ hover, selection, drop, refused, version, toolbar, rtl, zoom }: OverlayProps) {
  const tick = useLayoutTick(Boolean(hover || selection || drop));
  const hoverRect = useMarkerRect(hover && hover.marker !== selection?.marker ? hover.marker : undefined, tick + version);
  const selectionRect = useMarkerRect(selection?.marker, tick + version);
  const inverse = zoom > 0 && zoom < 1 ? 1 / zoom : 1;
  const chrome = inverse !== 1 ? { transform: `scale(${inverse})`, transformOrigin: rtl ? "top right" : "top left" } : {};
  // The toolbar sits above the selection, or inside its top edge near the top of the viewport.
  const lift = 34 * inverse;
  const toolbarTop = selectionRect ? (selectionRect.top > lift + 6 ? selectionRect.top - lift : Math.max(4, selectionRect.top + 4)) : 0;
  const toolbarSide = selectionRect ? (rtl ? { right: Math.max(4, window.innerWidth - selectionRect.right) } : { left: Math.max(4, selectionRect.left) }) : {};
  return (
    <div className="edc-overlay" aria-hidden={toolbar ? undefined : true}>
      {hoverRect && hover ? (
        <div className="edc-outline edc-outline--hover" style={box(hoverRect)}>
          <span className="edc-outline__label" style={chrome}>{hover.label}</span>
        </div>
      ) : null}
      {selectionRect && selection ? <div className="edc-outline edc-outline--selected" style={box(selectionRect)} /> : null}
      {selectionRect && toolbar ? (
        <div className="edc-toolbar" role="toolbar" aria-label={`${selection?.label ?? "Selection"} actions`} style={{ top: toolbarTop, ...toolbarSide, ...chrome }}>
          {toolbar}
        </div>
      ) : null}
      {drop ? <div className={`edc-drop edc-drop--${drop.kind}`} style={box(drop.rect)} /> : null}
      {refused ? (
        <div className="edc-refused" role="status" style={inverse !== 1 ? { transform: `scale(${inverse})`, transformOrigin: "bottom center" } : undefined}>
          {refused}
        </div>
      ) : null}
    </div>
  );
}
