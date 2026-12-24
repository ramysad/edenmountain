import { describe, expect, it } from "vitest";
import {
  GRADIENT_INTENTS,
  GRADIENT_INTENT_SEEDS,
  gradientCss,
  gradientRegistration,
  gradientSnapshot,
  readGradients,
  validateGradientArguments,
  type GradientSource,
  type StudioGradient,
} from "@uxms/validation-engine";
import {
  resolveTokenSets,
  resolvedCssValue,
  toCssDeclarations,
} from "@uxms/token-resolver";
import { oklchScaleStep, validateTokenDocument, type TokenGroup } from "@uxms/token-registry";

const gradient: StudioGradient = {
  id: "g-test",
  name: "Sunrise",
  kind: "linear",
  direction: "right",
  start: { source: "basic-black", opacity: 80, position: 10 },
  end: { source: "basic-white", opacity: 40, position: 90 },
};
const sources: GradientSource[] = [
  {
    id: "basic-black",
    label: "Black",
    group: "Basic colors",
    seed: "#000000",
    value: "#000000",
  },
  {
    id: "basic-white",
    label: "White",
    group: "Basic colors",
    seed: "#ffffff",
    value: "#ffffff",
  },
];

describe("Studio gradient definitions and tokens", () => {
  it("multiplies both endpoint alphas and supports radial and all eight linear directions", () => {
    expect(gradientCss(gradient, sources, 50)).toBe(
      "linear-gradient(90deg, color-mix(in srgb, #000000 40%, transparent) 10%, color-mix(in srgb, #ffffff 20%, transparent) 90%)",
    );
    // Radial is drawn inward: the start color on the edges (10% from the edge), the end color 10% from the center.
    expect(gradientCss({ ...gradient, kind: "radial" }, sources)).toBe(
      "radial-gradient(ellipse farthest-corner at center, color-mix(in srgb, #ffffff 40%, transparent) 10%, color-mix(in srgb, #000000 80%, transparent) 90%)",
    );
    for (const [direction, angle] of [
      ["up", 0],
      ["up-right", 45],
      ["right", 90],
      ["down-right", 135],
      ["down", 180],
      ["down-left", 225],
      ["left", 270],
      ["up-left", 315],
    ] as const) {
      expect(gradientCss({ ...gradient, direction }, sources)).toContain(
        `linear-gradient(${angle}deg`,
      );
    }
  });

  it("rejects duplicate names, invalid positions and dangling source/opacity references", () => {
    expect(readGradients(undefined)).toEqual([]);
    expect(() =>
      readGradients(
        JSON.stringify([
          gradient,
          { ...gradient, id: "g-other", name: " sunrise " },
        ]),
      ),
    ).toThrow(/unique/);
    expect(() =>
      readGradients(
        JSON.stringify([
          { ...gradient, start: { ...gradient.start, position: 90 } },
        ]),
      ),
    ).toThrow(/lower/);
    expect(() =>
      validateGradientArguments({
        color_gradients: JSON.stringify([
          { ...gradient, start: { ...gradient.start, source: "missing" } },
        ]),
      }),
    ).toThrow(/unavailable/);
    expect(() =>
      validateGradientArguments({
        color_gradients: JSON.stringify([gradient]),
        color_opacity_scale: "[100,50]",
      }),
    ).toThrow(/opacity/);
  });

  it("compiles published geometry and alpha through aliases without changing legacy gradients", () => {
    const registration = gradientRegistration({
      definitions: [{ ...gradient, kind: "radial" }],
      sources,
    });
    expect(validateTokenDocument(registration.tokens!)).toEqual([]);
    const tokens: TokenGroup = {
      ...registration.tokens,
      component: {
        $type: "gradient",
        fill: { $value: "{gradient.studio.g-test}" },
      },
      legacy: {
        $type: "gradient",
        $value: [
          { color: "#000000", position: 0 },
          { color: "#ffffff", position: 1 },
        ],
      },
    };
    const result = resolveTokenSets([
      { id: "test", label: "Test", layer: "primitive", tokens },
    ]);
    expect(result.issues).toEqual([]);
    expect(resolvedCssValue(result, "component.fill")).toContain(
      "radial-gradient(ellipse farthest-corner at center",
    );
    expect(resolvedCssValue(result, "component.fill")).toContain("#000000 80%");
    expect(resolvedCssValue(result, "legacy")).toBe(
      "linear-gradient(135deg, #000000 0%, #ffffff 100%)",
    );
    expect(
      new Map(toCssDeclarations(result)).get("--uxms-gradient-studio-g-test"),
    ).toContain("var(--uxms-color-studio-gradient-g-test-0)");
  });

  it("calculates source shades once, following a theme seed through aliases", () => {
    const result = resolveTokenSets([
      {
        id: "test",
        label: "Test",
        layer: "primitive",
        tokens: {
          seed: { $type: "color", $value: "#804020" },
          shade: {
            $type: "color",
            $value: "{seed}",
            $extensions: {
              "studio.gradientSource": { shade: 750, anchor: 500 },
            },
          },
          alias: { $type: "color", $value: "{shade}" },
        },
      },
    ]);
    // Shade 750 of the seed's OKLCH scale (between the 700 and 800 contrast steps).
    const shade = oklchScaleStep("#804020", 750);
    expect(shade).toBe("#703b20");
    expect(resolvedCssValue(result, "shade")).toBe(shade);
    expect(resolvedCssValue(result, "alias")).toBe(shade);
    expect(new Map(toCssDeclarations(result)).get("--uxms-shade")).toBe(shade);
  });

  it("validates malformed token geometry, opacity and calculated shade metadata", () => {
    const tokens = gradientRegistration({
      definitions: [gradient],
      sources,
    }).tokens!;
    expect(
      validateTokenDocument({
        ...tokens,
        invalid: {
          $type: "gradient",
          $value: [
            { color: "#000000", position: 0, alpha: 2 },
            { color: "#ffffff", position: 1 },
          ],
        },
      }),
    ).not.toEqual([]);
    expect(
      validateTokenDocument({
        invalid: {
          $type: "gradient",
          $value: [
            { color: "#000000", position: 0 },
            { color: "#ffffff", position: 1 },
          ],
          $extensions: {
            "studio.gradient": { kind: "conic", direction: "right" },
          },
        },
      }),
    ).not.toEqual([]);
  });

  describe("intent gradients", () => {
    const intentSources: GradientSource[] = GRADIENT_INTENTS.flatMap((intent) => {
      const seed = GRADIENT_INTENT_SEEDS[intent];
      const hex = { accent: "#3355ff", neutral: "#667788", success: "#22aa55", warning: "#ffaa00", danger: "#dd3333" }[intent];
      return [
        { id: seed, label: `${intent} · Main`, group: "System colors", seed: hex, value: hex },
        { id: `${seed}.shade-900`, label: `${intent} · 900`, group: "System colors", seed: hex, value: oklchScaleStep(hex, 900), shade: 900, anchor: 500 },
      ];
    });
    const brand: StudioGradient = {
      ...gradient,
      intent: "accent",
      start: { ...gradient.start, source: GRADIENT_INTENT_SEEDS.accent },
      end: { ...gradient.end, source: `${GRADIENT_INTENT_SEEDS.accent}.shade-900` },
    };

    it("requires both endpoints to be shades of the gradient's intent", () => {
      expect(readGradients(JSON.stringify([brand]))[0]!.intent).toBe("accent");
      expect(() => readGradients(JSON.stringify([{ ...brand, intent: "focus" }]))).toThrow(/intent/);
      expect(() => readGradients(JSON.stringify([{ ...brand, end: { ...brand.end, source: `${GRADIENT_INTENT_SEEDS.danger}.shade-900` } }]))).toThrow(/shades of the gradient's intent/);
      // Custom gradients without an intent keep any palette color.
      expect(readGradients(JSON.stringify([gradient]))[0]!.intent).toBeUndefined();
    });

    it("snapshots and registers the same shades in every intent without adding menu choices", () => {
      const snapshot = gradientSnapshot([brand], [...intentSources, ...sources]);
      expect(snapshot.sources.map((source) => source.id).sort()).toEqual(intentSources.map((source) => source.id).sort());
      const registration = gradientRegistration(snapshot);
      expect(validateTokenDocument(registration.tokens!)).toEqual([]);
      const studio = (registration.tokens!.gradient as TokenGroup).studio as TokenGroup;
      expect(Object.keys(studio).sort()).toEqual(["g-test", ...GRADIENT_INTENTS.map((intent) => `g-test--${intent}`)].sort());
      expect(registration.choices!.map((choice) => choice.id)).toEqual(["gradient.studio-g-test"]);
      const result = resolveTokenSets([{ id: "test", label: "Test", layer: "primitive", tokens: registration.tokens! }]);
      expect(result.issues).toEqual([]);
      expect(resolvedCssValue(result, "gradient.studio.g-test--success")).toContain("#22aa55");
      expect(resolvedCssValue(result, "gradient.studio.g-test--success")).toContain(oklchScaleStep("#22aa55", 900));
      expect(resolvedCssValue(result, "gradient.studio.g-test")).toContain("#3355ff");
    });

    it("skips variants whose intent is missing from the palette", () => {
      const withoutDanger = intentSources.filter((source) => !source.id.startsWith(GRADIENT_INTENT_SEEDS.danger));
      const registration = gradientRegistration(gradientSnapshot([brand], withoutDanger));
      const studio = (registration.tokens!.gradient as TokenGroup).studio as TokenGroup;
      expect(Object.keys(studio)).not.toContain("g-test--danger");
      expect(Object.keys(studio)).toContain("g-test--success");
    });
  });
});
