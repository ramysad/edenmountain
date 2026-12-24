import { useId, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, documentLocale, mergeStyle, toTime } from "./internal.js";

export type TimelineStatus = "default" | "success" | "warning" | "danger";

export interface TimelineEvent {
  id: string;
  title: string;
  description?: ReactNode;
  /** ISO 8601 date-time, e.g. "2026-10-27T22:41:00Z". */
  time: string;
  status?: TimelineStatus;
  /** Icon alias replacing the status icon, e.g. "object.user". */
  icon?: string;
}

export interface TimelineLabels {
  /** Visually hidden status text read before each title ("" reads nothing). */
  status: Record<TimelineStatus, string>;
  /** Heading of events whose time cannot be read. */
  undated: string;
}

const DEFAULT_STATUS_LABELS: Record<TimelineStatus, string> = { default: "", success: "Success", warning: "Warning", danger: "Error" };
const STATUS_ICONS: Record<TimelineStatus, string> = { default: "status.info", success: "status.success", warning: "status.warning", danger: "status.error" };

export const SAMPLE_INCIDENT_EVENTS: readonly TimelineEvent[] = [
  { id: "alert", title: "Latency alert triggered", description: "Checkout p95 latency stayed above 2 s for 5 minutes.", time: "2026-10-27T21:41:00Z", status: "warning" },
  { id: "declared", title: "Incident declared", description: "Severity 2. Omar Khalil is incident commander.", time: "2026-10-27T21:48:00Z", icon: "object.bell" },
  { id: "failures", title: "Payment failures spike", description: "4.2% of checkout attempts failed in eu-west.", time: "2026-10-27T22:05:00Z", status: "danger" },
  { id: "rollback", title: "Rollback deployed", description: "Release 2026.10.27-3 rolled back on all regions.", time: "2026-10-27T22:32:00Z", icon: "action.undo" },
  { id: "recovered", title: "Error rate back to normal", description: "Payments succeeding at 99.97% for 30 minutes.", time: "2026-10-28T00:10:00Z", status: "success" },
  { id: "resolved", title: "Incident resolved", description: "Postmortem scheduled for Thursday at 10:00.", time: "2026-10-28T08:30:00Z", status: "success" },
];

export interface TimelineProps extends Omit<HTMLAttributes<HTMLOListElement>, "title"> {
  /** Accessible name of the list, e.g. "Incident timeline". */
  label?: string;
  /** Smaller markers and tighter spacing, with the time beside the title. */
  compact?: boolean;
  /** Heading element for the day headings. */
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  events?: readonly TimelineEvent[];
  /** Locale for dates and times (default: the document language). */
  locale?: string;
  /** IANA time zone used to group days and format times (default: the viewer's). */
  timeZone?: string;
  /** Oldest first (default) or newest first. */
  order?: "ascending" | "descending";
  /** Visually hidden status words, e.g. { danger: "Critical" }. */
  statusLabels?: Partial<Record<TimelineStatus, string>>;
  undatedLabel?: string;
  recipe?: string;
}

interface DayGroup {
  key: string;
  date: number;
  events: Array<TimelineEvent & { at: number }>;
}

/**
 * Ordered list of dated events grouped under day headings. Each marker pairs a status icon with visually
 * hidden status text, and every date and time is a <time datetime> formatted for the locale.
 */
export function Timeline({
  label,
  compact,
  headingLevel,
  events = SAMPLE_INCIDENT_EVENTS,
  locale,
  timeZone,
  order = "ascending",
  statusLabels,
  undatedLabel = "Date unknown",
  recipe,
  className,
  style,
  ...rest
}: TimelineProps) {
  const { values, style: tokens } = useComponentProps("timeline", definedProps({ label, compact, headingLevel }), recipe);
  const baseId = useId().replace(/:/g, "");
  const Heading = ((values["headingLevel"] as string) || "h3") as "h1" | "h2" | "h3" | "h4";
  const statusText = { ...DEFAULT_STATUS_LABELS, ...statusLabels };
  const lang = locale ?? documentLocale();

  const { groups, dayFormat, timeFormat, fullFormat } = useMemo(() => {
    const keyFormat = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    const dayKey = (at: number) => {
      const parts = Object.fromEntries(keyFormat.formatToParts(at).map((p) => [p.type, p.value]));
      return `${parts["year"]}-${parts["month"]}-${parts["day"]}`;
    };
    const sorted = events
      .map((event) => ({ ...event, at: toTime(event.time) }))
      .sort((a, b) => (Number.isNaN(a.at) ? 1 : Number.isNaN(b.at) ? -1 : order === "ascending" ? a.at - b.at : b.at - a.at));
    const out: DayGroup[] = [];
    for (const event of sorted) {
      const key = Number.isNaN(event.at) ? "undated" : dayKey(event.at);
      const last = out[out.length - 1];
      if (last && last.key === key) last.events.push(event);
      else out.push({ key, date: event.at, events: [event] });
    }
    return {
      groups: out,
      dayFormat: new Intl.DateTimeFormat(lang, { dateStyle: "full", timeZone }),
      timeFormat: new Intl.DateTimeFormat(lang, { timeStyle: "short", timeZone }),
      fullFormat: new Intl.DateTimeFormat(lang, { dateStyle: "long", timeStyle: "short", timeZone }),
    };
  }, [events, order, timeZone, lang]);

  return (
    <ol
      {...rest}
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-timeline", className)}
      style={mergeStyle(tokens, style)}
      data-compact={values["compact"] === true || undefined}
    >
      {groups.map((group, groupIndex) => {
        const headingId = `uxms-timeline${baseId}-day-${groupIndex}`;
        return (
          <li key={group.key} className="uxms-timeline__day">
            <Heading id={headingId} className="uxms-timeline__day-heading">
              {group.key === "undated" ? undatedLabel : <time dateTime={group.key}>{dayFormat.format(group.date)}</time>}
            </Heading>
            <ol className="uxms-timeline__events" aria-labelledby={headingId}>
              {group.events.map((event) => {
                const status: TimelineStatus = event.status ?? "default";
                const hidden = statusText[status];
                return (
                  <li key={event.id} className="uxms-timeline__event" data-status={status}>
                    <span className="uxms-timeline__marker">
                      <Icon name={event.icon ?? STATUS_ICONS[status]} size="1em" className="uxms-timeline__icon" />
                      {hidden ? <span className="uxms-visually-hidden">{hidden}: </span> : null}
                    </span>
                    <div className="uxms-timeline__content">
                      <p className="uxms-timeline__title">{event.title}</p>
                      {Number.isNaN(event.at) ? (
                        <span className="uxms-timeline__time">{event.time}</span>
                      ) : (
                        <time className="uxms-timeline__time" dateTime={new Date(event.at).toISOString()} title={fullFormat.format(event.at)}>
                          {timeFormat.format(event.at)}
                        </time>
                      )}
                      {event.description ? <div className="uxms-timeline__description">{event.description}</div> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}
