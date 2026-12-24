// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryStorage, compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore, readStudioGlobals } from "@uxms/storybook-addon-studio";
import { ExperienceContext, configurationChanges, fixFor, issuesForModule } from "../src/experience.js";
import { STUDIO_MODULES, IssueList, modulesFor, type ModuleProps } from "../src/modules.js";
import { ChoiceControl, PanelContext } from "../src/controls.js";
import { previewSummary } from "../src/settings.js";

afterEach(cleanup);

const newStore = () => new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());

function propsFor(store: StudioStateStore, overrides: Partial<ModuleProps> = {}): ModuleProps {
  const g = readStudioGlobals({});
  return {
    store, state: store.state, ctx: store.ctx, g,
    resolved: compileTheme({ themeId: g.theme, mode: g.mode, density: g.density }, store.state.draft, store.ctx),
    actor: { id: "designer", role: "designer" }, setActor: () => {}, componentId: "button", setComponentId: () => {},
    availableComponents: store.ctx.components.list(), supportsProperty: () => true, visibleTokenSlots: store.ctx.slots, args: {}, params: { component: "button" },
    ...overrides,
  };
}

describe("unsaved changes", () => {
  it("groups story content undo and ignores canonical key ordering after save", () => {
    const store = newStore();
    const id = "card--playground";
    store.setStoryArgs(id, { title: "Headline", content: { z: "Last", a: "First" } });
    expect(store.save()).toBe(true);
    store.setStoryArgs(id, { content: { a: "First", z: "Last" }, title: "Headline" });
    expect(store.state.dirty).toBe(false);
    expect(configurationChanges(store.baseline, store.state.draft, store.ctx)).toEqual([]);
    store.setStoryArgs(id, { title: "Changed", content: { a: "First", z: "Last" } });
    const changes = configurationChanges(store.baseline, store.state.draft, store.ctx);
    expect(changes).toHaveLength(1);
    expect(changes[0]?.path).toBe(`stories.${id}`);
    store.revertPath(`stories.${id}`);
    expect(store.state.draft.stories?.[id]?.title).toBe("Headline");
    expect(store.state.dirty).toBe(false);
  });

  it("lists each change in plain language and undoes one at a time", () => {
    const store = newStore();
    store.setToken("accent-palette", "palette.violet");
    store.setComponentProperty("button", "size", "lg");
    const changes = configurationChanges(store.baseline, store.state.draft, store.ctx);
    expect(changes.map((c) => c.path).sort()).toEqual(["properties.components.button.size", "tokens.accent-palette"]);
    const accent = changes.find((c) => c.path === "tokens.accent-palette")!;
    expect(accent.label).toBe(store.ctx.slots.find((s) => s.id === "accent-palette")!.label);
    expect(accent.before).toBe("design value");
    expect(accent.after).toBe(store.ctx.choices.get("palette.violet")!.label);
    expect(changes.find((c) => c.path.startsWith("properties"))!.label).toMatch(/^Button · /);

    store.revertPath("properties.components.button.size");
    expect(store.state.draft.properties.components["button"]).toBeUndefined();
    expect(store.state.draft.tokens["accent-palette"]).toBe("palette.violet");
    expect(configurationChanges(store.baseline, store.state.draft, store.ctx)).toHaveLength(1);
  });

  it("measures changes against the saved revision and restores saved values on undo", () => {
    const store = newStore();
    store.setToken("accent-palette", "palette.violet");
    store.save();
    expect(configurationChanges(store.baseline, store.state.draft, store.ctx)).toEqual([]);
    store.setToken("accent-palette", "palette.teal");
    store.revertPath("tokens.accent-palette");
    expect(store.state.draft.tokens["accent-palette"]).toBe("palette.violet");
    expect(store.state.dirty).toBe(false);
  });

  it("keeps required containers when the last value under them is cleared", () => {
    const store = newStore();
    store.setPath("properties.global.size", "lg");
    store.setPath("properties.global.size", undefined);
    expect(store.state.draft.properties.global).toEqual({});
    expect(store.state.draft.properties.components).toEqual({});
  });
});

