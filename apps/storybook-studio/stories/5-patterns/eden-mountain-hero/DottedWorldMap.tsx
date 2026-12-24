import { useEffect, useRef } from "react";
import { easeMapPoint, POINTER_RADIUS as RADIUS, type MapPoint, type MovingMapPoint } from "./map-pointer-motion.js";

type Dot = MapPoint & { radius: number };
type MovingDot = Dot & MovingMapPoint;

const SPACING = 7;

export function DottedWorldMap({ landSrc }: { landSrc: string }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const map = mapRef.current;
    const canvas = canvasRef.current;
    const plane = map?.parentElement;
    if (!map || !canvas || !plane) return;

    const context = canvas.getContext("2d");
    const background = document.createElement("canvas");
    const backgroundContext = background.getContext("2d");
    const mask = document.createElement("canvas");
    const maskContext = mask.getContext("2d", { willReadFrequently: true });
    if (!context || !backgroundContext || !maskContext) {
      console.error("Unable to initialize the dotted world map canvas.");
      return;
    }

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const image = new Image();
    const moving = new Map<number, MovingDot>();
    let points: Array<Dot | undefined> = [];
    let columns = 0;
    let rows = 0;
    let width = 0;
    let height = 0;
    let pointer: MapPoint | null = null;
    let frame = 0;
    let lastFrame = 0;
    let loaded = false;

    const restoreBackground = () => {
      context.clearRect(0, 0, width, height);
      context.drawImage(background, 0, 0, width, height);
    };

    const build = () => {
      if (!loaded || !plane.clientWidth || !plane.clientHeight) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      pointer = null;
      moving.clear();
      width = plane.clientWidth;
      height = plane.clientHeight;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = background.width = Math.ceil(width * density);
      canvas.height = background.height = Math.ceil(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      backgroundContext.setTransform(density, 0, 0, density, 0, 0);
      columns = Math.ceil(width / SPACING);
      rows = Math.ceil(height / SPACING);
      mask.width = Math.ceil(width);
      mask.height = Math.ceil(height);
      maskContext.drawImage(image, 0, 0, mask.width, mask.height);
      const pixels = maskContext.getImageData(0, 0, mask.width, mask.height).data;
      points = new Array<Dot | undefined>(columns * rows);
      // Stable randomness prevents the map from reshuffling when it rebuilds.
      let seed = 12345;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      };
      backgroundContext.fillStyle = "rgba(164, 200, 183, 0.75)";
      backgroundContext.beginPath();
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const index = row * columns + column;
          const dot = {
            x: (column + 0.1 + random() * 0.8) * width / columns,
            y: (row + 0.1 + random() * 0.8) * height / rows,
            radius: 0.8 + random() * 0.85,
          };
          const alpha = pixels[(Math.floor(dot.y) * mask.width + Math.floor(dot.x)) * 4 + 3];
          if (alpha === undefined) throw new Error("Incomplete dotted world map mask.");
          if (alpha < 128) continue;
          points[index] = dot;
          backgroundContext.moveTo(dot.x + dot.radius, dot.y);
          backgroundContext.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        }
      }
      backgroundContext.fill();
      restoreBackground();
      map.setAttribute("data-dots-ready", "");
    };

    const animate = (time: number) => {
      frame = 0;
      const elapsed = lastFrame ? Math.min(time - lastFrame, 50) : 16;
      lastFrame = time;
      let unsettled = false;
      let left = width;
      let top = height;
      let right = 0;
      let bottom = 0;
      const finished: number[] = [];

      for (const [index, dot] of moving) {
        const previousX = dot.x + dot.dx;
        const previousY = dot.y + dot.dy;
        if (easeMapPoint(dot, pointer, elapsed, 0.25)) unsettled = true;
        else if (dot.scale === 1) finished.push(index);
        left = Math.min(left, dot.x, dot.x + dot.dx, previousX);
        top = Math.min(top, dot.y, dot.y + dot.dy, previousY);
        right = Math.max(right, dot.x, dot.x + dot.dx, previousX);
        bottom = Math.max(bottom, dot.y, dot.y + dot.dy, previousY);
      }

      if (moving.size) {
        const margin = 5;
        context.save();
        context.beginPath();
        context.rect(left - margin, top - margin, right - left + margin * 2, bottom - top + margin * 2);
        context.clip();
        context.clearRect(0, 0, width, height);
        context.fillStyle = "rgba(164, 200, 183, 0.75)";
        context.beginPath();
        const minColumn = Math.max(0, Math.floor((left - margin * 2) * columns / width));
        const maxColumn = Math.min(columns - 1, Math.floor((right + margin * 2) * columns / width));
        const minRow = Math.max(0, Math.floor((top - margin * 2) * rows / height));
        const maxRow = Math.min(rows - 1, Math.floor((bottom + margin * 2) * rows / height));
        for (let row = minRow; row <= maxRow; row++) {
          for (let column = minColumn; column <= maxColumn; column++) {
            const index = row * columns + column;
            const dot = points[index];
            if (!dot || moving.has(index)) continue;
            context.moveTo(dot.x + dot.radius, dot.y);
            context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
          }
        }
        for (const dot of moving.values()) {
          context.moveTo(dot.x + dot.dx + dot.radius * dot.scale, dot.y + dot.dy);
          context.arc(dot.x + dot.dx, dot.y + dot.dy, dot.radius * dot.scale, 0, Math.PI * 2);
        }
        context.fill();
        context.restore();
      }

      finished.forEach(index => moving.delete(index));
      if (unsettled) frame = requestAnimationFrame(animate);
      else {
        lastFrame = 0;
        if (!moving.size) restoreBackground();
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || motionPreference.matches || !loaded || !width || !height) return;
      const bounds = plane.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      pointer = { x: (event.clientX - bounds.left) * width / bounds.width, y: (event.clientY - bounds.top) * height / bounds.height };
      const minColumn = Math.max(0, Math.floor((pointer.x - RADIUS) * columns / width));
      const maxColumn = Math.min(columns - 1, Math.floor((pointer.x + RADIUS) * columns / width));
      const minRow = Math.max(0, Math.floor((pointer.y - RADIUS) * rows / height));
      const maxRow = Math.min(rows - 1, Math.floor((pointer.y + RADIUS) * rows / height));
      for (let row = minRow; row <= maxRow; row++) {
        for (let column = minColumn; column <= maxColumn; column++) {
          const index = row * columns + column;
          const dot = points[index];
          if (dot && !moving.has(index) && Math.hypot(dot.x - pointer.x, dot.y - pointer.y) < RADIUS) {
            moving.set(index, { ...dot, dx: 0, dy: 0, scale: 1 });
          }
        }
      }
      if (moving.size && !frame) frame = requestAnimationFrame(animate);
    };

    const onPointerLeave = () => {
      pointer = null;
      if (moving.size && !frame) frame = requestAnimationFrame(animate);
    };

    const onMotionChange = () => {
      if (!motionPreference.matches) return;
      pointer = null;
      moving.clear();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      if (loaded && width && height) restoreBackground();
    };

    image.onload = () => {
      loaded = true;
      build();
    };
    image.onerror = () => console.error("Unable to load the land data for the dotted world map.");
    image.src = landSrc;
    const observer = new ResizeObserver(build);
    observer.observe(plane);
    plane.addEventListener("pointermove", onPointerMove);
    plane.addEventListener("pointerleave", onPointerLeave);
    motionPreference.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      plane.removeEventListener("pointermove", onPointerMove);
      plane.removeEventListener("pointerleave", onPointerLeave);
      motionPreference.removeEventListener("change", onMotionChange);
      image.onload = null;
      image.onerror = null;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [landSrc]);

  return (
    <div ref={mapRef} className="eden-home__dotted-map">
      <div className="eden-home__dotted-land" style={{ maskImage: `url("${landSrc}")`, WebkitMaskImage: `url("${landSrc}")` }}>
        <div className="eden-home__dotted-base" />
      </div>
      <canvas ref={canvasRef} className="eden-home__dotted-canvas" />
    </div>
  );
}
