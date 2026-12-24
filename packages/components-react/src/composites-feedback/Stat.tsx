import { useId, type HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import { Skeleton } from "../primitives-display/Skeleton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, type FeedbackSize } from "./internal.js";

export type StatTrend = "up" | "down" | "flat";

export interface StatProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Metric name; names the group. */
  label?: string;
  /** Formatted value, e.g. "12,480" (alias of `statValue`). */
  value?: string | number;
  statValue?: string;
  /** Unit after the value, e.g. "ms" (alias of `statUnit`). */
  unit?: string;
  statUnit?: string;
  /** Change since the comparison period. A number (or numeric string) also sets the trend when `trend` is omitted; other text is shown as is. */
  delta?: number | string;
  /** Appended to numeric deltas (default "%"). */
  deltaUnit?: string;
  /** Formats the absolute value of numeric deltas (default: up to two decimals in the page locale). */
  formatDelta?: (value: number) => string;
  trend?: StatTrend;
  /** Lower is better: a decrease is shown as good, an increase as bad. */
  invertTrend?: boolean;
  /** Comparison period, e.g. "vs last month". */
  comparison?: string;
  /** Values for an aria-hidden sparkline, oldest first. */
  series?: number[];
  tone?: string;
  shape?: string;
  size?: FeedbackSize;
  /** Shows skeletons instead of the value and marks the stat aria-busy. */
  loading?: boolean;
  /** Visually hidden direction words, e.g. { up: "ارتفع بنسبة" }. */
  trendLabels?: Partial<Record<StatTrend, string>>;
  loadingLabel?: string;
  recipe?: string;
}

const TREND_LABELS: Record<StatTrend, string> = { up: "increased by", down: "decreased by", flat: "changed by" };
/* Up and down arrows keep their meaning in RTL; the flat arrow points forward in time, so it mirrors. */
const TREND_ICONS: Record<StatTrend, string> = { up: "action.sort-ascending", down: "action.sort-descending", flat: "action.arrow-forward" };

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const n = Number(value.trim());
  return Number.isFinite(n) ? n : undefined;
}

function asTrend(value: unknown): StatTrend {
  return value === "down" || value === "flat" ? value : "up";
}

function Sparkline({ series }: { series: number[] }) {
  const points = series.filter((n) => typeof n === "number" && Number.isFinite(n));
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  const height = 32;
  const inset = 3;
  const line = points
    .map((n, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(inset + (1 - (n - min) / range) * (height - inset * 2)).toFixed(2)}`)
    .join(" ");
  return (
    <svg className="uxms-stat__sparkline" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polygon className="uxms-stat__sparkline-area" points={`0,${height} ${line} 100,${height}`} />
      <polyline className="uxms-stat__sparkline-line" points={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Metric tile: value, change with announced direction, comparison period and optional sparkline. */
export function Stat({
  label,
  value,
  statValue,
  unit,
  statUnit,
  delta,
  deltaUnit = "%",
  formatDelta,
  trend,
  invertTrend,
  comparison,
  series,
  tone,
  shape,
  size,
  loading,
  trendLabels,
  loadingLabel = "Loading",
  recipe,
  className,
  style,
  ...rest
}: StatProps) {
  const numericDelta = toNumber(delta);
  const derivedTrend = trend ?? (numericDelta === undefined ? undefined : numericDelta > 0 ? "up" : numericDelta < 0 ? "down" : "flat");
  const { values, style: tokens } = useComponentProps(
    "stat",
    definedProps({
      label,
      statValue: value !== undefined ? String(value) : statValue,
      statUnit: unit ?? statUnit,
      delta: delta !== undefined ? String(delta) : undefined,
      trend: derivedTrend,
      invertTrend,
      comparison,
      tone,
      shape,
      size,
      loading,
    }),
    recipe,
  );
  const labelId = `uxms-stat${useId()}`;
  const name = (values["label"] as string) ?? "";
  const shown = (values["statValue"] as string) ?? "";
  const unitText = ((values["statUnit"] as string) ?? "").trim();
  const rawDelta = ((values["delta"] as string) ?? "").trim();
  const parsed = numericDelta ?? toNumber(rawDelta);
  const format = formatDelta ?? ((n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n));
  const deltaText = parsed !== undefined ? `${format(Math.abs(parsed))}${deltaUnit}` : rawDelta;
  const direction = asTrend(values["trend"]);
  const sentiment = direction === "flat" ? "neutral" : (direction === "up") !== (values["invertTrend"] === true) ? "good" : "bad";
  const period = ((values["comparison"] as string) ?? "").trim();
  const busy = values["loading"] === true;
  return (
    <div
      {...rest}
      role="group"
      aria-labelledby={labelId}
      aria-busy={busy || undefined}
      className={cx("uxms-stat", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["size"] as string}
      data-trend={deltaText ? direction : undefined}
      data-sentiment={deltaText ? sentiment : undefined}
      data-loading={busy || undefined}
    >
      <p className="uxms-stat__label" id={labelId}>
        {name}
      </p>
      {busy ? (
        <>
          <span className="uxms-visually-hidden">{loadingLabel}</span>
          <Skeleton className="uxms-stat__skeleton" skeletonShape="text" lines={2} />
        </>
      ) : (
        <>
          <p className="uxms-stat__value">
            <span className="uxms-stat__number">{shown}</span>
            {unitText && <span className="uxms-stat__unit">{unitText === "%" ? unitText : ` ${unitText}`}</span>}
          </p>
          {(deltaText || period) && (
            <p className="uxms-stat__meta">
              {deltaText && (
                <span className="uxms-stat__delta">
                  <Icon name={TREND_ICONS[direction]} size="1em" className="uxms-stat__trend-icon" />
                  <span className="uxms-visually-hidden">{`${trendLabels?.[direction] ?? TREND_LABELS[direction]} `}</span>
                  {deltaText}
                </span>
              )}
              {deltaText && period ? " " : null}
              {period && <span className="uxms-stat__comparison">{period}</span>}
            </p>
          )}
          {Array.isArray(series) && <Sparkline series={series} />}
        </>
      )}
    </div>
  );
}