describe("validation fixes", () => {
  it("offers a reset for layer values and for component rule violations", () => {
    const ctx = newStore().ctx;
    expect(fixFor({ severity: "error", code: "invalid-value", path: "properties.components.button.size", message: "" }, ctx)?.path).toBe("properties.components.button.size");
    expect(fixFor({ severity: "error", code: "rule:icon-only", path: "button", message: "" }, ctx)).toEqual({ label: "Reset Button settings", path: "properties.components.button" });
    expect(fixFor({ severity: "error", code: "registry:font", path: "registry.fonts[0]", message: "" }, ctx)).toBeUndefined();
  });

  it("applies the fix from the issue list", () => {
    const store = newStore();
    store.setComponentProperty("button", "size", "giant");
    const issue = store.state.issues.find((i) => i.path === "properties.components.button.size")!;
    expect(issue).toBeTruthy();
    expect(issuesForModule("component", store.state.issues, "button")).toContain(issue);
    render(<PanelContext.Provider value={store.ctx}><IssueList issues={[issue]} empty="" props={propsFor(store)} /></PanelContext.Provider>);
    fireEvent.click(screen.getByRole("button", { name: "Reset to design value" }));
    expect(store.state.draft.properties.components["button"]).toBeUndefined();
  });
});

describe("roles, levels and steps", () => {
  it("shows a few essential modules per step in Basic mode and everything for admins in Advanced", () => {
    const designer = modulesFor("designer", false, "studio").map((m) => m.id);
    expect(designer).toEqual(["theme", "color", "typography", "shape", "component", "accessibility", "release"]);
    expect(modulesFor("developer", false, "studio").map((m) => m.id)).toEqual(["theme", "token", "component", "accessibility", "qa", "release"]);
    expect(modulesFor("admin", true, "studio")).toHaveLength(STUDIO_MODULES.filter((m) => !m.systems).length);
    expect(modulesFor("designer", true, "studio").map((m) => m.id)).not.toContain("token");
    expect(modulesFor("admin", true, "solid").map((m) => m.id)).not.toContain("typography");
  });

  it("puts every module in one of the four steps", () => {
    expect(new Set(STUDIO_MODULES.map((m) => m.step))).toEqual(new Set(["brand", "components", "check", "release"]));
  });
});

describe("basic mode controls", () => {
  it("offers six choices first and reveals the rest on request", () => {
    const store = newStore();
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, store.state.draft, store.ctx);
    const all = store.ctx.choices.list("shape").length;
    expect(all).toBeGreaterThan(8);
    render(
      <ExperienceContext.Provider value={{ role: "designer", advanced: false }}>
        <PanelContext.Provider value={store.ctx}>
          <ChoiceControl id="c" label="Accent" value={undefined} onChange={() => {}} category="shape" resolved={resolved} unsetLabel="Design value" />
        </PanelContext.Provider>
      </ExperienceContext.Provider>,
    );
    expect((screen.getByLabelText("Accent") as HTMLSelectElement).options).toHaveLength(7);
    fireEvent.click(screen.getByRole("button", { name: `Show all ${all} options for Accent` }));
    expect((screen.getByLabelText("Accent") as HTMLSelectElement).options).toHaveLength(all + 1);
  });

  it("follows the open story's component until the designer asks to change it", () => {
    const store = newStore();
    const Component = STUDIO_MODULES.find((m) => m.id === "component")!.render;
    render(
      <ExperienceContext.Provider value={{ role: "designer", advanced: false }}>
        <PanelContext.Provider value={store.ctx}><Component {...propsFor(store)} /></PanelContext.Provider>
      </ExperienceContext.Provider>,
    );
    expect(screen.getByTestId("uxms-following").textContent).toContain("Button");
    expect(screen.queryByLabelText("Component")).toBeNull();
    expect(screen.queryByText(/Code preview/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Change component" }));
    expect(screen.getByLabelText("Component")).toBeTruthy();
  });
});

describe("preview summary", () => {
  it("names the theme and adds only non-default settings moved into the menu", () => {
    expect(previewSummary({})).toBe("Corporate");
    expect(previewSummary({ uxmsTheme: "luxury", uxmsMode: "dark", uxmsDir: "rtl", uxmsContrast: "more" })).toBe("Luxury · High contrast");
  });
});
