import { useId, useMemo, useRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { Label } from "../primitives-forms/Label.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, firstEnabled, isRtl, mergeStyle, nextEnabled, normalizeOptions, useControllableState, type CompositeSize } from "./internal.js";

export interface SegmentedControlOption {
  value: string;
  label: string;
  /** Icon alias shown before the label (or instead of it in icon-only mode). */
  icon?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  label?: string;
  labelHidden?: boolean;
  /** Two to five options. */
  options?: SegmentedControlOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  size?: CompositeSize;
  tone?: string;
  shape?: string;
  fullWidth?: boolean;
  /** Show only icons; each option keeps its label as aria-label and tooltip. */
  iconOnly?: boolean;
  disabled?: boolean;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  /** Submits the value under this name in a hidden input. */
  name?: string;
  recipe?: string;
}

export const SAMPLE_LAYOUTS: readonly SegmentedControlOption[] = [
  { value: "list", label: "List", icon: "nav.menu" },
  { value: "board", label: "Board", icon: "object.dashboard" },
  { value: "calendar", label: "Calendar", icon: "object.calendar" },
];

/**
 * Radio group (role="radiogroup" with role="radio" buttons) styled as segments. One tab stop: arrow keys
 * move focus and select, following the reading direction; Home/End jump to the ends. A sliding indicator
 * marks the selection (static under reduced motion; a system colour in forced-colours mode).
 */
export function SegmentedControl({
  label,
  labelHidden,
  options,
  value,
  defaultValue,
  onValueChange,
  size,
  tone,
  shape,
  fullWidth,
  iconOnly,
  disabled,
  iconPack,
  iconWeight,
  name,
  recipe,
  className,
  style,
  id,
  ...rest
}: SegmentedControlProps) {
  const { values, style: tokens } = useComponentProps("segmented-control", definedProps({ label, labelHidden, size, tone, shape, fullWidth, iconOnly, disabled }), recipe);
  const autoId = useId();
  const baseId = id ?? `uxms-segmented-control${autoId}`;
  const labelId = `${baseId}-label`;
  const list = useMemo(() => normalizeOptions(options, SAMPLE_LAYOUTS), [options]);
  const [selected, setSelected] = useControllableState<string | null>(value, defaultValue ?? list[0]?.value ?? null);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const isDisabled = values["disabled"] === true;
  const onlyIcons = values["iconOnly"] === true;
  const isOptionDisabled = (index: number) => isDisabled || list[index]?.disabled === true;
  const selectedIndex = list.findIndex((option) => option.value === selected);
  const tabStop = selectedIndex >= 0 && !isOptionDisabled(selectedIndex) ? selectedIndex : firstEnabled(list.length, isOptionDisabled);

  const choose = (index: number) => {
    const option = list[index];
    if (!option || isOptionDisabled(index)) return;
    if (option.value !== selected) {
      setSelected(option.value);
      onValueChange?.(option.value);
    }
  };
  const moveTo = (index: number) => {
    if (index < 0) return;
    choose(index);
    buttons.current[index]?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = buttons.current.findIndex((button) => button === event.target);
    if (current < 0) return;
    const rtl = isRtl(event.currentTarget);
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[event.key] as 1 | -1 | undefined;
    if (step) {
      event.preventDefault();
      moveTo(nextEnabled(list.length, current, step, isOptionDisabled));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      moveTo(firstEnabled(list.length, isOptionDisabled, event.key === "End"));
    }
  };

  const labelNode = <Label id={labelId} label={values["label"] as string} size={values["size"] as CompositeSize} className="uxms-segmented-control__label" onClick={() => buttons.current[tabStop]?.focus()} />;

  return (
    <div
      {...rest}
      id={id}
      className={cx("uxms-segmented-control", className)}
      style={mergeStyle(tokens, style, { "--_count": Math.max(1, list.length), "--_index": Math.max(0, selectedIndex) } as Record<string, number>) as CSSProperties}
      data-size={values["size"] as string}
      data-full-width={values["fullWidth"] === true || undefined}
      data-icon-only={onlyIcons || undefined}
      data-disabled={isDisabled || undefined}
    >
      {values["labelHidden"] === true ? <span className="uxms-visually-hidden">{labelNode}</span> : labelNode}
      <div role="radiogroup" aria-labelledby={labelId} aria-disabled={isDisabled || undefined} className="uxms-segmented-control__track" onKeyDown={handleKeyDown}>
        <span className="uxms-segmented-control__indicator" aria-hidden="true" hidden={selectedIndex < 0} />
        {list.map((option, index) => {
          const checked = index === selectedIndex;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttons.current[index] = el;
              }}
              type="button"
              role="radio"
              className="uxms-segmented-control__option"
              aria-checked={checked}
              aria-label={onlyIcons ? option.label : undefined}
              title={onlyIcons ? option.label : undefined}
              tabIndex={index === tabStop ? 0 : -1}
              disabled={isOptionDisabled(index)}
              data-checked={checked || undefined}
              onClick={() => choose(index)}
            >
              {option.icon ? <Icon name={option.icon} pack={iconPack} weight={iconWeight} size="1.15em" className="uxms-segmented-control__icon" /> : null}
              {onlyIcons && option.icon ? null : <span className="uxms-segmented-control__text">{option.label}</span>}
            </button>
          );
        })}
      </div>
      {name ? <input type="hidden" name={name} value={selected ?? ""} /> : null}
    </div>
  );
}
