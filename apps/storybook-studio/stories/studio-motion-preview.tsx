import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Tabs, Tooltip } from "@uxms/components-react";
import { STUDIO_MOTION_TOKENS, STUDIO_SCHEMES, STUDIO_SPEEDS, STUDIO_STYLES, springPath, type MotionScheme, type MotionSpeed, type MotionStyle } from "@uxms/token-registry";
import { MOTION_PATTERNS, springSamples, webCurveSamples, type MotionPattern } from "./studio-motion.js";

type CssValue = (path: string) => string;

export const MOTION_PREVIEWS = [
  { id: "spring", label: "Springs" }, { id: "duration", label: "Durations" },
  { id: "easing", label: "Easing" }, { id: "transitions", label: "Transitions" },
] as const;

export function MotionTabs({ value, onChange, children }: {
  value: typeof MOTION_PREVIEWS[number]["id"]; onChange: (value: string) => void; children: ReactNode;
}) {
  return <Tabs label="Motion categories" value={value} onChange={onChange}
    tabsVariant="line" size="sm" fullWidth adaptive
    items={MOTION_PREVIEWS.map(tab => ({ ...tab, content: value === tab.id ? children : null }))} />;
}

function useMotionActivation(selectionReplay = 0) {
  const [state, setState] = useState({ active: false, replay: 0 });
  const previousSelection = useRef(selectionReplay);
  useEffect(() => {
    if (previousSelection.current !== selectionReplay) {
      previousSelection.current = selectionReplay;
      setState(previous => ({ active: true, replay: previous.replay + 1 }));
    }
  }, [selectionReplay]);
  return {
    ...state,
    play: () => setState(previous => ({ active: true, replay: previous.replay + 1 })),
    stop: () => setState(previous => previous.active ? { ...previous, active: false } : previous),
  };
}

function MotionTile({ name, details, description, className = "", path, testId, open, selected, onSelect, onPlay, onStop, children }: {
  name: string; details: string; description?: string; className?: string; path?: string; testId?: string; open?: boolean;
  selected?: boolean; onSelect?: () => void;
  onPlay: () => void; onStop: () => void; children: ReactNode;
}) {
  const hovered = useRef(false);
  const focused = useRef(false);
  const touchActivated = useRef(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const descriptionId = useId();
  const activate = () => { setDetailsOpen(true); onPlay(); onSelect?.(); };
  return <div className={`studio-motion-specimen ${className}`} data-motion-path={path} data-testid={testId} data-open={open}>
  <Tooltip label={name} description={details} placement="bottom" open={detailsOpen} onOpenChange={setDetailsOpen}
    className="studio-motion-tile">
    <div className="studio-motion-target" role="button" tabIndex={0} aria-label={name}
      aria-pressed={onSelect ? selected : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onPointerEnter={event => {
        if (event.pointerType === "touch") return;
        hovered.current = true;
        onPlay();
      }}
      onPointerLeave={() => { hovered.current = false; if (!focused.current) onStop(); }}
      onFocus={() => { focused.current = true; if (!hovered.current) onPlay(); }}
      onBlur={() => { focused.current = false; if (!hovered.current) onStop(); }}
      onPointerDown={() => { touchActivated.current = false; }}
      onPointerUp={event => {
        if (event.pointerType === "touch") {
          touchActivated.current = true;
          activate();
        }
      }}
      onClick={() => {
        if (touchActivated.current) { touchActivated.current = false; return; }
        activate();
      }}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (!event.repeat) {
            touchActivated.current = false;
            activate();
          }
        }
      }}>
      <div className="studio-motion-visual" aria-hidden="true">{children}</div>
      <span className="studio-motion-name">{name}</span>
    </div>
  </Tooltip>
  {selected && <span className="studio-motion-selected" aria-hidden="true">Selected</span>}
  {description && <p className="studio-motion-description" id={descriptionId}>{description}</p>}
  </div>;
}

