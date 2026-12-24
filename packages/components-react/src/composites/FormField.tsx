import { cloneElement, isValidElement, useId, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import { Checkbox, type FieldStatus } from "../Checkbox.js";
import { Input } from "../Input.js";
import { Select } from "../Select.js";
import { NumberInput } from "../primitives-forms/NumberInput.js";
import { RadioGroup } from "../primitives-forms/RadioGroup.js";
import { Textarea } from "../primitives-forms/Textarea.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { Autocomplete } from "./Autocomplete.js";
import { Combobox } from "./Combobox.js";
import { FieldFrame, cx, fieldIds, idList, mergeStyle, type CompositeSize } from "./internal.js";
import { MultiSelect } from "./MultiSelect.js";
import { TagInput } from "./TagInput.js";

/** Design-system fields that render their own label, help and message: FormField configures them instead of labelling them twice. */
const SELF_LABELLED = new Set<unknown>([Input, Select, Checkbox, Textarea, NumberInput, RadioGroup, Combobox, Autocomplete, MultiSelect, TagInput]);

/** Props FormField hands to its control (spread them onto the element that receives focus). */
export interface FormFieldControlProps {
  id: string;
  "aria-labelledby": string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-required"?: true;
}

export interface FormFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  label?: string;
  description?: string;
  /** Status message; shown and linked to the control when status is not "default". */
  message?: string;
  status?: FieldStatus;
  required?: boolean;
  /** Shows "(optional)" after the label; ignored when required. */
  optional?: boolean;
  size?: CompositeSize;
  shape?: string;
  /** Id for the control; defaults to the child's own id or a generated one. */
  controlId?: string;
  requiredText?: string;
  optionalText?: string;
  recipe?: string;
  /**
   * One control element (cloned with the field props) or a render function receiving them.
   * Bare native inputs, textareas and selects placed directly inside get the standard field styling.
   */
  children?: ReactElement | ((field: FormFieldControlProps) => ReactNode);
}

/**
 * Generic field wrapper: Label + control + HelperText + ValidationMessage. The control receives `id`,
 * `aria-labelledby`, `aria-describedby` (helper and message), `aria-invalid` and `aria-required`.
 * Design-system fields that already render a label (Input, Select, Checkbox, Textarea, NumberInput,
 * RadioGroup, Combobox, Autocomplete, MultiSelect, TagInput) receive label, description, status, message
 * and required as props instead, so they are never labelled twice.
 */
export function FormField({ label, description, message, status, required, optional, size, shape, controlId, requiredText, optionalText, recipe, className, style, children: rawChildren, ...rest }: FormFieldProps) {
  // Generic renderers pass slot content as an array; a single element is still wired up.
  const children = Array.isArray(rawChildren) && rawChildren.length === 1 ? (rawChildren[0] as FormFieldProps["children"]) : rawChildren;
  const { values, style: tokens } = useComponentProps("form-field", definedProps({ label, description, message, status, required, optional, size, shape }), recipe);
  const autoId = useId();
  const childProps = isValidElement(children) ? (children.props as Record<string, unknown>) : undefined;
  const id = (typeof childProps?.["id"] === "string" ? (childProps["id"] as string) : undefined) ?? controlId ?? `uxms-form-field${autoId}`;
  const ids = fieldIds(id);
  const effectiveStatus = values["status"] as FieldStatus;
  const helper = values["description"] as string;
  const statusMessage = effectiveStatus !== "default" ? (values["message"] as string) : "";
  const isRequired = values["required"] === true;
  const describedBy = idList(helper && ids.descriptionId, statusMessage && ids.messageId);
  const field: FormFieldControlProps = {
    id,
    "aria-labelledby": ids.labelId,
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
    ...(effectiveStatus === "error" ? { "aria-invalid": true as const } : {}),
    ...(isRequired ? { "aria-required": true as const } : {}),
  };

  if (isValidElement(children) && SELF_LABELLED.has(children.type)) {
    const delegated = cloneElement(children as ReactElement<Record<string, unknown>>, {
      label: values["label"] as string,
      ...(helper ? { description: helper } : {}),
      ...(statusMessage ? { status: effectiveStatus, message: statusMessage } : {}),
      ...(isRequired ? { required: true } : {}),
      ...(size ? { size } : {}),
      ...(shape ? { shape } : {}),
      ...(controlId && childProps?.["id"] === undefined ? { id: controlId } : {}),
    });
    return (
      <div {...rest} className={cx("uxms-form-field", className)} style={mergeStyle(tokens, style)} data-size={values["size"] as string} data-status={effectiveStatus} data-delegated="">
        {delegated}
      </div>
    );
  }

  let control: ReactNode;
  if (typeof children === "function") control = children(field);
  else if (Array.isArray(children)) control = children as ReactNode;
  else if (isValidElement(children)) {
    control = cloneElement(children as ReactElement<Record<string, unknown>>, {
      ...field,
      "aria-labelledby": idList(field["aria-labelledby"], childProps?.["aria-labelledby"] as string | undefined),
      "aria-describedby": idList(field["aria-describedby"], childProps?.["aria-describedby"] as string | undefined),
      "aria-invalid": field["aria-invalid"] ?? childProps?.["aria-invalid"],
      "aria-required": field["aria-required"] ?? childProps?.["aria-required"],
    });
  } else control = <textarea {...field} rows={3} />;

  return (
    <div
      {...rest}
      className={cx("uxms-form-field", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-status={effectiveStatus}
    >
      <FieldFrame
        block="form-field"
        htmlFor={id}
        labelId={ids.labelId}
        label={values["label"] as string}
        required={isRequired}
        optional={values["optional"] === true}
        size={values["size"] as CompositeSize}
        description={helper}
        descriptionId={ids.descriptionId}
        status={effectiveStatus}
        message={statusMessage}
        messageId={ids.messageId}
        requiredText={requiredText}
        optionalText={optionalText}
      >
        <div className="uxms-form-field__control">{control}</div>
      </FieldFrame>
    </div>
  );
}
