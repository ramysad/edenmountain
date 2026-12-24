import { useEffect, useId, useState, type HTMLAttributes } from "react";
import type { SortDirection } from "../DataTable.js";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface SortControlOption {
  value: string;
  label: string;
}

export interface SortControlValue {
  field: string;
  direction: SortDirection;
}

export interface SortControlProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> {
  /** Visible group label (also names the select). */
  label?: string;
  size?: "sm" | "md" | "lg";
  shape?: string;
  /** Initial direction (schema). */
  sortDirection?: SortDirection;
  disabled?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  options?: SortControlOption[];
  /** Controlled value (use with onChange). */
  value?: SortControlValue;
  defaultValue?: Partial<SortControlValue>;
  onChange?: (value: SortControlValue) => void;
  directionLabels?: Record<SortDirection, string>;
  /** Visually hidden prefix of the direction button's name. */
  directionPrefix?: string;
  /** Text announced politely after a change. */
  announce?: (field: string, direction: string) => string;
  recipe?: string;
}

export const DEFAULT_SORT_OPTIONS: SortControlOption[] = [
  { value: "updated", label: "Last updated" },
  { value: "name", label: "Name" },
  { value: "size", label: "File size" },
  { value: "owner", label: "Owner" },
];

const DIRECTION_LABELS: Record<SortDirection, string> = { ascending: "Ascending", descending: "Descending" };

/** "Sort by" group: a native select for the field plus a direction toggle; changes are announced politely. */
export function SortControl({
  label,
  size,
  shape,
  sortDirection,
  disabled,
  fullWidth,
  options = DEFAULT_SORT_OPTIONS,
  value,
  defaultValue,
  onChange,
  directionLabels = DIRECTION_LABELS,
  directionPrefix = "Sort direction:",
  announce = (field, direction) => `Sorted by ${field}, ${direction}`,
  recipe,
  className,
  style,
  ...rest
}: SortControlProps) {
  const { values, style: tokens } = useComponentProps("sort-control", definedProps({ label, size, shape, sortDirection, disabled, fullWidth }), recipe);
  const baseId = `uxms-sort${useId().replace(/:/g, "")}`;
  const initialDirection = (defaultValue?.direction ?? (values["sortDirection"] as SortDirection)) || "ascending";
  const [internal, setInternal] = useState<SortControlValue>({ field: defaultValue?.field ?? options[0]?.value ?? "", direction: initialDirection });
  useEffect(() => setInternal((current) => ({ ...current, direction: initialDirection })), [initialDirection]);
  const current = value ?? internal;
  const [message, setMessage] = useState("");
  const isDisabled = values["disabled"] === true;

  const update = (next: SortControlValue) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
    const fieldLabel = options.find((option) => option.value === next.field)?.label ?? next.field;
    setMessage(announce(fieldLabel, directionLabels[next.direction].toLocaleLowerCase()));
  };

  const nextDirection: SortDirection = current.direction === "ascending" ? "descending" : "ascending";

  return (
    <div
      {...rest}
      role="group"
      aria-labelledby={`${baseId}-label`}
      className={cx("uxms-sort-control", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-disabled={isDisabled || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <label id={`${baseId}-label`} htmlFor={`${baseId}-field`} className="uxms-sort-control__label">
        {values["label"] as string}
      </label>
      <span className="uxms-sort-control__fields">
        <span className="uxms-sort-control__select-wrap">
          <select
            id={`${baseId}-field`}
            className="uxms-sort-control__select"
            value={current.field}
            disabled={isDisabled}
            onChange={(event) => update({ field: event.target.value, direction: current.direction })}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Icon name="nav.chevron-down" size="1em" className="uxms-sort-control__select-icon" />
        </span>
        <button
          type="button"
          className="uxms-sort-control__direction"
          disabled={isDisabled}
          data-direction={current.direction}
          onClick={() => update({ field: current.field, direction: nextDirection })}
        >
          <Icon name={current.direction === "ascending" ? "action.sort-ascending" : "action.sort-descending"} size="1.125em" />
          <span className="uxms-visually-hidden">{directionPrefix} </span>
          <span className="uxms-sort-control__direction-text">{directionLabels[current.direction]}</span>
        </button>
      </span>
      <span className="uxms-visually-hidden" role="status">
        {message}
      </span>
    </div>
  );
}
