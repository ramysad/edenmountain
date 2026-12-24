import { forwardRef, useId, useState, type ChangeEvent, type CSSProperties, type FocusEvent, type InputHTMLAttributes, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "./Icon.js";
import { IconButton } from "./primitives-forms/IconButton.js";
import { ValidationMessage } from "./primitives-forms/ValidationMessage.js";
import { Tooltip } from "./primitives-navigation/Tooltip.js";
import { definedProps, useComponentProps } from "./runtime.js";

export type InputStatus = "default" | "error" | "warning" | "success";
export type InputType = "text" | "email" | "url" | "tel" | "search" | "password";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "disabled" | "readOnly"> {
  label?: string;
  /** Omit the visible label while keeping the field named, including when a composite supplies its label. */
  labelHidden?: boolean;
  description?: string;
  /** Status message; announced and linked to the field when status is not "default". */
  message?: string;
  status?: InputStatus;
  size?: "sm" | "md" | "lg";
  shape?: string;
  /** Show the leading icon; false hides it while keeping the chosen iconStart. */
  leadingIcon?: boolean;
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  inputType?: InputType;
  disabled?: boolean;
  readOnly?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** "floating" places the label inside a taller field and raises it on focus or value. */
  labelStyle?: InputLabelStyle;
  /** Status message as a line below the field or in a status tooltip on focus and hover. */
  messagePlacement?: InputMessagePlacement;
  /** Description as text below the label or behind an info icon after the label. */
  descriptionPlacement?: InputDescriptionPlacement;
  /** Lead the status message with its status icon. */
  messageIcon?: boolean;
  /** Start with the tooltip message shown (previews); hover, blur and Escape still close it. */
  defaultMessageOpen?: boolean;
  /** Content inside the field after the text, such as a clear button or loading indicator. */
  endAdornment?: ReactNode;
  /** Native field attributes; top-level field props take precedence. */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  recipe?: string;
}

export type InputLabelStyle = "standard" | "floating";
export type InputMessagePlacement = "below" | "tooltip";
export type InputDescriptionPlacement = "below" | "tooltip";

const NATIVE_MESSAGES: Partial<Record<InputType, string>> = {
  email: "Enter a valid email address, for example name@example.com.",
  url: "Enter a full web address, for example https://example.com.",
};

/** The browser's verdict on a typed value; empty fields are left to required/submit handling. */
function nativeErrorFor(input: HTMLInputElement, type: InputType): string {
  if (input.value === "" || input.validity.valid) return "";
  return NATIVE_MESSAGES[type] ?? (input.validationMessage || "Enter a valid value.");
}

/** Values in these types are always left-to-right, even inside right-to-left layouts. */
const LTR_TYPES = new Set(["email", "url", "tel"]);

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, labelHidden, description, message, status, size, shape, leadingIcon, iconStart, iconPack, iconWeight, inputType, disabled, readOnly, fullWidth, labelStyle, messagePlacement, messageIcon, descriptionPlacement, defaultMessageOpen, endAdornment, inputProps, recipe, id, className, style, ...rest }, ref) {
  const { values, style: tokens } = useComponentProps(
    "input",
    definedProps({ label, description, message, status, size, shape, leadingIcon, iconStart, iconPack, iconWeight, inputType, disabled, readOnly, fullWidth, labelStyle, messagePlacement, messageIcon, descriptionPlacement }),
    recipe,
  );
  const fieldProps = { ...inputProps, ...rest };
  const autoId = useId();
  const fieldId = id ?? inputProps?.id ?? `uxms-input${autoId}`;
  const descriptionId = `${fieldId}-description`;
  const messageId = `${fieldId}-message`;
  const type = values["inputType"] as InputType;
  const [nativeError, setNativeError] = useState("");
  const authoredStatus = values["status"] as InputStatus;
  // An authored status wins; otherwise a value the browser rejects (an email without @) shows as an error.
  const effectiveStatus: InputStatus = authoredStatus !== "default" ? authoredStatus : nativeError ? "error" : "default";
  const helper = values["description"] as string;
  const helperInTooltip = Boolean(helper) && values["descriptionPlacement"] === "tooltip";
  const statusMessage = authoredStatus !== "default" ? (values["message"] as string) : nativeError;
  const start = values["leadingIcon"] === false ? "none" : (values["iconStart"] as string);
  const floating = !labelHidden && values["labelStyle"] === "floating";
  const inTooltip = values["messagePlacement"] === "tooltip";
  const showMessageIcon = values["messageIcon"] !== false;
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const describedBy = [helper ? descriptionId : "", statusMessage ? messageId : "", fieldProps["aria-describedby"] ?? ""].filter(Boolean).join(" ") || undefined;

  const onBlur = (event: FocusEvent<HTMLInputElement>) => {
    fieldProps.onBlur?.(event);
    setNativeError(nativeErrorFor(event.currentTarget, type));
  };
  // Once shown, the error clears or updates while typing instead of waiting for the next blur.
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    fieldProps.onChange?.(event);
    if (nativeError) setNativeError(nativeErrorFor(event.currentTarget, type));
  };

  const labelNode = (
    <label className="uxms-input__label" htmlFor={fieldId}>
      {values["label"] as string}
    </label>
  );
  // The info icon carries the description on hover and focus; the field stays described by the same text.
  const infoNode = helperInTooltip && (
    <Tooltip className="uxms-input__info" label={helper} tooltipId={descriptionId} iconPack={pack} iconWeight={weight}>
      <IconButton iconStart="status.info" label={`About ${(values["label"] as string) || "this field"}`} appearance="ghost" size="sm" iconPack={pack} iconWeight={weight} />
    </Tooltip>
  );
  const descriptionNode = helper && !helperInTooltip && (
    <p className="uxms-input__description" id={descriptionId}>
      {helper}
    </p>
  );
  const field = (
    <input
      {...fieldProps}
      ref={ref}
      id={fieldId}
      className={["uxms-input__field", inputProps?.className].filter(Boolean).join(" ")}
      type={type}
      dir={LTR_TYPES.has(type) ? "ltr" : fieldProps.dir}
      // A floating label and the leading icon need :placeholder-shown to know the field is empty; a single space keeps it invisible.
      placeholder={floating || start !== "none" ? fieldProps.placeholder || " " : fieldProps.placeholder}
      disabled={values["disabled"] === true}
      readOnly={values["readOnly"] === true}
      aria-label={fieldProps["aria-label"] ?? (labelHidden ? values["label"] as string : undefined)}
      aria-invalid={effectiveStatus === "error" || fieldProps["aria-invalid"]}
      aria-describedby={describedBy}
      onBlur={onBlur}
      onChange={onChange}
      {...(type === "email" ? { autoComplete: fieldProps.autoComplete ?? "email", inputMode: "email" as const } : {})}
      {...(type === "tel" ? { autoComplete: fieldProps.autoComplete ?? "tel", inputMode: "tel" as const } : {})}
      {...(type === "url" ? { inputMode: "url" as const } : {})}
    />
  );
  // The frame is never clipped, so the focus halo can follow the shape outside the control's clip-path.
  const iconNode = start !== "none" && <Icon name={start} pack={pack} weight={weight} className="uxms-input__icon" />;
  const control = (
    <div className="uxms-input__frame">
      <div className="uxms-input__control">
        {!floating && iconNode}
        {floating ? (
          // The icon belongs to the floating group so it rises with the label; it follows the field in the DOM so
          // sibling selectors can read the field's empty and focus state.
          <div className="uxms-input__float">
            {field}
            {labelNode}
            {iconNode}
          </div>
        ) : (
          field
        )}
        {(floating || labelHidden) && infoNode}
        {endAdornment}
      </div>
    </div>
  );
  const tooltipMessage = Boolean(statusMessage) && inTooltip;

  return (
    <div
      className={["uxms-input", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
      data-disabled={values["disabled"] === true || undefined}
      data-readonly={values["readOnly"] === true || undefined}
      data-icon-start={start !== "none" || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
      data-label-style={floating ? "floating" : undefined}
      data-description-placement={helperInTooltip ? "tooltip" : undefined}
      data-message-placement={statusMessage ? (inTooltip ? "tooltip" : "below") : undefined}
    >
      {!floating && !labelHidden &&
        (infoNode ? (
          <div className="uxms-input__label-row">
            {labelNode}
            {infoNode}
          </div>
        ) : (
          labelNode
        ))}
      {!floating && descriptionNode}
      {tooltipMessage ? (
        <Tooltip
          className="uxms-input__tooltip"
          label={statusMessage}
          placement="bottom"
          status={effectiveStatus}
          icon={showMessageIcon}
          iconPack={pack}
          iconWeight={weight}
          tooltipId={messageId}
          defaultOpen={defaultMessageOpen}
        >
          {control}
        </Tooltip>
      ) : (
        control
      )}
      {floating && descriptionNode}
      {statusMessage && !inTooltip && (
        <ValidationMessage
          className="uxms-input__message"
          id={messageId}
          status={effectiveStatus}
          message={statusMessage}
          size={values["size"] as "sm" | "md" | "lg"}
          icon={showMessageIcon}
          iconPack={pack}
          iconWeight={weight}
        />
      )}
      {/* The tooltip is only shown on focus and hover, so its message is also announced from a live region. */}
      {tooltipMessage && (
        <span className="uxms-visually-hidden" role={effectiveStatus === "error" ? "alert" : "status"}>
          {statusMessage}
        </span>
      )}
    </div>
  );
});
