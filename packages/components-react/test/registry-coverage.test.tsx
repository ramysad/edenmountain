// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as components from "@uxms/components-react";
import { COMPONENT_RENDERERS } from "@uxms/components-react";
import { COMPONENT_LEVELS } from "@uxms/component-registry";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";

const ctx = createDefaultStudioContext();
const definitions = ctx.components.list();
const tokens = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
const storiesDir = resolve(process.cwd(), "apps/storybook-studio/stories");
const stories = (readdirSync(storiesDir, { recursive: true }) as string[]).filter((f) => f.endsWith(".stories.tsx")).map((f) => readFileSync(resolve(storiesDir, f), "utf8")).join("\n");

describe("every registered component is complete", () => {
  it("has a level, family and unique id", () => {
    const levels = new Set(COMPONENT_LEVELS.map((l) => l.id));
    expect(new Set(definitions.map((d) => d.id)).size).toBe(definitions.length);
    for (const d of definitions) {
      expect(levels.has(d.level), d.id).toBe(true);
      expect(d.family, d.id).toMatch(/^[a-z-]+$/);
    }
  });

  it.each(definitions.map((d) => [d.id, d] as const))("%s has a React export and renderer", (_id, d) => {
    expect(["function", "object"], `${d.id} → ${d.reactExport}`).toContain(typeof (components as Record<string, unknown>)[d.reactExport]);
    expect(COMPONENT_RENDERERS[d.id], d.id).toBe((components as Record<string, unknown>)[d.reactExport]);
  });

  it.each(definitions.map((d) => [d.id, d] as const))("%s binds only to component tokens that exist", (_id, d) => {
    for (const p of d.properties) {
      for (const suffix of Object.values(p.binds ?? {})) {
        expect(tokens.tokens.has(`component.${d.id}.${suffix}`), `${d.id}.${p.property} → component.${d.id}.${suffix}`).toBe(true);
      }
    }
  });

  it.each(definitions.map((d) => [d.id, d] as const))("%s has a Storybook story linked to the registry", (_id, d) => {
    expect(stories.includes(`component: "${d.id}"`), `parameters: { uxms: { component: "${d.id}" } }`).toBe(true);
  });

  it("compiles every theme and mode with all component tokens resolved", () => {
    for (const theme of ctx.themes) {
      for (const mode of ["light", "dark"] as const) {
        expect(compileTheme({ themeId: theme.id, mode, density: "comfortable" }, undefined, ctx).issues, `${theme.id}/${mode}`).toEqual([]);
      }
    }
  });

  it("defines the stacking layers in order", () => {
    const order = ["content", "raised", "sticky", "dropdown", "overlay", "modal", "toast", "tooltip"].map((l) => Number(tokens.tokens.get(`semantic.layer.${l}`)?.value));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
