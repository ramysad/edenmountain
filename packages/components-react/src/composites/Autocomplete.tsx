import { useEffect, useId, useRef, useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { Spinner } from "../primitives-display/Spinner.js";
import { definedProps, useComponentProps } from "../runtime.js";
import {
  FieldFrame,
  LiveRegion,
  cx,
  fieldIds,
  firstEnabled,
  highlightMatch,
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

export interface AutocompleteOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface AutocompleteProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "value" | "defaultValue" | "onChange" | "disabled" | "required" | "placeholder" | "role" | "onSelect"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: CompositeSize;
  shape?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** Free text in the field. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (text: string) => void;
  /** Called when a suggestion is chosen (the field text becomes its label). */
  onSelect?: (option: AutocompleteOption) => void;
  /** Async suggestion source, called after `debounceMs` of no typing. Stale responses are ignored. */
  loadOptions?: (query: string) => Promise<AutocompleteOption[]>;
  /** Static suggestions filtered locally when no `loadOptions` is given. */
  options?: AutocompleteOption[];
  debounceMs?: number;
  /** Characters needed before suggestions load (default 1). */
  minQueryLength?: number;
  name?: string;
  loadingText?: string;
  noResultsText?: string;
  errorText?: string;
  /** Announced when suggestions arrive, e.g. "5 suggestions available". */
  formatCount?: (count: number) => string;
  recipe?: string;
}

export const SAMPLE_PEOPLE: readonly AutocompleteOption[] = [
  { value: "amira", label: "Amira Haddad", description: "Design systems" },
  { value: "daniel", label: "Daniel Okafor", description: "Accessibility" },
  { value: "lina", label: "Lina Farah", description: "Research" },
  { value: "marco", label: "Marco Bianchi", description: "Engineering" },
  { value: "sara", label: "Sara Lindqvist", description: "Content design" },
];

const defaultCount = (count: number) => `${count} suggestion${count === 1 ? "" : "s"} available`;

/**
 * Free-text combobox with debounced async suggestions. "Loading suggestions", "N suggestions available",
 * "No suggestions" and load failures are announced politely; the typed text is highlighted in each
 * suggestion. Keyboard follows the APG list-autocomplete combobox.
 */
export function Autocomplete({
  label,
  description,
  message,
  status,
  size,
  shape,
  required,
  disabled,
  placeholder,
  value,
  defaultValue = "",
  onValueChange,
  onSelect,
  loadOptions,
  options,
  debounceMs = 300,
  minQueryLength = 1,
  name,
  loadingText = "Loading suggestions",
  noResultsText = "No suggestions",
  errorText = "Suggestions could not be loaded",
  formatCount = defaultCount,
  recipe,
  id,
  className,
  style,
  onKeyDown,
  onBlur,
  ...rest
}: AutocompleteProps) {
  const { values, style: tokens } = useComponentProps("autocomplete", definedProps({ label, description, message, status, size, shape, required, disabled, placeholder }), recipe);
  const autoId = useId();
  const inputId = id ?? `uxms-autocomplete${autoId}`;
  const ids = fieldIds(inputId);
  const rootRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useControllableState(value, defaultValue, onValueChange);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [suggestions, setSuggestions] = useState<AutocompleteOption[]>([]);
  /** Query the current suggestions belong to (null = none loaded). */
  const [resultsFor, setResultsFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [announcement, announce] = useAnnouncer();
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const staticOptions = normalizeOptions(options, SAMPLE_PEOPLE);
  const source = (query: string): Promise<AutocompleteOption[]> =>
    loadOptions ? loadOptions(query) : Promise.resolve(staticOptions.filter((option) => matchesQuery(option.label, query) || matchesQuery(option.description ?? "", query)));

  const cancel = () => {
    clearTimeout(timer.current);
    request.current += 1;
    setLoading(false);
  };
  const load = (query: string, delay: number) => {
    clearTimeout(timer.current);
    const ticket = ++request.current;
    if (query.trim().length < Math.max(1, minQueryLength)) {
      setLoading(false);
      setFailed(false);
      setSuggestions([]);
      setResultsFor(null);
      setOpen(false);
      setActive(-1);
      return;
    }
    timer.current = setTimeout(() => {
      if (ticket !== request.current) return;
      setLoading(true);
      setFailed(false);
      setOpen(true);
      setActive(-1);
      announce(loadingText);
      source(query).then(
        (result) => {
          if (!mounted.current || ticket !== request.current) return;
          setSuggestions(result);
          setResultsFor(query);
          setLoading(false);
          announce(result.length ? formatCount(result.length) : noResultsText);
        },
        () => {
          if (!mounted.current || ticket !== request.current) return;
          setSuggestions([]);
          setResultsFor(query);
          setLoading(false);
          setFailed(true);
          announce(errorText);
        },
      );
    }, delay);
  };

  const isDisabled = values["disabled"] === true;
  const isOptionDisabled = (index: number) => suggestions[index]?.disabled === true;
  const listVisible = open && !loading && !failed && suggestions.length > 0;
  const statusVisible = open && (loading || failed || (resultsFor !== null && suggestions.length === 0));
  const optionId = (index: number) => `${ids.listboxId}-option-${index}`;
  const activeId = listVisible && active >= 0 ? optionId(active) : undefined;
  useScrollActiveIntoView(activeId);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  useOutsidePointerDown(open, [rootRef], close);

  const select = (option: AutocompleteOption) => {
    if (option.disabled) return;
    cancel();
    setText(option.label);
    onSelect?.(option);
    setSuggestions([]);
    setResultsFor(null);
    close();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setText(next);
    setActive(-1);
    load(next, debounceMs);
  };

  const openOrLoad = (fromEnd: boolean) => {
    if (resultsFor !== null && resultsFor === text && suggestions.length > 0) {
      setOpen(true);
      setActive(firstEnabled(suggestions.length, isOptionDisabled, fromEnd));
    } else load(text, 0);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || isDisabled) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!listVisible) return event.altKey ? undefined : openOrLoad(false);
        if (!event.altKey) setActive((index) => nextEnabled(suggestions.length, index, 1, isOptionDisabled));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!listVisible) return openOrLoad(true);
        setActive((index) => nextEnabled(suggestions.length, index, -1, isOptionDisabled));
        return;
      case "Enter":
        if (listVisible && active >= 0 && suggestions[active]) {
          event.preventDefault();
          select(suggestions[active]!);
        } else if (open) {
          event.preventDefault();
          cancel();
          close();
        }
        return;
      case "Escape":
        if (open || loading) {
          event.preventDefault();
          cancel();
          close();
        } else if (text) {
          event.preventDefault();
          setText("");
          setSuggestions([]);
          setResultsFor(null);
        }
        return;
      case "Home":
      case "End":
      case "ArrowLeft":
      case "ArrowRight":
        setActive(-1);
        return;
      case "Tab":
        cancel();
        close();
        return;
      default:
        return;
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    cancel();
    close();
  };

  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const fieldSize = values["size"] as CompositeSize;
  const highlight = resultsFor ?? text;

  return (
    <div
      ref={rootRef}
      className={cx("uxms-autocomplete", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-open={listVisible || undefined}
      onBlur={handleBlur}
    >
      <FieldFrame
        block="autocomplete"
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
        <div className="uxms-autocomplete__anchor">
          <div className="uxms-autocomplete__control">
            <input
              autoComplete="off"
              spellCheck={false}
              {...rest}
              id={inputId}
              type="text"
              role="combobox"
              name={name}
              className="uxms-autocomplete__input"
              value={text}
              placeholder={(values["placeholder"] as string) || undefined}
              disabled={isDisabled}
              aria-autocomplete="list"
              aria-expanded={listVisible}
              aria-controls={ids.listboxId}
              aria-activedescendant={activeId}
              aria-busy={loading || undefined}
              aria-required={values["required"] === true || undefined}
              aria-invalid={effectiveStatus === "error" || undefined}
              aria-describedby={idList(helper && ids.descriptionId, statusMessage && ids.messageId, rest["aria-describedby"])}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onBlur={onBlur}
            />
          </div>
          <div className="uxms-autocomplete__popup" hidden={!listVisible && !statusVisible}>
            <ul role="listbox" id={ids.listboxId} aria-labelledby={ids.labelId} className="uxms-autocomplete__listbox" hidden={!listVisible}>
              {suggestions.map((option, index) => (
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  className="uxms-autocomplete__option"
                  aria-selected={index === active}
                  aria-disabled={option.disabled || undefined}
                  data-active={index === active || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(option)}
                >
                  <span className="uxms-autocomplete__option-label">{highlightMatch(option.label, highlight, "uxms-autocomplete__match")}</span>
                  {option.description ? <span className="uxms-autocomplete__option-description">{option.description}</span> : null}
                </li>
              ))}
            </ul>
            {statusVisible ? (
              <p className="uxms-autocomplete__status" data-failed={failed || undefined}>
                {loading ? <Spinner size="sm" aria-hidden="true" className="uxms-autocomplete__spinner" /> : null}
                <span>{loading ? loadingText : failed ? errorText : noResultsText}</span>
              </p>
            ) : null}
          </div>
        </div>
      </FieldFrame>
      <LiveRegion message={announcement} />
    </div>
  );
}
