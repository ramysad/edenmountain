// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import { createDefaultStudioContext, MemoryStorage } from "@uxms/configuration-compiler";
import { DocumentationPanel, storySourceDocumentation } from "../src/documentation-panel.js";
import { StudioStateStore } from "../src/store.js";

afterEach(cleanup);

const story = {
  id: "studio-2-primitives-button--playground",
  title: "Studio/2 Primitives/Button",
  name: "Playground",
  parameters: { docs: { description: { component: "Use a single primary action for the main task." } }, uxms: { component: "button" } },
  argTypes: {
    label: { name: "Label", description: "Visible action text.", control: "text", table: { category: "Content", defaultValue: { summary: "Continue" } } },
    appearance: { name: "Appearance", options: ["solid", "outline"], control: { type: "select" }, table: { category: "Appearance" } },
  },
};

function renderPanel(store: StudioStateStore, editing = true) {
  const view = render(<ThemeProvider theme={convert(themes.light)}><DocumentationPanel store={store} story={story} /></ThemeProvider>);
  if (editing) fireEvent.click(screen.getByRole("button", { name: "Edit documentation" }));
  return view;
}

it("shows readable documentation directly in the sidebar by default", () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  renderPanel(store, false);
  expect(screen.queryByRole("textbox")).toBeNull();
  for (const name of ["Summary", "Usage", "Accessibility", "Implementation notes"]) expect(screen.getByRole("heading", { name })).toBeTruthy();
  expect(screen.getByText("Use a single primary action for the main task.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Edit documentation" }));
  expect(screen.getByRole("textbox", { name: "Summary" })).toBeTruthy();
});

it("keeps drafts when switching between reading and editing in the sidebar", () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  renderPanel(store);
  fireEvent.change(screen.getByRole("textbox", { name: "Usage" }), { target: { value: "Draft sidebar guidance" } });
  fireEvent.click(screen.getByRole("button", { name: "Read documentation" }));
  expect(screen.getByText("Draft sidebar guidance")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Edit documentation" }));
  expect((screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value).toBe("Draft sidebar guidance");
});

it("only renders the supplied architecture when expanded and distinguishes requirements from implementation", async () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  renderPanel(store, false);
  expect(screen.queryByText("Supplied requirements", { selector: "summary" })).toBeNull();
  expect(screen.queryByText("SYSTEM INSTRUCTION: COLOR ARCHITECTURE & TOKEN COMPILER RULES")).toBeNull();
  fireEvent.click(screen.getByText("Architecture mandate", { selector: "summary" }));
  await waitFor(() => expect(screen.getByText("Supplied requirements", { selector: "summary" })).toBeTruthy());
  expect(screen.getByText("Supplied specification. Implemented safeguards and remaining limits are listed below.")).toBeTruthy();
  expect(screen.queryByText("SYSTEM INSTRUCTION: COLOR ARCHITECTURE & TOKEN COMPILER RULES")).toBeNull();
  fireEvent.click(screen.getByText("Supplied requirements", { selector: "summary" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "SYSTEM INSTRUCTION: COLOR ARCHITECTURE & TOKEN COMPILER RULES" })).toBeTruthy());
  expect(screen.getByRole("heading", { name: "SYSTEM INSTRUCTION: TYPOGRAPHY ARCHITECTURE & TOKEN COMPILER RULES" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "6. Motion (and Focus/Context)" })).toBeTruthy();
  expect(screen.getByText(/Equal OKLCH lightness does not guarantee identical WCAG contrast/)).toBeTruthy();
  fireEvent.click(screen.getByText("Architecture mandate", { selector: "summary" }));
  await waitFor(() => expect(screen.queryByText("Supplied requirements", { selector: "summary" })).toBeNull());
  fireEvent.click(screen.getByText("Architecture mandate", { selector: "summary" }));
  await waitFor(() => expect(screen.getByText("Supplied requirements", { selector: "summary" })).toBeTruthy());
  expect(screen.queryByText("SYSTEM INSTRUCTION: COLOR ARCHITECTURE & TOKEN COMPILER RULES")).toBeNull();
});

it("does not render inactive documentation and preserves unsaved text across control changes", () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  const view = renderPanel(store);
  fireEvent.change(screen.getByRole("textbox", { name: "Usage" }), { target: { value: "Keep my inactive draft" } });
  const panel = (active: boolean) => <ThemeProvider theme={convert(themes.light)}><DocumentationPanel store={store} story={story} active={active} /></ThemeProvider>;
  view.rerender(panel(false));
  expect(screen.queryByTestId("designer-documentation-panel")).toBeNull();
  act(() => store.setStoryArgs(story.id, { appearance: "outline" }));
  expect(screen.queryByTestId("documentation-readable")).toBeNull();
  view.rerender(panel(true));
  expect((screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value).toBe("Keep my inactive draft");
});

it("shows source documentation and an automatic API reference", () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  renderPanel(store);
  expect(screen.getByRole("heading", { name: "Documentation" })).toBeTruthy();
  expect((screen.getByRole("textbox", { name: "Summary" }) as HTMLTextAreaElement).value)
    .toBe("Use a single primary action for the main task.");
  expect(screen.getByText(/Studio\/2 Primitives\/Button/, { selector: "p" }).textContent).toContain("button");
  expect(screen.getByText("Story API (2)")).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Usage" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
});

