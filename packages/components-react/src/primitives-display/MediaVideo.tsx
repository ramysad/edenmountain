import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useStudioRuntime } from "../runtime.js";

export type VideoPlayback = "controls" | "ambient";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const motionQuery = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_MOTION) : undefined);
const subscribeToMotion = (onChange: () => void) => {
  const query = motionQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

/** Reduced motion as the Studio scope sets it (`motion`), else as the operating system reports it. */
export function useReducedMotion(): boolean {
  const { motion } = useStudioRuntime();
  const system = useSyncExternalStore(subscribeToMotion, () => motionQuery()?.matches ?? false, () => false);
  return motion === "reduce" || (motion === "system" && system);
}

export interface MediaVideoProps {
  src: string;
  poster?: string | undefined;
  playback: VideoPlayback;
  /** WebVTT captions offered in the player (controls playback). */
  captions?: string | undefined;
  /** Accessible name; an ambient video without one is decorative. */
  label?: string | undefined;
  className: string;
  /** Class of an ambient video's play/pause button. */
  toggleClassName: string;
  playLabel?: string | undefined;
  pauseLabel?: string | undefined;
  onError(): void;
}

type Choice = "auto" | "play" | "pause";

/**
 * The video of Media and of section backgrounds. Controls playback is the browser's player. Ambient playback runs
 * muted on a loop like a moving image, with a button that pauses it (WCAG 2.2.2), and waits for the viewer when
 * motion is reduced; the poster shows until it plays.
 */
export function MediaVideo({ src, poster, playback, captions, label, className, toggleClassName, playLabel = "Play video", pauseLabel = "Pause video", onError }: MediaVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const ambient = playback === "ambient";
  const [choice, setChoice] = useState<Choice>("auto");
  const [playing, setPlaying] = useState(false);
  useEffect(() => setChoice("auto"), [src]);
  useEffect(() => {
    const video = ref.current;
    if (!video || !ambient) return;
    // Browsers only start muted media on their own; React sets `muted` as a property, so set it before playing.
    video.muted = true;
    if (choice === "pause" || (choice === "auto" && reduced)) {
      video.pause();
      return;
    }
    try {
      // Autoplay can be refused (power saving, browser policy); the button then starts it.
      void video.play()?.catch(() => setPlaying(false));
    } catch {
      setPlaying(false);
    }
  }, [ambient, reduced, choice, src]);
  const name = playing ? pauseLabel : playLabel;
  const toggle = () => {
    const video = ref.current;
    setChoice(playing ? "pause" : "play");
    if (!video) return;
    if (playing) video.pause();
    else {
      // Started from the click itself, so a refused autoplay plays now.
      try {
        void video.play()?.catch(() => setPlaying(false));
      } catch {
        setPlaying(false);
      }
    }
  };
  return (
    <>
      <video
        ref={ref}
        className={className}
        src={src}
        poster={poster || undefined}
        playsInline
        preload={ambient ? "auto" : "metadata"}
        controls={!ambient}
        loop={ambient}
        muted={ambient}
        aria-label={label || undefined}
        aria-hidden={ambient && !label ? true : undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={onError}
      >
        {!ambient && captions ? <track kind="captions" src={captions} label="Captions" default /> : null}
      </video>
      {ambient ? (
        <button type="button" className={toggleClassName} aria-label={name} title={name} onClick={toggle}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path fill="currentColor" d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 2.8v10.4L13.2 8z"} />
          </svg>
        </button>
      ) : null}
    </>
  );
}
