import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent } from "react";
import { Button } from "../Button.js";
import type { FieldStatus } from "../Checkbox.js";
import { Icon } from "../Icon.js";
import { Tag } from "../primitives-display/Tag.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import {
  FieldFrame,
  LiveRegion,
  cx,
  fieldIds,
  firstEnabled,
  idList,
  matchesQuery,
  mergeStyle,
  nextEnabled,
  normalizeOptions,
  useAnnouncer,
  useControllableState,
  useOutsidePointerDown,
  useScrollActiveIntoView,
  type CompositeSize,
} from "./internal.js";

export interface MultiSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface MultiSelectProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "value" | "defaultValue" | "onChange" | "disabled" | "required" | "placeholder" | "role"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: CompositeSize;
  shape?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  options?: MultiSelectOption[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (values: string[]) => void;
  /** Most options that can be selected (0 = no limit). */
  maxSelections?: number;
  /** Adds "Select all" and "Clear" buttons above the options. */
  showSelectAll?: boolean;
  /** Submits each selected value under this name. */
  name?: string;
  noResultsText?: string;
  toggleLabel?: string;
  selectAllLabel?: string;
  clearLabel?: string;
  formatSelectedCount?: (count: number) => string;
  formatLimit?: (max: number) => string;
  recipe?: string;
}

export const SAMPLE_SKILLS: readonly MultiSelectOption[] = [
  { value: "research", label: "User research" },
  { value: "interaction", label: "Interaction design" },
  { value: "visual", label: "Visual design" },
  { value: "accessibility", label: "Accessibility" },
  { value: "prototyping", label: "Prototyping" },
  { value: "content", label: "Content design" },
];

/**
 * Combobox with a multi-selectable listbox (aria-multiselectable="true", aria-selected on every option).
 * Enter or a click toggles the active option and keeps the list open; selections appear as removable tags,
 * Backspace in the empty field removes the last one and every change is announced politely.
 */
