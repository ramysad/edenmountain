import { expect, it } from "vitest";
import { springPosition, springSamples } from "../stories/studio-motion.js";

it("samples actual spatial overshoot, while critical and overdamped effects converge without overshoot", () => {
  expect(springPosition(0, 0.6, 800)).toBe(0);
  expect(Math.max(...springSamples(0.6, 800).values)).toBeGreaterThan(1.05);
  for (const damping of [1, 1.5, 2]) {
    const { values, duration } = springSamples(damping, 1600);
    expect(values[0]).toBe(0);
    expect(values.at(-1)).toBe(1);
    expect(values.every((v, i) => v >= 0 && v <= 1 && (!i || v >= values[i - 1]!))).toBe(true);
    expect(duration).toBeGreaterThan(0);
    expect(duration).toBeLessThan(30000);
  }
});

it("respects stiffness, damping and initial velocity instead of a fixed duration", () => {
  expect(springSamples(0.8, 200).duration).toBeGreaterThan(springSamples(0.8, 800).duration);
  expect(springPosition(0.02, 0.8, 380, 5)).toBeGreaterThan(springPosition(0.02, 0.8, 380, 0));
  expect(Math.min(...springSamples(0.1, 50, -10).values)).toBeLessThan(0);
  expect(() => springSamples(0, 380)).toThrow(RangeError);
  expect(() => springSamples(1, NaN)).toThrow(RangeError);
});
