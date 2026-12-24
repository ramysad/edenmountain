import { expect, it } from "vitest";
import { formatColorInput, parseColorInput } from "../src/color-input.js";

it("round-trips HEX colors through RGB and HSL without changing their bytes", () => {
  for (const hex of ["#000000", "#ffffff", "#808080", "#ff0000", "#00ff00", "#0000ff", "#3986eb", "#123456", "#fefdfc"]) {
    for (const format of ["HEX", "RGB", "HSL"] as const) {
      expect(parseColorInput(formatColorInput(hex, format), format)).toBe(hex);
    }
  }
});

it("accepts comma and space notation and rejects invalid or nonopaque input", () => {
  expect(formatColorInput("#123456", "RGB")).toBe("(18,52,86)");
  expect(formatColorInput("#00ff00", "HSL")).toBe("(120,100,50)");
  expect(parseColorInput("(18,52,86)", "RGB")).toBe("#123456");
  expect(parseColorInput("(120,100,50)", "HSL")).toBe("#00ff00");
  expect(parseColorInput("( 360, 100, 50 )", "HSL")).toBe("#ff0000");
  expect(parseColorInput("rgb(18 52 86)", "RGB")).toBe("#123456");
  expect(parseColorInput("hsl(120deg 100% 50%)", "HSL")).toBe("#00ff00");
  expect(parseColorInput("hsl(360, 100%, 50%)", "HSL")).toBe("#ff0000");
  for (const input of ["rgb(-1, 0, 0)", "rgb(256, 0, 0)", "(256,256,256)", "(-1,0,0)", "(1,2)", "(1,2,3,4)", "rgba(0,0,0,0.5)", "rgb(1 2)", "red"]) {
    expect(parseColorInput(input, "RGB")).toBeUndefined();
  }
  for (const input of ["(361,0,0)", "(0,101,0)", "(0,0,101)", "hsl(361, 0%, 0%)", "hsl(0, 101%, 0%)", "hsl(0,0%,101%)", "hsl(0,50,50)"]) {
    expect(parseColorInput(input, "HSL")).toBeUndefined();
  }
});
