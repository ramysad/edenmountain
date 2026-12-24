import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NATIVE_EXTRA_VARIABLES,
  NATIVE_FOUNDATION_TABLE,
  NATIVE_SOURCE_FONTS,
  compileNativeShowcasePatch,
  createDesignSystemContext,
  nativeFoundationFields,
  nativeFoundationOverrides,
  parseBoxShadow,
} from "@uxms/design-system-profiles";
import { THEMES, foundationDefaultValue } from "@uxms/token-registry";
import { validateFoundations } from "@uxms/validation-engine";

import { EXTRA_OVERRIDE_VARIABLES, sanitizeOverrides } from "../../../src/showcase/foundations.js";

const root = new URL("../../../", import.meta.url);
const tokenValues = () => {
  const values = new Map<string, string>();
  const dir = new URL("solid-design-system/tokens/", root);
  for (const file of ["radius", "space", "border", "effect", "design-system"]) {
    let json: unknown;
    try { json = JSON.parse(readFileSync(new URL(`${file}.json`, dir), "utf8")); } catch { continue; }
    const walk = (node: unknown, path: string[]) => {
      if (node && typeof node === "object" && "value" in node) values.set(`--${path.join("-")}`, String((node as { value: unknown }).value));
      else if (node && typeof node === "object") for (const [key, child] of Object.entries(node)) walk(child, [...path, key]);
    };
    walk(json, []);
  }
  return values;
};

describe("native foundation table", () => {
  it("Solid: every row names real source variables whose source value is the token file's value", () => {
    const values = tokenValues();
    for (const entry of NATIVE_FOUNDATION_TABLE.solid) {
      for (const name of entry.vars) {
        if (NATIVE_EXTRA_VARIABLES.solid.includes(name)) continue;
        expect(values.has(name), `solid: ${name} is not a token`).toBe(true);
        expect(values.get(name), `solid: ${name}`).toBe(entry.source);
      }
    }
  });

  it("exposes only mapped fields, with the source design value and never the Studio default", () => {
    const solid = nativeFoundationFields("solid");
    expect(solid.get("radius.xl")?.design).toBe(16);
    expect(foundationDefaultValue(solid.get("radius.xl")!)).toBe(16); // Studio's own radius.xl is 20
    expect(solid.has("radius.xs")).toBe(false);
    expect([...solid.keys()].some((path) => /^(opacity|z-index|size|duration|easing)/.test(path))).toBe(false);
  });

  it("parses the source shadows into editable layers", () => {
    expect(parseBoxShadow("0 1px 2px 0 rgba(0, 0, 0, 0.05)")).toEqual([{ x: 0, y: 1, blur: 2, spread: 0, color: "#0000000d" }]);
    expect(parseBoxShadow("0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)")).toHaveLength(2);
    expect(parseBoxShadow("none")).toBeUndefined();
  });

  it("compiles saved foundations to source variables, in the source's units", () => {
    // A grid base re-derives every mapped step from Solid's source unit.
    const solidSpace = nativeFoundationOverrides("solid", { grid: { "space-unit": 8 } });
    expect([solidSpace["--space-4"], solidSpace["--space-2x"], solidSpace["--space-half"], solidSpace["--space-16"]]).toEqual(["32px", "32px", "8px", "128px"]);
    expect(nativeFoundationOverrides("solid", { semantic: { focus: { width: 3 } } })).toEqual({ "--focus-ring-width": "3px" });
    // Locked steps and families the system does not map are ignored, never written to an invented variable.
    expect(nativeFoundationOverrides("solid", { space: { "4": 18 }, radius: { md: 10 } })).toEqual({});
    const patch = compileNativeShowcasePatch("solid", { themeId: THEMES[0]!.id, mode: "light", density: "comfortable", dir: "ltr" }, { tokens: {}, foundations: { grid: { "radius-base": 6 } } });
    expect(patch.overrides["--radius-md"]).toBe("12px");
  });

  it("validates locked steps and elevation order against the source design values", () => {
    const solid = createDesignSystemContext("solid");
    expect(validateFoundations({ foundations: { grid: { "space-unit": 8 } } }, solid)).toEqual([]);
    expect(validateFoundations({ foundations: { space: { "4": 18 } } }, solid).map((issue) => issue.code)).toEqual(["invalid-foundation-value"]);
    // Solid level-3 rises 4px: a level-1 that rises 8px breaks the elevation order.
    expect(validateFoundations({ foundations: { shadow: { "level-1": [{ x: 0, y: 8, blur: 8, spread: 0, color: "#1212121a" }] } } }, solid).map((issue) => issue.code)).toContain("foundation-order");
  });

  it("source fonts are the first family of each Solid token stack", () => {
    const fontFamilies = (JSON.parse(readFileSync(new URL("solid-design-system/tokens/typography.json", root), "utf8")) as { font: { family: Record<string, { value: string }> } }).font.family;
    const first = (stack: { value: string } | undefined) => stack?.value.split(",")[0]!.trim().replace(/^['"]|['"]$/g, "");
    expect(NATIVE_SOURCE_FONTS.solid).toEqual({
      latin: { expressive: first(fontFamilies["expressive"]), informative: first(fontFamilies["informative"]) },
      arabic: { expressive: first(fontFamilies["ar-expressive"]), informative: first(fontFamilies["ar-informative"]) },
    });
  });

  it("the showcase accepts exactly the variables this table writes", () => {
    expect(EXTRA_OVERRIDE_VARIABLES).toEqual(NATIVE_EXTRA_VARIABLES);
    const all = Object.fromEntries(NATIVE_FOUNDATION_TABLE.solid.flatMap((entry) => entry.vars.map((name) => [name, entry.source])));
    const accepted = sanitizeOverrides("solid", all);
    expect(Object.keys(all).filter((name) => !(name in accepted)), "solid: dropped by the preview").toEqual([]);
  });
});
