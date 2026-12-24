import { describe, expect, it } from "vitest";
import { createDefaultPropertyRegistry, isOnStepGrid, isVisible, stepValues, validatePropertyValue, type PropertyDefinition } from "@uxms/property-registry";
import { createDefaultChoiceRegistry } from "@uxms/token-registry";

const props = createDefaultPropertyRegistry();
const choices = createDefaultChoiceRegistry();

describe("property schema", () => {
  it("overlay opacity exposes only 10% steps", () => {
    const def = props.require("overlayOpacity") as Extract<PropertyDefinition, { kind: "step" }>;
    expect(stepValues(def)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(validatePropertyValue(def, 40)).toBeUndefined();
    expect(validatePropertyValue(def, 45)).toMatch(/step grid/);
    expect(validatePropertyValue(def, 110)).toMatch(/outside/);
  });

  it("checks the step grid arithmetically, matching the enumerated grid and staying fast for price ranges", () => {
    for (const grid of [{ min: 0, max: 5, step: 0.1 }, { min: 0, max: 100, step: 5 }, { min: 0.5, max: 3, step: 0.25 }, { min: 0, max: 10, step: 0.01 }]) {
      const values = stepValues(grid);
      for (const value of values) expect(isOnStepGrid(grid, value)).toBe(true);
      for (const value of [grid.min - grid.step, grid.max + grid.step, grid.min + grid.step / 2, 0.30000000000000004]) {
        expect(isOnStepGrid(grid, value)).toBe(values.includes(value));
      }
    }
    const amount = props.require("amount") as Extract<PropertyDefinition, { kind: "step" }>;
    const start = performance.now();
    for (let i = 0; i < 1000; i++) expect(validatePropertyValue(amount, 18.99)).toBeUndefined();
    expect(performance.now() - start).toBeLessThan(500);
    expect(validatePropertyValue(amount, 18.995)).toMatch(/step grid/);
  });

  it("choice properties reject raw colors and unapproved ids", () => {
    const tone = props.require("tone");
    expect(validatePropertyValue(tone, "#ff0000", { choices })).toMatch(/raw color/);
    expect(validatePropertyValue(tone, "rgb(1,2,3)", { choices })).toMatch(/raw color/);
    expect(validatePropertyValue(tone, "tone.made-up", { choices })).toMatch(/not an approved/);
    expect(validatePropertyValue(tone, "tone.accent", { choices })).toBeUndefined();
    // A shape choice is not a tone.
    expect(validatePropertyValue(tone, "shape.pill", { choices })).toMatch(/not an approved/);
  });

  it("accepts inherit for inheritable kinds but not for booleans or text", () => {
    expect(validatePropertyValue(props.require("tone"), "inherit")).toBeUndefined();
    expect(validatePropertyValue(props.require("overlayOpacity"), "inherit")).toBeUndefined();
    expect(validatePropertyValue(props.require("loading"), "inherit")).toMatch(/true or false/);
  });

  it("evaluates conditional visibility", () => {
    const opacity = props.require("overlayOpacity");
    expect(isVisible(opacity, { media: true })).toBe(true);
    expect(isVisible(opacity, { media: false })).toBe(false);
  });

  it("refuses duplicate definitions", () => {
    expect(() => props.define(props.require("tone"))).toThrow(/already defined/);
  });
});
