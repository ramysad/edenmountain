// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { composeStories } from "@storybook/react";
import { primitiveArgTypes, studio } from "../stories/support.js";
import * as actionPanelStories from "../stories/4-complex/ActionPanel.stories.js";
import * as toolbarStories from "../stories/4-complex/Toolbar.stories.js";
import * as mainNavigationStories from "../stories/4-complex/MainNavigation.stories.js";

afterEach(cleanup);

it("adds and removes a preview-only backdrop without giving the transparent navigation a background", () => {
  const { Playground } = composeStories(mainNavigationStories);
  const { container, rerender } = render(<Playground transparent />);
  const header = screen.getByRole("banner");
  expect(container.querySelector("[data-navigation-preview-backdrop]")?.contains(header)).toBe(true);
  expect(header.style.background).toBe("");
  rerender(<Playground transparent={false} />);
  expect(container.querySelector("[data-navigation-preview-backdrop]")).toBeNull();
});

type ComplexStoryModule = {
  default: {
    title: string;
    id: string;
    includeStories: string[];
    parameters: { uxms: { component: string } };
  };
  Playground: unknown;
};

const stories = import.meta.glob<ComplexStoryModule>([
  "../stories/4-complex/*.stories.tsx",
  "../stories/Calendar.stories.tsx",
  "../stories/DataTable.stories.tsx",
  "../stories/Dialog.stories.tsx",
], { eager: true });

const expected = {
  "action-panel": ["Actions", "Action panel", "studio-4-complex-components-action-panel"],
  toolbar: ["Actions", "Toolbar", "studio-4-complex-components-toolbar"],
  "create-edit-form": ["Forms and workflows", "Create and edit form", "studio-4-complex-components-create-and-edit-form"],
  "settings-section": ["Forms and workflows", "Settings section", "studio-4-complex-components-settings-section"],
  wizard: ["Forms and workflows", "Wizard", "studio-4-complex-components-wizard"],
  calendar: ["Date and time", "Calendar", "studio-4-complex-components-calendar"],
  "date-picker": ["Date and time", "Date picker", "studio-4-complex-components-date-picker"],
  "date-range-picker": ["Date and time", "Date range picker", "studio-4-complex-components-date-range-picker"],
  "activity-feed": ["Data and content", "Activity feed", "studio-4-complex-components-activity-feed"],
  table: ["Data and content", "Data table", "studio-4-complex-components-data-table"],
  "filter-bar": ["Data and content", "Filter bar", "studio-4-complex-components-filter-bar"],
  "simple-table": ["Data and content", "Table", "studio-2-primitives-table"],
  "table-with-filters": ["Data and content", "Table with filters", "studio-4-complex-components-table-with-filters"],
  timeline: ["Data and content", "Timeline", "studio-4-complex-components-timeline"],
  "command-palette": ["Overlays and behaviour", "Command palette", "studio-4-complex-components-command-palette"],
  "confirm-dialog": ["Overlays and behaviour", "Confirm dialog", "studio-4-complex-components-confirm-dialog"],
  dialog: ["Overlays and behaviour", "Dialog", "studio-4-complex-components-dialog"],
  drawer: ["Overlays and behaviour", "Drawer", "studio-4-complex-components-drawer"],
  "page-header": ["Lists and navigation", "Page header", "studio-4-complex-components-page-header"],
  "side-navigation": ["Lists and navigation", "Side navigation", "studio-4-complex-components-side-navigation"],
  "top-bar": ["Lists and navigation", "Top bar", "studio-4-complex-components-top-bar"],
  "main-navigation": ["Lists and navigation", "Main navigation", "studio-4-complex-components-main-navigation"],
  footer: ["Lists and navigation", "Footer", "studio-4-complex-components-footer"],
} as const;

it("groups every registry Complex component once without changing story identities or fixtures", () => {
  const modules = Object.values(stories);
  const covered = modules.map(module => module.default.parameters.uxms.component).sort();
  expect(covered).toEqual(studio.components.list().filter(component => component.level === "complex").map(component => component.id).sort());
  expect(covered).toEqual(Object.keys(expected).sort());

  for (const module of modules) {
    const meta = module.default;
    const [category, name, id] = expected[meta.parameters.uxms.component as keyof typeof expected];
    expect(meta.title).toBe(`Studio/4 Complex components/${category}/${name}`);
    expect(meta.id).toBe(id);
    expect(meta.includeStories).toEqual(["Playground"]);
    expect(module.Playground).toBeDefined();
  }
});

