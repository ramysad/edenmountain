import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { Icon } from "../Icon.js";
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

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface ComboboxProps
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
  options?: ComboboxOption[];
  /** Selected option value (`null` = none). */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null, option: ComboboxOption | null) => void;
  /** Called with the typed text. */
  onInputChange?: (text: string) => void;
  /** Submits the selected value under this name in a hidden input. */
  name?: string;
  noResultsText?: string;
  /** Accessible name of the open/close button. */
  toggleLabel?: string;
  recipe?: string;
}

export const SAMPLE_COUNTRIES: readonly ComboboxOption[] = [
  { value: "ae", label: "United Arab Emirates" },
  { value: "sa", label: "Saudi Arabia" },
  { value: "eg", label: "Egypt" },
  { value: "jo", label: "Jordan" },
  { value: "lb", label: "Lebanon" },
  { value: "gb", label: "United Kingdom" },
  { value: "us", label: "United States" },
];

/**
 * WAI-ARIA editable combobox with list autocomplete (manual selection). Typing filters the listbox; Down/Up
 * open it and move aria-activedescendant; Enter selects; Escape closes, then clears; Home/End and Left/Right
 * return to editing. Leaving the field keeps an exact match, clears an empty field, otherwise restores the
 * selected option's label.
 */
export function Combobox({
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
  defaultValue = null,
  onValueChange,
  onInputChange,
  name,
  noResultsText = "No results",
  toggleLabel = "Show options",
  recipe,
  id,
  className,
  style,
  onKeyDown,
  onBlur,
  ...rest
}: ComboboxProps) {
  const { values, style: tokens } = useComponentProps("combobox", definedProps({ label, description, message, status, size, shape, required, disabled, placeholder }), recipe);
  const autoId = useId();
  const inputId = id ?? `uxms-combobox${autoId}`;
  const ids = fieldIds(inputId);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => normalizeOptions(options, SAMPLE_COUNTRIES), [options]);
  const [selected, setSelected] = useControllableState<string | null>(value, defaultValue);
  const selectedLabel = list.find((option) => option.value === selected)?.label ?? "";
  const [text, setText] = useState(selectedLabel);
  /** Typed text used for filtering; null shows every option (nothing typed since the last selection). */
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [announcement, announce] = useAnnouncer();

  useEffect(() => {
    if (query === null) setText(selectedLabel);
    // Only external value changes should rewrite the text, not typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLabel]);

  const filtered = useMemo(() => (query === null ? list : list.filter((option) => matchesQuery(option.label, query))), [list, query]);
  const isOptionDisabled = (index: number) => filtered[index]?.disabled === true;
  const isDisabled = values["disabled"] === true;
  const listVisible = open && filtered.length > 0;
  const emptyVisible = open && filtered.length === 0 && !!query;
  const optionId = (index: number) => `${ids.listboxId}-option-${index}`;
  const activeId = listVisible && active >= 0 ? optionId(active) : undefined;
  useScrollActiveIntoView(activeId);
  useEffect(() => {
    if (emptyVisible) announce(noResultsText);
  }, [emptyVisible, noResultsText, announce]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  useOutsidePointerDown(open, [rootRef], close);

  const choose = (option: ComboboxOption | null) => {
    setSelected(option?.value ?? null);
    onValueChange?.(option?.value ?? null, option);
  };
  const select = (option: ComboboxOption) => {
    if (option.disabled) return;
    if (option.value !== selected) choose(option);
    setText(option.label);
    setQuery(null);
    close();
  };
  const openWith = (mode: "first" | "last" | "none") => {
    if (isDisabled) return;
    setOpen(true);
    if (mode === "none") return setActive(-1);
    const current = filtered.findIndex((option) => option.value === selected && !option.disabled);
    setActive(current >= 0 ? current : firstEnabled(filtered.length, isOptionDisabled, mode === "last"));
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setText(next);
    setQuery(next);
    setOpen(true);
    setActive(-1);
    onInputChange?.(next);
    if (next === "" && selected !== null) choose(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || isDisabled) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!listVisible) return openWith(event.altKey ? "none" : "first");
        if (!event.altKey) setActive((index) => nextEnabled(filtered.length, index, 1, isOptionDisabled));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!listVisible) return openWith("last");
        setActive((index) => nextEnabled(filtered.length, index, -1, isOptionDisabled));
        return;
      case "Enter":
        if (listVisible && active >= 0 && filtered[active]) {
          event.preventDefault();
          select(filtered[active]!);
        } else if (open) {
          event.preventDefault();
          close();
        }
        return;
      case "Escape":
        if (open) {
          event.preventDefault();
          close();
        } else if (text) {
          event.preventDefault();
          setText("");
          setQuery(null);
          if (selected !== null) choose(null);
        }
        return;
      case "Home":
      case "End":
      case "ArrowLeft":
      case "ArrowRight":
        setActive(-1);
        return;
      case "Tab":
        close();
        return;
      default:
        return;
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    close();
    if (query === null) return;
    const typed = text.trim().toLocaleLowerCase();
    const exact = typed ? list.find((option) => !option.disabled && option.label.toLocaleLowerCase() === typed) : undefined;
    if (exact) {
      if (exact.value !== selected) choose(exact);
      setText(exact.label);
    } else if (!typed) {
      setText("");
      if (selected !== null) choose(null);
    } else setText(selectedLabel);
    setQuery(null);
  };

  const toggle = () => {
    if (isDisabled) return;
    if (open) close();
    else openWith("none");
    inputRef.current?.focus();
  };

  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const fieldSize = values["size"] as CompositeSize;

  return (
    <div
      ref={rootRef}
      className={cx("uxms-combobox", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-open={listVisible || undefined}
      onBlur={handleBlur}
    >
      <FieldFrame
        block="combobox"
        htmlFor={inputId}
        labelId={ids.labelId}
        label={values["label"] as string}
        required={values["required"] === true}
        size={fieldSize}
        description={helper}
        descriptionId={ids.descriptionId}
        status={effectiveStatus}
        message={statusMessage}
        messageId={ids.messageId}
      >
        <div className="uxms-combobox__anchor">
          <div className="uxms-combobox__control">
            <input
              autoComplete="off"
              spellCheck={false}
              {...rest}
              ref={inputRef}
              id={inputId}
              type="text"
              role="combobox"
              className="uxms-combobox__input"
              value={text}
              placeholder={(values["placeholder"] as string) || undefined}
              disabled={isDisabled}
              aria-autocomplete="list"
              aria-expanded={listVisible}
              aria-controls={ids.listboxId}
              aria-activedescendant={activeId}
              aria-required={values["required"] === true || undefined}
              aria-invalid={effectiveStatus === "error" || undefined}
              aria-describedby={idList(helper && ids.descriptionId, statusMessage && ids.messageId, rest["aria-describedby"])}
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
              className="uxms-combobox__toggle"
              aria-expanded={listVisible}
              aria-controls={ids.listboxId}
              disabled={isDisabled}
              onMouseDown={(event) => event.preventDefault()}
              onClick={toggle}
            />
          </div>
          <div className="uxms-combobox__popup" hidden={!listVisible && !emptyVisible}>
            <ul role="listbox" id={ids.listboxId} aria-labelledby={ids.labelId} className="uxms-combobox__listbox" hidden={!listVisible}>
              {filtered.map((option, index) => (
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  className="uxms-combobox__option"
                  aria-selected={index === active}
                  aria-disabled={option.disabled || undefined}
                  data-active={index === active || undefined}
                  data-selected={option.value === selected || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(option)}
                >
                  <span className="uxms-combobox__option-text">
                    <span className="uxms-combobox__option-label">{option.label}</span>
                    {option.description ? <span className="uxms-combobox__option-description">{option.description}</span> : null}
                  </span>
                  {option.value === selected ? <Icon name="action.check" className="uxms-combobox__check" size="1em" /> : null}
                </li>
              ))}
            </ul>
            {emptyVisible ? <p className="uxms-combobox__empty">{noResultsText}</p> : null}
          </div>
        </div>
      </FieldFrame>
      <LiveRegion message={announcement} />
      {name ? <input type="hidden" name={name} value={selected ?? ""} /> : null}
    </div>
  );
}