function CurvePlot({ easing }: { easing: string }) {
  const coordinates = easing === "linear" ? [0, 0, 1, 1] : easing.match(/-?\d*\.?\d+/g)?.map(Number);
  if (!coordinates || coordinates.length !== 4) throw new Error(`Invalid motion curve: ${easing}`);
  const [x1, y1, x2, y2] = coordinates as [number, number, number, number];
  const top = Math.min(0, 1 - y1, 1 - y2) * 60 - 5;
  const bottom = Math.max(1, 1 - y1, 1 - y2) * 60 + 5;
  return <svg className="studio-motion-curve" viewBox={`-5 ${top} 110 ${bottom - top}`} aria-hidden="true">
    <path className="studio-motion-curve__axis" d="M0 0 V60 H100" />
    <path d={`M0 60 C${x1 * 100} ${(1 - y1) * 60},${x2 * 100} ${(1 - y2) * 60},100 0`} />
  </svg>;
}

function MotionArtwork({ variant = "ridge" }: { variant?: "ridge" | "coast" | "map" }) {
  return <svg className={`studio-motion-art studio-motion-art--${variant}`} viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path className="studio-motion-art__sky" d="M0 0h240v120H0z" />
    {variant === "map" ? <>
      <path className="studio-motion-art__land" d="M0 10 70 0l44 46 65-20 61 24v70H0Z" />
      <path className="studio-motion-art__route" d="m-10 94 63-31 45 21 41-53 53 24 61-28" />
      <circle className="studio-motion-art__sun" cx="139" cy="31" r="9" />
      <circle className="studio-motion-art__near" cx="53" cy="63" r="6" />
    </> : <>
      <circle className="studio-motion-art__sun" cx={variant === "coast" ? 57 : 178} cy="28" r="15" />
      <path className="studio-motion-art__land" d={variant === "coast" ? "M0 78Q50 20 111 64T240 46v74H0Z" : "m0 103 66-77 49 51 35-33 90 76H0Z"} />
      <path className="studio-motion-art__near" d={variant === "coast" ? "M0 98q64-41 132-2t108-18v42H0Z" : "m0 120 91-61 66 40 39-21 44 42Z"} />
    </>}
  </svg>;
}

function PreviewCard() {
  return <><MotionArtwork /><span className="studio-motion-mini-copy"><i /><i /></span></>;
}

function ScenePreview({ layout }: { layout: "collection" | "detail" | "gallery" | "map" | "sheet" | "skeleton" }) {
  return <div className={`studio-scene studio-scene--${layout}`}>
    <div className="studio-scene__chrome"><i /><i /><i /><span /></div>
    <div className="studio-scene__media">
      {layout === "skeleton" ? <span className="studio-scene__placeholder" /> : <MotionArtwork variant={layout === "map" ? "map" : layout === "gallery" ? "coast" : "ridge"} />}
      {layout === "collection" && <MotionArtwork variant="coast" />}
    </div>
    <div className="studio-scene__copy"><span /><span /></div>
  </div>;
}

export function MotionTimingPreview({ name, details, description, duration, easing, reduced, rtl, curve = false, path, distance, mode = "duration", selected, onSelect, selectionReplay = 0 }: {
  name?: string; details?: string; description?: string; duration: string; easing: string; reduced: boolean; rtl: boolean;
  curve?: boolean; path?: string; distance?: string; mode?: "duration" | "easing";
  selected?: boolean; onSelect?: () => void; selectionReplay?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const slide = useRef<HTMLSpanElement>(null);
  const activation = useMotionActivation(selectionReplay);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0]!.contentRect.width));
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!dot.current || !track.current) return;
    const values = webCurveSamples(easing);
    const min = Math.min(0, ...values);
    const range = Math.max(1, ...values) - min;
    const travel = Math.max(0, track.current.clientWidth - dot.current.offsetWidth - 2) * (rtl ? -1 : 1);
    const position = (progress: number) => `translateX(${travel * (progress - min) / range}px)`;
    dot.current.style.transform = position(1);
    if (!activation.active || reduced) return;
    const timing = { duration: parseFloat(duration), easing };
    const animation = dot.current.animate([{ transform: position(0) }, { transform: position(1) }], timing);
    const entrance = slide.current?.animate([
      { transform: `translateX(calc(${rtl ? 1 : -1} * ${distance}))`, opacity: 0 },
      { transform: "none", opacity: 1 },
    ], timing);
    return () => { animation.cancel(); entrance?.cancel(); };
  }, [duration, easing, distance, reduced, rtl, activation.active, activation.replay, width]);
  return <MotionTile name={name ?? (mode === "easing" ? "Easing in action" : "Duration in action")} path={path}
    selected={selected} onSelect={onSelect}
    className={path ? "studio-motion-token" : "foundation-motion-demo studio-motion-hero"}
    description={description ?? (path ? undefined : mode === "easing"
      ? "Easing shapes the character of a movement: how it accelerates, slows down and settles. Compare the travelling card with the entrance below."
      : "Duration sets the pace of a movement. Watch a card travel and a notification arrive together, using the timing selected in Controls.")}
    testId={path ? undefined : "motion-demo"} onPlay={activation.play} onStop={activation.stop}
    details={`${details ?? ""}${details ? "\n" : ""}Duration: ${duration}\nEasing: ${easing}${distance ? `\nSlide distance: ${distance}` : ""}${reduced ? "\nReduced motion: static end state." : ""}`}>
    {curve && <CurvePlot easing={easing} />}
    <div className={path ? "studio-motion-token__track" : "studio-motion-stage"} ref={track}>
      {!path && <><span className="studio-motion-stage__guide" />{mode === "easing" && <CurvePlot easing={easing} />}</>}
      <span ref={dot} className={path ? undefined : "studio-motion-stage__object"} data-testid={path ? undefined : "motion-demo-dot"}>
        {!path && <PreviewCard />}
      </span>
    </div>
    {distance && <span ref={slide} className="foundation-motion-demo__slide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-8" /></svg><span className="studio-motion-mini-copy"><i /><i /></span></span>}
  </MotionTile>;
}

