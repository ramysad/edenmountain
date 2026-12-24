import { useEffect, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, "onChange"> {
  label?: string;
  tone?: string;
  size?: "sm" | "md" | "lg";
  shape?: string;
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Shows a remove button named "Remove <label>"; Backspace and Delete on it also remove. */
  removable?: boolean;
  /** Called when the remove button is activated. Move focus to a sensible place (e.g. the next tag) after removing. */
  onRemove?: () => void;
  /** Accessible name of the remove button (default "Remove <label>"). */
  removeLabel?: string;
  /** Selected state. With `selectable` it is the initial (or, with onSelectedChange, controlled) pressed state. */
  selected?: boolean;
  /** Turns the tag into a toggle button (filter chip) exposing aria-pressed. */
  selectable?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  /** Announced after the label of a static selected tag. */
  selectedLabel?: string;
  disabled?: boolean;
  recipe?: string;
  children?: ReactNode;
}

/** Compact chip for keywords and filters, optionally selectable and removable. */
export function Tag({
  label,
  tone,
  size,
  shape,
  iconStart,
  iconPack,
  iconWeight,
  removable,
  onRemove,
  removeLabel,
  selected,
  selectable,
  onSelectedChange,
  selectedLabel = "selected",
  disabled,
  recipe,
  className,
  style,
  children,
  ...rest
}: TagProps) {
  const { values, style: tokens } = useComponentProps("tag", definedProps({ label, tone, size, shape, iconStart, iconPack, iconWeight, removable, selected, disabled }), recipe);
  const resolvedSelected = values["selected"] === true;
  const [internal, setInternal] = useState(resolvedSelected);
  useEffect(() => setInternal(resolvedSelected), [resolvedSelected]);
  const toggleable = selectable === true || onSelectedChange !== undefined;
  const controlled = onSelectedChange !== undefined && selected !== undefined;
  const isSelected = controlled ? selected === true : internal;
  const isDisabled = values["disabled"] === true;
  const text = typeof children === "string" ? children : (values["label"] as string);
  const start = values["iconStart"] as string;
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const leadingIcon = isSelected && toggleable ? "action.check" : start !== "none" ? start : undefined;

  const toggle = () => {
    if (!controlled) setInternal(!isSelected);
    onSelectedChange?.(!isSelected);
  };
  const onRemoveKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      onRemove?.();
    }
  };

  const content = (
    <>
      {leadingIcon && <Icon name={leadingIcon} pack={pack} weight={weight} size="1em" className="uxms-tag__icon" />}
      <span className="uxms-tag__text">{children ?? text}</span>
    </>
  );

  return (
    <span
      {...rest}
      className={cx("uxms-tag", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-selected={isSelected || undefined}
      data-disabled={isDisabled || undefined}
      data-removable={values["removable"] === true || undefined}
      data-toggle={toggleable || undefined}
    >
      {toggleable ? (
        <button type="button" className="uxms-tag__toggle" aria-pressed={isSelected} disabled={isDisabled} onClick={toggle}>
          {content}
        </button>
      ) : (
        <span className="uxms-tag__label">
          {content}
          {isSelected && <span className="uxms-visually-hidden">, {selectedLabel}</span>}
        </span>
      )}
      {values["removable"] === true && (
        <button
          type="button"
          className="uxms-tag__remove"
          aria-label={removeLabel ?? `Remove ${text}`}
          disabled={isDisabled}
          onClick={() => onRemove?.()}
          onKeyDown={onRemoveKeyDown}
        >
          <Icon name="action.close" pack={pack} weight={weight} size="1em" />
        </button>
      )}
    </span>
  );
}
