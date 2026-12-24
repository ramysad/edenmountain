import { describe, expect, it } from "vitest";
import {
  COMPONENT_SET,
  BREAKPOINTS,
  LAYOUT_SIZES,
  LAYOUT_VIEWPORTS,
  MACRO_GRID,
  MODE_SETS,
  PRIMITIVE_SET,
  SEMANTIC_BASE_SET,
  THEMES,
  createDefaultChoiceRegistry,
  flattenTokens,
  themePaletteChoices,
  validateTokenDocument,
  type TokenSet,
} from "@uxms/token-registry";

const ALL_SETS: TokenSet[] = [
  PRIMITIVE_SET,
  SEMANTIC_BASE_SET,
  ...Object.values(MODE_SETS),
  COMPONENT_SET,
  ...THEMES.flatMap((t) => [t.base, ...Object.values(t.modes).filter((s): s is TokenSet => Boolean(s))]),
];

describe("DTCG token documents", () => {
  it.each(ALL_SETS.map((s) => [s.id, s] as const))("%s passes schema validation", (_id, set) => {
    expect(validateTokenDocument(set.tokens)).toEqual([]);
  });

  it("rejects malformed tokens", () => {
    const issues = validateTokenDocument({ bad: { $type: "color", $value: 42 }, odd: { $type: "unknown-type", $value: "x" } } as never);
    expect(issues.length).toBeGreaterThanOrEqual(2);
  });

  it("flattens nested groups with inherited $type", () => {
    const flat = flattenTokens(PRIMITIVE_SET);
    const blue = flat.find((t) => t.path === "color.blue.500");
    expect(blue?.type).toBe("color");
  });

  it("exposes ordered responsive thresholds from primitive breakpoint tokens", () => {
    expect(BREAKPOINTS.map(({ id, minWidth }) => [id, minWidth])).toEqual([
      ["sm", 640],
      ["md", 768],
      ["lg", 1024],
      ["xl", 1280],
    ]);
  });

  it("defines Inline and Stack gaps as aliases of the master Space grid", () => {
    const tokens = flattenTokens(SEMANTIC_BASE_SET);
    for (const [axis, steps] of Object.entries({
      inline: [["xs", 1], ["sm", 2], ["md", 4], ["lg", 6]],
      stack: [["xs", 1], ["sm", 2], ["md", 3], ["lg", 4]],
    } as const)) {
      for (const [step, space] of steps) {
        expect(tokens.find(token => token.path === `semantic.gap.${axis}.${step}`)?.value).toBe(`{space.${space}}`);
      }
    }
    expect(tokens.find(token => token.path === "semantic.space.gap.sm")?.value).toBe("{semantic.gap.inline.sm}");
    expect(tokens.find(token => token.path === "semantic.space.gap.md")?.value).toBe("{semantic.gap.inline.md}");
  });

  it("defines the Unified Grid: 12/8/4 columns, spacing-bound margins and gutters, and the size span matrix", () => {
    const tokens = new Map(flattenTokens(SEMANTIC_BASE_SET).map(token => [token.path, token.value]));
    expect(LAYOUT_VIEWPORTS.map(viewport => [tokens.get(`semantic.layout.columns.${viewport}`), tokens.get(`semantic.layout.margin.${viewport}`), tokens.get(`semantic.layout.gutter.${viewport}`)])).toEqual([
      [12, "{semantic.spacing.xl}", "{semantic.gap.inline.lg}"],
      [8, "{semantic.spacing.lg}", "{semantic.gap.inline.lg}"],
      [4, "{semantic.spacing.sm}", "{semantic.gap.inline.md}"],
    ]);
    for (const { size, spans, bleed } of LAYOUT_SIZES) {
      for (const viewport of LAYOUT_VIEWPORTS) {
        expect(tokens.get(`semantic.layout.span.${size}.${viewport}`)).toBe(spans[viewport]);
        expect(spans[viewport]).toBeLessThanOrEqual(MACRO_GRID[viewport].columns);
      }
      if (bleed) expect(size).toBe("full-bleed");
    }
    // The mobile stack: half and medium always span all four mobile columns.
    for (const size of ["half", "medium"]) expect(LAYOUT_SIZES.find(item => item.size === size)?.spans.mobile).toBe(MACRO_GRID.mobile.columns);
  });

  it("uses semantic Inline/Stack gaps for reference component internals", () => {
    const tokens = flattenTokens(COMPONENT_SET);
    for (const [path, value] of [
      ["component.button.gap", "{semantic.gap.inline.xs}"],
      ["component.checkbox.gap", "{semantic.gap.inline.sm}"],
      ["component.list-item.gap", "{semantic.gap.inline.sm}"],
    ]) {
      expect(tokens.find(token => token.path === path)?.value).toBe(value);
    }
  });

  it("gives News card a roomier inset for its 16px content rhythm", () => {
    const tokens = flattenTokens(COMPONENT_SET);
    expect(tokens.find(token => token.path === "component.news-card.padding")?.value)
      .toBe("{semantic.padding.inset-lg.block}");
  });

  it("registers Eden Mountain's provisional brand palettes and named typography", () => {
    const theme = THEMES.find(({ id }) => id === "eden-mountain")!;
    const tokens = new Map(flattenTokens(theme.base).map(({ path, value }) => [path, value]));
    expect(themePaletteChoices([theme]).map(({ id }) => id)).toEqual([
      "palette.eden-pine",
      "palette.eden-sage",
      "neutral.eden-charcoal",
    ]);
    expect(tokens.get("brand.accent.500")).toBe("{color.eden-pine.500}");
    expect(tokens.get("brand.neutral.500")).toBe("{color.eden-charcoal.500}");
    expect(theme.typography.roles.heading.latin).toBe("eden-raleway");
    expect(theme.typography.roles.body.latin).toBe("eden-tt-hoves");
    expect(theme.fonts?.every(({ source }) => source.kind === "metadata-only")).toBe(true);
    expect(tokens.has("grid.space-unit")).toBe(false);
    expect(tokens.has("radius.sm")).toBe(false);
  });
});

describe("approved choice registry", () => {
  it("only administrators can register choices", () => {
    const choices = createDefaultChoiceRegistry();
    const choice = { id: "palette.extra", category: "palette", label: "Extra", tokens: { 500: "color.blue.500" } } as never;
    expect(() => choices.register(choice, { id: "dee", role: "designer" })).toThrow(/administrators/);
    expect(choices.register(choice, { id: "ada", role: "admin" }).id).toBe("palette.extra");
  });

  it("rejects duplicate and malformed choice ids", () => {
    const choices = createDefaultChoiceRegistry();
    const existing = choices.list("shape")[0]!;
    expect(() => choices.register({ ...existing }, { id: "ada", role: "admin" })).toThrow(/already registered/);
    expect(() => choices.register({ ...existing, id: "Bad Id" }, { id: "ada", role: "admin" })).toThrow(/Invalid choice id/);
  });
});
