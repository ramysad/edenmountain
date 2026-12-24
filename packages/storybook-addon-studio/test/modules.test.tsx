// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryStorage, compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { createDesignSystemContext } from "@uxms/design-system-profiles";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore, readStudioGlobals } from "@uxms/storybook-addon-studio";
import { PanelContext } from "../src/controls.js";
import { STUDIO_MODULES, type ModuleProps } from "../src/modules.js";

afterEach(cleanup);

const admin = { id: "ada", role: "admin" as const };

function propsFor(store: StudioStateStore, overrides: Partial<ModuleProps> = {}): ModuleProps {
  const ctx = store.ctx;
  const g = readStudioGlobals({});
  return {
    store,
    state: store.state,
    ctx,
    g,
    resolved: compileTheme({ themeId: g.theme, mode: g.mode, density: g.density }, store.state.draft, ctx),
    actor: admin,
    setActor: () => {},
    componentId: "card",
    setComponentId: () => {},
    availableComponents: ctx.components.list(),
    supportsProperty: () => true,
    visibleTokenSlots: ctx.slots,
    args: {},
    params: { component: "card" },
    ...overrides,
  };
}

function renderModule(id: string, props: ModuleProps) {
  const mod = STUDIO_MODULES.find((m) => m.id === id)!;
  const Module = mod.render;
  return render(<PanelContext.Provider value={props.ctx}><Module {...props} /></PanelContext.Provider>);
}

describe("studio modules", () => {
  it("defines eighteen modules across four families", () => {
    expect(STUDIO_MODULES).toHaveLength(18);
    expect(new Set(STUDIO_MODULES.map((m) => m.id)).size).toBe(18);
    expect(new Set(STUDIO_MODULES.map((m) => m.family))).toEqual(new Set(["foundations", "components", "experience", "quality"]));
  });

  it("creates, saves and reloads a named reusable component draft", () => {
    const storage = new MemoryStorage();
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), storage);
    renderModule("component-builder", propsFor(store));
    fireEvent.click(screen.getByRole("button", { name: "Create component" }));
    fireEvent.change(screen.getByLabelText("Component name"), { target: { value: "Profile card" } });
    fireEvent.click(screen.getByRole("button", { name: "Save component to configuration draft" }));

    expect(store.state.draft.authoredComponents?.["profile-card"]).toMatchObject({ name: "Profile card", schemaVersion: 1, runtimes: ["react", "custom-element"] });
    expect(store.state.issues.filter(issue => issue.severity === "error")).toEqual([]);
    store.save();
    const restored = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), storage);
    expect(restored.state.draft.authoredComponents?.["profile-card"].name).toBe("Profile card");
  });

  it.each(STUDIO_MODULES.map((m) => [m.label, m.id] as const))("%s renders against a draft with registrations", (_label, id) => {
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());
    store.registerPalette({ id: "lagoon", label: "Lagoon", base: "#0e7490" }, admin);
    store.registerShape({ id: "ticket", label: "Ticket", kind: "clip", clip: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" }, admin);
    store.setTypographyRole("heading", "latin", "manrope");
    const { container } = renderModule(id, propsFor(store));
    expect(container.textContent?.length).toBeGreaterThan(0);
  });

  it("lists registered palettes and shapes in Color and Shape Studio", () => {
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());
    store.registerPalette({ id: "lagoon", label: "Lagoon", base: "#0e7490" }, admin);
    renderModule("color", propsFor(store));
    expect(screen.getByRole("radio", { name: /Lagoon.*color\.lagoon\.600/ })).toBeTruthy();
    expect(screen.getAllByRole("rowheader").some((cell) => cell.textContent === "Lagoonregistered")).toBe(true);
  });

  it("assigns role fonts by script in Typography Studio", () => {
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());
    renderModule("typography", propsFor(store));
    const arabic = screen.getByLabelText("heading arabic font") as HTMLSelectElement;
    expect([...arabic.options].map((o) => o.value)).not.toContain("inter");
    fireEvent.change(arabic, { target: { value: "tajawal" } });
    expect(store.state.draft.typography).toEqual({ roles: { heading: { arabic: "tajawal" } } });
    const compiled = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, store.state.draft, store.ctx);
    expect(JSON.stringify(compiled.tokens.get("semantic.font.family.heading")?.value)).toContain("Tajawal");
  });

  it("renders the shared modules for a native profile", () => {
    const store = new StudioStateStore(createDesignSystemContext("solid", { has: hasIconAlias }), new MemoryStorage());
    for (const mod of STUDIO_MODULES.filter((m) => !m.studioOnly)) {
      const { unmount } = renderModule(mod.id, propsFor(store, { componentId: "button", availableComponents: store.ctx.components.list().filter((c) => c.id !== "card") }));
      unmount();
    }
    expect(screen.queryByText("Administration")).toBeNull();
  });
});
