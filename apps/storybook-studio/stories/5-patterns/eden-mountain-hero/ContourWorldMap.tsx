import { useEffect, useRef } from "react";
import { easeMapPoint, type MapPoint, type MovingMapPoint } from "./map-pointer-motion.js";

type ContourSegment = { a: MovingMapPoint; b: MovingMapPoint; major: boolean };

// Decorative terrain, not geographic elevation data.
function terrain(x: number, y: number): number {
  const warpedX = x + 0.025 * Math.sin(y * 19) + 0.012 * Math.cos(y * 37);
  const warpedY = y + 0.035 * Math.sin(x * 23);
  return Math.sin(warpedX * 26 + warpedY * 8) * 0.55
    + Math.cos(warpedY * 25 - warpedX * 7) * 0.45
    + Math.sin(warpedX * 49 + warpedY * 31) * 0.18;
}

function contours(width: number, height: number, land: ImageData): ContourSegment[] {
  const columns = land.width - 1;
  const rows = land.height - 1;
  const visibleCells = new Uint8Array(columns * rows);
  // Keep a coastal margin for lines displaced into the land by the cursor.
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      if (!land.data[(row * land.width + column) * 4 + 3]) continue;
      for (let y = Math.max(0, row - 3); y <= Math.min(rows - 1, row + 3); y++) {
        for (let x = Math.max(0, column - 3); x <= Math.min(columns - 1, column + 3); x++) {
          visibleCells[y * columns + x] = 1;
        }
      }
    }
  }
  const values = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_, column) => terrain(column / columns, row / rows)));
  const segments: ContourSegment[] = [];
  const point = (x: number, y: number): MovingMapPoint => ({ x, y, dx: 0, dy: 0, scale: 1 });

  for (let level = 0; level <= 30; level++) {
    const elevation = -1.2 + level * 0.08;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (!visibleCells[row * columns + column]) continue;
        const corners = [
          { x: column, y: row, value: values[row]![column]! },
          { x: column + 1, y: row, value: values[row]![column + 1]! },
          { x: column + 1, y: row + 1, value: values[row + 1]![column + 1]! },
          { x: column, y: row + 1, value: values[row + 1]![column]! },
        ];
        const crossings: MovingMapPoint[] = [];
        for (let edge = 0; edge < 4; edge++) {
          const a = corners[edge]!;
          const b = corners[(edge + 1) % 4]!;
          if ((a.value < elevation) === (b.value < elevation)) continue;
          const t = (elevation - a.value) / (b.value - a.value);
          crossings.push(point((a.x + (b.x - a.x) * t) * width / columns, (a.y + (b.y - a.y) * t) * height / rows));
        }
        // Resolve saddle cells consistently so neighboring contours stay connected.
        if (crossings.length === 4 && (corners.reduce((sum, corner) => sum + corner.value, 0) / 4 < elevation) !== (corners[0]!.value < elevation)) {
          crossings.push(crossings.shift()!);
        }
        for (let index = 0; index + 1 < crossings.length; index += 2) {
          segments.push({ a: crossings[index]!, b: crossings[index + 1]!, major: level % 6 === 0 });
        }
      }
    }
  }
  return segments;
}

