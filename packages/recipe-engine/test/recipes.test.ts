import { describe, expect, it } from "vitest";
import { createDefaultComponentRegistry } from "@uxms/component-registry";
import { createDefaultPropertyRegistry } from "@uxms/property-registry";
import { LAYER_ORDER, createDefaultRecipeRegistry, resetToInherit, resolveComponentProperties, valuesOf } from "@uxms/recipe-engine";

const components = createDefaultComponentRegistry(createDefaultPropertyRegistry());
const recipes = createDefaultRecipeRegistry(components);
const button = components.require("button");

describe("layered inheritance", () => {
  it.each([
    ["primary", "solid"], ["secondary", "outline"], ["tertiary", "ghost"],
  ])("resolves %s priority independently of intent and size", (variant, appearance) => {
    const effective = resolveComponentProperties(button, {
      instance: { variant, intent: "destructive", size: "sm" },
    });
    expect(valuesOf(effective)).toMatchObject({ appearance, tone: "tone.danger", size: "sm" });
    expect(effective.appearance!.source).toBe("instance");
    expect(effective.tone!.source).toBe("instance");
  });

  it("keeps layer precedence and reveals the inherited priority when reset", () => {
    const component = { variant: "secondary", intent: "destructive" };
    const instance = { variant: "tertiary", intent: "default", appearance: "solid", tone: "tone.success" };
    expect(valuesOf(resolveComponentProperties(button, { component, instance })))
      .toMatchObject({ appearance: "ghost", tone: "tone.accent" });
    const reset = resetToInherit(resetToInherit(instance, "variant"), "intent");
    // Legacy instance properties still override lower-layer semantic settings.
    expect(valuesOf(resolveComponentProperties(button, { component, instance: reset })))
      .toMatchObject({ appearance: "solid", tone: "tone.success" });
    expect(valuesOf(resolveComponentProperties(button, { component, instance: {} })))
      .toMatchObject({ appearance: "outline", tone: "tone.danger" });
  });

  it("registers the complete universal Card recipe family", () => {
    expect(recipes.list("card").map((recipe) => recipe.id)).toEqual([
      "card.corporate",
      "card.minimal",
      "card.flat",
      "card.elevated",
      "card.outlined",
      "card.glass",
      "card.gradient",
      "card.media",
      "card.image-overlay",
      "card.product",
      "card.profile",
      "card.analytics",
      "card.pricing",
      "card.testimonial",
      "card.feature",
      "card.interactive",
    ]);
  });

  it("applies layers in documented precedence", () => {
    expect(LAYER_ORDER).toEqual(["default", "global", "theme", "component", "recipe", "instance"]);
    const effective = resolveComponentProperties(
      button,
      {
        global: { shape: "shape.pill", appearance: "ghost" },
        theme: { components: { button: { appearance: "outline" } } },
        component: { size: "sm" },
        recipe: "button.primary-cta",
        instance: { tone: "tone.danger" },
      },
      recipes,
    );
    expect(effective.shape!.source).toBe("global");
    // `appearance` is not inheritable, so the global layer is ignored; the recipe beats theme.
    expect(effective.appearance!.chain.map((c) => c.layer)).toEqual(["default", "theme", "recipe"]);
    expect(effective.appearance!.value).toBe("solid");
    expect(effective.size!.value).toBe("lg");
    expect(effective.size!.chain.map((c) => c.layer)).toEqual(["default", "component", "recipe"]);
    expect(effective.tone!.source).toBe("instance");
  });

  it("treats inherit and undefined as unset", () => {
    const effective = resolveComponentProperties(button, { component: { tone: "tone.success" }, instance: { tone: "inherit", size: undefined as never } }, recipes);
    expect(effective.tone!.value).toBe("tone.success");
    expect(effective.size!.source).toBe("default");
  });

  it("applies breakpoint values at the matching layer while preserving instance precedence and provenance", () => {
    const responsive = resolveComponentProperties(button, {
      component: { size: "sm" },
      responsive: [{
        breakpoint: "md",
        overrides: { global: { shape: "shape.pill" }, components: { button: { size: "lg" } } },
      }],
      instance: { size: "md" },
    });
    expect(responsive.shape!.value).toBe("shape.pill");
    expect(responsive.shape!.chain.at(-1)).toMatchObject({ layer: "global", detail: "Responsive (md)" });
    expect(responsive.size!.value).toBe("md");
    expect(responsive.size!.source).toBe("instance");

    const inherited = resolveComponentProperties(button, {
      component: { size: "sm" },
      responsive: [{ breakpoint: "md", overrides: { components: { button: { size: "lg" } } } }],
    });
    expect(inherited.size!.value).toBe("lg");
    expect(inherited.size!.source).toBe("component");
  });

  it("reset-to-inherit removes a layer value", () => {
    const layer = { tone: "tone.danger", size: "lg" };
    const reset = resetToInherit(layer, "tone");
    expect(reset).toEqual({ size: "lg" });
    expect(layer.tone).toBe("tone.danger");
    expect(valuesOf(resolveComponentProperties(button, { instance: reset })).tone).toBe("tone.accent");
  });

  it("rejects recipes from another component", () => {
    expect(() => resolveComponentProperties(button, { recipe: "card.feature" }, recipes)).toThrow(/belongs to card/);
  });
});