export function MultiSelect({
  label,
  description,
  message,
  status,
  size,
  shape,
  required,
  disabled,
  placeholder,
  options,
  value,
  defaultValue = [],
  onValueChange,
  maxSelections,
  showSelectAll,
  name,
  noResultsText = "No results",
  toggleLabel = "Show options",
  selectAllLabel = "Select all",
  clearLabel = "Clear",
  formatSelectedCount = (count) => `${count} selected`,
  formatLimit = (max) => `You can choose up to ${max}.`,
  recipe,
  id,
  className,
  style,
  onKeyDown,
  onBlur,
  ...rest
}: MultiSelectProps) {
  const { values, style: tokens } = useComponentProps(
    "multi-select",
    definedProps({ label, description, message, status, size, shape, required, disabled, placeholder, maxSelections, showSelectAll }),
    recipe,
  );
  const autoId = useId();
  const inputId = id ?? `uxms-multi-select${autoId}`;
  const ids = fieldIds(inputId);
  const countId = `${inputId}-count`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => normalizeOptions(options, SAMPLE_SKILLS), [options]);
  const [selected, setSelected] = useControllableState(value, defaultValue, onValueChange);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [announcement, announce] = useAnnouncer();

  const max = Math.max(0, Number(values["maxSelections"]) || 0);
  const limitReached = max > 0 && selected.length >= max;
  const filtered = useMemo(() => list.filter((option) => matchesQuery(option.label, query)), [list, query]);
  const isOptionDisabled = (index: number) => filtered[index]?.disabled === true;
  const isDisabled = values["disabled"] === true;
  const listVisible = open && filtered.length > 0;
  const emptyVisible = open && filtered.length === 0 && query.trim() !== "";
  const optionId = (index: number) => `${ids.listboxId}-option-${index}`;
  const activeId = listVisible && active >= 0 ? optionId(active) : undefined;
  const labelOf = (v: string) => list.find((option) => option.value === v)?.label ?? v;
  useScrollActiveIntoView(activeId);
  useEffect(() => {
    if (emptyVisible) announce(noResultsText);
  }, [emptyVisible, noResultsText, announce]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  useOutsidePointerDown(open, [rootRef], close);

  const openWith = (fromEnd: boolean) => {
    if (isDisabled) return;
    setOpen(true);
    setActive(firstEnabled(filtered.length, isOptionDisabled, fromEnd));
  };
  const toggleOption = (option: MultiSelectOption) => {
    if (option.disabled || isDisabled) return;
    const isSelected = selected.includes(option.value);
    if (!isSelected && limitReached) {
      announce(formatLimit(max));
      return;
    }
    setSelected(isSelected ? selected.filter((v) => v !== option.value) : [...selected, option.value]);
    announce(`${option.label} ${isSelected ? "removed" : "selected"}`);
  };
  const remove = (v: string) => {
    setSelected(selected.filter((item) => item !== v));
    announce(`${labelOf(v)} removed`);
    inputRef.current?.focus();
  };
  const selectAll = () => {
    const next = [...selected];
    for (const option of filtered) {
      if (option.disabled || next.includes(option.value)) continue;
      if (max > 0 && next.length >= max) break;
      next.push(option.value);
    }
    setSelected(next);
    announce(formatSelectedCount(next.length));
  };
  const clearAll = () => {
    setSelected([]);
    announce("Selection cleared");
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
    setOpen(true);
    setActive(-1);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || isDisabled) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!listVisible) return event.altKey ? setOpen(true) : openWith(false);
        if (!event.altKey) setActive((index) => nextEnabled(filtered.length, index, 1, isOptionDisabled));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!listVisible) return openWith(true);
        setActive((index) => nextEnabled(filtered.length, index, -1, isOptionDisabled));
        return;
      case "Enter":
        if (listVisible && active >= 0 && filtered[active]) {
          event.preventDefault();
          toggleOption(filtered[active]!);
        } else if (open) {
          event.preventDefault();
          close();
        }
        return;
      case "Escape":
        if (open) {
          event.preventDefault();
          close();
        } else if (query) {
          event.preventDefault();
          setQuery("");
        }
        return;
      case "Backspace":
        if (query === "" && selected.length > 0) remove(selected[selected.length - 1]!);
        return;
      case "Home":
      case "End":
      case "ArrowLeft":
      case "ArrowRight":
        setActive(-1);
        return;
      default:
        return;
    }
  };
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    close();
  };
  const focusInput = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget || (event.target as HTMLElement).classList.contains("uxms-multi-select__tags")) inputRef.current?.focus();
  };
  const toggle = () => {
    if (isDisabled) return;
    if (open) close();
    else {
      setOpen(true);
      setActive(-1);
    }
    inputRef.current?.focus();
  };

  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const fieldSize = values["size"] as CompositeSize;
  const fieldLabel = values["label"] as string;
  const keepFocus = (event: MouseEvent) => event.preventDefault();

  return (
    <div
      ref={rootRef}
      className={cx("uxms-multi-select", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-open={listVisible || undefined}
      onBlur={handleBlur}
    >
      <FieldFrame
        block="multi-select"
        htmlFor={inputId}
        labelId={ids.labelId}
        label={fieldLabel}
        required={values["required"] === true}
        size={fieldSize}
        description={helper}
        descriptionId={ids.descriptionId}
        status={effectiveStatus}
        message={statusMessage}
        messageId={ids.messageId}
      >
        <div className="uxms-multi-select__anchor">
          <div className="uxms-multi-select__control" onClick={focusInput}>
            {selected.length > 0 ? (
              <ul className="uxms-multi-select__tags" aria-label={`${fieldLabel}: ${formatSelectedCount(selected.length)}`}>
                {selected.map((v) => (
                  <li key={v}>
                    <Tag label={labelOf(v)} size="sm" removable disabled={isDisabled} onRemove={() => remove(v)} />
                  </li>
                ))}
              </ul>
            ) : null}
            <input
              autoComplete="off"
              spellCheck={false}
              {...rest}
              ref={inputRef}
              id={inputId}
              type="text"
              role="combobox"
              className="uxms-multi-select__input"
              value={query}
              placeholder={selected.length === 0 ? (values["placeholder"] as string) || undefined : undefined}
              disabled={isDisabled}
              aria-autocomplete="list"
              aria-expanded={listVisible}
              aria-controls={ids.listboxId}
              aria-activedescendant={activeId}
              aria-required={values["required"] === true || undefined}
              aria-invalid={effectiveStatus === "error" || undefined}
              aria-describedby={idList(selected.length > 0 && countId, helper && ids.descriptionId, statusMessage && ids.messageId, rest["aria-describedby"])}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onBlur={onBlur}
            />
            <IconButton
              iconStart="nav.chevron-down"
              label={toggleLabel}
              appearance="ghost"
              size="sm"
              tabIndex={-1}
              className="uxms-multi-select__toggle"
              aria-expanded={listVisible}
              aria-controls={ids.listboxId}
              disabled={isDisabled}
              onMouseDown={keepFocus}
              onClick={toggle}
            />
          </div>
          <div className="uxms-multi-select__popup" hidden={!open || (!listVisible && !emptyVisible && !(values["showSelectAll"] === true))}>
            {values["showSelectAll"] === true ? (
              <div className="uxms-multi-select__bulk">
                <Button size="sm" appearance="ghost" label={selectAllLabel} onMouseDown={keepFocus} onClick={selectAll} disabled={isDisabled} />
                <Button size="sm" appearance="ghost" label={clearLabel} onMouseDown={keepFocus} onClick={clearAll} disabled={isDisabled} />
              </div>
            ) : null}
            {limitReached ? <p className="uxms-multi-select__limit">{formatLimit(max)}</p> : null}
            <ul
              role="listbox"
              id={ids.listboxId}
              aria-labelledby={ids.labelId}
              aria-multiselectable="true"
              className="uxms-multi-select__listbox"
              hidden={!listVisible}
            >
              {filtered.map((option, index) => {
                const isSelected = selected.includes(option.value);
                const unavailable = option.disabled === true || (limitReached && !isSelected);
                return (
                  <li
                    key={option.value}
                    id={optionId(index)}
                    role="option"
                    className="uxms-multi-select__option"
                    aria-selected={isSelected}
                    aria-disabled={unavailable || undefined}
                    data-active={index === active || undefined}
                    onMouseDown={keepFocus}
                    onClick={() => {
                      setActive(index);
                      toggleOption(option);
                    }}
                  >
                    <span className="uxms-multi-select__checkbox" aria-hidden="true">
                      {isSelected ? <Icon name="action.check" size="0.75em" /> : null}
                    </span>
                    <span className="uxms-multi-select__option-text">
                      <span className="uxms-multi-select__option-label">{option.label}</span>
                      {option.description ? <span className="uxms-multi-select__option-description">{option.description}</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
            {emptyVisible ? <p className="uxms-multi-select__empty">{noResultsText}</p> : null}
          </div>
        </div>
      </FieldFrame>
      <span id={countId} className="uxms-visually-hidden">
        {formatSelectedCount(selected.length)}
      </span>
      <LiveRegion message={announcement} />
      {name ? selected.map((v) => <input key={v} type="hidden" name={name} value={v} />) : null}
    </div>
  );
}
