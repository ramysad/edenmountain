import type { DesignToken, TokenGroup } from "./types.js";

export const STUDIO_MOTION_PREFIX = "motion.studio";
export const STUDIO_SCHEMES = ["expressive", "standard"] as const;
export const STUDIO_SPEEDS = ["fast", "default", "slow"] as const;
export const STUDIO_STYLES = ["spatial", "effects"] as const;
export type MotionScheme = typeof STUDIO_SCHEMES[number];
export type MotionSpeed = typeof STUDIO_SPEEDS[number];
export type MotionStyle = typeof STUDIO_STYLES[number];

export interface StudioMotionToken {
  path: string;
  label: string;
  group: string;
  token: DesignToken;
  /** Bounds for editing in Studio. */
  bounds: { min: number; max: number; step: number } | { x: { min: number; max: number }; y: { min: number; max: number } };
}

const duration = (value: number): DesignToken => ({ $type: "duration", $value: { value, unit: "ms" } });
const curve = (value: number[]): DesignToken => ({ $type: "cubicBezier", $value: value });
const number = (value: number): DesignToken => ({ $type: "number", $value: value });
const timeBounds = { min: 10, max: 4000, step: 10 };
const curveBounds = { x: { min: 0, max: 1 }, y: { min: -2, max: 3 } };
const title = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const durations = [
  ["short", [50, 100, 150, 200]],
  ["medium", [250, 300, 350, 400]],
  ["long", [450, 500, 550, 600]],
  ["extra-long", [700, 800, 900, 1000]],
] as const;
const easings: Array<[string, number[], string?]> = [
  ["emphasized", [0.2, 0, 0, 1], "A strong settling curve for persistent surfaces. Shares the standard web curve."],
  ["emphasized-decelerate", [0.05, 0.7, 0.1, 1]],
  ["emphasized-accelerate", [0.3, 0, 0.8, 0.15]],
  ["standard", [0.2, 0, 0, 1]],
  ["standard-decelerate", [0, 0, 0, 1]],
  ["standard-accelerate", [0.3, 0, 1, 1]],
  ["linear", [0, 0, 1, 1]],
  ["legacy", [0.4, 0, 0.2, 1]],
  ["legacy-decelerate", [0, 0, 0.2, 1]],
  ["legacy-accelerate", [0.4, 0, 1, 1]],
];

export const springPath = (scheme: MotionScheme, speed: MotionSpeed, style: MotionStyle) =>
  `${STUDIO_MOTION_PREFIX}.spring.${scheme}.${speed}.${style}`;

const spatial = {
  expressive: {
    fast: { damping: 0.6, stiffness: 800, duration: 350, easing: [0.42, 1.67, 0.21, 0.9] },
    default: { damping: 0.8, stiffness: 380, duration: 500, easing: [0.38, 1.21, 0.22, 1] },
    slow: { damping: 0.8, stiffness: 200, duration: 650, easing: [0.39, 1.29, 0.35, 0.98] },
  },
  standard: {
    fast: { damping: 0.9, stiffness: 1400, duration: 350, easing: [0.27, 1.06, 0.18, 1] },
    default: { damping: 0.9, stiffness: 700, duration: 500, easing: [0.27, 1.06, 0.18, 1] },
    slow: { damping: 0.9, stiffness: 300, duration: 750, easing: [0.27, 1.06, 0.18, 1] },
  },
};
const effects = {
  fast: { stiffness: 3800, duration: 150, easing: [0.31, 0.94, 0.34, 1] },
  default: { stiffness: 1600, duration: 200, easing: [0.34, 0.8, 0.34, 1] },
  slow: { stiffness: 800, duration: 300, easing: [0.34, 0.88, 0.34, 1] },
};

export const STUDIO_MOTION_TOKENS: readonly StudioMotionToken[] = [
  ...durations.flatMap(([family, values]) => values.map((value, i) => ({
    path: `${STUDIO_MOTION_PREFIX}.duration.${family}${i + 1}`,
    label: `${title(family)} ${i + 1}`, group: "Duration scale",
    token: { ...duration(value), $description: `${title(family)} timing step ${i + 1}. Use shorter steps for small changes and longer steps for larger surfaces.` },
    bounds: timeBounds,
  }))),
  ...easings.map(([name, value, note]) => ({
    path: `${STUDIO_MOTION_PREFIX}.easing.${name}`, label: title(name.replaceAll("-", " ")),
    group: "Easing curves",
    token: { ...curve(value), $description: note ?? `${title(name.replaceAll("-", " "))} curve. Decelerate for entrance, accelerate for exit, and use linear for constant progress.` },
    bounds: curveBounds,
  })),
  ...STUDIO_SCHEMES.flatMap(scheme => STUDIO_SPEEDS.flatMap(speed => STUDIO_STYLES.flatMap(style => {
    const source = style === "spatial" ? spatial[scheme][speed] : { ...effects[speed], damping: 1 };
    const prefix = springPath(scheme, speed, style);
    const group = `${title(scheme)} ${style}`;
    return [
      { path: `${prefix}.damping`, label: `${title(speed)} damping`, group, token: number(source.damping), bounds: { min: style === "effects" ? 1 : 0.1, max: 2, step: 0.01 } },
      { path: `${prefix}.stiffness`, label: `${title(speed)} stiffness`, group, token: number(source.stiffness), bounds: { min: 50, max: 5000, step: 10 } },
      { path: `${prefix}.duration`, label: `${title(speed)} web duration`, group, token: duration(source.duration), bounds: timeBounds },
      { path: `${prefix}.easing`, label: `${title(speed)} web curve`, group, token: curve(source.easing), bounds: curveBounds },
    ].map(def => ({
      ...def,
      token: { ...def.token, $description: `${title(scheme)} ${speed} ${style} spring. Damping is a ratio; stiffness assumes unit mass. Timed duration/curve approximate a fixed replay, not an interruptible spring.` },
    }));
  }))),
];

export function studioMotionTokens(): TokenGroup {
  const root: TokenGroup = {};
  for (const { path, token } of STUDIO_MOTION_TOKENS) {
    const parts = path.split(".");
    let node = root;
    for (const part of parts.slice(0, -1)) {
      if (!node[part]) node[part] = {};
      node = node[part] as TokenGroup;
    }
    node[parts.at(-1)!] = token;
  }
  return root;
}
