import { useEffect, useId, useState, type ChangeEvent, type CSSProperties, type InputHTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { clampNumber, classNames, idList } from "./field.js";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "value" | "defaultValue" | "min" | "max" | "step" | "disabled"> {
  label?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  tone?: string;
  /** Current value. Controlled when used with onValueChange; otherwise the starting value (Studio `value`). */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Show the value in an <output> linked to the slider. */
  showValue?: boolean;
  /** Human-readable value, used for aria-valuetext and the visible output (e.g. "40%" or "£40"). */
  formatValue?: (value: number) => string;
  disabled?: boolean;
  recipe?: string;
}

/** Native range input: arrow, Page and Home/End keys, touch and screen-reader support come from the platform. */
export function Slider({
  label,
  description,
  size,
  tone,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  showValue,
  formatValue,
  disabled,
  recipe,
  id,
  className,
  style,
  onChange,
  ...rest
}: SliderProps) {
  // `value` is not passed through the schema: its 0–100 range only describes the Studio control,
  // while real sliders may use any min/max.
  const { values, style: tokens } = useComponentProps("slider", definedProps({ label, description, size, tone, showValue, disabled }), recipe);
  const autoId = useId();
  const fieldId = id ?? `uxms-slider${autoId}`;
  const descriptionId = `${fieldId}-description`;
  const outputId = `${fieldId}-output`;
  const clamp = (n: number) => clampNumber(n, min, max);
  const controlled = value !== undefined && onValueChange !== undefined;
  const [internal, setInternal] = useState(() => clamp(value ?? defaultValue ?? Number(values["value"] ?? min)));
  // Follow external changes (e.g. the Studio control) while still letting people move the thumb.
  useEffect(() => {
    if (value !== undefined) setInternal(clampNumber(value, min, max));
  }, [value, min, max]);
  const current = value !== undefined && controlled ? clamp(value) : internal;
  const span = max - min;
  const fill = span > 0 ? ((current - min) / span) * 100 : 0;
  const helper = values["description"] as string;
  const isDisabled = values["disabled"] === true;
  const valueText = formatValue ? formatValue(current) : String(current);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    if (!controlled) setInternal(next);
    onValueChange?.(next);
    onChange?.(event);
  };

  return (
    <div
      className={classNames("uxms-slider", className)}
      style={{ ...(tokens as CSSProperties), ["--_fill" as string]: `${fill}%`, ...style }}
      data-size={values["size"] as string}
      data-disabled={isDisabled || undefined}
    >
      <div className="uxms-slider__header">
        <label className="uxms-slider__label" htmlFor={fieldId}>
          {values["label"] as string}
        </label>
        {values["showValue"] === true && (
          // The slider itself announces its value, so the output is not a live region.
          <output className="uxms-slider__value" id={outputId} htmlFor={fieldId} aria-live="off" dir="auto">
            {valueText}
          </output>
        )}
      </div>
      {helper && (
        <p className="uxms-slider__description" id={descriptionId}>
          {helper}
        </p>
      )}
      <input
        {...rest}
        id={fieldId}
        type="range"
        className="uxms-slider__input"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={handleChange}
        disabled={isDisabled}
        aria-valuetext={formatValue ? valueText : rest["aria-valuetext"]}
        aria-describedby={idList(helper && descriptionId, rest["aria-describedby"])}
      />
    </div>
  );
}
