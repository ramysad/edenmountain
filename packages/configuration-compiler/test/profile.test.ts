import { describe, expect, it } from "vitest";
import {
  DEFAULT_DESIGN_SYSTEM_PROFILE,
  DesignSystemRegistry,
  adaptComponentProperties,
  componentAdapter,
  createStudioContext,
  storageKeyForProfile,
  type DesignSystemProfile,
} from "@uxms/configuration-compiler";

const solidProfile: DesignSystemProfile = {
  id: "solid",
  name: "Solid Design System",
  description: "Solid native custom elements driven by the canonical Studio contract.",
  profileVersion: 1,
  supportedThemes: ["corporate"],
  defaultTheme: "corporate",
  components: [
    {
      component: "button",
      renderer: { kind: "custom-element", tagName: "solid-button" },
      capabilities: ["icons", "loading"],
      properties: {
        appearance: { target: "variant", targetKind: "attribute", values: { solid: "primary", outline: "secondary", ghost: "ghost" } },
        size: { target: "size", targetKind: "attribute", values: { sm: "small", md: "medium", lg: "large" } },
        label: { target: "textContent", targetKind: "text" },
        disabled: { target: "disabled", targetKind: "property" },
      },
    },
  ],
};

describe("design-system profiles", () => {
  it("registers profiles and injects one into an otherwise default Studio context", () => {
    expect(DEFAULT_DESIGN_SYSTEM_PROFILE.supportedThemes).toContain("eden-mountain");
    const registry = new DesignSystemRegistry([DEFAULT_DESIGN_SYSTEM_PROFILE, solidProfile]);
    expect(registry.list().map((profile) => profile.id)).toEqual(["studio", "solid"]);
    const context = createStudioContext({ profile: registry.require("solid") });
    expect(context.profile).toBe(solidProfile);
    expect(context.components.require("button").name).toBe("Button");
    expect(context.themes.length).toBeGreaterThan(0);
  });

  it("maps canonical component properties to a renderer-neutral native payload", () => {
    const binding = componentAdapter(solidProfile, "button");
    expect(binding).toBeDefined();
    expect(adaptComponentProperties(binding!, {
      appearance: "outline",
      size: "lg",
      label: "Explore",
      disabled: true,
      fullWidth: true,
    })).toEqual({
      attributes: { variant: "secondary", size: "large" },
      properties: { disabled: true },
      text: "Explore",
    });
  });

  it("rejects ambiguous profiles and creates schema-scoped storage keys", () => {
    expect(() => new DesignSystemRegistry([solidProfile, solidProfile])).toThrow(/already registered/);
    expect(() => new DesignSystemRegistry([{ ...solidProfile, id: "Solid DS" }])).toThrow(/Invalid design-system profile id/);
    expect(storageKeyForProfile(solidProfile)).toBe("uxms.solid.configurations.v1");
    expect(storageKeyForProfile("custom", 2)).toBe("uxms.custom.configurations.v2");
  });
});
