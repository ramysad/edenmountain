import { useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { Icon } from "../Icon.js";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { Tooltip } from "../primitives-navigation/Tooltip.js";
import { IconButton } from "./IconButton.js";
import { FieldMessage, RequiredMark, clampNumber, classNames, idList, stepPrecision } from "./field.js";

export interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "value" | "defaultValue" | "min" | "max" | "step" | "disabled" | "readOnly" | "required" | "placeholder"> {
  label?: string;
  description?: string;
  /** Label and description beside the control (default) or stacked above it. */
  labelPosition?: "side" | "top";
  /** Description as text below the label or behind an info icon after the label. */
  descriptionPlacement?: "below" | "tooltip";
  message?: string;
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  shape?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Controlled value; `null` means empty. */
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Accessible names of the stepper buttons (translate these). */
  incrementLabel?: string;
  decrementLabel?: string;
  recipe?: string;
}

const LOCAL_DIGITS = /[\u0660-\u0669\u06f0-\u06f9]/g;
/** Accepts Arabic-Indic digits and a comma decimal separator; returns null for empty or invalid text. */
export function parseNumberInput(text: string): number | null {
  const normalized = text
    .replace(LOCAL_DIGITS, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/[\s\u066c]/g, "")
    .replace(/[\u066b,]/, ".")
    .replace(/^\u2212/, "-");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(normalized)) return null;
  return Number(normalized);
}

const toText = (value: number | null | undefined) => (value === null || value === undefined || Number.isNaN(value) ? "" : String(value));

/**
 * WAI-ARIA spin button on a text input (inputmode="decimal"): avoids native number-field quirks such as
 * wheel changes and silently discarded input. Arrow keys ±step, Page Up/Down ±10 steps, Home/End jump to
 * min/max, and the value is clamped when focus leaves.
 */