export function MotionTokenGallery({ css, reduced, rtl, category, selectedPath, onSelect }: {
  css: CssValue; reduced: boolean; rtl: boolean; category: "spring" | "duration" | "easing";
  selectedPath: string; onSelect: (path: string) => void;
}) {
  return <section aria-label="Motion token specimens">
    {category === "duration" && <><h2 className="foundation-subhead">Duration scale</h2>
      <p className="foundation-text">Use shorter durations for small changes and longer durations for larger surfaces. Hover to compare; select a card to try it in the main preview and Controls.</p>
      <div className="studio-motion-tokens">{STUDIO_MOTION_TOKENS.filter(token => token.group === "Duration scale").map(token =>
        <MotionTimingPreview key={token.path} name={token.label} path={token.path} details={`${token.path}: ${css(token.path)}`}
          selected={selectedPath === token.path} onSelect={() => onSelect(token.path)}
          duration={css(token.path)} easing="linear" reduced={reduced} rtl={rtl} />)}</div></>}
    {category === "easing" && <><h2 className="foundation-subhead">Easing curves</h2>
      <p className="foundation-text">Hover to compare the curves. Select a card to apply its easing to the main preview and Controls without changing the duration.</p>
      <div className="studio-motion-tokens">{STUDIO_MOTION_TOKENS.filter(token => token.group === "Easing curves").map(token =>
        <MotionTimingPreview key={token.path} name={token.label} path={token.path} description={token.token.$description} details={`${token.path}: ${css(token.path)}`}
          selected={selectedPath === token.path} onSelect={() => onSelect(token.path)}
          duration={css("motion.studio.duration.medium2")} easing={css(token.path)} curve reduced={reduced} rtl={rtl} />)}</div></>}
    {category === "spring" && <><h2 className="foundation-subhead">Spring presets</h2>
      <p className="foundation-text">Spatial springs move elements with a natural settling response; effects springs change opacity without spatial overshoot. Hover to compare physics samples. Select a preset to try it with the main preview's engine and velocity and reveal its token editors in Controls.</p>
      <div className="studio-motion-tokens">{STUDIO_SCHEMES.flatMap(scheme => STUDIO_SPEEDS.flatMap(speed => STUDIO_STYLES.map(style =>
        <SpringPreview key={springPath(scheme, speed, style)} css={css} scheme={scheme} speed={speed} style={style}
          engine="physics" velocity={0} reduced={reduced} rtl={rtl} compact
          selected={selectedPath === springPath(scheme, speed, style)} onSelect={() => onSelect(springPath(scheme, speed, style))} />)))}</div></>}
  </section>;
}

