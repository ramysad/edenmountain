import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Button } from "../Button.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { LiveRegion, cx, isRtl, mergeStyle, useAnnouncer, useOutsidePointerDown } from "./internal.js";

export interface BulkAction {
  id: string;
  label: string;
  /** Icon alias, e.g. "action.download". */
  icon?: string;
  tone?: string;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface BulkActionBarProps extends HTMLAttributes<HTMLDivElement> {
  /** Number of selected items; the toolbar is shown above 0. */
  selectedCount?: number;
  /** Accessible name of the toolbar. */
  label?: string;
  elevation?: string;
  shape?: string;
  /** Actions shown as buttons; those beyond `maxVisibleActions` move into "More actions". */
  actions?: BulkAction[];
  maxVisibleActions?: number;
  onClearSelection?: () => void;
  /** Receives focus after "Clear selection" hides the bar (e.g. the select-all checkbox). */
  returnFocusRef?: RefObject<HTMLElement | null>;
  clearLabel?: string;
  moreLabel?: string;
  formatCount?: (count: number) => string;
  clearedText?: string;
  recipe?: string;
  /** Extra toolbar buttons placed after the primary actions. */
  children?: ReactNode;
}

export const SAMPLE_BULK_ACTIONS: readonly BulkAction[] = [
  { id: "assign", label: "Assign", icon: "object.user" },
  { id: "export", label: "Export", icon: "action.download" },
  { id: "archive", label: "Archive", icon: "object.folder" },
  { id: "delete", label: "Delete", icon: "action.delete", tone: "tone.danger" },
];

const ITEM_SELECTOR = "button, a[href], input, select, textarea";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Sticky toolbar (role="toolbar") for the current selection. One tab stop with arrow-key roving focus
 * (following the reading direction, Home/End to the ends); "N selected" changes are announced politely;
 * extra actions sit in a "More actions" disclosure list (arrows move, Escape returns to the button).
 */
export function BulkActionBar({
  selectedCount,
  maxVisibleActions,
  label,
  elevation,
  shape,
  actions,
  onClearSelection,
  returnFocusRef,
  clearLabel = "Clear selection",
  moreLabel = "More actions",
  formatCount = (count) => `${count} selected`,
  clearedText = "Selection cleared",
  recipe,
  className,
  style,
  children,
  ...rest
}: BulkActionBarProps) {
  const { values, style: tokens } = useComponentProps("bulk-action-bar", definedProps({ selectedCount, maxVisibleActions, label, elevation, shape }), recipe);
  const autoId = useId();
  const listId = `uxms-bulk-action-bar${autoId}-more`;
  const count = Math.max(0, Math.floor(Number(values["selectedCount"]) || 0));
  const visibleActionLimit = Math.max(0, values["maxVisibleActions"] as number);
  const visible = count > 0;
  const list = Array.isArray(actions) ? actions : children ? [] : [...SAMPLE_BULK_ACTIONS];
  const shown = list.slice(0, visibleActionLimit);
  const overflow = list.slice(visibleActionLimit);
  const rootRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const moreWrapRef = useRef<HTMLSpanElement>(null);
  const moreButton = () => moreWrapRef.current?.querySelector<HTMLButtonElement>("[data-more]") ?? null;
  const listRef = useRef<HTMLUListElement>(null);
  const roving = useRef(0);
  const [open, setOpen] = useState(false);
  const [announcement, announce] = useAnnouncer();
  const previous = useRef(count);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (previous.current === count) return;
    const before = previous.current;
    previous.current = count;
    if (count > 0) announce(formatCount(count));
    else if (before > 0) announce(clearedText);
  }, [count, announce, formatCount, clearedText]);

  useEffect(() => {
    if (count === 0) setOpen(false);
    if (count === 0 && returnFocus.current) {
      returnFocus.current = false;
      returnFocusRef?.current?.focus();
    }
  }, [count, returnFocusRef]);

  const items = (): HTMLElement[] =>
    Array.from(toolbarRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []).filter(
      (el) => !el.closest(".uxms-bulk-action-bar__overflow") && !(el as HTMLButtonElement).disabled,
    );
  // Roving tabindex: exactly one toolbar item is in the tab order.
  useIsoLayoutEffect(() => {
    const all = items();
    if (all.length === 0) return;
    roving.current = Math.min(roving.current, all.length - 1);
    all.forEach((el, index) => {
      el.tabIndex = index === roving.current ? 0 : -1;
    });
  });

  const focusItem = (index: number) => {
    const all = items();
    const el = all[index];
    if (!el) return;
    roving.current = index;
    all.forEach((item, i) => {
      item.tabIndex = i === index ? 0 : -1;
    });
    el.focus();
  };
  const handleToolbarKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest(".uxms-bulk-action-bar__overflow")) return;
    const all = items();
    const current = all.indexOf(target);
    if (current < 0) return;
    const rtl = isRtl(event.currentTarget);
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    if (step) {
      event.preventDefault();
      focusItem((current + step + all.length) % all.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusItem(event.key === "Home" ? 0 : all.length - 1);
    }
  };
  const handleToolbarFocus = (event: FocusEvent<HTMLDivElement>) => {
    const index = items().indexOf(event.target as HTMLElement);
    if (index >= 0 && index !== roving.current) {
      roving.current = index;
      items().forEach((item, i) => {
        item.tabIndex = i === index ? 0 : -1;
      });
    }
  };

  const listButtons = () => Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
  const closeList = (focusButton: boolean) => {
    setOpen(false);
    if (focusButton) moreButton()?.focus();
  };
  useOutsidePointerDown(open, [rootRef], () => setOpen(false));
  const focusFirstOnOpen = useRef(false);
  useEffect(() => {
    if (open && focusFirstOnOpen.current) listButtons()[0]?.focus();
    focusFirstOnOpen.current = false;
  }, [open]);
  const handleListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const buttons = listButtons();
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    const move = (index: number) => {
      event.preventDefault();
      buttons[(index + buttons.length) % buttons.length]?.focus();
    };
    if (event.key === "ArrowDown") move(current + 1);
    else if (event.key === "ArrowUp") move(current - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(buttons.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList(true);
    }
  };
  const handleListBlur = (event: FocusEvent<HTMLUListElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && moreWrapRef.current?.contains(next)) return;
    setOpen(false);
  };

  const clear = () => {
    returnFocus.current = true;
    onClearSelection?.();
  };
  const runOverflow = (action: BulkAction) => {
    action.onSelect?.();
    closeList(true);
  };

  return (
    <div
      {...rest}
      ref={rootRef}
      className={cx("uxms-bulk-action-bar", className)}
      style={mergeStyle(tokens, style)}
      data-state={visible ? "open" : "closed"}
    >
      {visible ? (
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label={values["label"] as string}
          className="uxms-bulk-action-bar__toolbar"
          onKeyDown={handleToolbarKeyDown}
          onFocus={handleToolbarFocus}
        >
          <span className="uxms-bulk-action-bar__count">{formatCount(count)}</span>
          <Button appearance="ghost" size="sm" iconStart="action.close" label={clearLabel} className="uxms-bulk-action-bar__clear" onClick={clear} />
          <span className="uxms-bulk-action-bar__divider" aria-hidden="true" />
          <div className="uxms-bulk-action-bar__actions">
            {shown.map((action) => (
              <Button
                key={action.id}
                appearance="outline"
                size="sm"
                iconStart={action.icon ?? "none"}
                tone={action.tone}
                label={action.label}
                disabled={action.disabled}
                onClick={() => action.onSelect?.()}
              />
            ))}
            {children}
            {overflow.length > 0 ? (
              <span ref={moreWrapRef} className="uxms-bulk-action-bar__more">
                <Button
                  appearance="ghost"
                  size="sm"
                  iconEnd="nav.chevron-up"
                  label={moreLabel}
                  aria-expanded={open}
                  aria-controls={listId}
                  data-more=""
                  onClick={() => setOpen((value) => !value)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                      event.preventDefault();
                      if (open) listButtons()[0]?.focus();
                      else {
                        focusFirstOnOpen.current = true;
                        setOpen(true);
                      }
                    } else if (event.key === "Escape" && open) {
                      event.preventDefault();
                      closeList(true);
                    }
                  }}
                />
                <ul ref={listRef} id={listId} className="uxms-bulk-action-bar__overflow" hidden={!open} onKeyDown={handleListKeyDown} onBlur={handleListBlur}>
                  {overflow.map((action) => (
                    <li key={action.id}>
                      <Button
                        appearance="ghost"
                        size="sm"
                        fullWidth
                        iconStart={action.icon ?? "none"}
                        tone={action.tone}
                        label={action.label}
                        disabled={action.disabled}
                        className="uxms-bulk-action-bar__overflow-item"
                        onClick={() => runOverflow(action)}
                      />
                    </li>
                  ))}
                </ul>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      <LiveRegion message={announcement} />
    </div>
  );
}
