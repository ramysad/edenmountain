import { useEffect, useId, useRef, type CSSProperties, type InputHTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames, idList } from "./field.js";

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "disabled"> {
  label?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  tone?: string;
  /** Initial selected state when uncontrolled (Studio `selected` property); use `checked` + onChange to control it. */
  selected?: boolean;
  disabled?: boolean;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

/** Native radio: radios sharing a `name` form a group, and the browser provides arrow-key selection. */
export function Radio({ label, description, size, tone, selected, disabled, fullWidth, recipe, id, className, style, checked, defaultChecked, ...rest }: RadioProps) {
  const { values, style: tokens } = useComponentProps(
    "radio",
    definedProps({ label, description, size, tone, selected: defaultChecked ?? selected, disabled, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const fieldId = id ?? `uxms-radio${autoId}`;
  const descriptionId = `${fieldId}-description`;
  const ref = useRef<HTMLInputElement>(null);
  const initial = values["selected"] === true;
  // Uncontrolled radios stay DOM-managed so the browser keeps one selection per group; the
  // Studio `selected` value is applied imperatively when it changes.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (checked === undefined && ref.current) ref.current.checked = initial;
  }, [initial, checked]);
  const helper = values["description"] as string;
  const isDisabled = values["disabled"] === true;
  return (
    <div
      className={classNames("uxms-radio", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-disabled={isDisabled || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <span className="uxms-radio__row">
        <span className="uxms-radio__control">
          <input
            {...rest}
            ref={ref}
            id={fieldId}
            type="radio"
            className="uxms-radio__input"
            {...(checked !== undefined ? { checked } : { defaultChecked: initial })}
            disabled={isDisabled}
            aria-describedby={idList(helper && descriptionId, rest["aria-describedby"])}
          />
          <svg className="uxms-radio__mark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <circle cx="8" cy="8" r="3.5" />
          </svg>
        </span>
        <label className="uxms-radio__label" htmlFor={fieldId}>
          {values["label"] as string}
        </label>
      </span>
      {helper && (
        <p className="uxms-radio__description" id={descriptionId}>
          {helper}
        </p>
      )}
    </div>
  );
}
