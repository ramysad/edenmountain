import { useEffect, useId, useState, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames, idList } from "./field.js";

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled" | "onChange" | "value"> {
  label?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  tone?: string;
  shape?: string;
  /** Initial on state when uncontrolled (Studio `selected` property). */
  selected?: boolean;
  /** Controlled on state (use with onCheckedChange). */
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  /** Submitted with forms (as `value`) only while the switch is on. */
  name?: string;
  value?: string;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

/** WAI-ARIA switch on a native button: Space and Enter toggle it, and the visible label names it. */
export function Switch({
  label,
  description,
  size,
  tone,
  shape,
  selected,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  name,
  value = "on",
  fullWidth,
  recipe,
  id,
  className,
  style,
  onClick,
  ...rest
}: SwitchProps) {
  const { values, style: tokens } = useComponentProps(
    "switch",
    definedProps({ label, description, size, tone, shape, selected: defaultChecked ?? selected, disabled, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const controlId = id ?? `uxms-switch${autoId}`;
  const labelId = `${controlId}-label`;
  const descriptionId = `${controlId}-description`;
  const initial = values["selected"] === true;
  const [internal, setInternal] = useState(initial);
  useEffect(() => setInternal(initial), [initial]);
  const on = checked ?? internal;
  const helper = values["description"] as string;
  const isDisabled = values["disabled"] === true;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    const next = !on;
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
  };

  return (
    <div
      className={classNames("uxms-switch", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-state={on ? "on" : "off"}
      data-disabled={isDisabled || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <span className="uxms-switch__row">
        <button
          {...rest}
          type="button"
          id={controlId}
          role="switch"
          className="uxms-switch__control"
          aria-checked={on}
          aria-labelledby={rest["aria-label"] ? undefined : labelId}
          aria-describedby={idList(helper && descriptionId, rest["aria-describedby"])}
          disabled={isDisabled}
          onClick={handleClick}
        >
          <span className="uxms-switch__track" aria-hidden="true">
            <span className="uxms-switch__thumb" />
          </span>
        </button>
        <label className="uxms-switch__label" id={labelId} htmlFor={controlId}>
          {values["label"] as string}
        </label>
      </span>
      {helper && (
        <p className="uxms-switch__description" id={descriptionId}>
          {helper}
        </p>
      )}
      {name && <input type="hidden" name={name} value={value} disabled={!on || isDisabled} />}
    </div>
  );
}
