import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { classNames } from "./field.js";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "disabled"> {
  /** Icon alias, e.g. "action.settings". */
  iconStart?: string;
  /** Accessible name (required; not visible). */
  label?: string;
  appearance?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  tone?: string;
  shape?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Makes this a toggle button exposing its state with aria-pressed. */
  toggle?: boolean;
  /** Initial pressed state of a toggle (Studio `selected` property). */
  selected?: boolean;
  /** Controlled pressed state (use with onPressedChange). */
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  disabled?: boolean;
  /** Announces busy state and blocks activation while keeping the accessible name. */
  loading?: boolean;
  recipe?: string;
}

/** Icon-only native button; `label` becomes its accessible name. Pair with a tooltip for sighted users. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({
  iconStart,
  label,
  appearance,
  size,
  tone,
  shape,
  iconPack,
  iconWeight,
  toggle,
  selected,
  pressed,
  onPressedChange,
  disabled,
  loading,
  recipe,
  className,
  style,
  onClick,
  type = "button",
  ...rest
}, ref) {
  const { values, style: tokens } = useComponentProps(
    "icon-button",
    definedProps({ iconStart, label, appearance, size, tone, shape, iconPack, iconWeight, toggle, selected, disabled, loading }),
    recipe,
  );
  const isToggle = values["toggle"] === true;
  const initial = values["selected"] === true;
  const [internal, setInternal] = useState(initial);
  useEffect(() => setInternal(initial), [initial]);
  const isPressed = isToggle && (pressed ?? internal);
  const isLoading = values["loading"] === true;
  const icon = values["iconStart"] as string;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isLoading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    if (event.defaultPrevented || !isToggle) return;
    const next = !isPressed;
    if (pressed === undefined) setInternal(next);
    onPressedChange?.(next);
  };

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={classNames("uxms-icon-button", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-appearance={values["appearance"] as string}
      data-size={values["size"] as string}
      data-selected={isPressed || undefined}
      data-loading={isLoading || undefined}
      disabled={values["disabled"] === true}
      aria-label={rest["aria-label"] ?? ((values["label"] as string) || undefined)}
      aria-pressed={isToggle ? isPressed : rest["aria-pressed"]}
      aria-busy={isLoading || undefined}
      aria-disabled={isLoading || undefined}
      onClick={handleClick}
    >
      {isLoading ? (
        <span className="uxms-icon-button__spinner" aria-hidden="true" />
      ) : (
        icon !== "none" && <Icon name={icon} pack={values["iconPack"] as IconPack} weight={values["iconWeight"] as IconWeight} className="uxms-icon-button__icon" size="1em" />
      )}
    </button>
  );
});
