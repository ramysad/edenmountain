import { useEffect, useRef, type CSSProperties } from "react";
import { Icon, Link } from "@uxms/components-react";
import { CITIES } from "./cities.js";
import { createTerrain, sampleMountain, type TerrainPoint } from "./landscape-terrain.js";
import "./digital-landscape.css";

const MOUNTAIN = new URL("../../../../../src/assets/images/graphic-mountain.webp", import.meta.url).href;
const RIPPLE_STARTS = [
  { progress: 0.02, scale: 1 },
  { progress: 0.43, scale: 0.65 },
] as const;
const RIPPLE_DURATION = 0.12;

export function DigitalLandscape() {
  const sceneRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!scene || !stage || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) {
      console.error("Unable to initialize the digital landscape canvas.");
      scene.setAttribute("data-canvas-unavailable", "");
      return;
    }

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forcedColors = window.matchMedia("(forced-colors: active)");
    const styles = getComputedStyle(scene);
    const colors: readonly [string, string] = [styles.getPropertyValue("--uxms-brand-accent-400").trim(), styles.getPropertyValue("--uxms-brand-accent-100").trim()];
    if (colors.some(color => !color || !CSS.supports("color", color))) {
      console.error("Digital landscape requires valid brand accent colors.");
      scene.setAttribute("data-canvas-unavailable", "");
      return;
    }
    let width = 0;
    let height = 0;
    let waveHeight = 0;
    let mountainImage: ReturnType<typeof sampleMountain>;
    let points: TerrainPoint[] = [];
    let frame = 0;
    let scrollFrame = 0;
    let lastTime = 0;
    let phase = 0;
    let visible = true;
    const pointer = { x: 0, y: 0, strength: 0 };
    const target = { x: 0, y: 0, strength: 0 };
    const cityElements = [...stage.querySelectorAll<HTMLElement>(".eden-digital-landscape__city")];
    const content = stage.querySelector<HTMLElement>(".eden-digital-landscape__content");
    const title = content?.querySelector<HTMLElement>("h1");
    const ripples: { origin: TerrainPoint; effect: AnimationEffect }[] = [];

    const placeCities = () => {
      ripples.length = 0;
      const stageLeft = stage.getBoundingClientRect().left;
      const copyRight = Math.max(content?.getBoundingClientRect().right ?? 0, title?.getBoundingClientRect().right ?? 0) - stageLeft;
      const cityStart = copyRight + Math.max(32, width * 0.04);
      const placed: { x: number; y: number; halfWidth: number }[] = [];
      cityElements.forEach((element, index) => {
        const city = CITIES[index];
        if (!city || !element.offsetWidth) return;
        const x = cityStart + (width - cityStart) * city.landscapeX;
        const y = height * city.landscapeY;
        const halfWidth = element.offsetWidth / 2 + 8;
        const clearance = element.offsetHeight + 12;
        let closest: TerrainPoint | undefined;
        let best = Infinity;
        for (const point of points) {
          if (point.mountain || point.marker || point.x < cityStart + halfWidth || point.x > width - halfWidth) continue;
          const labelTop = point.y - point.waveScale * waveHeight - clearance;
          if (labelTop < height * 0.54) continue;
          if (point.y > height * 0.955) continue;
          const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
          if (distance >= best) continue;
          if (placed.some(other => Math.abs(point.x - other.x) < halfWidth + other.halfWidth &&
            Math.abs(point.y - other.y) < clearance + 2 * waveHeight)) continue;
          closest = point;
          best = distance;
        }
        element.style.visibility = closest ? "visible" : "hidden";
        if (closest) {
          closest.marker = element;
          placed.push({ x: closest.x, y: closest.y, halfWidth });
          const effect = element.querySelector(".eden-digital-landscape__city-dot")?.getAnimations()[0]?.effect;
          if (effect) ripples.push({ origin: closest, effect });
        }
      });
    };

    // The dot's animation clock also pauses the surface wave when the hero is offscreen.
    // Ripples start as the dot lights (eden-landscape-dot 0–3%) and midway through its fade (41–45%).
    // Staggered cities can overlap, so every active ripple is returned.
    const activeRipples = () => {
      const active: { origin: TerrainPoint; radius: number; amplitude: number }[] = [];
      for (const { origin, effect } of ripples) {
        const progress = effect.getComputedTiming().progress;
        if (progress == null) continue;
        for (const { progress: start, scale } of RIPPLE_STARTS) {
          if (progress <= start || progress >= start + RIPPLE_DURATION) continue;
          const t = (progress - start) / RIPPLE_DURATION;
          const radius = Math.min(width, height) * 0.1 * scale * t;
          // Crest early and taper the wave to zero with no abrupt stop.
          const amplitude = Math.sin(Math.PI * t) * (1 - t);
          active.push({ origin, radius, amplitude });
        }
      }
      return active;
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      const paths = Array.from({ length: 16 }, () => new Path2D());
      const glow = new Path2D();
      const radius = Math.min(width, height) * 0.22;
      const lift = radius * 0.48;
      const strength = pointer.strength ** 2 * (3 - 2 * pointer.strength);
      const taperHeight = height * (width <= 600 ? 0.12 : 0.18);
      const activeWaves = activeRipples();
      for (const point of points) {
        const { x, y, sparkle, mountain, marker } = point;
        const wave = point.waveScale * (Math.sin(point.phaseX + phase * 0.65) * 0.65
          + Math.sin(point.phaseZ - phase * 0.5) * 0.35);
        const baseY = y + wave * waveHeight;
        const dx = (x - pointer.x) / radius;
        const dy = (baseY - pointer.y) / radius;
        const distanceSquared = dx * dx + dy * dy;
        const influence = distanceSquared < 1 ? strength * point.response * (1 - Math.sqrt(distanceSquared)) ** 3 : 0;
        let swell = 0;
        if (!mountain && !marker) {
          for (const ripple of activeWaves) {
            const rx = x - ripple.origin.x;
            const ry = (y - ripple.origin.y) * 2.5;
            if (Math.abs(rx) >= ripple.radius + 20 || Math.abs(ry) >= ripple.radius + 20) continue;
            const distance = Math.abs(Math.sqrt(rx * rx + ry * ry) - ripple.radius);
            if (distance < 20) swell = Math.max(swell, ripple.amplitude * (1 + Math.cos(distance * Math.PI / 20)) * 0.5);
          }
        }
        const smallDot = Math.max(0, Math.min(1, (1.5 - point.radius) / 0.8));
        const screenY = baseY - influence * lift - swell * (6 + smallDot * 2);
        if (marker) {
          marker.style.transform = `translate3d(${x}px, ${screenY}px, 0) translate(-50%, -100%)`;
          marker.style.opacity = String(Math.max(0, 1 - influence * 5));
        }
        if (screenY >= height) continue;
        const crest = Math.max(0, -wave);
        const bright = sparkle > 0.975 || crest > 0.55 || mountain > 0.2 || influence > 0.35;
        const shimmer = Math.sin(phase * (10 + sparkle * 9) + sparkle * 47);
        const brightness = point.brightness + crest * 0.28 + influence * 0.35 + (shimmer + 1) * 0.035 + swell * (0.32 + smallDot * 0.3);
        const light = Math.min(7, Math.floor(brightness * 8));
        const taper = Math.min(1, (height - screenY) / taperHeight);
        const dotRadius = (point.radius * (1 + shimmer * 0.09) + influence * 0.45 + swell * (0.45 + smallDot * 0.55)) * taper;
        const path = paths[(bright ? 8 : 0) + light];
        if (!path) throw new Error("Invalid digital landscape particle bucket.");
        path.moveTo(x + dotRadius, screenY);
        path.arc(x, screenY, dotRadius, 0, Math.PI * 2);
        if (sparkle > 0.992 && crest > 0.3) {
          glow.moveTo(x + dotRadius * 3, screenY);
          glow.arc(x, screenY, dotRadius * 3, 0, Math.PI * 2);
        }
      }

      // Batch dots by color and opacity rather than changing canvas state per particle.
      for (const [index, path] of paths.entries()) {
        context.fillStyle = colors[index < 8 ? 0 : 1];
        context.globalAlpha = (index % 8 + 1) / 8;
        context.fill(path);
      }
      context.fillStyle = colors[1];
      context.globalAlpha = 0.1;
      context.fill(glow);

      context.globalAlpha = 1;
    };

    const animate = (time: number) => {
      frame = 0;
      if (lastTime && time - lastTime < 1000 / 30) {
        frame = requestAnimationFrame(animate);
        return;
      }
      const elapsed = lastTime ? Math.min(time - lastTime, 64) : 1000 / 30;
      lastTime = time;
      phase += elapsed / 1000 * 0.10;
      const ease = 1 - Math.exp(-elapsed / 320);
      pointer.x += (target.x - pointer.x) * ease;
      pointer.y += (target.y - pointer.y) * ease;
      pointer.strength += (target.strength - pointer.strength) * ease;
      draw();
      frame = requestAnimationFrame(animate);
    };
    const synchronize = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      const staticScene = preference.matches || forcedColors.matches;
      const active = visible && !document.hidden && points.length > 0;
      scene.toggleAttribute("data-animating", active && !staticScene);
      if (staticScene) {
        phase = 0;
        pointer.x = pointer.y = pointer.strength = 0;
        target.x = target.y = target.strength = 0;
        if (active) draw();
      } else if (active) frame = requestAnimationFrame(animate);
    };
    const resize = () => {
      if (!mountainImage) return;
      width = stage.clientWidth;
      height = stage.clientHeight;
      waveHeight = height * (width <= 600 ? 0.019 : 0.042);
      if (!width || !height) {
        points = [];
        synchronize();
        return;
      }
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * density);
      canvas.height = Math.ceil(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      points = createTerrain(width, height, mountainImage);
      const summit = points.reduce((peak, point) => point.y < peak.y ? point : peak);
      stage.style.setProperty("--eden-summit", `${summit.x}px ${summit.y}px`);
      placeCities();
      draw();
      scene.setAttribute("data-landscape-ready", "");
      synchronize();
    };
    const mountain = new Image();
    mountain.onload = () => {
      mountainImage = sampleMountain(mountain);
      if (!mountainImage) {
        console.error("Unable to sample the digital landscape mountain.");
        scene.setAttribute("data-canvas-unavailable", "");
        return;
      }
      resize();
    };
    mountain.onerror = () => {
      console.error("Unable to load the digital landscape mountain image.");
      scene.setAttribute("data-canvas-unavailable", "");
    };
    mountain.src = MOUNTAIN;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || preference.matches || forcedColors.matches) return;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      target.x = event.clientX - bounds.left;
      target.y = event.clientY - bounds.top;
      if (!pointer.strength) {
        pointer.x = target.x;
        pointer.y = target.y;
      }
      target.strength = 1;
    };
    const onLeave = () => { target.strength = 0; };
    let scrollParent = scene.parentElement;
    while (scrollParent && !/(auto|scroll|overlay)/.test(getComputedStyle(scrollParent).overflowY)) scrollParent = scrollParent.parentElement;
    if (scrollParent === document.body || scrollParent === document.documentElement) scrollParent = null;
    const scrollTarget = scrollParent ?? window;
    const updateScroll = () => {
      scrollFrame = 0;
      const top = scrollParent ? scrollParent.getBoundingClientRect().top + scrollParent.clientTop : 0;
      const distance = Math.max(1, scene.offsetHeight - stage.offsetHeight);
      const progress = Math.max(0, Math.min(1, (top - scene.getBoundingClientRect().top) / distance));
      scene.style.setProperty("--eden-landscape-scroll", String(progress));
    };
    const scheduleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    };
    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        visible = entry.isIntersecting;
        if (!visible) onLeave();
        synchronize();
      }
    });
    updateScroll();
    resizeObserver.observe(stage);
    if (content) resizeObserver.observe(content);
    if (title) resizeObserver.observe(title);
    intersectionObserver.observe(scene);
    scrollTarget.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", scheduleScroll);
    scene.addEventListener("pointermove", onMove);
    scene.addEventListener("pointerleave", onLeave);
    scene.addEventListener("pointercancel", onLeave);
    preference.addEventListener("change", resize);
    forcedColors.addEventListener("change", resize);
    document.addEventListener("visibilitychange", synchronize);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      mountain.onload = null;
      mountain.onerror = null;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      scrollTarget.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", scheduleScroll);
      scene.removeEventListener("pointermove", onMove);
      scene.removeEventListener("pointerleave", onLeave);
      scene.removeEventListener("pointercancel", onLeave);
      preference.removeEventListener("change", resize);
      forcedColors.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, []);

  return (
    <section ref={sceneRef} id="eden-digital-landscape" className="eden-digital-landscape" aria-labelledby="eden-digital-landscape-title">
      <div ref={stageRef} className="eden-digital-landscape__stage">
        <div className="eden-digital-landscape__aurora" aria-hidden="true" />
        <canvas ref={canvasRef} aria-hidden="true" />
        <div className="eden-digital-landscape__cities" aria-hidden="true">
          {CITIES.map((city, index) => (
            <span className="eden-digital-landscape__city" key={city.name} style={{ "--eden-city-offset": index / CITIES.length } as CSSProperties}>
              <span className="eden-digital-landscape__city-name">{city.name}</span>
              <span className="eden-digital-landscape__city-stem" />
              <span className="eden-digital-landscape__city-dot" />
            </span>
          ))}
        </div>
        <p className="eden-digital-landscape__fallback">An illustrative digital landscape with a mountain peak.</p>
        <div className="eden-digital-landscape__content">
          <p className="eden-digital-landscape__eyebrow">A new landscape of opportunity</p>
          <h1 id="eden-digital-landscape-title">The First ENOR<br />trading platform.</h1>
          <p className="eden-digital-landscape__subtitle">A global marketplace for Enterprise Non-Operating Rights. Unlock the value of unused assets and discover opportunities for growth.</p>
          <div className="eden-digital-landscape__actions">
            <a className="eden-home-nav__register eden-digital-landscape__register" href="#register">Register</a>
            <Link className="eden-digital-landscape__link uxms-link--expand" underline="none" href="./?path=/story/studio-7-pages-eden-mountain--how-it-works" target="_top">
              How it works <Icon name="action.arrow-forward" size="1em" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
