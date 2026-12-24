import type { CSSProperties, LabelHTMLAttributes, ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames } from "./field.js";

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Label text (children take precedence). */
  label?: string;
  size?: "sm" | "md" | "lg";
  /** Shows a visual asterisk and appends a visually hidden "(required)". */
  required?: boolean;
  /** Shows "(optional)" after the text; ignored when required. */
  optional?: boolean;
  /** Spoken required text and visible optional text (translate these). */
  requiredText?: string;
  optionalText?: string;
  recipe?: string;
  children?: ReactNode;
}

/** Native <label>: point `htmlFor` at the field's id so clicking the text focuses the field. */
export function Label({ label, size, required, optional, requiredText = "required", optionalText = "optional", recipe, className, style, children, ...rest }: LabelProps) {
  const { values, style: tokens } = useComponentProps("label", definedProps({ label, size, required, optional }), recipe);
  const isRequired = values["required"] === true;
  const isOptional = !isRequired && values["optional"] === true;
  return (
    <label {...rest} className={classNames("uxms-label", className)} style={{ ...(tokens as CSSProperties), ...style }} data-size={values["size"] as string}>
      <span className="uxms-label__text">{children ?? (values["label"] as string)}</span>
      {/* Explicit spaces keep accessible names readable ("Company (optional)"); flex layout ignores them visually. */}
      {isRequired && (
        <>
          {" "}
          <span className="uxms-label__required" aria-hidden="true">
            *
          </span>
          <span className="uxms-visually-hidden">({requiredText})</span>
        </>
      )}
      {isOptional && (
        <>
          {" "}
          <span className="uxms-label__optional">({optionalText})</span>
        </>
      )}
    </label>
  );
}
