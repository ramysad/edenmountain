import React, { useRef } from "react";
import { ChevronSmallDownIcon, ChevronSmallUpIcon } from "@storybook/icons";

export function NumericInput({ unit, zeroLabel, increment, onStep, glyph, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  unit?: string;
  /** Shown in place of "0" (not while typing) when 0 means "all/none" rather than a quantity. */
  zeroLabel?: string;
  increment?: number;
  /** Leading glyph inside the field (Figma-style: gap, columns, corner radius, ...); decorative, the label names the field. */
  glyph?: React.ReactNode;
  onStep: (value: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const amount = increment ?? (typeof props.step === "number" ? props.step : Number(props.step) || 1);
  const current = props.value === "" || props.value === undefined ? NaN : Number(props.value);
  const min = props.min === undefined ? -Infinity : Number(props.min);
  const max = props.max === undefined ? Infinity : Number(props.max);
  const name = props["aria-label"] ?? props.id ?? "value";
  const label = name.charAt(0).toLowerCase() + name.slice(1);
  const nudge = (direction: number) => {
    const element = input.current;
    if (!element) return;
    if (increment !== undefined) {
      onStep(Number(element.value) + direction * increment);
      return;
    }
    const original = element.value;
    const originalStep = element.step;
    element.step = String(amount);
    if (direction > 0) element.stepUp(); else element.stepDown();
    const next = element.valueAsNumber;
    element.value = original;
    element.step = originalStep;
    if (Number.isFinite(next) && next >= min && next <= max) onStep(next);
  };
  const zero = Boolean(zeroLabel) && current === 0;
  return <div className={`designer-numeric-input${unit ? " designer-numeric-input-unit" : ""}${glyph ? " designer-numeric-input-glyph" : ""}`} data-zero={zero || undefined}>
    {glyph}
    <input {...props} type="number" ref={input} {...(zero ? { "aria-valuetext": zeroLabel } : {})} onKeyDown={event => {
      props.onKeyDown?.(event);
      if (!event.defaultPrevented && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        nudge(event.key === "ArrowUp" ? 1 : -1);
      }
    }} />
    <div className="designer-numeric-spinner">
      <button type="button" aria-label={`Increase ${label}`} disabled={props.disabled || props.readOnly || (Number.isFinite(current) && (increment ? current + increment > max : current >= max))}
        onMouseDown={event => event.preventDefault()} onClick={() => nudge(1)}><ChevronSmallUpIcon aria-hidden="true" /></button>
      <button type="button" aria-label={`Decrease ${label}`} disabled={props.disabled || props.readOnly || (Number.isFinite(current) && (increment ? current - increment < min : current <= min))}
        onMouseDown={event => event.preventDefault()} onClick={() => nudge(-1)}><ChevronSmallDownIcon aria-hidden="true" /></button>
    </div>
    {zero && <span className="designer-numeric-zero" aria-hidden="true">{zeroLabel}</span>}
    {unit && <span className="designer-numeric-unit" aria-hidden="true">{unit}</span>}
  </div>;
}
