import { describe, expect, it } from "vitest";
import { DEFAULT_COMPONENTS } from "@uxms/component-registry";
import { deriveComposition } from "./composition.js";

describe("registry composition", () => {
  const derived = deriveComposition(DEFAULT_COMPONENTS);

  it.each(DEFAULT_COMPONENTS.map((definition) => [definition.id, definition] as const))("%s lists the registry components it renders", (_id, definition) => {
    expect(definition.composes ?? []).toEqual(derived.get(definition.id));
  });
});
