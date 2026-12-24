export function webCurveSamples(easing: string): number[] {
  if (easing === "linear") return [0, 1];
  const curve = easing.match(/-?\d*\.?\d+/g)?.map(Number);
  if (!curve || curve.length !== 4) throw new Error(`Invalid motion curve: ${easing}`);
  return Array.from({ length: 101 }, (_, index) => {
    const t = index / 100;
    return 3 * (1 - t) ** 2 * t * curve[1]! + 3 * (1 - t) * t ** 2 * curve[3]! + t ** 3;
  });
}

/** Unit-mass damped spring, starting at 0 and targeting 1; velocity is progress per second. */
export function springPosition(seconds: number, damping: number, stiffness: number, velocity = 0): number {
  const omega = Math.sqrt(stiffness);
  if (damping < 1) {
    const wd = omega * Math.sqrt(1 - damping * damping);
    return 1 + Math.exp(-damping * omega * seconds) *
      (-Math.cos(wd * seconds) + (velocity - damping * omega) / wd * Math.sin(wd * seconds));
  }
  if (damping === 1) {
    return 1 + (-1 + (velocity - omega) * seconds) * Math.exp(-omega * seconds);
  }
  const root = Math.sqrt(damping * damping - 1);
  const r1 = -omega * (damping - root);
  const r2 = -omega * (damping + root);
  const a = (velocity + r2) / (r1 - r2);
  return 1 + a * Math.exp(r1 * seconds) + (-1 - a) * Math.exp(r2 * seconds);
}

export function springSamples(damping: number, stiffness: number, velocity = 0) {
  if (!Number.isFinite(damping) || damping < 0.1 || damping > 2 ||
    !Number.isFinite(stiffness) || stiffness < 50 || stiffness > 5000 ||
    !Number.isFinite(velocity) || Math.abs(velocity) > 10) {
    throw new RangeError("Spring preview requires damping 0.1-2, stiffness 50-5000, and velocity -10 to 10.");
  }
  const values = [0];
  let settledFrames = 0;
  for (let frame = 1; frame <= 1800; frame++) {
    const value = springPosition(frame / 60, damping, stiffness, velocity);
    const speed = (value - values.at(-1)!) * 60;
    values.push(value);
    settledFrames = Math.abs(value - 1) < 0.001 && Math.abs(speed) < 0.001 ? settledFrames + 1 : 0;
    if (settledFrames >= 6) {
      values[values.length - 1] = 1;
      return { values, duration: frame / 60 * 1000 };
    }
  }
  throw new RangeError("Spring did not settle within the preview's 30-second safety limit.");
}

export const MOTION_PATTERNS = [
  { id: "container", label: "Container transform", note: "A persistent card expands into its detail surface. Keep the shared title and container connected.", duration: "long2", easing: "emphasized" },
  { id: "forward", label: "Forward and backward", note: "Drill into a detail view, then reverse direction to return. Travel follows reading direction.", duration: "medium2", easing: "standard" },
  { id: "lateral", label: "Lateral", note: "Move between sibling destinations with a shared horizontal axis.", duration: "medium2", easing: "standard" },
  { id: "top-level", label: "Top level", note: "Fade through between unrelated destinations: outgoing content fades before incoming content appears.", duration: "medium2", easing: "standard" },
  { id: "enter-exit", label: "Enter and exit", note: "A contextual sheet enters with deceleration and exits with acceleration. Custom timing replaces both pairings.", duration: "medium4", easing: "emphasized-decelerate" },
  { id: "skeleton", label: "Skeleton loaders", note: "Replace placeholder shapes with content when loading completes. Hover or focus to reveal the loaded card; loading never loops indefinitely.", duration: "short4", easing: "linear" },
] as const;
export type MotionPattern = typeof MOTION_PATTERNS[number];
