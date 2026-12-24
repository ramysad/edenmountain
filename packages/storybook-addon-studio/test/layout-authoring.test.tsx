// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryStorage, compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore, readStudioGlobals } from "@uxms/storybook-addon-studio";
import { PanelContext } from "../src/controls.js";
import { STUDIO_MODULES, type ModuleProps } from "../src/modules.js";

afterEach(cleanup);

function LayoutStudio({ store }: { store: StudioStateStore }) {
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => store.subscribe(() => force()), [store]);
  const ctx = store.ctx;
  const g = readStudioGlobals({});
  const props: ModuleProps = {
    store,
    state: store.state,
    ctx,
    g,
    resolved: compileTheme({ themeId: g.theme, mode: g.mode, density: g.density }, store.state.draft, ctx),
    actor: { id: "dee", role: "designer" },
    setActor: () => {},
    componentId: "card",
    setComponentId: () => {},
    availableComponents: ctx.components.list(),
    supportsProperty: () => true,
    visibleTokenSlots: ctx.slots,
    args: {},
    params: {},
  };
  const Module = STUDIO_MODULES.find((m) => m.id === "layout")!.render;
  return <PanelContext.Provider value={ctx}><Module {...props} /></PanelContext.Provider>;
}

describe("layout authoring", () => {
  it("authors a cluster layout, reorders children and edits node properties", () => {
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());
    render(<LayoutStudio store={store} />);
    fireEvent.change(screen.getByLabelText("Root"), { target: { value: "layout:cluster" } });
    expect(store.state.draft.composition).toMatchObject({ kind: "layout", layout: "cluster", gap: "spacing.sm", children: [] });

    const add = screen.getByLabelText("Add to layout");
    fireEvent.change(add, { target: { value: "button" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Button to layout" }));
    fireEvent.change(add, { target: { value: "input" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Input to layout" }));
    expect(store.state.draft.composition?.kind === "layout" && store.state.draft.composition.children.map((c) => c.kind === "component" && c.component)).toEqual(["button", "input"]);

    const added = store.state.draft.composition;
    expect(added?.kind === "layout" && added.children[1]).toMatchObject({ component: "input", slots: { label: [{ kind: "text", text: "Email address" }] } });
    fireEvent.click(screen.getByRole("button", { name: "Move Input up" }));
    const layout = store.state.draft.composition;
    expect(layout?.kind === "layout" && layout.children.map((c) => c.kind === "component" && c.component)).toEqual(["input", "button"]);

    fireEvent.change(screen.getByLabelText("Gap"), { target: { value: "spacing.lg" } });
    fireEvent.change(screen.getByLabelText("Arrangement"), { target: { value: "grid" } });
    expect(store.state.draft.composition).toMatchObject({ layout: "grid", gap: "spacing.lg" });

    const buttonNode = screen.getAllByRole("article").find((a) => within(a).queryByText("Button"))!;
    fireEvent.click(within(buttonNode).getByText("Properties"));
    fireEvent.click(within(buttonNode).getByLabelText("Ghost"));
    const updated = store.state.draft.composition;
    expect(updated?.kind === "layout" && updated.children[1]).toMatchObject({ component: "button", props: { appearance: "ghost" } });

    const preview = screen.getByTestId("uxms-composition-preview");
    expect(preview.querySelector(".composition-layout--grid")?.getAttribute("style")).toContain("var(--uxms-semantic-space-inset-lg)");
    expect(preview.querySelector('.uxms-button[data-appearance="ghost"]')).not.toBeNull();
    expect(store.state.issues).toEqual([]);
    expect(store.save()).toBe(true);
  });

  it("limits a layout inside a card slot to what the slot accepts and reports overflow", () => {
    const store = new StudioStateStore(createDefaultStudioContext({ has: hasIconAlias }), new MemoryStorage());
    render(<LayoutStudio store={store} />);
    fireEvent.change(screen.getByLabelText("Add to Card actions"), { target: { value: "layout:cluster" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Cluster (wrapping row) to Card actions" }));
    const layoutAdd = screen.getByLabelText("Add to layout") as HTMLSelectElement;
    expect([...layoutAdd.options].map((o) => o.value)).toEqual(["button", "layout:stack", "layout:cluster", "layout:grid"]);
    const addToLayout = screen.getByRole("button", { name: "Add Button to layout" });
    fireEvent.click(addToLayout);
    fireEvent.click(addToLayout);
    fireEvent.click(addToLayout);
    expect(store.state.issues.map((i) => i.code)).toContain("composition:slot-max");
    expect(screen.getByText(/accepts at most 2/)).toBeTruthy();
  });
});
