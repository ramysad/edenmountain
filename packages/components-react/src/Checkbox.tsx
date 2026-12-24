import { useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type InputHTMLAttributes } from "react";
import { ValidationMessage } from "./primitives-forms/ValidationMessage.js";
import { definedProps, useComponentProps } from "./runtime.js";

export type FieldStatus = "default" | "error" | "warning" | "success";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "disabled" | "checked" | "defaultChecked"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  tone?: string;
  /** Controlled checked state (use with onChange). */
  checked?: boolean;
  /** Initial checked state when uncontrolled; also settable through the Studio `selected` property. */
  defaultChecked?: boolean;
  /** Schema name for the initial checked state (same as defaultChecked). */
  selected?: boolean;
  /** Mixed state, announced as "mixed"; it does not change the submitted value. */
  indeterminate?: boolean;
  disabled?: boolean;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

export function Checkbox({ label, description, message, status, size, tone, checked, defaultChecked, selected, indeterminate, disabled, fullWidth, recipe, id, className, style, onChange, ...rest }: CheckboxProps) {
  const { values, style: tokens } = useComponentProps(
    "checkbox",
    definedProps({ label, description, message, status, size, tone, selected: defaultChecked ?? selected, indeterminate, disabled, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const fieldId = id ?? `uxms-checkbox${autoId}`;
  const ref = useRef<HTMLInputElement>(null);
  const resolvedSelected = values["selected"] === true;
  const [internal, setInternal] = useState(resolvedSelected);
  useEffect(() => setInternal(resolvedSelected), [resolvedSelected]);
  const isChecked = checked ?? internal;
  const mixed = values["indeterminate"] === true;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed;
  }, [mixed]);
  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const describedBy = [helper ? `${fieldId}-description` : "", statusMessage ? `${fieldId}-message` : "", rest["aria-describedby"] ?? ""].filter(Boolean).join(" ") || undefined;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (checked === undefined) setInternal(event.target.checked);
    onChange?.(event);
  };
  return (
    <div
      className={["uxms-checkbox", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
      data-disabled={values["disabled"] === true || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <span className="uxms-checkbox__row">
        <span className="uxms-checkbox__box">
          <input
            {...rest}
            ref={ref}
            id={fieldId}
            type="checkbox"
            className="uxms-checkbox__input"
            checked={isChecked}
            onChange={handleChange}
            disabled={values["disabled"] === true}
            aria-invalid={effectiveStatus === "error" || undefined}
            aria-describedby={describedBy}
          />
          <svg className="uxms-checkbox__mark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            {mixed ? <path d="M4 8h8" /> : <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />}
          </svg>
        </span>
        <label className="uxms-checkbox__label" htmlFor={fieldId}>
          {values["label"] as string}
        </label>
      </span>
      {helper && <p className="uxms-checkbox__description" id={`${fieldId}-description`}>{helper}</p>}
      {statusMessage && (
        <ValidationMessage className="uxms-checkbox__message" id={`${fieldId}-message`} status={effectiveStatus} size={values["size"] as CheckboxProps["size"]}>
          {statusMessage}
        </ValidationMessage>
      )}
    </div>
  );
}
