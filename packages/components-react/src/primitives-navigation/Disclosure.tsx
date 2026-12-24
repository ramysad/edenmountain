import { useEffect, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface DisclosureProps extends Omit<HTMLAttributes<HTMLDivElement>, "onToggle"> {
  /** Button text naming what is shown or hidden. */
  label?: string;
  tone?: string;
  shape?: string;
  /** Start expanded (schema); the button still toggles it. */
  initiallyOpen?: boolean;
  /** Controlled state (use with onExpandedChange). */
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  children?: ReactNode;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

/** WAI-ARIA disclosure: a button with aria-expanded and aria-controls that shows and hides one region. */
export function Disclosure({ label, tone, shape, initiallyOpen, expanded, defaultExpanded, onExpandedChange, children, fullWidth, recipe, className, style, ...rest }: DisclosureProps) {
  const { values, style: tokens } = useComponentProps("disclosure", definedProps({ label, tone, shape, initiallyOpen, fullWidth }), recipe);
  const contentId = `uxms-disclosure${useId().replace(/:/g, "")}-content`;
  const initial = defaultExpanded ?? values["initiallyOpen"] === true;
  const [internal, setInternal] = useState(initial);
  useEffect(() => setInternal(initial), [initial]);
  const isOpen = expanded ?? internal;

  const toggle = () => {
    if (expanded === undefined) setInternal(!isOpen);
    onExpandedChange?.(!isOpen);
  };

  return (
    <div {...rest} className={cx("uxms-disclosure", className)} style={mergeStyle(tokens, style)} data-state={isOpen ? "open" : "closed"} data-full-width={values["fullWidth"] === true || undefined}>
      <button type="button" className="uxms-disclosure__trigger" aria-expanded={isOpen} aria-controls={contentId} onClick={toggle}>
        <Icon name="nav.chevron-down" size="md" className="uxms-disclosure__chevron" />
        <span className="uxms-disclosure__label">{values["label"] as string}</span>
      </button>
      <div id={contentId} className="uxms-disclosure__content" hidden={!isOpen}>
        {children ?? <p>Order #48213 · 3 items · Ships from the Dubai warehouse.</p>}
      </div>
    </div>
  );
}
