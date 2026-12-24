import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "./Icon.js";
import { definedProps, useComponentProps } from "./runtime.js";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
  icon?: string;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  /** Controlled selected tab id (use with onChange). */
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Accessible name of the tab list. */
  label?: string;
  tabsVariant?: "line" | "pill" | "enclosed";
  size?: "sm" | "md" | "lg";
  tone?: string;
  shape?: string;
  fullWidth?: boolean;
  /** Below 24rem of available width the tab list becomes a native select. */
  adaptive?: boolean;
  /** Show each item's icon. Optional; tabs without an icon are unaffected. */
  tabIcons?: boolean;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
}

/** WAI-ARIA tabs with automatic activation and roving focus; arrow keys follow the reading direction. */
export function Tabs({ items, value, defaultValue, onChange, label, tabsVariant, size, tone, shape, fullWidth, adaptive, tabIcons, recipe, className, style }: TabsProps) {
  const { values, style: tokens } = useComponentProps("tabs", definedProps({ label, tabsVariant, size, tone, shape, fullWidth, adaptive, tabIcons }), recipe);
  const showIcons = values["tabIcons"] !== false;
  const baseId = useId();
  const enabled = items.filter((item) => !item.disabled);
  const [internal, setInternal] = useState(defaultValue ?? enabled[0]?.id ?? "");
  const selected = value ?? internal;
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const [focusRequest, setFocusRequest] = useState<string | undefined>();
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // The indicator is one element moved under the selected tab; it stays still on the first paint and slides afterwards.
  const variantValue = values["tabsVariant"] as string;
  const sizeValue = values["size"] as string;
  const fullWidthValue = values["fullWidth"] === true;
  useLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const place = () => {
      const tab = tabRefs.current.get(selected);
      if (!tab || tab.offsetWidth === 0) {
        indicator.style.opacity = "0";
        return;
      }
      indicator.style.setProperty("--_x", `${tab.offsetLeft}px`);
      indicator.style.setProperty("--_y", `${tab.offsetTop}px`);
      indicator.style.setProperty("--_w", `${tab.offsetWidth}px`);
      indicator.style.setProperty("--_h", `${tab.offsetHeight}px`);
      indicator.style.opacity = "";
      indicator.dataset["ready"] = "";
    };
    place();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    observer?.observe(list);
    return () => observer?.disconnect();
  }, [selected, items, variantValue, sizeValue, fullWidthValue, showIcons]);

  useEffect(() => {
    if (focusRequest) tabRefs.current.get(focusRequest)?.focus();
  }, [focusRequest]);

  const select = (id: string, focus = false) => {
    if (value === undefined) setInternal(id);
    if (id !== selected) onChange?.(id);
    if (focus) setFocusRequest(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const index = enabled.findIndex((item) => item.id === selected);
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    let next: TabItem | undefined;
    if (step !== undefined) next = enabled[(index + step + enabled.length) % enabled.length];
    else if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled.at(-1);
    if (!next) return;
    event.preventDefault();
    select(next.id, true);
  };

  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = (id: string) => `${baseId}-panel-${id}`;
  const accessibleName = values["label"] as string;
  const selectedIcon = showIcons ? items.find((item) => item.id === selected)?.icon : undefined;

  return (
    <div
      className={["uxms-tabs", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-variant={values["tabsVariant"] as string}
      data-size={values["size"] as string}
      data-full-width={values["fullWidth"] === true || undefined}
      data-adaptive={values["adaptive"] === true || undefined}
    >
      <div className="uxms-tabs__nav">
        <div className="uxms-tabs__list" ref={listRef} role="tablist" aria-label={accessibleName} onKeyDown={onKeyDown}>
          <span className="uxms-tabs__indicator" ref={indicatorRef} aria-hidden="true" />
          {items.map((item) => {
            const isSelected = item.id === selected;
            return (
              <button
                key={item.id}
                ref={(element) => {
                  if (element) tabRefs.current.set(item.id, element);
                  else tabRefs.current.delete(item.id);
                }}
                type="button"
                role="tab"
                id={tabId(item.id)}
                className="uxms-tabs__tab"
                aria-selected={isSelected}
                aria-controls={panelId(item.id)}
                tabIndex={isSelected ? 0 : -1}
                disabled={item.disabled}
                onClick={() => select(item.id)}
              >
                {showIcons && item.icon && <Icon name={item.icon} />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        {values["adaptive"] === true && (
          <div className="uxms-select uxms-tabs__select" data-size={values["size"] as string} data-has-icon={selectedIcon ? "" : undefined}>
            <div className="uxms-select__control">
              {selectedIcon && <Icon name={selectedIcon} className="uxms-tabs__select-icon" />}
              <select className="uxms-select__field" aria-label={accessibleName} value={selected} onChange={(event) => select(event.target.value)}>
                {items.map((item) => <option key={item.id} value={item.id} disabled={item.disabled}>{item.label}</option>)}
              </select>
              <Icon name="nav.chevron-down" className="uxms-select__chevron" />
            </div>
          </div>
        )}
      </div>
      {items.map((item) => (
        <div key={item.id} role="tabpanel" id={panelId(item.id)} aria-labelledby={tabId(item.id)} className="uxms-tabs__panel" hidden={item.id !== selected} tabIndex={0}>
          {item.content}
        </div>
      ))}
    </div>
  );
}
