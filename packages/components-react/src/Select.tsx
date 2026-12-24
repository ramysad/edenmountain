import { useId, type CSSProperties, type ReactNode, type SelectHTMLAttributes } from "react";
import { Icon } from "./Icon.js";
import type { FieldStatus } from "./Checkbox.js";
import { definedProps, useComponentProps } from "./runtime.js";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size" | "disabled"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  shape?: string;
  options?: SelectOption[];
  /** Optional first option with an empty value, e.g. "Choose a country". */
  placeholder?: string;
  disabled?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/** Labelled native select: the platform picker keeps keyboard, touch and screen-reader behaviour intact. */
export function Select({ label, description, message, status, size, shape, options, placeholder, disabled, fullWidth, recipe, id, className, style, children, ...rest }: SelectProps) {
  const { values, style: tokens } = useComponentProps("select", definedProps({ label, description, message, status, size, shape, disabled, fullWidth }), recipe);
  const autoId = useId();
  const fieldId = id ?? `uxms-select${autoId}`;
  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const describedBy = [helper ? `${fieldId}-description` : "", statusMessage ? `${fieldId}-message` : "", rest["aria-describedby"] ?? ""].filter(Boolean).join(" ") || undefined;
  return (
    <div
      className={["uxms-select", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
      data-disabled={values["disabled"] === true || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <label className="uxms-select__label" htmlFor={fieldId}>{values["label"] as string}</label>
      {helper && <p className="uxms-select__description" id={`${fieldId}-description`}>{helper}</p>}
      <div className="uxms-select__control">
        <select
          {...rest}
          id={fieldId}
          className="uxms-select__field"
          disabled={values["disabled"] === true}
          aria-invalid={effectiveStatus === "error" || undefined}
          aria-describedby={describedBy}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
          ))}
          {children}
        </select>
        <Icon name="nav.chevron-down" className="uxms-select__chevron" />
      </div>
      {statusMessage && (
        <p className="uxms-select__message" id={`${fieldId}-message`} role={effectiveStatus === "error" ? "alert" : "status"}>
          <Icon name={`status.${effectiveStatus}`} />
          <span>{statusMessage}</span>
        </p>
      )}
    </div>
  );
}
