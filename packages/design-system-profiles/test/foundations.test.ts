import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_SYSTEM_PROFILE, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { SOLID_PROFILE, createDesignSystemContext } from "@uxms/design-system-profiles";
import { FOUNDATION_FIELDS } from "@uxms/token-registry";
import { validateFoundations } from "@uxms/validation-engine";

const families = (fields: ReadonlyMap<string, { family: string }> | undefined) => new Set([...(fields ?? new Map()).values()].map((field) => field.family));

describe("profile foundation families", () => {
  it("declares the families each system can receive", () => {
    expect(DEFAULT_DESIGN_SYSTEM_PROFILE.supportedFoundations).toBeUndefined();
    // Only families with a real source variable (see native-foundations.test.ts): no opacity, layers, sizes, motion or color.
    expect(SOLID_PROFILE.supportedFoundations).toEqual(["radius", "spacing", "border", "elevation", "focus"]);
  });

  it("filters each context's foundation fields by profile", () => {
    expect(createDefaultStudioContext().foundations).toBe(FOUNDATION_FIELDS);
    expect(families(createDesignSystemContext("solid").foundations)).toEqual(new Set(SOLID_PROFILE.supportedFoundations));
  });

  it("validation reports families a system does not expose", () => {
    const solid = createDesignSystemContext("solid");
    expect(validateFoundations({ foundations: { grid: { "radius-base": 6 }, "z-index": { modal: 1250 }, opacity: { "40": 45 } } }, solid).map((issue) => `${issue.code}@${issue.path}`)).toEqual(["unknown-foundation@foundations.z-index.modal", "unknown-foundation@foundations.opacity.40"]);
  });
});
