import { createContext, useContext, useId, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { VisuallyHidden } from "../primitives-layout/VisuallyHidden.js";
import { useIsomorphicLayoutEffect } from "../primitives-navigation/internal.js";

/** Internal helpers shared by the templates family (not re-exported from the package). */
export { cx, mergeStyle } from "../primitives-display/internal.js";
export { useIsomorphicLayoutEffect };
export { headingTag, remInPx, useElementWidth } from "../complex-navigation/internal.js";
export { useOpenState } from "../primitives-navigation/internal.js";

/** True inside the main region of a template, so nested templates do not render a second <main> or skip link. */
const InsideTemplateMain = createContext(false);

/** Wraps the content of a template's main region. */
export function TemplateMainScope({ children }: { children?: ReactNode }) {
  return <InsideTemplateMain.Provider value={true}>{children}</InsideTemplateMain.Provider>;
}

/**
 * The main region of a template: `<main id tabIndex={-1}>` (the skip-link target) on its own, or a plain `<div>`
 * when the template is nested inside another template's main region (e.g. a DashboardLayout in an AppShell).
 */
export function useTemplateMain(prefix: string, mainId: string | undefined) {
  const nested = useContext(InsideTemplateMain);
  const generated = `uxms-${prefix}${useId().replace(/:/g, "")}-main`;
  const id = mainId ?? generated;
  const props = nested ? { id: mainId } : { id, tabIndex: -1 };
  return { nested, id, Main: (nested ? "div" : "main") as "div" | "main", props };
}

/** Skip link revealed on focus (VisuallyHidden focusable); moves focus to the main region. */
export function SkipLink({ targetId, label }: { targetId: string; label: string }) {
  if (!label) return null;
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(targetId);
    if (!target) return;
    // Focus (not only scroll) so the next Tab continues inside the main content in every browser.
    event.preventDefault();
    target.focus();
  };
  return (
    <VisuallyHidden focusable className="uxms-template-skip-link">
      <a href={`#${targetId}`} onClick={onClick}>
        {label}
      </a>
    </VisuallyHidden>
  );
}

/** Rendered block size of an element in px (undefined until measured and where ResizeObserver is unavailable). */
export function useBlockSize(ref: RefObject<HTMLElement | null>, active = true): number | undefined {
  const [size, setSize] = useState<number | undefined>(undefined);
  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element || !active || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const next = Math.round(element.getBoundingClientRect().height);
      setSize((current) => (current === next ? current : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, active]);
  return active ? size : undefined;
}

/** True when a slot holds something to render (false, null, undefined and "" are empty). */
export function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== "";
}
