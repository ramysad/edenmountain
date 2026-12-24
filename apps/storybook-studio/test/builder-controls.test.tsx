// @vitest-environment jsdom
import { expect, it } from "vitest";
import { componentControlArgTypes } from "@uxms/storybook-addon-studio";
import { studio } from "../stories/support.js";

type DeclaredArgType = { name?: string; control?: unknown; options?: readonly unknown[]; table?: { category?: string; disable?: boolean } };
type StoryModule = { default: { title?: string; parameters?: { uxms?: { component?: string } }; argTypes?: Record<string, DeclaredArgType> } };

const stories = import.meta.glob<StoryModule>(["../stories/**/*.stories.tsx", "!../stories/native/**"], { eager: true });

it("gives Builder the same Controls as each Studio Playground for the component's own properties", () => {
  let checked = 0;
  for (const [file, module] of Object.entries(stories)) {
    const meta = module.default;
    const id = meta.parameters?.uxms?.component;
    if (!id || !meta.title?.startsWith("Studio/") || !meta.argTypes) continue;
    const properties = new Set(studio.components.require(id).properties.map((entry) => entry.property));
    const generated = componentControlArgTypes(id, studio);
    for (const [key, declared] of Object.entries(meta.argTypes)) {
      if (!properties.has(key) || declared.control === false || declared.table?.disable) continue;
      const field = generated[key];
      expect(field, `${file}: ${key}`).toBeDefined();
      expect(field!.name, `${file}: ${key} name`).toBe(declared.name);
      expect(field!.table?.category, `${file}: ${key} category`).toBe(declared.table?.category);
      expect(field!.options, `${file}: ${key} options`).toEqual(declared.options);
      checked += 1;
    }
  }
  expect(checked).toBeGreaterThan(300);
});
