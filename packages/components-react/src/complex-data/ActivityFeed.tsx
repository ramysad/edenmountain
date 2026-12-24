import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent } from "react";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { Avatar } from "../primitives-display/Avatar.js";
import { Link } from "../primitives-display/Link.js";
import { Skeleton } from "../primitives-display/Skeleton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { LiveRegion, cx, documentLocale, mergeStyle, toTime, useAnnouncer } from "./internal.js";

export interface ActivityActor {
  name: string;
  /** Photo URL; initials are shown otherwise. */
  avatar?: string;
  href?: string;
}

export interface ActivityObject {
  label: string;
  href?: string;
}

export interface ActivityAttachment {
  name: string;
  href?: string;
  /** Human-readable size, e.g. "2.4 MB". */
  size?: string;
  /** Icon alias (default "object.file"). */
  icon?: string;
}

export interface ActivityItem {
  id: string;
  actor: ActivityActor | string;
  /** What happened, e.g. "commented on". */
  action: string;
  /** What it happened to; linked when it has an href. */
  object?: ActivityObject | string;
  /** ISO 8601 date-time. */
  time: string;
  comment?: string;
  attachment?: ActivityAttachment;
  unread?: boolean;
}

export interface ActivityFeedLabels {
  /** Visually hidden prefix of unread items. */
  unread: string;
  loadMore: string;
  /** Announced after "Load more" adds items. */
  loaded: (count: number) => string;
  /** Shown when there is no activity. */
  empty: string;
}

const DEFAULT_LABELS: ActivityFeedLabels = {
  unread: "Unread",
  loadMore: "Load more",
  loaded: (count) => `${count} more ${count === 1 ? "activity" : "activities"} loaded`,
  empty: "No activity yet.",
};

/** Reference time of the sample data, so its relative times read naturally ("3 hours ago"). */
export const SAMPLE_ACTIVITY_NOW = "2026-10-29T12:00:00Z";

export const SAMPLE_ACTIVITY: readonly ActivityItem[] = [
  { id: "a1", actor: { name: "Maya Haddad" }, action: "commented on", object: { label: "Checkout redesign", href: "#checkout" }, time: "2026-10-29T11:48:00Z", comment: "The new address step tested well. Shipping the copy tweaks today.", unread: true },
  { id: "a2", actor: { name: "Omar Khalil" }, action: "moved to At risk", object: { label: "Accessibility audit", href: "#audit" }, time: "2026-10-29T09:05:00Z", unread: true },
  { id: "a3", actor: { name: "Lina Saab" }, action: "uploaded a file to", object: { label: "Design tokens v3", href: "#tokens" }, time: "2026-10-29T07:30:00Z", attachment: { name: "token-audit.pdf", size: "2.4 MB", href: "#token-audit" } },
  { id: "a4", actor: { name: "Daniel Park" }, action: "completed", object: { label: "Billing migration dry run", href: "#billing" }, time: "2026-10-28T16:20:00Z" },
  { id: "a5", actor: { name: "Sofia Rossi" }, action: "assigned you to", object: { label: "Dark mode", href: "#dark-mode" }, time: "2026-10-27T10:00:00Z" },
];

function normalizeActor(actor: ActivityItem["actor"]): ActivityActor {
  return typeof actor === "string" ? { name: actor } : actor;
}
function normalizeObject(object: ActivityItem["object"]): ActivityObject | undefined {
  return typeof object === "string" ? { label: object } : object;
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
  ["week", 4.345],
  ["month", 12],
  ["year", Number.POSITIVE_INFINITY],
];

/** "3 hours ago", "yesterday", "in 2 days"… for `time` relative to `now`. */
export function formatRelativeTime(time: Date | number | string, now: Date | number | string, locale?: string): string {
  let delta = (toTime(time) - toTime(now)) / 1000;
  if (Number.isNaN(delta)) return "";
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (Math.abs(delta) < size) return format.format(Math.round(delta), unit);
    delta /= size;
  }
  return format.format(Math.round(delta), "year");
}

