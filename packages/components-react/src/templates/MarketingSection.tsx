import { createElement, Fragment, useEffect, useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Container } from "../primitives-layout/Container.js";
import { MediaVideo } from "../primitives-display/MediaVideo.js";
import { DarkSurface, definedProps, useComponentProps } from "../runtime.js";
import { cx, hasContent, headingTag, mergeStyle } from "./internal.js";
import type { MarketingContainerWidth } from "./MarketingLayout.js";

export type MarketingSectionTone = "default" | "subtle" | "inverse" | "accent";
export type MarketingSectionBackground = "none" | "image" | "video";

export interface MarketingSectionProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "title"> {
  /** Section heading; it names the region (aria-labelledby). */
  title?: string;
  /** Short category line above the title (empty = none). */
  eyebrow?: string;
  /** Supporting sentence under the title. */
  description?: string;
  /** Heading element: h1 for the hero only, h2 for the other sections (default). */
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  /** Background from the surface roles (schema `sectionTone`); text colours switch with it. */
  sectionTone?: MarketingSectionTone;
  /** Alignment of the heading block (schema `align`); lay the content out with Grid or Cluster. */
  align?: "start" | "center" | "end" | "stretch";
  /** Vertical rhythm (block padding) and title size. */
  size?: "sm" | "md" | "lg";
  /** Largest inline size of the section content (Container widths from tokens). */
  containerWidth?: MarketingContainerWidth;
  /** Image or video covering the section behind its content (schema `backgroundMedia`). */
  backgroundMedia?: MarketingSectionBackground;
  /** Background photograph; with a video it is the poster, shown until the video plays and under reduced motion. */
  backgroundSrc?: string;
  /** Background MP4 or WebM video: a muted ambient loop with a pause button. */
  backgroundVideoSrc?: string;
  /** Scrim strength between the media and the content, 40–90 (%) on the opacity scale. */
  backgroundScrim?: number;
  /** Accessible names of the background video's play/pause button. */
  playLabel?: string;
  pauseLabel?: string;
  /** Section content: Grid of Cards, Stats, Accordion, a Cluster of Buttons… */
  children?: ReactNode;
  recipe?: string;
}

/**
 * One band of a marketing page: a <section> named by its heading, with an optional eyebrow and description, a surface tone
 * whose text colours keep contrast in light, dark and high-contrast modes, and token block padding for a consistent rhythm.
 * Background media sits behind a dark scrim; the content then uses on-media text and dark-mode components in every mode.
 */
export function MarketingSection({
  title,
  eyebrow,
  description,
  headingLevel,
  sectionTone,
  align,
  size,
  containerWidth,
  backgroundMedia,
  backgroundSrc,
  backgroundVideoSrc,
  backgroundScrim,
  playLabel,
  pauseLabel,
  children,
  recipe,
  className,
  style,
  ...rest
}: MarketingSectionProps) {
  const { values, style: tokens } = useComponentProps("marketing-section", definedProps({ title, eyebrow, description, headingLevel, sectionTone, align, size, containerWidth, backgroundMedia, backgroundSrc, backgroundVideoSrc, backgroundScrim }), recipe);
  const titleId = `uxms-marketing-section${useId().replace(/:/g, "")}-title`;
  const heading = ((values["title"] as string) ?? "").trim();
  const kicker = ((values["eyebrow"] as string) ?? "").trim();
  const text = ((values["description"] as string) ?? "").trim();
  const hasHeader = Boolean(heading || kicker || text);
  const kind = values["backgroundMedia"] as MarketingSectionBackground | undefined;
  const image = kind === "image" || kind === "video" ? ((values["backgroundSrc"] as string) ?? "").trim() : "";
  const video = kind === "video" ? ((values["backgroundVideoSrc"] as string) ?? "").trim() : "";
  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => setImageFailed(false), [image]);
  useEffect(() => setVideoFailed(false), [video]);
  // The scrim and on-media colours follow the chosen media, not its loading, so text never flips mid-load.
  const withMedia = Boolean(image || video);
  const scrim = Number(values["backgroundScrim"]);
  const scrimStep = Number.isInteger(scrim) && scrim >= 40 && scrim <= 90 && scrim % 10 === 0 ? scrim : 60;
  const Content = withMedia ? DarkSurface : Fragment;

  return (
    <section
      {...rest}
      className={cx("uxms-marketing-section", className)}
      style={mergeStyle(tokens, style, withMedia ? { "--_scrim-opacity": `var(--uxms-opacity-${scrimStep}, ${scrimStep / 100})` } : undefined) as CSSProperties}
      aria-labelledby={heading ? titleId : rest["aria-labelledby"]}
      data-tone={values["sectionTone"] as string}
      data-align={values["align"] as string}
      data-size={values["size"] as string}
      data-media={withMedia ? kind : undefined}
    >
      {withMedia && (
        <div className="uxms-marketing-section__media">
          {video && !videoFailed ? (
            <MediaVideo
              className="uxms-marketing-section__video"
              toggleClassName="uxms-video-toggle uxms-marketing-section__toggle"
              src={video}
              poster={image && !imageFailed ? image : undefined}
              playback="ambient"
              playLabel={playLabel}
              pauseLabel={pauseLabel}
              onError={() => setVideoFailed(true)}
            />
          ) : image && !imageFailed ? (
            <img className="uxms-marketing-section__image" src={image} alt="" onError={() => setImageFailed(true)} />
          ) : null}
          <span className="uxms-marketing-section__scrim" aria-hidden="true" />
        </div>
      )}
      <Content>
        <Container className="uxms-marketing-section__inner" containerWidth={values["containerWidth"] as MarketingContainerWidth}>
          {hasHeader && (
            <div className="uxms-marketing-section__header">
              {kicker && <p className="uxms-marketing-section__eyebrow">{kicker}</p>}
              {heading && createElement(headingTag(values["headingLevel"], "h2"), { id: titleId, className: "uxms-marketing-section__title" }, heading)}
              {text && <p className="uxms-marketing-section__description">{text}</p>}
            </div>
          )}
          {hasContent(children) && <div className="uxms-marketing-section__content">{children}</div>}
        </Container>
      </Content>
    </section>
  );
}