export function SpringPreview({ css, scheme, speed, style, engine, velocity, reduced, rtl, compact = false, selected, onSelect, selectionReplay = 0 }: {
  css: CssValue; scheme: MotionScheme; speed: MotionSpeed; style: MotionStyle;
  engine: "physics" | "web"; velocity: number; reduced: boolean; rtl: boolean; compact?: boolean;
  selected?: boolean; onSelect?: () => void; selectionReplay?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const activation = useMotionActivation(selectionReplay);
  const [width, setWidth] = useState(0);
  const prefix = springPath(scheme, speed, style);
  const damping = Number(css(`${prefix}.damping`));
  const stiffness = Number(css(`${prefix}.stiffness`));
  const duration = parseFloat(css(`${prefix}.duration`));
  const easing = css(`${prefix}.easing`);
  const samples = useMemo(() => springSamples(damping, stiffness, style === "effects" ? 0 : velocity), [damping, stiffness, style, velocity]);
  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0]!.contentRect.width));
    observer.observe(track.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = dot.current;
    const container = track.current;
    if (!element || !container) return;
    const sign = rtl ? -1 : 1;
    // Fit the whole trajectory, including a negative initial velocity and spatial overshoot.
    const values = engine === "physics" ? samples.values : webCurveSamples(easing);
    const min = Math.min(0, ...values);
    const range = Math.max(1, ...values) - min;
    const available = Math.max(0, container.clientWidth - element.offsetWidth);
    const position = (progress: number) => `translateX(${sign * (progress - min) / range * available}px)`;
    const final: Keyframe = style === "spatial" ? { transform: position(1) } : { opacity: 1 };
    element.style.transform = style === "spatial" ? position(1) : "none";
    element.style.opacity = "1";
    if (!activation.active || reduced) return;
    const keyframes = engine === "physics"
      ? samples.values.map(value => style === "spatial" ? { transform: position(value) } : { opacity: Math.max(0, Math.min(1, value)) })
      : [style === "spatial" ? { transform: position(0) } : { opacity: 0 }, final];
    const animation = element.animate(keyframes, {
      duration: engine === "physics" ? samples.duration : duration,
      easing: engine === "physics" ? "linear" : easing,
    });
    return () => animation.cancel();
  }, [samples, duration, easing, engine, style, reduced, rtl, activation.active, activation.replay, width]);
  const details = STUDIO_MOTION_TOKENS.filter(token => token.path.startsWith(`${prefix}.`))
    .map(token => `${token.path}: ${css(token.path)}`).join("\n");
  return <MotionTile name={`${scheme} / ${speed} / ${style}`} path={prefix}
    selected={selected} onSelect={onSelect}
    className={`studio-spring ${compact ? "studio-motion-token" : "foundation-motion-demo studio-motion-hero"}`}
    description={compact ? undefined : `${style === "spatial" ? "Spatial springs move elements between positions with a natural settling response." : "Effects springs change opacity without spatial overshoot."}${engine === "physics"
      ? " Physics uses damping and stiffness with unit mass; initial velocity only affects the spatial preview."
      : " Web curve is a fixed duration/easing approximation, not an interruptible spring."}`}
    testId={compact ? undefined : "spring-preview"} onPlay={activation.play} onStop={activation.stop}
    details={`${details}\nEngine: ${engine === "physics" ? "Physics" : "Web curve"}${engine === "physics" ? `\nDamping ${damping}, stiffness ${stiffness}. Settling time: ${Math.round(samples.duration)}ms (calculated).` : ""}${reduced ? "\nReduced motion: static end state." : ""}`}>
    <div className={compact ? "studio-spring__track" : "studio-motion-stage"} ref={track}>
      {!compact && <span className="studio-motion-stage__guide" />}
      <span ref={dot} className={compact ? "studio-spring__dot" : "studio-spring__dot studio-motion-stage__object"} data-testid={compact ? undefined : "spring-demo-dot"}>
        {!compact && <PreviewCard />}
      </span>
    </div>
  </MotionTile>;
}

