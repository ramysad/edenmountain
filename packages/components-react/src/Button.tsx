import { Children, isValidElement, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import type { ButtonIntent, ButtonVariant } from "@uxms/component-registry";
import { Icon, type IconProps } from "./Icon.js";
import { definedProps, useComponentProps, useGeometryGuard } from "./runtime.js";

export type { ButtonIntent, ButtonVariant } from "@uxms/component-registry";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "disabled"> {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  appearance?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  /** Approved tone choice id, e.g. "tone.accent". */
  tone?: string;
  /** Approved shape choice id, or "inherit". */
  shape?: string;
  iconStart?: string;
  iconEnd?: string;
  iconOnly?: boolean;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  fullWidth?: boolean;
  /** Keeps the accessible name, announces busy state and blocks repeat activation. */
  loading?: boolean;
  disabled?: boolean;
  /** Makes this a toggle button whose `selected` state is exposed with aria-pressed. */
  toggle?: boolean;
  selected?: boolean;
  /** Required for icon-only buttons. */
  ariaLabel?: string;
  /** Recipe id applied at the recipe layer, e.g. "button.primary-cta". */
  recipe?: string;
  label?: string;
  children?: ReactNode;
}

export function Button({
  variant,
  intent,
  appearance,
  size,
  tone,
  shape,
  iconStart,
  iconEnd,
  iconOnly,
  iconPack,
  iconWeight,
  fullWidth,
  loading,
  disabled,
  toggle,
  selected,
  ariaLabel,
  recipe,
  label,
  children,
  className,
  style,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  const { values, style: tokens, inspection } = useComponentProps(
    "button",
    definedProps({ variant, intent, appearance, size, tone, shape, iconStart, iconEnd, iconOnly, iconPack, iconWeight, fullWidth, loading, disabled, toggle, selected, ariaLabel, label: typeof children === "string" ? children : label }),
    recipe,
  );
  const isLoading = values["loading"] === true;
  const isDisabled = values["disabled"] === true;
  const onlyIcon = values["iconOnly"] === true && values["iconStart"] !== "none";
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  const start = values["iconStart"] as string;
  const end = values["iconEnd"] as string;
  const text = typeof children === "string" && inspection?.overridden.includes("label") ? values["label"] as string : children ?? (values["label"] as string);
  const content = Children.toArray(text);
  const first = content[0];
  const last = content.length > 1 ? content.at(-1) : undefined;
  const childStart = isValidElement<IconProps>(first) && first.type === Icon ? first.props.name : undefined;
  const childEnd = isValidElement<IconProps>(last) && last.type === Icon ? last.props.name : undefined;
  const accessibleName = (values["ariaLabel"] as string) || undefined;
  const isToggle = values["toggle"] === true;
  const isSelected = isToggle && values["selected"] === true;
  const paddingProps = childStart || childEnd ? { ...values, iconOnly: onlyIcon, iconStart: start !== "none" ? start : childStart ?? "none", iconEnd: end !== "none" ? end : childEnd ?? "none" } : values;
  const guardedStyle = useGeometryGuard("button", paddingProps, style);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isLoading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      {...rest}
      type={type}
      className={["uxms-button", className].filter(Boolean).join(" ")}
      style={{ ...(tokens as CSSProperties), ...guardedStyle }}
      data-appearance={values["appearance"] as string}
      data-size={values["size"] as string}
      data-icon-only={onlyIcon || undefined}
      data-icon-start={start !== "none" || Boolean(childStart) || undefined}
      data-icon-end={!onlyIcon && (end !== "none" || Boolean(childEnd)) || undefined}
      data-radius-inherited={onlyIcon && values["shape"] === "inherit" || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
      data-loading={isLoading || undefined}
      data-selected={isSelected || undefined}
      disabled={isDisabled}
      aria-disabled={isLoading || undefined}
      aria-busy={isLoading || undefined}
      aria-pressed={isToggle ? isSelected : rest["aria-pressed"]}
      aria-label={onlyIcon ? accessibleName : rest["aria-label"]}
      onClick={handleClick}
    >
      {start !== "none" && <Icon name={start} pack={pack} weight={weight} />}
      {!onlyIcon && <span className="uxms-button__label">{text}</span>}
      {!onlyIcon && end !== "none" && <Icon name={end} pack={pack} weight={weight} />}
      {isLoading && <span className="uxms-button__spinner" aria-hidden="true" />}
    </button>
  );
}