it("curates Action panel without confusing content or Close with modal dismissal", () => {
  const controls = primitiveArgTypes("action-panel");
  expect(Object.keys(controls)).toEqual(["title", "description", "headingLevel", "shape", "elevation", "dismissible", "sticky"]);
  expect(controls.title?.table?.category).toBe("Content");
  expect(controls.description?.table?.category).toBe("Content");
  expect(controls.headingLevel?.options).toEqual(["h1", "h2", "h3", "h4"]);
  expect(controls.headingLevel?.studioDefaultValue).toBe("h2");
  expect(controls.dismissible).toMatchObject({
    name: "Close button",
    control: { type: "boolean" },
    studioDefaultValue: true,
    studioAuthoredPresentation: true,
  });
  expect(controls.dismissible?.description).not.toMatch(/Escape|backdrop/);
  expect(controls.sticky).toMatchObject({ studioDefaultValue: false, table: { category: "Layout" } });
  expect(controls.shape?.options).toContain("shape.cut-corner");
  expect(controls.shape?.options).toContain("shape.notched");
  expect(controls.shape?.options).not.toContain("shape.circle");
  expect(controls.shape?.control?.labels?.["shape.md"]).toBe("Md");
  expect(controls.shape?.studioInheritOption).toBe(true);
});

it("curates Toolbar without unsafe clipping or an overflow-off control", () => {
  const controls = primitiveArgTypes("toolbar");
  expect(Object.keys(controls)).toEqual(["axis", "size", "shape", "label"]);
  expect(controls.axis).toMatchObject({
    name: "Direction",
    studioDefaultValue: "horizontal",
    studioOptionIcons: { vertical: "direction-vertical", horizontal: "direction-horizontal" },
    table: { category: "Layout" },
  });
  expect(controls.size?.studioDefaultValue).toBe("sm");
  expect(controls.shape?.options).toContain("shape.sm");
  for (const unsupported of ["shape.circle", "shape.cut-corner", "shape.notched", "shape.polygon"]) {
    expect(controls.shape?.options).not.toContain(unsupported);
  }
  expect(controls.shape?.studioInheritOption).toBe(true);
  expect(controls.label).toMatchObject({ name: "Accessible name", studioAuthoredPresentation: true, table: { category: "Toolbar" } });
});

it("adds shared Docs to Complex Actions while retaining their single Playground and examples", () => {
  for (const module of [actionPanelStories, toolbarStories]) {
    expect(module.default.tags).toContain("autodocs");
    expect(module.default.parameters.docs.previewLayout).toBe("rows");
    expect(module.default.parameters.docs.page).toBeTypeOf("function");
    expect(Object.keys(module).sort()).toEqual(["Playground", "default"]);
  }
  expect(actionPanelStories.default.parameters.docs.relatedNote).toMatch(/native.*wrapping label/);
  expect(actionPanelStories.Playground.parameters?.studioExamples).toEqual({ "inspector-beside-a-list": [] });
  expect(toolbarStories.Playground.parameters?.studioExamples).toEqual({ "editor-toolbar": [], vertical: ["size", "shape"] });
});

it("keeps Action panel heading, Close visibility, sticky controls and inspector focus return connected", async () => {
  const { Playground } = composeStories(actionPanelStories);
  const { rerender } = render(<Playground headingLevel="h3" dismissible={false} sticky />);
  expect(screen.getByRole("region", { name: "Invoice INV-2041" }).getAttribute("data-sticky")).toBe("true");
  expect(screen.getByRole("heading", { name: "Invoice INV-2041", level: 3 })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  rerender(<Playground scenario="inspector-beside-a-list" />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("region", { name: "Invoice INV-2041" })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: /INV-2041 · Northwind Traders/ }));
});

it("keeps Toolbar designer choices and the vertical example connected to the component", () => {
  const { Playground } = composeStories(toolbarStories);
  const { rerender } = render(<Playground axis="vertical" size="lg" label="Drawing tools" />);
  const toolbar = screen.getByRole("toolbar", { name: "Drawing tools" });
  expect(toolbar.getAttribute("aria-orientation")).toBe("vertical");
  expect(toolbar.querySelector(".uxms-button")?.getAttribute("data-size")).toBe("lg");
  rerender(<Playground scenario="vertical" size="md" />);
  expect(screen.getByRole("toolbar", { name: "Canvas tools" }).getAttribute("aria-orientation")).toBe("vertical");
  expect(screen.getByRole("button", { name: "Select" }).getAttribute("aria-pressed")).toBe("true");
});