function PatternDemo({ pattern, duration, easing, exitDuration, exitEasing, reduced, rtl, distance }: {
  pattern: MotionPattern; duration: string; easing: string; exitDuration: string; exitEasing: string; reduced: boolean; rtl: boolean; distance: string;
}) {
  const activation = useMotionActivation();
  const open = activation.active;
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const id = pattern.id;
  const activeDuration = id === "enter-exit" && !open ? exitDuration : duration;
  const activeEasing = id === "enter-exit" && !open ? exitEasing : easing;
  useEffect(() => {
    const incoming = front.current;
    const outgoing = back.current;
    if (!incoming || !outgoing) return;
    if (firstRender.current) { firstRender.current = false; return; }
    if (reduced) return;
    const sign = rtl ? -1 : 1;
    const start: Keyframe = id === "container" ? { width: "38%", height: "84px", borderRadius: "24px" } :
      id === "forward" ? { transform: `translateX(${sign * 30}%)`, opacity: 0 } :
      id === "lateral" ? { transform: `translateX(${sign * 100}%)` } :
      id === "enter-exit" ? { transform: `translateY(${distance})`, opacity: 0 } :
      { opacity: 0, transform: id === "top-level" ? "scale(.94)" : "none" };
    const end: Keyframe = id === "container" ? { width: "100%", height: "180px", borderRadius: "8px" } :
      { transform: "none", opacity: 1 };
    const timing = { duration: parseFloat(activeDuration), easing: id === "top-level" ? "linear" : activeEasing };
    const enter = incoming.animate(open ? [start, end] : [end, start], timing);
    const fadeThrough: Keyframe[] = open
      ? [{ opacity: 1, offset: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 0, offset: 1 }]
      : [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 1 }];
    const leave = outgoing.animate(id === "top-level" ? fadeThrough.map(keyframe => ({ ...keyframe, easing: activeEasing })) : id === "enter-exit"
      ? open ? [{ opacity: 1 }, { opacity: 0.4 }] : [{ opacity: 0.4 }, { opacity: 1 }]
      : open
      ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: id === "lateral" ? `translateX(${-sign * 100}%)` : "scale(.96)" }]
      : [{ opacity: 0 }, { opacity: 1 }], timing);
    if (id === "top-level") {
      enter.cancel();
      const animation = incoming.animate((open
        ? [{ opacity: 0, transform: "scale(.94)", offset: 0 }, { opacity: 0, transform: "scale(.94)", offset: 0.35 }, { opacity: 1, transform: "none", offset: 1 }]
        : [{ opacity: 1, offset: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 0, offset: 1 }]
      ).map(keyframe => ({ ...keyframe, easing: activeEasing })), timing);
      return () => { animation.cancel(); leave.cancel(); };
    }
    return () => { enter.cancel(); leave.cancel(); };
  }, [open, activation.replay, id, activeDuration, activeEasing, reduced, rtl, distance]);
  return <MotionTile name={pattern.label} description={pattern.note} details={`${open ? "Detail state" : "Initial state"}\nDuration: ${activeDuration}\nEasing: ${activeEasing}${reduced ? "\nReduced motion: static end state." : ""}`}
    className={`studio-pattern studio-pattern--${id}`} testId={`motion-pattern-${id}`} open={open}
    onPlay={activation.play} onStop={activation.stop}>
    <div className="studio-pattern__plot">
      <div className="studio-pattern__back" ref={back}>
        <ScenePreview layout={id === "skeleton" ? "skeleton" : id === "top-level" ? "map" : "collection"} />
      </div>
      <div className="studio-pattern__front" ref={front}>
        <ScenePreview layout={id === "enter-exit" ? "sheet" : id === "lateral" ? "gallery" : "detail"} />
      </div>
    </div>
  </MotionTile>;
}

export function MotionPatterns({ css, reduced, rtl, duration, easing }: {
  css: CssValue; reduced: boolean; rtl: boolean; duration?: string; easing?: string;
}) {
  return <><h2 className="foundation-subhead">Transition patterns</h2><div className="studio-patterns">{MOTION_PATTERNS.map(pattern =>
    <PatternDemo key={pattern.id} pattern={pattern} reduced={reduced} rtl={rtl}
      distance={css("semantic.motion.distance")}
      exitDuration={duration ?? css("motion.studio.duration.short4")}
      exitEasing={easing ?? css("motion.studio.easing.emphasized-accelerate")}
      duration={duration ?? css(`motion.studio.duration.${pattern.duration}`)}
      easing={easing ?? css(`motion.studio.easing.${pattern.easing}`)} />)}</div></>;
}
