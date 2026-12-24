import { describe, expect, it } from "vitest";
import { cssVarName, dependentsOf, resolveTokenSets, resolvedCssValue, toCssDeclarations, toCssRule } from "@uxms/token-resolver";
import type { TokenSet } from "@uxms/token-registry";

const set = (id: string, tokens: Record<string, unknown>, layer: TokenSet["layer"] = "primitive"): TokenSet => ({ id, layer, label: id, tokens } as TokenSet);

const base = set("base", {
  color: { $type: "color", blue: { $value: "#1d4ed8" }, red: { $value: "#b91c1c" } },
  semantic: { accent: { $type: "color", $value: "{color.blue}" }, button: { $type: "color", $value: "{semantic.accent}" } },
});

describe("alias resolution", () => {
  it("resolves multi-level aliases and records the chain", () => {
    const result = resolveTokenSets([base]);
    const button = result.tokens.get("semantic.button")!;
    expect(button.value).toBe("#1d4ed8");
    expect(button.aliasChain).toEqual(["semantic.button", "semantic.accent", "color.blue"]);
    expect(result.issues).toEqual([]);
  });

  it("detects missing references", () => {
    const result = resolveTokenSets([set("s", { a: { $type: "color", $value: "{does.not.exist}" } })]);
    expect(result.issues.map((i) => i.code)).toContain("missing-reference");
    expect(result.tokens.get("a")!.value).toBeUndefined();
  });

  it("detects cycles without looping", () => {
    const result = resolveTokenSets([set("s", { a: { $type: "color", $value: "{b}" }, b: { $type: "color", $value: "{c}" }, c: { $type: "color", $value: "{a}" } })]);
    expect(result.issues.filter((i) => i.code === "cycle").length).toBeGreaterThan(0);
  });

  it("later sets override earlier ones and keep provenance", () => {
    const override = set("brand", { semantic: { accent: { $value: "{color.red}" } } }, "theme");
    const result = resolveTokenSets([base, override]);
    const accent = result.tokens.get("semantic.accent")!;
    expect(accent.setId).toBe("brand");
    expect(accent.type).toBe("color");
    expect(accent.overridden[0]?.setId).toBe("base");
    // Propagation: the dependent component token follows the re-aliased semantic token.
    expect(result.tokens.get("semantic.button")!.value).toBe("#b91c1c");
    expect(dependentsOf(result, "color.red")).toContain("semantic.button");
  });
});

describe("CSS output", () => {
  it("names variables from token paths", () => {
    expect(cssVarName("component.button.tone.bg-hover")).toBe("--uxms-component-button-tone-bg-hover");
  });

  it("emits aliases as var() references so root-level edits propagate", () => {
    const result = resolveTokenSets([base]);
    const decls = new Map(toCssDeclarations(result));
    expect(decls.get("--uxms-color-blue")).toBe("#1d4ed8");
    expect(decls.get("--uxms-semantic-button")).toBe("var(--uxms-semantic-accent)");
    expect(resolvedCssValue(result, "semantic.button")).toBe("#1d4ed8");
    expect(toCssRule(":root", [["--x", "1"]])).toContain(":root {");
  });
});