export function ContourWorldMap({ landSrc }: { landSrc: string }) {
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
    const maskContext = mask.getContext("2d");
    if (!context || !backgroundContext || !maskContext) {
      console.error("Unable to initialize the elevation-line world map canvas.");
      return;
    }

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const image = new Image();
    let segments: ContourSegment[] = [];
    let pointer: MapPoint | null = null;
    let width = 0;
    let height = 0;
    let loaded = false;
    let frame = 0;
    let lastFrame = 0;

    const restore = () => {
      context.clearRect(0, 0, width, height);
      context.drawImage(background, 0, 0, width, height);
    };
    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = "rgba(3, 18, 18, 0.32)";
      context.fillRect(0, 0, width, height);
      const paths = Array.from({ length: 16 }, () => new Path2D());
      for (const segment of segments) {
        const scale = (segment.a.scale + segment.b.scale) / 2;
        const bucket = Math.min(7, Math.round((scale - 1) * 7));
        const path = paths[bucket + (segment.major ? 8 : 0)]!;
        path.moveTo(segment.a.x + segment.a.dx, segment.a.y + segment.a.dy);
        path.lineTo(segment.b.x + segment.b.dx, segment.b.y + segment.b.dy);
      }
      context.lineCap = "round";
      for (let index = 0; index < paths.length; index++) {
        const major = index >= 8;
        context.strokeStyle = major ? "rgba(181, 215, 190, 0.8)" : "rgba(164, 200, 183, 0.46)";
        context.lineWidth = (major ? 1.25 : 0.7) * (1 + index % 8 / 7);
        context.stroke(paths[index]!);
      }
      context.globalCompositeOperation = "destination-in";
      context.drawImage(mask, 0, 0, width, height);
      context.globalCompositeOperation = "source-over";
    };
    const build = () => {
      if (!loaded || !plane.clientWidth || !plane.clientHeight) return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      pointer = null;
      width = plane.clientWidth;
      height = plane.clientHeight;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = background.width = mask.width = Math.ceil(width * density);
      canvas.height = background.height = mask.height = Math.ceil(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      maskContext.setTransform(density, 0, 0, density, 0, 0);
      maskContext.drawImage(image, 0, 0, width, height);
      const columns = Math.ceil(width / 8) + 1;
      const rows = Math.ceil(height / 8) + 1;
      backgroundContext.setTransform(1, 0, 0, 1, 0, 0);
      backgroundContext.drawImage(image, 0, 0, columns, rows);
      const land = backgroundContext.getImageData(0, 0, columns, rows);
      backgroundContext.clearRect(0, 0, background.width, background.height);
      backgroundContext.setTransform(density, 0, 0, density, 0, 0);
      segments = contours(width, height, land);
      draw();
      backgroundContext.drawImage(canvas, 0, 0, width, height);
      map.setAttribute("data-contours-ready", "");
    };
    const animate = (time: number) => {
      frame = 0;
      const elapsed = lastFrame ? Math.min(time - lastFrame, 50) : 16;
      lastFrame = time;
      let moving = false;
      for (const segment of segments) {
        if (easeMapPoint(segment.a, pointer, elapsed)) moving = true;
        if (easeMapPoint(segment.b, pointer, elapsed)) moving = true;
      }
      if (!moving && !pointer) restore();
      else draw();
      if (moving) frame = requestAnimationFrame(animate);
      else lastFrame = 0;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || preference.matches || !loaded || !width || !height) return;
      const bounds = plane.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      pointer = { x: (event.clientX - bounds.left) * width / bounds.width, y: (event.clientY - bounds.top) * height / bounds.height };
      if (!frame) frame = requestAnimationFrame(animate);
    };
    const onPointerLeave = () => {
      pointer = null;
      if (!frame && width && height) frame = requestAnimationFrame(animate);
    };
    const onMotionChange = () => {
      if (!preference.matches) return;
      pointer = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      for (const segment of segments) {
        for (const point of [segment.a, segment.b]) {
          point.dx = point.dy = 0;
          point.scale = 1;
        }
      }
      if (width && height) restore();
    };

    image.onload = () => { loaded = true; build(); };
    image.onerror = () => console.error("Unable to load the land data for the elevation-line world map.");
    image.src = landSrc;
    const observer = new ResizeObserver(build);
    observer.observe(plane);
    plane.addEventListener("pointermove", onPointerMove);
    plane.addEventListener("pointerleave", onPointerLeave);
    preference.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      plane.removeEventListener("pointermove", onPointerMove);
      plane.removeEventListener("pointerleave", onPointerLeave);
      preference.removeEventListener("change", onMotionChange);
      image.onload = null;
      image.onerror = null;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [landSrc]);

  return (
    <div ref={mapRef} className="eden-home__contour-map">
      <img className="eden-home__contour-fallback" src={landSrc} alt="" />
      <canvas ref={canvasRef} className="eden-home__contour-canvas" />
    </div>
  );
}