it("saves editable documentation with the story revision and restores source text on field reset", () => {
  const storage = new MemoryStorage();
  const store = new StudioStateStore(createDefaultStudioContext(), storage);
  renderPanel(store);
  const sourceUsage = (screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value;
  fireEvent.change(screen.getByRole("textbox", { name: "Usage" }), { target: { value: "Use once per form." } });
  expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(store.state.saved?.storyDocumentation?.[story.id]).toEqual({ usage: "Use once per form." });
  expect(new StudioStateStore(createDefaultStudioContext(), storage).state.draft.storyDocumentation?.[story.id])
    .toEqual({ usage: "Use once per form." });

  fireEvent.click(screen.getByRole("button", { name: "Restore source usage" }));
  expect((screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value).toBe(sourceUsage);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(store.state.saved?.storyDocumentation?.[story.id]).toBeUndefined();
});

it("documents every registered component with source descriptions, states, rules and bindings", () => {
  const context = createDefaultStudioContext();
  for (const component of context.components.list()) {
    const documentation = storySourceDocumentation({ id: `${component.id}--playground`, title: `Studio/${component.level}/${component.name}` }, component);
    expect(documentation.summary).toBe(component.description);
    for (const value of Object.values(documentation)) expect(value?.trim().length).toBeGreaterThan(0);
    for (const state of component.states) expect(documentation.usage).toContain(state);
    for (const rule of component.rules) expect(documentation.accessibility).toContain(rule.message);
    expect(documentation.notes).toContain(component.reactExport);
  }
});

it.each([
  "Studio/1 Foundations", "Studio/5 Patterns/Onboarding", "Studio/6 Templates/Dashboard", "Studio/Quality/Coverage",
  "Design Systems/Solid/Foundations/Colors", "Design Systems/Solid/Components/Input",
])("populates all documentation fields for %s without a registry definition", title => {
  const documentation = storySourceDocumentation({ id: `${title}--playground`, title, name: "Typography" });
  for (const value of Object.values(documentation)) expect(value?.trim().length).toBeGreaterThan(0);
  expect(documentation.notes).toContain(title);
});

it("preserves authored sections and documents actual property choices, defaults and tokens", () => {
  const documentation = storySourceDocumentation({ ...story, args: { label: "Continue" }, parameters: {
    docs: { description: { component: "Authored summary" }, documentation: { accessibility: "Authored requirements", notes: "Authored provenance" } },
  }, argTypes: { ...story.argTypes, spacing: { name: "Spacing", studioToken: "space.4", studioDefaultValue: 16, control: "number" } } });
  expect(documentation.summary).toBe("Authored summary");
  expect(documentation.accessibility).toBe("Authored requirements");
  expect(documentation.notes).toBe("Authored provenance");
  expect(documentation.usage).toContain("Visible action text.");
  expect(documentation.usage).toContain("Choices: solid, outline");
  expect(documentation.usage).toContain("Token: space.4");
  expect(documentation.usage).toContain("Default: 16");
});

it("fills empty authored sections while preserving non-empty text verbatim", () => {
  const documentation = storySourceDocumentation({ id: "source-inventory", title: "Solid/Foundations", name: "Source Inventory", parameters: {
    docs: { description: { story: "" }, documentation: { summary: "  Authored summary  ", accessibility: "  " } },
  } });
  expect(documentation.summary).toBe("  Authored summary  ");
  expect(documentation.usage?.trim().length).toBeGreaterThan(0);
  expect(documentation.accessibility?.trim().length).toBeGreaterThan(0);
  expect(documentation.usage).toContain("inspect this reference");
});

it("names individual foundations and retains legacy text when an explicit section is empty", () => {
  const documentation = storySourceDocumentation({ id: "color", title: "Studio/1 Foundations", name: "Color" });
  expect(documentation.summary).toMatch(/^Color\./);
  expect(storySourceDocumentation({ id: "legacy", parameters: { docs: { description: { component: "Original text" }, documentation: { summary: "" } } } }).summary).toBe("Original text");
});

it("keeps unsaved text and source-reset edits when Storybook refreshes metadata", () => {
  const store = new StudioStateStore(createDefaultStudioContext(), new MemoryStorage());
  const view = renderPanel(store);
  fireEvent.change(screen.getByRole("textbox", { name: "Usage" }), { target: { value: "Keep my draft" } });
  view.rerender(<ThemeProvider theme={convert(themes.light)}><DocumentationPanel store={store} story={{ ...story, argTypes: { ...story.argTypes } }} /></ThemeProvider>);
  expect((screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value).toBe("Keep my draft");
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  fireEvent.click(screen.getByRole("button", { name: "Restore source usage" }));
  view.rerender(<ThemeProvider theme={convert(themes.light)}><DocumentationPanel store={store} story={{ ...story, argTypes: { ...story.argTypes } }} /></ThemeProvider>);
  expect((screen.getByRole("textbox", { name: "Usage" }) as HTMLTextAreaElement).value).not.toBe("Keep my draft");
  expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
});