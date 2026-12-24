import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  items?: AccordionItem[];
  /** Heading element wrapping each header button. */
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  /** Allow several panels open at once. */
  multiple?: boolean;
  /** Open the first panel initially (when no defaultValue is given). */
  initiallyOpen?: boolean;
  /** Controlled open item ids (use with onValueChange). */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (open: string[]) => void;
  /** Header height, padding, type step and indicator size from the sm/md/lg foundations. */
  size?: "sm" | "md" | "lg";
  /** Decorative indicator: a semantic alias or native Lucide name, e.g. "nav.chevron-down" or "lucide:plus". */
  indicatorIcon?: string;
  /** Indicator before (start) or after (end) the heading text. */
  indicatorPosition?: "start" | "end";
  shape?: string;
  bordered?: boolean;
  divided?: boolean;
  recipe?: string;
}

export const DEFAULT_ACCORDION_ITEMS: AccordionItem[] = [
  { id: "delivery", title: "How long does delivery take?", content: "Standard delivery takes 3–5 working days. Express orders placed before 2 pm arrive the next working day." },
  { id: "returns", title: "Can I return an item?", content: "Yes. Return unused items within 30 days for a full refund; the return label is free." },
  { id: "international", title: "Do you ship internationally?", content: "We ship to 40 countries. Duties are calculated at checkout so there are no surprises on delivery." },
];

/**
 * WAI-ARIA accordion: each header is a heading containing a button (aria-expanded, aria-controls) for a
 * labelled panel. Arrow Up/Down move between headers (wrapping), Home and End jump to the first and last.
 */
export function Accordion({ items = DEFAULT_ACCORDION_ITEMS, headingLevel, multiple, initiallyOpen, value, defaultValue, onValueChange, size, indicatorIcon, indicatorPosition, shape, bordered, divided, recipe, className, style, ...rest }: AccordionProps) {
  const { values, style: tokens } = useComponentProps("accordion", definedProps({ headingLevel, multiple, initiallyOpen, size, indicatorIcon, indicatorPosition, shape, bordered, divided }), recipe);
  const baseId = `uxms-accordion${useId().replace(/:/g, "")}`;
  const allowMultiple = values["multiple"] === true;
  const initial = defaultValue ?? (values["initiallyOpen"] === true && items[0] ? [items[0].id] : []);
  const initialKey = initial.join("\u0000");
  const [internal, setInternal] = useState<string[]>(initial);
  useEffect(() => {
    if (value === undefined) setInternal(initialKey ? initialKey.split("\u0000") : []);
    // Re-apply when the initial state (e.g. the Studio toggle) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);
  const openIds = value ?? internal;
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const Heading = ((values["headingLevel"] as string) || "h3") as "h3";

  const toggle = (id: string) => {
    const isOpen = openIds.includes(id);
    const next = isOpen ? openIds.filter((open) => open !== id) : allowMultiple ? [...openIds, id] : [id];
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.classList.contains("uxms-accordion__trigger")) return;
    const enabled = items.filter((item) => !item.disabled);
    const index = enabled.findIndex((item) => buttons.current.get(item.id) === target);
    if (index < 0) return;
    let next: AccordionItem | undefined;
    if (event.key === "ArrowDown") next = enabled[(index + 1) % enabled.length];
    else if (event.key === "ArrowUp") next = enabled[(index - 1 + enabled.length) % enabled.length];
    else if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled.at(-1);
    if (!next) return;
    event.preventDefault();
    buttons.current.get(next.id)?.focus();
  };

  // Landmark regions only while there are few panels (APG: avoid region proliferation).
  const useRegions = items.length <= 6;

  return (
    <div {...rest} className={cx("uxms-accordion", className)} style={mergeStyle(tokens, style)} onKeyDown={onKeyDown}
      data-size={values["size"] as string} data-indicator={values["indicatorPosition"] as string}
      data-bordered={values["bordered"] === true} data-divided={values["divided"] === true}>
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const triggerId = `${baseId}-${item.id}-trigger`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div key={item.id} className="uxms-accordion__item" data-state={isOpen ? "open" : "closed"}>
            <Heading className="uxms-accordion__heading">
              <button
                ref={(element) => {
                  if (element) buttons.current.set(item.id, element);
                  else buttons.current.delete(item.id);
                }}
                type="button"
                id={triggerId}
                className="uxms-accordion__trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                disabled={item.disabled}
                onClick={() => toggle(item.id)}
              >
                <span className="uxms-accordion__title">{item.title}</span>
                <Icon name={(values["indicatorIcon"] as string) || "nav.chevron-down"} size="1.25em" className="uxms-accordion__chevron" />
              </button>
            </Heading>
            <div id={panelId} role={useRegions ? "region" : undefined} aria-labelledby={useRegions ? triggerId : undefined} className="uxms-accordion__panel" hidden={!isOpen}>
              <div className="uxms-accordion__content">{item.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
