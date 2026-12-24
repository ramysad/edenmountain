import type { HTMLAttributes } from "react";
import { Card } from "../Card.js";
import { Avatar } from "../primitives-display/Avatar.js";
import type { MediaAspect, MediaFit } from "../primitives-display/Media.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { CardChips } from "./CardChips.js";
import { cardTokenOverrides } from "./card-token-overrides.js";

export interface NewsCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  href: string;
  category?: string;
  summary?: string;
  author?: string;
  publishedAt?: string;
  publishedAtDateTime?: string;
  readingTime?: string;
  showAuthor?: boolean;
  showAvatar?: boolean;
  avatarSrc?: string;
  showPublishedAt?: boolean;
  showReadingTime?: boolean;
  showChips?: boolean;
  /** Serialized `{ id, label }` rows shown as display-only Tag chips. */
  chips?: string;
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  media?: boolean;
  mediaSrc?: string;
  mediaAlt?: string;
  /** MP4 or WebM loop shown in the media region (muted, with a pause button); the image is its poster. */
  videoSrc?: string;
  tone?: string;
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  mediaReverse?: boolean;
  mediaFill?: string;
  orientation?: "vertical" | "horizontal";
  titleLevel?: "h2" | "h3" | "h4";
}

/** News summary built on Card's media and single-destination title link. */
export function NewsCard({
  title,
  href,
  category,
  summary,
  author,
  publishedAt,
  publishedAtDateTime,
  readingTime,
  showAuthor,
  showAvatar,
  avatarSrc,
  showPublishedAt,
  showReadingTime,
  showChips,
  chips,
  surface,
  shape,
  elevation,
  border,
  padding,
  media,
  mediaSrc,
  mediaAlt,
  videoSrc,
  tone,
  mediaAspect,
  mediaFit,
  mediaReverse,
  mediaFill,
  orientation,
  titleLevel,
  className,
  style,
  ...rest
}: NewsCardProps) {
  const { values, style: tokens } = useComponentProps(
    "news-card",
    definedProps({
      title,
      href,
      category,
      summary,
      author,
      publishedAt,
      publishedAtDateTime,
      readingTime,
      showAuthor,
      showAvatar,
      avatarSrc,
      showPublishedAt,
      showReadingTime,
      showChips,
      chips,
      surface,
      shape,
      elevation,
      border,
      padding,
      media,
      mediaSrc,
      mediaAlt,
      videoSrc,
      tone,
      mediaAspect,
      mediaFit,
      mediaReverse,
      mediaFill,
      orientation,
      titleLevel,
    }),
  );
  const byline = String(values["author"] ?? "").trim();
  const date = String(values["publishedAt"] ?? "").trim();
  const dateTime = String(values["publishedAtDateTime"] ?? "").trim();
  const duration = String(values["readingTime"] ?? "").trim();
  const showMetadata = (values["showAuthor"] === true && byline)
    || (values["showPublishedAt"] === true && date)
    || (values["showReadingTime"] === true && duration);
  const authorVisible = values["showAuthor"] === true && Boolean(byline);
  const avatarVisible = authorVisible && values["showAvatar"] === true;
  const publication = (
    <>
      {values["showPublishedAt"] === true && date && <time dateTime={dateTime || undefined}>{date}</time>}
      {values["showReadingTime"] === true && duration && <span>{duration}</span>}
    </>
  );

  return (
    <Card
      {...rest}
      className={["uxms-news-card", className].filter(Boolean).join(" ")}
      style={{ ...tokens, ...cardTokenOverrides("news-card"), ...style }}
      surface={values["surface"] as string}
      shape={values["shape"] as string}
      elevation={values["elevation"] as string}
      border={values["border"] as string}
      padding={values["padding"] as string}
      media={values["media"] === true}
      mediaSrc={String(values["mediaSrc"] ?? "")}
      mediaAlt={String(values["mediaAlt"] ?? "")}
      videoSrc={String(values["videoSrc"] ?? "")}
      tone={values["tone"] as string}
      mediaAspect={values["mediaAspect"] as MediaAspect}
      mediaFit={values["mediaFit"] as MediaFit}
      mediaReverse={values["mediaReverse"] === true}
      mediaFill={values["mediaFill"] as string}
      orientation={values["orientation"] as NewsCardProps["orientation"]}
      contentPlacement="flow"
      interactive={Boolean(String(values["href"] ?? "").trim())}
      href={String(values["href"] ?? "")}
      titleLevel={values["titleLevel"] as NewsCardProps["titleLevel"]}
      eyebrow={String(values["category"] ?? "").trim() || undefined}
      title={String(values["title"] ?? "")}
    >
      {String(values["summary"] ?? "").trim() && (
        <p className="uxms-news-card__summary">{String(values["summary"])}</p>
      )}
      {showMetadata && (
        <div className="uxms-news-card__metadata" data-avatar={avatarVisible || undefined}>
          {avatarVisible ? (
            <>
              <Avatar src={String(values["avatarSrc"] ?? "")} label={byline} avatarVariant="image" size="md" aria-hidden="true" />
              <div className="uxms-news-card__author-lockup">
                <span className="uxms-news-card__author" title={byline}>{byline}</span>
                {((values["showPublishedAt"] === true && date) || (values["showReadingTime"] === true && duration)) && (
                  <div className="uxms-news-card__publication">{publication}</div>
                )}
              </div>
            </>
          ) : <>{authorVisible && <span>{byline}</span>}{publication}</>}
        </div>
      )}
      <CardChips show={values["showChips"] === true} value={String(values["chips"] ?? "")} />
    </Card>
  );
}
