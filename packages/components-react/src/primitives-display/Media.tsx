import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";
import { MediaVideo, type VideoPlayback } from "./MediaVideo.js";

export type MediaAspect = "21:9" | "16:9" | "3:2" | "4:3" | "1:1" | "3:4" | "2:3" | "9:16" | "9:21";
export type MediaOverlayType = "none" | "solid" | "gradient";
export type MediaFit = "cover" | "contain";
export type { VideoPlayback };

export interface MediaProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Programmatic content layered above the image and overlay (for example Card's media badges); the caller positions it. */
  overlayContent?: ReactNode;
  /** Image URL; the placeholder illustration is shown when it is missing or fails to load. With a video it is the poster. */
  mediaSrc?: string;
  /** Alias of `mediaSrc`. */
  src?: string;
  /** Alternative text. Empty or omitted makes the media decorative. */
  mediaAlt?: string;
  /** Alias of `mediaAlt`. */
  alt?: string;
  /** MP4 or WebM video; one that cannot play shows the image or the placeholder instead. */
  videoSrc?: string;
  /** "controls": the browser's player. "ambient": a muted loop with a pause button that waits under reduced motion. */
  videoPlayback?: VideoPlayback;
  /** WebVTT captions offered in the player. */
  captionsSrc?: string;
  /** Accessible names of an ambient video's play/pause button. */
  playLabel?: string;
  pauseLabel?: string;
  /** Approved semantic intent for the placeholder; unset uses the System (neutral) colors. */
  tone?: string;
  mediaAspect?: MediaAspect;
  mediaFit?: MediaFit;
  /** Swaps the placeholder's background and shape colors. */
  mediaReverse?: boolean;
  shape?: string;
  /** Approved gradient shown instead of the placeholder illustration when there is no image. */
  mediaFill?: string;
  overlayType?: MediaOverlayType;
  /** Approved overlay color choice for a solid overlay. */
  overlay?: string;
  /** Approved gradient choice for a gradient overlay; unset fades the Intent's Main color to transparent. */
  gradientOverlay?: string;
  /** Edge the overlay gradient starts from (`up`, `down-right`…); unset keeps the gradient's own direction. */
  gradientDirection?: string;
  /** Intent of the Foundations gradients: "gradient" (their own), "component" (this media's Intent) or an intent name. */
  gradientIntent?: string;
  /** 0–100 in steps of 10; applies to both overlay types. */
  overlayOpacity?: number;
  recipe?: string;
}

const explicit = (value: unknown) => Boolean(value) && value !== "inherit";

/** Image or video box with an intent-colored placeholder illustration and an optional solid or gradient overlay. */
export function Media({ mediaSrc, src, mediaAlt, alt, videoSrc, videoPlayback, captionsSrc, playLabel, pauseLabel, tone, mediaAspect, mediaFit, mediaReverse, shape, mediaFill, overlayType, overlay, gradientOverlay, gradientIntent, gradientDirection, overlayOpacity, recipe, overlayContent, className, style, ...rest }: MediaProps) {
  const { values, style: tokens } = useComponentProps(
    "media",
    definedProps({ mediaSrc: mediaSrc ?? src, mediaAlt: mediaAlt ?? alt, videoSrc, videoPlayback, captionsSrc, tone, mediaAspect, mediaFit, mediaReverse, shape, mediaFill, overlayType, overlay, gradientOverlay, gradientIntent, gradientDirection, overlayOpacity }),
    recipe,
  );
  const image = ((values["mediaSrc"] as string) ?? "").trim();
  const description = ((values["mediaAlt"] as string) ?? "").trim();
  const video = ((values["videoSrc"] as string) ?? "").trim();
  const playback: VideoPlayback = values["videoPlayback"] === "ambient" ? "ambient" : "controls";
  const [failed, setFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => setFailed(false), [image]);
  useEffect(() => setVideoFailed(false), [video]);
  const showVideo = Boolean(video) && !videoFailed;
  const showImage = !showVideo && Boolean(image) && !failed;
  const filled = !showVideo && !showImage && explicit(values["mediaFill"]);
  const overlayKind = (values["overlayType"] as MediaOverlayType | undefined) ?? "none";
  return (
    <div
      {...rest}
      className={cx("uxms-media", className)}
      style={mergeStyle(tokens, style)}
      data-aspect={values["mediaAspect"] as string}
      data-fit={values["mediaFit"] as MediaFit}
      data-video={showVideo ? playback : undefined}
      data-fallback={showVideo || showImage ? undefined : filled ? "fill" : "placeholder"}
      data-reverse={(!showVideo && !showImage && !filled && values["mediaReverse"] === true) || undefined}
      data-overlay={overlayKind !== "none" ? overlayKind : undefined}
      data-overlay-gradient={overlayKind === "gradient" && !explicit(values["gradientOverlay"]) ? "default" : undefined}
    >
      {showVideo ? (
        <MediaVideo
          className="uxms-media__video"
          toggleClassName="uxms-video-toggle uxms-media__toggle"
          src={video}
          poster={image && !failed ? image : undefined}
          playback={playback}
          captions={((values["captionsSrc"] as string) ?? "").trim()}
          label={description}
          playLabel={playLabel}
          pauseLabel={pauseLabel}
          onError={() => setVideoFailed(true)}
        />
      ) : showImage ? (
        <img className="uxms-media__image" src={image} alt={description} onError={() => setFailed(true)} />
      ) : filled ? (
        description ? <span className="uxms-media__fill" role="img" aria-label={description} /> : null
      ) : (
        <svg className="uxms-media__placeholder" viewBox="0 0 960 745" preserveAspectRatio="xMidYMid meet" focusable="false"
          role={description ? "img" : undefined} aria-label={description || undefined} aria-hidden={description ? undefined : true}>
          <g fill="currentColor">
            <circle cx="238" cy="223" r="63" />
            <polygon points="68,677 292,454 376,538 559,356 879,677" />
          </g>
        </svg>
      )}
      {overlayKind !== "none" && <span className="uxms-media__overlay" aria-hidden="true" />}
      {overlayContent}
    </div>
  );
}
