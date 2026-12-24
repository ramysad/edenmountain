import { expect, it } from "vitest";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { editedTokenPaths } from "../stories/edited-tokens.js";

const studio = createDefaultStudioContext();
const target = { themeId: studio.themes[0]!.id, mode: "light" as const, density: "comfortable" as const, contrast: "standard" as const };
const compile = (config?: Parameters<typeof compileTheme>[1]) => compileTheme(target, config, studio).tokens;
const base = { name: "Test", revision: 0 } as never;

it("lists nothing when no foundation or slot is edited", () => {
  expect(editedTokenPaths(compile(), compile()).size).toBe(0);
});

it("lists the edited foundation and the tokens that follow it, and nothing unrelated", () => {
  const baseline = compile();
  const edited = editedTokenPaths(compile({ ...(base as object), tokens: {}, foundations: { grid: { "space-unit": 8 } } } as never), baseline);
  // The unit derives every spacing step, so the steps and the semantic and component spacing that follow them change.
  expect(edited.has("grid.space-unit")).toBe(true);
  expect(edited.has("space.4")).toBe(true);
  expect([...edited].some((path) => path.startsWith("semantic.space.") || path.startsWith("component."))).toBe(true);
  expect(edited.has("radius.md")).toBe(false);
  expect(edited.has("size.control.40")).toBe(false);
});

it("lists a slot edit and the semantic opacity it re-aliases", () => {
  const edited = editedTokenPaths(compile({ ...(base as object), tokens: { "overlay-opacity": 70 } } as never), compile());
  expect(edited.has("semantic.opacity.overlay")).toBe(true);
  expect(edited.has("semantic.opacity.disabled")).toBe(false);
});