export function NumberInput({
  label,
  description,
  labelPosition,
  descriptionPlacement,
  message,
  status,
  size,
  shape,
  required,
  disabled,
  readOnly,
  placeholder,
  fullWidth,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step = 1,
  incrementLabel = "Increase",
  decrementLabel = "Decrease",
  recipe,
  id,
  className,
  style,
  onChange,
  onKeyDown,
  onBlur,
  ...rest
}: NumberInputProps) {
  const { values, style: tokens } = useComponentProps(
    "number-input",
    definedProps({ label, description, labelPosition, descriptionPlacement, message, status, size, shape, required, disabled, readOnly, placeholder, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const fieldId = id ?? `uxms-number-input${autoId}`;
  const descriptionId = `${fieldId}-description`;
  const messageId = `${fieldId}-message`;
  const controlled = value !== undefined;
  const [text, setText] = useState(() => toText(value ?? defaultValue));
  const committed = useRef<number | null>(value ?? defaultValue ?? null);
  useEffect(() => {
    if (!controlled) return;
    committed.current = value ?? null;
    setText((current) => (parseNumberInput(current) === value ? current : toText(value)));
  }, [controlled, value]);

  const current = parseNumberInput(text);
  const precision = stepPrecision(step);
  // Fit the field to the longest value the range allows (sign and decimals included); unbounded fields keep 6.
  const placeholderText = (values["placeholder"] as string) || "";
  const rangeChars = min !== undefined && max !== undefined
    ? Math.max(min.toFixed(precision).length, max.toFixed(precision).length)
    : 6;
  const fieldChars = Math.min(12, Math.max(2, rangeChars, placeholderText.length));
  const isDisabled = values["disabled"] === true;
  const isReadOnly = values["readOnly"] === true;
  const editable = !isDisabled && !isReadOnly;
  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const helperInTooltip = Boolean(helper) && values["descriptionPlacement"] === "tooltip";
  const labelPlacement = values["labelPosition"] === "top" ? "top" : "side";
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";

  const commit = (next: number | null) => {
    const normalized = next === null ? null : Number(clampNumber(next, min, max).toFixed(precision));
    setText(toText(normalized));
    if (normalized !== committed.current) {
      committed.current = normalized;
      onValueChange?.(normalized);
    }
  };
  const stepBy = (delta: number) => {
    if (!editable) return;
    const base = current ?? committed.current ?? (min !== undefined && min > 0 ? min : 0);
    commit(current === null && committed.current === null ? base : base + delta);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setText(next);
    const parsed = parseNumberInput(next);
    if (next.trim() === "" || parsed !== null) {
      committed.current = next.trim() === "" ? null : parsed;
      onValueChange?.(committed.current);
    }
    onChange?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !editable) return;
    const actions: Record<string, () => void> = {
      ArrowUp: () => stepBy(step),
      ArrowDown: () => stepBy(-step),
      PageUp: () => stepBy(step * 10),
      PageDown: () => stepBy(-step * 10),
      ...(min !== undefined ? { Home: () => commit(min) } : {}),
      ...(max !== undefined ? { End: () => commit(max) } : {}),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (text.trim() === "") commit(null);
    else commit(current ?? committed.current);
    onBlur?.(event);
  };

  const canDecrease = editable && (min === undefined || current === null || current > min);
  const canIncrease = editable && (max === undefined || current === null || current < max);

  return (
    <div
      className={classNames("uxms-number-input", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-readonly={isReadOnly || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
      data-label-position={labelPlacement}
      data-description-placement={helperInTooltip ? "tooltip" : undefined}
    >
      <div className="uxms-number-input__text">
        <div className="uxms-number-input__label-row">
          <label className="uxms-number-input__label" htmlFor={fieldId}>
            {values["label"] as string}
            {values["required"] === true && <RequiredMark block="number-input" />}
          </label>
          {/* The info icon carries the description on hover and focus; the field stays described by the same text. */}
          {helperInTooltip && (
            <Tooltip className="uxms-number-input__info" label={helper} tooltipId={descriptionId}>
              <IconButton iconStart="status.info" label={`About ${(values["label"] as string) || "this field"}`} appearance="ghost" size="sm" />
            </Tooltip>
          )}
        </div>
        {helper && !helperInTooltip && (
          <p className="uxms-number-input__description" id={descriptionId}>
            {helper}
          </p>
        )}
      </div>
      <div className="uxms-number-input__stepper">
        <button
          type="button"
          className="uxms-number-input__step"
          aria-label={decrementLabel}
          aria-controls={fieldId}
          tabIndex={-1}
          disabled={!canDecrease}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => stepBy(-step)}
        >
          <Icon name="action.remove" />
        </button>
        <div className="uxms-number-input__frame">
          <div className="uxms-number-input__control">
            <input
              autoComplete="off"
              spellCheck={false}
              inputMode="decimal"
              {...rest}
              id={fieldId}
              type="text"
              role="spinbutton"
              dir="ltr"
              className="uxms-number-input__field"
              style={{ "--_chars": fieldChars } as CSSProperties}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onBlur={handleBlur}
              placeholder={(values["placeholder"] as string) || undefined}
              required={values["required"] === true}
              disabled={isDisabled}
              readOnly={isReadOnly}
              aria-valuenow={current ?? undefined}
              aria-valuemin={min}
              aria-valuemax={max}
              aria-invalid={effectiveStatus === "error" || (text.trim() !== "" && current === null) || undefined}
              aria-describedby={idList(helper && descriptionId, statusMessage && messageId, rest["aria-describedby"])}
            />
          </div>
        </div>
        <button
          type="button"
          className="uxms-number-input__step"
          aria-label={incrementLabel}
          aria-controls={fieldId}
          tabIndex={-1}
          disabled={!canIncrease}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => stepBy(step)}
        >
          <Icon name="action.add" />
        </button>
      </div>
      <FieldMessage block="number-input" id={messageId} status={effectiveStatus} message={statusMessage} />
    </div>
  );
}
