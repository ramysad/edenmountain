import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type HTMLAttributes, type KeyboardEvent } from "react";
import { Icon } from "../Icon.js";
import { Badge } from "../primitives-display/Badge.js";
import { Label } from "../primitives-forms/Label.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useControllableState, useOutsidePointerDown, useScrollActiveIntoView, type CompositeSize } from "./internal.js";

export interface SavedView {
  id: string;
  label: string;
  description?: string;
  /** Shared with the team; shown with a "Shared" badge. */
  shared?: boolean;
  /** The default view; shown with a star. */
  default?: boolean;
}

export interface SavedViewSelectorProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  label?: string;
  labelHidden?: boolean;
  size?: CompositeSize;
  shape?: string;
  disabled?: boolean;
  views?: SavedView[];
  /** Id of the selected view (defaults to the default view, else the first). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string, view: SavedView) => void;
  /** Adds the "Save current view…" action. */
  onSaveView?: () => void;
  /** Adds the "Manage views" action. */
  onManageViews?: () => void;
  saveLabel?: string;
  manageLabel?: string;
  viewsGroupLabel?: string;
  actionsGroupLabel?: string;
  sharedLabel?: string;
  defaultLabel?: string;
  placeholder?: string;
  recipe?: string;
}

export const SAMPLE_VIEWS: readonly SavedView[] = [
  { id: "all", label: "All projects", default: true },
  { id: "mine", label: "Assigned to me" },
  { id: "q3", label: "Q3 launches", description: "Due this quarter", shared: true },
  { id: "at-risk", label: "At risk", description: "Blocked or overdue", shared: true },
];

type Item = { kind: "view"; view: SavedView } | { kind: "action"; id: "save" | "manage"; label: string };
const PAGE = 10;
const TYPEAHEAD_RESET_MS = 500;

/**
 * WAI-ARIA select-only combobox for saved views. Closed: Down/Up/Enter/Space open it, Home/End open at the
 * ends and typing jumps to a matching view. Open: arrows (no wrap), Home/End and Page Up/Down move the active
 * option; Enter, Space, Alt+Up and Tab choose it; Escape closes. Actions sit in their own group and run
 * their callbacks without changing the view.
 */