export interface ActivityFeedProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Accessible name of the feed, e.g. "Team activity". */
  label?: string;
  /** Marks the feed busy (aria-busy) while items are being loaded. */
  loading?: boolean;
  shape?: string;
  items?: readonly ActivityItem[];
  /** Total number of items when known (aria-setsize); unknown totals are -1 while more can load. */
  totalCount?: number;
  /** Shows "Load more" (default: when onLoadMore is given). */
  hasMore?: boolean;
  /** Loads the next items; the feed stays aria-busy until the returned promise settles. */
  onLoadMore?: () => void | Promise<unknown>;
  /** Reference time for relative times (default: now, refreshed every minute). */
  now?: Date | number | string;
  locale?: string;
  timeZone?: string;
  labels?: Partial<ActivityFeedLabels>;
  recipe?: string;
}

/**
 * WAI-ARIA feed (role="feed") of activity articles. Each article is focusable, labelled by its summary and
 * described by its time and comment, with aria-posinset/aria-setsize. Page Down/Page Up move focus between
 * articles, Ctrl+End leaves the feed (to "Load more") and Ctrl+Home returns to the first article. "Load more"
 * keeps the feed aria-busy while loading and announces how many activities arrived.
 */
export function ActivityFeed({
  label,
  loading,
  shape,
  items,
  totalCount,
  hasMore,
  onLoadMore,
  now,
  locale,
  timeZone,
  labels: labelOverrides,
  recipe,
  className,
  style,
  ...rest
}: ActivityFeedProps) {
  const { values, style: tokens } = useComponentProps("activity-feed", definedProps({ label, loading, shape }), recipe);
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const baseId = `uxms-activity-feed${useId().replace(/:/g, "")}`;
  const list = items ?? SAMPLE_ACTIVITY;
  const feedRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [announcement, announce] = useAnnouncer();
  const pending = useRef<{ from: number; hadFocus: boolean } | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const reference = now ?? (items === undefined ? SAMPLE_ACTIVITY_NOW : clock);
  const lang = locale ?? documentLocale();
  const showMore = hasMore ?? onLoadMore !== undefined;
  const isBusy = busy || values["loading"] === true;
  const setSize = totalCount ?? (showMore ? -1 : list.length);

  useEffect(() => {
    if (now !== undefined || items === undefined) return;
    const timer = setInterval(() => setClock(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [now, items]);

  const absolute = useMemo(() => new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone }), [lang, timeZone]);
  const articles = () => Array.from(feedRef.current?.querySelectorAll<HTMLElement>("article.uxms-activity-feed__item") ?? []);

  useEffect(() => {
    const load = pending.current;
    if (!load || list.length <= load.from) return;
    pending.current = null;
    announce(labels.loaded(list.length - load.from));
    // When "Load more" disappears (nothing left), continue reading at the first new article.
    if (load.hadFocus && !moreRef.current?.querySelector("button")) articles()[load.from]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.length]);

  const loadMore = async () => {
    if (busy || !onLoadMore) return;
    pending.current = { from: list.length, hadFocus: moreRef.current?.contains(document.activeElement) ?? false };
    setBusy(true);
    try {
      await onLoadMore();
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const all = articles();
    const index = all.findIndex((article) => article.contains(event.target as Node));
    if (index < 0) return;
    const ctrl = event.ctrlKey || event.metaKey;
    let target: HTMLElement | null | undefined;
    if (event.key === "PageDown") target = all[Math.min(index + 1, all.length - 1)];
    else if (event.key === "PageUp") target = all[Math.max(index - 1, 0)];
    else if (ctrl && event.key === "Home") target = all[0];
    else if (ctrl && event.key === "End") target = moreRef.current?.querySelector<HTMLElement>("button") ?? all[all.length - 1];
    if (!target) return;
    event.preventDefault();
    target.focus();
  };

  return (
    <div {...rest} className={cx("uxms-activity-feed", className)} style={mergeStyle(tokens, style)}>
      <div
        ref={feedRef}
        role="feed"
        aria-label={(values["label"] as string) || undefined}
        aria-busy={isBusy || undefined}
        className="uxms-activity-feed__feed"
        onKeyDown={onKeyDown}
      >
        {list.map((item, index) => {
          const actor = normalizeActor(item.actor);
          const object = normalizeObject(item.object);
          const id = `${baseId}-${index}`;
          const at = toTime(item.time);
          return (
            <article
              key={item.id}
              className="uxms-activity-feed__item"
              tabIndex={0}
              aria-posinset={index + 1}
              aria-setsize={setSize}
              aria-labelledby={`${id}-summary`}
              aria-describedby={[`${id}-time`, item.comment ? `${id}-comment` : ""].filter(Boolean).join(" ")}
              data-unread={item.unread || undefined}
            >
              <Avatar className="uxms-activity-feed__avatar" name={actor.name} src={actor.avatar} size="sm" aria-hidden="true" />
              <div className="uxms-activity-feed__body">
                <p className="uxms-activity-feed__summary" id={`${id}-summary`}>
                  {item.unread ? <span className="uxms-visually-hidden">{labels.unread}: </span> : null}
                  {actor.href ? (
                    <Link className="uxms-activity-feed__actor" href={actor.href} label={actor.name} />
                  ) : (
                    <span className="uxms-activity-feed__actor">{actor.name}</span>
                  )}{" "}
                  {item.action}
                  {object ? (
                    <>
                      {" "}
                      {object.href ? <Link className="uxms-activity-feed__object" href={object.href} label={object.label} /> : <span className="uxms-activity-feed__object">{object.label}</span>}
                    </>
                  ) : null}
                </p>
                <p className="uxms-activity-feed__meta">
                  {Number.isNaN(at) ? (
                    <span id={`${id}-time`}>{item.time}</span>
                  ) : (
                    <time id={`${id}-time`} dateTime={new Date(at).toISOString()} title={absolute.format(at)}>
                      {formatRelativeTime(at, reference, lang)}
                    </time>
                  )}
                </p>
                {item.comment ? (
                  <blockquote className="uxms-activity-feed__comment" id={`${id}-comment`}>
                    <p>{item.comment}</p>
                  </blockquote>
                ) : null}
                {item.attachment ? (
                  item.attachment.href ? (
                    <a className="uxms-activity-feed__attachment" href={item.attachment.href}>
                      <Icon name={item.attachment.icon ?? "object.file"} />
                      <span className="uxms-activity-feed__attachment-name">{item.attachment.name}</span>
                      {item.attachment.size ? <span className="uxms-activity-feed__attachment-size">{item.attachment.size}</span> : null}
                    </a>
                  ) : (
                    <span className="uxms-activity-feed__attachment">
                      <Icon name={item.attachment.icon ?? "object.file"} />
                      <span className="uxms-activity-feed__attachment-name">{item.attachment.name}</span>
                      {item.attachment.size ? <span className="uxms-activity-feed__attachment-size">{item.attachment.size}</span> : null}
                    </span>
                  )
                ) : null}
              </div>
              {item.unread ? <span className="uxms-activity-feed__dot" aria-hidden="true" /> : null}
            </article>
          );
        })}
      </div>
      {list.length === 0 && !isBusy ? <p className="uxms-activity-feed__empty">{labels.empty}</p> : null}
      {list.length === 0 && isBusy ? (
        <div className="uxms-activity-feed__skeletons" aria-hidden="true">
          {[0, 1, 2].map((n) => (
            <Skeleton key={n} skeletonShape="text" lines={2} />
          ))}
        </div>
      ) : null}
      {showMore ? (
        <div ref={moreRef} className="uxms-activity-feed__more">
          <Button appearance="outline" size="sm" label={labels.loadMore} loading={busy} onClick={() => void loadMore()} />
        </div>
      ) : null}
      <LiveRegion message={announcement} />
    </div>
  );
}
