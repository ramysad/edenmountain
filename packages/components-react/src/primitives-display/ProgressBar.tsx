import { useId, type HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ProgressBarProps extends HTMLAttributes<HTMLDivElement> {
  /** Visible label; it is also the progress bar's accessible name. */
  label?: string;
  /** Percentage complete, 0–100. */
  value?: number;
  /** Unknown duration: aria-valuenow is omitted and the bar animates (static under reduced motion). */
  indeterminate?: boolean;
  /** Show the percentage next to the label. */
  showValue?: boolean;
  tone?: string;
  /** Status colours the bar and adds an icon plus announced text, so it is not conveyed by colour alone. */
  status?: FieldStatus;
  size?: "sm" | "md" | "lg";
  /** Formats the visible value and aria-valuetext (default "40%"). */
  formatValue?: (value: number) => string;
  /** Status words appended to aria-valuetext. */
  statusLabels?: Partial<Record<Exclude<FieldStatus, "default">, string>>;
  recipe?: string;
}

const STATUS_LABELS: Record<Exclude<FieldStatus, "default">, string> = { error: "Error", warning: "Warning", success: "Complete" };

/** Determinate or indeterminate progress, named by its visible label. */
export function ProgressBar({ label, value, indeterminate, showValue, tone, status, size, formatValue, statusLabels, recipe, className, style, ...rest }: ProgressBarProps) {
  const { values, style: tokens } = useComponentProps("progress-bar", definedProps({ label, value, indeterminate, showValue, tone, status, size }), recipe);
  const labelId = `uxms-progress${useId()}`;
  const busy = values["indeterminate"] === true;
  const current = Math.min(100, Math.max(0, Number(values["value"]) || 0));
  const state = (values["status"] as FieldStatus) ?? "default";
  const formatted = formatValue ? formatValue(current) : `${current}%`;
  const statusText = state !== "default" ? (statusLabels?.[state] ?? STATUS_LABELS[state]) : "";
  const valueText = busy ? statusText || undefined : statusText ? `${formatted}, ${statusText}` : formatValue ? formatted : undefined;
  return (
    <div
      {...rest}
      className={cx("uxms-progress-bar", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-status={state}
      data-indeterminate={busy || undefined}
    >
      <div className="uxms-progress-bar__header">
        <span className="uxms-progress-bar__label" id={labelId}>{values["label"] as string}</span>
        {(state !== "default" || (values["showValue"] === true && !busy)) && (
          <span className="uxms-progress-bar__value" aria-hidden="true">
            {state !== "default" && <Icon name={`status.${state}`} size="1.125em" className="uxms-progress-bar__status-icon" />}
            {values["showValue"] === true && !busy && <bdi>{formatted}</bdi>}
          </span>
        )}
      </div>
      <div
        className="uxms-progress-bar__track"
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={busy ? undefined : current}
        aria-valuetext={valueText}
      >
        <span className="uxms-progress-bar__fill" style={busy ? undefined : { inlineSize: `${current}%` }} />
      </div>
    </div>
  );
}