export function SavedViewSelector({
  label,
  labelHidden,
  size,
  shape,
  disabled,
  views,
  value,
  defaultValue,
  onValueChange,
  onSaveView,
  onManageViews,
  saveLabel = "Save current view…",
  manageLabel = "Manage views",
  viewsGroupLabel = "Saved views",
  actionsGroupLabel = "View actions",
  sharedLabel = "Shared",
  defaultLabel = "default view",
  placeholder = "Choose a view",
  recipe,
  className,
  style,
  id,
  ...rest
}: SavedViewSelectorProps) {
  const { values, style: tokens } = useComponentProps("saved-view-selector", definedProps({ label, labelHidden, size, shape, disabled }), recipe);
  const autoId = useId();
  const baseId = id ?? `uxms-saved-view-selector${autoId}`;
  const labelId = `${baseId}-label`;
  const comboId = `${baseId}-combobox`;
  const listboxId = `${baseId}-listbox`;
  const rootRef = useRef<HTMLDivElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const list = useMemo(() => (Array.isArray(views) ? views : [...SAMPLE_VIEWS]), [views]);
  const initial = defaultValue ?? list.find((view) => view.default)?.id ?? list[0]?.id ?? "";
  const [selected, setSelected] = useControllableState(value, initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typeahead = useRef({ text: "", at: 0 });
  const isDisabled = values["disabled"] === true;

  const items = useMemo<Item[]>(() => {
    const out: Item[] = list.map((view) => ({ kind: "view", view }));
    if (onSaveView) out.push({ kind: "action", id: "save", label: saveLabel });
    if (onManageViews) out.push({ kind: "action", id: "manage", label: manageLabel });
    return out;
  }, [list, onSaveView, onManageViews, saveLabel, manageLabel]);
  const viewCount = list.length;
  const current = list.find((view) => view.id === selected);
  const selectedIndex = list.findIndex((view) => view.id === selected);
  const optionId = (index: number) => `${listboxId}-option-${index}`;
  const activeId = open && active >= 0 ? optionId(active) : undefined;
  useScrollActiveIntoView(activeId);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  useOutsidePointerDown(open, [rootRef], close);
  useEffect(() => {
    if (isDisabled) close();
  }, [isDisabled]);

  const openAt = (index: number) => {
    if (isDisabled || items.length === 0) return;
    setOpen(true);
    setActive(Math.min(Math.max(index, 0), items.length - 1));
  };
  const choose = (index: number) => {
    const item = items[index];
    close();
    if (!item) return;
    if (item.kind === "view") {
      if (item.view.id !== selected) {
        setSelected(item.view.id);
        onValueChange?.(item.view.id, item.view);
      }
    } else if (item.id === "save") onSaveView?.();
    else onManageViews?.();
  };
  /** Finds the next view whose label starts with the typed characters (cycling when one letter repeats). */
  const matchTypeahead = (key: string, from: number): number => {
    const now = Date.now();
    const state = typeahead.current;
    state.text = now - state.at > TYPEAHEAD_RESET_MS ? key : state.text + key;
    state.at = now;
    const search = state.text.toLocaleLowerCase();
    const repeated = search.split("").every((char) => char === search[0]);
    const needle = repeated ? search[0]! : search;
    const start = repeated ? from + 1 : Math.max(from, 0);
    for (let offset = 0; offset < viewCount; offset++) {
      const index = (start + offset) % viewCount;
      if (list[index]!.label.toLocaleLowerCase().startsWith(needle)) return index;
    }
    return -1;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const { key, altKey } = event;
    const printable = key.length === 1 && key !== " " && !event.ctrlKey && !event.metaKey;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
        event.preventDefault();
        openAt(selectedIndex >= 0 ? selectedIndex : 0);
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        openAt(key === "Home" ? 0 : items.length - 1);
      } else if (printable) {
        const match = matchTypeahead(key, selectedIndex);
        if (match >= 0) openAt(match);
      }
      return;
    }
    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => Math.min(index + 1, items.length - 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (altKey) return choose(active);
        setActive((index) => Math.max(index - 1, 0));
        return;
      case "Home":
        event.preventDefault();
        setActive(0);
        return;
      case "End":
        event.preventDefault();
        setActive(items.length - 1);
        return;
      case "PageDown":
        event.preventDefault();
        setActive((index) => Math.min(index + PAGE, items.length - 1));
        return;
      case "PageUp":
        event.preventDefault();
        setActive((index) => Math.max(index - PAGE, 0));
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(active);
        return;
      case "Escape":
        event.preventDefault();
        close();
        return;
      case "Tab": {
        const item = items[active];
        if (item?.kind === "view") choose(active);
        else close();
        return;
      }
      default:
        if (printable) {
          const match = matchTypeahead(key, active);
          if (match >= 0) setActive(match);
        }
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    close();
  };

  const fieldSize = values["size"] as CompositeSize;
  const labelNode = <Label id={labelId} label={values["label"] as string} size={fieldSize} className="uxms-saved-view-selector__label" onClick={() => comboRef.current?.focus()} />;
  const viewsGroupId = `${baseId}-views`;
  const actionsGroupId = `${baseId}-actions`;

  return (
    <div
      {...rest}
      id={id}
      ref={rootRef}
      className={cx("uxms-saved-view-selector", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-disabled={isDisabled || undefined}
      data-open={open || undefined}
      onBlur={handleBlur}
    >
      {values["labelHidden"] === true ? <span className="uxms-visually-hidden">{labelNode}</span> : labelNode}
      <div className="uxms-saved-view-selector__anchor">
        <div
          ref={comboRef}
          id={comboId}
          role="combobox"
          tabIndex={isDisabled ? -1 : 0}
          className="uxms-saved-view-selector__combobox"
          aria-labelledby={labelId}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={activeId}
          aria-disabled={isDisabled || undefined}
          onKeyDown={handleKeyDown}
          onClick={() => (open ? close() : openAt(selectedIndex >= 0 ? selectedIndex : 0))}
        >
          {current?.default ? <Icon name="object.star" className="uxms-saved-view-selector__star" size="1em" /> : null}
          <span className="uxms-saved-view-selector__value">{current?.label ?? placeholder}</span>
          <Icon name="nav.chevron-down" className="uxms-saved-view-selector__chevron" size="1.1em" />
        </div>
        <div role="listbox" id={listboxId} aria-labelledby={labelId} className="uxms-saved-view-selector__listbox" hidden={!open}>
          <div role="group" aria-labelledby={viewsGroupId} className="uxms-saved-view-selector__group">
            <div role="presentation" id={viewsGroupId} className="uxms-saved-view-selector__group-label">
              {viewsGroupLabel}
            </div>
            {list.map((view, index) => (
              <div
                key={view.id}
                id={optionId(index)}
                role="option"
                className="uxms-saved-view-selector__option"
                aria-selected={index === active}
                data-active={index === active || undefined}
                data-current={view.id === selected || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <span className="uxms-saved-view-selector__option-main">
                  <span className="uxms-saved-view-selector__option-label">
                    {view.label}
                    {view.default ? (
                      <>
                        <Icon name="object.star" className="uxms-saved-view-selector__star" size="1em" />
                        <span className="uxms-visually-hidden">, {defaultLabel}</span>
                      </>
                    ) : null}
                  </span>
                  {view.shared ? <Badge label={sharedLabel} size="sm" tone="tone.neutral" badgeVariant="subtle" className="uxms-saved-view-selector__badge" /> : null}
                  {view.id === selected ? <Icon name="action.check" className="uxms-saved-view-selector__check" size="1em" /> : null}
                </span>
                {view.description ? <span className="uxms-saved-view-selector__option-description">{view.description}</span> : null}
              </div>
            ))}
          </div>
          {items.length > viewCount ? (
            <div role="group" aria-labelledby={actionsGroupId} className="uxms-saved-view-selector__group uxms-saved-view-selector__group--actions">
              <div role="presentation" id={actionsGroupId} className="uxms-visually-hidden">
                {actionsGroupLabel}
              </div>
              {items.slice(viewCount).map((item, offset) => {
                const index = viewCount + offset;
                if (item.kind !== "action") return null;
                return (
                  <div
                    key={item.id}
                    id={optionId(index)}
                    role="option"
                    className="uxms-saved-view-selector__option uxms-saved-view-selector__action"
                    aria-selected={index === active}
                    data-active={index === active || undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(index)}
                  >
                    <span className="uxms-saved-view-selector__option-main">
                      <Icon name={item.id === "save" ? "action.add" : "action.settings"} size="1em" />
                      <span className="uxms-saved-view-selector__option-label">{item.label}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
