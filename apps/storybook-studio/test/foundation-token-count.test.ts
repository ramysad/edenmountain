import { expect, it } from "vitest";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { foundationTokenCount } from "../stories/foundation-token-count.js";

const studio = createDefaultStudioContext();
const result = compileTheme({ themeId: studio.themes[0]!.id, mode: "light", density: "comfortable", contrast: "standard" }, undefined, studio);

it("counts every resolved token once in the full token catalog", () => {
  expect(foundationTokenCount(result.tokens, "tokens")).toBe(result.tokens.size);
});

it("includes primitive, brand, semantic and component color tokens without counting border dimensions", () => {
  const expected = [...result.tokens.values()].filter(token => token.type === "color" || token.type === "alphaColor" || token.type === "gradient");
  expect(expected.some(token => token.path.startsWith("brand."))).toBe(true);
  expect(expected.some(token => token.path.startsWith("component."))).toBe(true);
  expect(foundationTokenCount(result.tokens, "color")).toBe(expected.length);
});

it("matches typography and shape categories across semantic and component namespaces", () => {
  const tokens = new Map([...result.tokens].filter(([, token]) =>
    ["semantic.font.family.body", "component.button.font-family", "color.blue.500"].includes(token.path)));
  expect(tokens.size).toBe(3);
  expect(foundationTokenCount(tokens, "typography")).toBe(2);
  expect(foundationTokenCount(tokens, "shapes")).toBe(0);
});

it("includes semantic padding, spacing, gaps and component padding in the spacing category", () => {
  const paths = ["semantic.padding.squish-md.block", "semantic.spacing.md", "semantic.gap.inline.sm", "component.button.padding-x.md"];
  const tokens = new Map([...result.tokens].filter(([path]) => paths.includes(path)));
  expect(tokens.size).toBe(4);
  expect(foundationTokenCount(tokens, "spacing")).toBe(4);
});

it("counts the chamfer scale as shape tokens without counting spacing", () => {
  const tokens = new Map([...result.tokens].filter(([path]) => ["chamfer.none", "chamfer.md", "space.4"].includes(path)));
  expect(tokens.size).toBe(3);
  expect(foundationTokenCount(tokens, "shapes")).toBe(2);
});

it("includes Studio spring parameters, durations and curves in Motion", () => {
  const tokens = new Map([...result.tokens].filter(([path]) => path.startsWith("motion.studio.")));
  expect(tokens.size).toBe(74);
  expect(foundationTokenCount(tokens, "motion")).toBe(tokens.size);
});

it("counts the slant scale as shape tokens without counting spacing", () => {
  const tokens = new Map([...result.tokens].filter(([path]) => ["slant.none", "slant.md", "space.4"].includes(path)));
  expect(tokens.size).toBe(3);
  expect(foundationTokenCount(tokens, "shapes")).toBe(2);
});
