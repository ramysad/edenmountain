import { useEffect, useId, useState, type ChangeEvent, type CSSProperties, type FieldsetHTMLAttributes } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FieldMessage, RequiredMark, classNames, idList } from "./field.js";
import { Radio } from "./Radio.js";

export interface RadioGroupOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps extends Omit<FieldsetHTMLAttributes<HTMLFieldSetElement>, "disabled" | "onChange" | "defaultValue"> {
  /** Legend text naming the group. */
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  tone?: string;
  axis?: "vertical" | "horizontal";
  /** Stretch to the container width. */
  fullWidth?: boolean;
  required?: boolean;
  disabled?: boolean;
  options?: RadioGroupOption[];
  /** Controlled selected value (use with onValueChange). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Shared native name; generated when omitted. */
  name?: string;
  recipe?: string;
}

export const DEFAULT_RADIO_GROUP_OPTIONS: RadioGroupOption[] = [
  { value: "standard", label: "Standard", description: "3–5 working days, free" },
  { value: "express", label: "Express", description: "Next working day, $9" },
  { value: "pickup", label: "Store pickup", description: "Ready in 2 hours" },
];

/** Fieldset + legend of native radios; status, description and required state are exposed on the group. */
export function RadioGroup({
  label,
  description,
  message,
  status,
  size,
  tone,
  axis,
  fullWidth,
  required,
  disabled,
  options = DEFAULT_RADIO_GROUP_OPTIONS,
  value,
  defaultValue,
  onValueChange,
  name,
  recipe,
  id,
  className,
  style,
  ...rest
}: RadioGroupProps) {
  const { values, style: tokens } = useComponentProps(
    "radio-group",
    definedProps({ label, description, message, status, size, tone, axis, required, disabled, fullWidth }),
    recipe,
  );
  const autoId = useId();
  const groupId = id ?? `uxms-radio-group${autoId}`;
  const legendId = `${groupId}-legend`;
  const descriptionId = `${groupId}-description`;
  const messageId = `${groupId}-message`;
  const groupName = name ?? groupId;
  const [internal, setInternal] = useState(defaultValue ?? "");
  useEffect(() => {
    if (defaultValue !== undefined) setInternal(defaultValue);
  }, [defaultValue]);
  const selected = value ?? internal;
  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const isDisabled = values["disabled"] === true;
  const isRequired = values["required"] === true;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (value === undefined) setInternal(next);
    if (next !== selected) onValueChange?.(next);
  };

  return (
    <fieldset
      {...rest}
      id={groupId}
      role="radiogroup"
      className={classNames("uxms-radio-group", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-axis={values["axis"] as string}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
      disabled={isDisabled}
      aria-labelledby={legendId}
      aria-describedby={idList(helper && descriptionId, statusMessage && messageId, rest["aria-describedby"])}
      aria-required={isRequired || undefined}
      aria-invalid={effectiveStatus === "error" || undefined}
    >
      <legend className="uxms-radio-group__legend" id={legendId}>
        {values["label"] as string}
        {isRequired && <RequiredMark block="radio-group" />}
      </legend>
      {helper && (
        <p className="uxms-radio-group__description" id={descriptionId}>
          {helper}
        </p>
      )}
      <div className="uxms-radio-group__options">
        {options.map((option, index) => (
          <Radio
            key={option.value}
            id={`${groupId}-option-${index}`}
            className="uxms-radio-group__option"
            name={groupName}
            value={option.value}
            label={option.label}
            description={option.description ?? ""}
            size={values["size"] as "sm" | "md" | "lg"}
            disabled={isDisabled || option.disabled === true}
            required={isRequired}
            checked={selected === option.value}
            onChange={handleChange}
          />
        ))}
      </div>
      <FieldMessage block="radio-group" id={messageId} status={effectiveStatus} message={statusMessage} />
    </fieldset>
  );
}
