// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { composeStories } from "@storybook/react";
import { accordionControlArgTypes, argTypesFromSchema, segmentsFit } from "@uxms/storybook-addon-studio";
import { primitiveArgTypes, schemaArgTypes, studio } from "../stories/support.js";
import { fieldStateHiddenArgTypes } from "../stories/field-states.js";
import * as switchStories from "../stories/2-primitives/Switch.stories.js";
import * as checkboxStories from "../stories/Checkbox.stories.js";
import * as popoverStories from "../stories/2-primitives/Popover.stories.js";
import * as cardStories from "../stories/Card.stories.js";
import * as inputStories from "../stories/Input.stories.js";
import * as menuStories from "../stories/3-composites/Menu.stories.js";

afterEach(cleanup);

it("previews Input status messages without requiring authored text and preserves custom messages", () => {
  const { Playground } = composeStories(inputStories);
  const { rerender } = render(<Playground status="error" />);
  expect(screen.getByRole("alert").textContent).toContain("name@example.com");
  rerender(<Playground status="error" messagePlacement="tooltip" />);
  expect(screen.getByRole("tooltip").getAttribute("data-status")).toBe("error");
  rerender(<Playground status="error" messagePlacement="below" message="" />);
  rerender(<Playground status="error" messagePlacement="tooltip" message="" />);
  expect(screen.getByRole("tooltip").textContent).toContain("name@example.com");
  rerender(<Playground status="success" />);
  expect(screen.getByRole("status").textContent).toContain("Address format looks right.");
  rerender(<Playground status="error" message="Use your work email." />);
  expect(screen.getByRole("alert").textContent).toContain("Use your work email.");
  rerender(<Playground status="default" />);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("opens the Menu Playground inline, from a menu button or by right-click", () => {
  const { Playground } = composeStories(menuStories);
  const { rerender } = render(<Playground />);
  expect(screen.getByRole("menu", { name: "Document actions" })).toBeTruthy();
  rerender(<Playground trigger="button" />);
  expect(screen.getByRole("button", { name: "Document actions" }).getAttribute("aria-haspopup")).toBe("menu");
  rerender(<Playground trigger="context" />);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(screen.getByRole("group", { name: "Document actions" })).toBeTruthy();
});

type PrimitiveStoryModule = {
  default: {
    title: string;
    id: string;
    tags: string[];
    parameters: { uxms: { component: string } };
    includeStories: string[];
    argTypes: ReturnType<typeof primitiveArgTypes>;
  };
  Playground: { argTypes: ReturnType<typeof primitiveArgTypes> };
};

// Every catalog entry that was a primitive before the 2026-11-22 reorganisation, wherever it now lives.
const stories = import.meta.glob<PrimitiveStoryModule>([
  "../stories/2-primitives/*.stories.tsx",
  "../stories/3-composites/{Accordion,Breadcrumb,CodeBlock,DescriptionList,FileUpload,Menu,Pagination,ProgressStepper,RadioGroup,SortControl,Toast}.stories.tsx",
  "../stories/4-complex/Table.stories.tsx",
  "../stories/archive/*.stories.tsx",
  "../stories/Input.stories.tsx",
  "../stories/Checkbox.stories.tsx",
  "../stories/Select.stories.tsx",
  "../stories/Tabs.stories.tsx",
  "../stories/Card.stories.tsx",
], { eager: true });

const REORGANISED = ["accordion", "breadcrumb", "card", "code-block", "description-list", "file-upload", "menu", "pagination",
  "progress-stepper", "radio-group", "simple-table", "sort-control", "tabs", "toast"];

it("covers every registry primitive except separately owned Button", () => {
  const expected = studio.components.list()
    .filter(component => (component.level === "primitive" || REORGANISED.includes(component.id)) && component.id !== "button")
    .map(component => component.id).sort();
  const covered = Object.values(stories).map(story => story.default.parameters.uxms.component).sort();
  expect(covered).toHaveLength(52);
  expect(covered).toEqual(expected);
});

const curatedStories = Object.entries(stories).filter(([path]) => !path.endsWith("/Accordion.stories.tsx"));

it.each(curatedStories)("%s enables Docs and one curated Playground with supported ordered properties", (_path, story) => {
  const meta = story.default;
  const component = studio.components.require(meta.parameters.uxms.component);
  const curated = primitiveArgTypes(component.id);
  // The sidebar folder follows the registry level; archived entries keep their level until they are retired.
  const folder = { primitive: /^Studio\/2 Primitives\/[^/]+\/[^/]+$/, composite: /^Studio\/3 Composites\/[^/]+\/[^/]+$/, complex: /^Studio\/4 Complex components\/[^/]+\/[^/]+$/ }[component.level as "primitive"];
  expect(meta.title).toMatch(meta.title.startsWith("Studio/Archive/") ? /^Studio\/Archive\/[^/]+\/[^/]+$/ : folder);
  expect(meta.id).toMatch(/^studio-2-primitives-/);
  expect(meta.tags).toEqual(["autodocs"]);
  expect(meta.includeStories).toEqual(["Playground"]);
  expect(Object.keys(story).sort()).toEqual(["Playground", "default"]);
  const { recipe, href, title, ...schemaArgTypes } = meta.argTypes;
  // Foundation-bound fields (`fnd_*`, e.g. shared UI density) are store-owned and checked separately.
  // Story-owned content fields (CodeBlock source, hidden DescriptionList fixtures) are checked separately.
  const storyOwned = new Set(["code", "items", "trigger"]);
  const componentArgTypes = Object.fromEntries(Object.entries(meta.argTypes).filter(([key]) => !key.startsWith("fnd_") && !storyOwned.has(key)));
  // Form fields replace the Disabled and Read only switches with their States radios.
  const field = ["input", "select", "textarea", "number-input"].includes(component.id);
  expect(component.id === "card" ? schemaArgTypes : componentArgTypes).toEqual(field ? { ...curated, ...fieldStateHiddenArgTypes() } : curated);
  // A plain Playground inherits meta argTypes; a preset Playground repeats them.
  expect(story.Playground.argTypes ?? meta.argTypes).toMatchObject(meta.argTypes);
  if (component.id === "card") {
    expect(recipe).toEqual(cardStories.default.argTypes.recipe);
    expect(href).toEqual({ control: "text", if: { arg: "interactive", truthy: true }, table: { category: "Behaviour" } });
    expect(title).toEqual({ control: false });
  }
  const { studioState, ...allControls } = curated;
  const schemaControls = Object.fromEntries(Object.entries(allControls).filter(([key]) => !(field && (key === "statePreview" || key === "focusGlow" || /(Shade|Border)$/.test(key)))));
  expect(Object.keys(schemaControls).sort()).toEqual(component.properties.map(property => property.property)
    .filter(property => !["iconPack", "iconWeight"].includes(property)).sort());
  if (studioState) {
    expect(studioState.name).toBe("Preview state");
    expect(studioState.table.category).toBe("States");
    expect(studioState.studioDefaultValue).toBe("none");
    expect(studioState.studioProperty).toBeUndefined();
    expect(studioState.studioStateArgs?.none).toEqual({});
    expect(studioState.options).toEqual(Object.keys(studioState.studioStateArgs ?? {}));
    expect(studioState.control).toMatchObject({
      type: studioState.options!.length <= 4 ? "inline-radio" : "select", labels: { none: "No state" },
    });
  }
  for (const [order, [property, control]] of Object.entries(schemaControls).entries()) {
    expect(control.studioOrder).toBe(order);
    expect(control.name).toBeTruthy();
    expect(control.studioProperty).toBe(property);
    const authored = (component.id === "avatar" && property === "shape") || (component.id === "badge" && ["tone", "badgeBorder", "size", "shape"].includes(property))
      || (component.id === "media" && ["tone", "shape", "mediaFit", "mediaFill", "gradientOverlay", "gradientIntent", "gradientDirection", "overlayOpacity"].includes(property)) || (component.id === "card" && ["tone", "gradientFill", "mediaFit", "mediaFill", "gradientOverlay", "gradientIntent", "gradientDirection", "overlayOpacity"].includes(property))
      || (["breadcrumb", "checkbox", "disclosure"].includes(component.id) && property === "tone")
      || (["code-block", "context-menu", "disclosure"].includes(component.id) && property === "shape")
      || (component.id === "container" && property === "containerWidth")
      || (component.id === "description-list" && property === "dlColumns")
      || (component.id === "input" && property === "iconStart")
      || property === "fullWidth";
    expect(control.studioAuthoredPresentation).toBe(authored ? true : undefined);
    expect(control.studioPreviewState).toBeUndefined();
    expect(control.studioShadeToken).toBeUndefined();
    const definition = studio.properties.require(property);
    if (definition.group === "state" && property !== "value") {
      expect(control.table.category).toBe("States");
    }
  }
});

it("gives Accordion Docs, one Playground and its separately owned foundation-bound controls", () => {
  const story = Object.entries(stories).find(([path]) => path.endsWith("/Accordion.stories.tsx"))![1];
  const curated = accordionControlArgTypes(studio);
  expect(story.default.tags).toEqual(["autodocs"]);
  expect(story.default.includeStories).toEqual(["Playground"]);
  expect(story.default.argTypes).toMatchObject(curated);
  for (const name of ["Accordion", "Badge"]) {
    const density = Object.entries(stories).find(([path]) => path.endsWith(`/${name}.stories.tsx`))![1].default.argTypes.fnd_grid_density_shift;
    expect(density, name).toMatchObject({
      studioToken: "grid.density-shift", options: [-1, 0, 1], table: { category: "UI density" },
      studioHideLabel: true, studioCategoryReset: true, studioSegments: true, studioFloatingDropdown: false, control: { type: "inline-radio" },
    });
  }
  expect(story.default.args).not.toHaveProperty("fnd_grid_density_shift");
  expect(story.default.args.initiallyOpen).toBe(false);
  for (const key of Object.keys(schemaArgTypes("accordion")).filter(key => !(key in curated))) {
    expect(story.default.argTypes[key]).toMatchObject({ control: false, table: { disable: true } });
  }
});

it("keeps natural switch and checkbox interaction without a forced state preview", async () => {
  const user = userEvent.setup();
  const { Playground: SwitchPlayground } = composeStories(switchStories);
  const { Playground: CheckboxPlayground } = composeStories(checkboxStories);
  render(<><SwitchPlayground /><CheckboxPlayground /></>);
  const toggle = screen.getByRole("switch");
  const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  await user.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  await user.keyboard(" ");
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(checkbox.checked).toBe(false);
  await user.click(checkbox);
  expect(checkbox.checked).toBe(true);
  await user.keyboard(" ");
  expect(checkbox.checked).toBe(false);
});

it("keeps natural popover opening, Escape dismissal and focus return", async () => {
  const user = userEvent.setup();
  const { Playground } = composeStories(popoverStories);
  render(<Playground />);
  const trigger = screen.getByRole("button");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  await user.click(trigger);
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it("curates schema properties alongside a generic state preview without shade controls", () => {
  const controls = primitiveArgTypes("icon-button");
  expect(controls.iconStart.name).toBe("Leading icon");
  expect(controls.disabled.table.category).toBe("States");
  expect(controls.loading.table.category).toBe("States");
  expect(controls.size.table.category).toBe("Icon button");
  expect(controls.iconPack).toBeUndefined();
  expect(controls.iconWeight).toBeUndefined();
  expect(controls.statePreview).toBeUndefined();
  expect(controls.hoverShade).toBeUndefined();
  expect(controls.selected.name).toBe("Pressed");
  expect(controls.selected.if).toEqual({ arg: "toggle", truthy: true });
});

it("builds real state patches without resetting independent checked props", () => {
  expect(primitiveArgTypes("icon-button").studioState.studioStateArgs).toEqual({
    none: {},
    selected: { disabled: false, loading: false, selected: true, toggle: true },
    disabled: { disabled: true, loading: false },
    loading: { disabled: false, loading: true },
  });
  expect(primitiveArgTypes("input").studioState).toBeUndefined();
  expect(primitiveArgTypes("popover").studioState.studioStateArgs).toEqual({ none: {}, open: { open: true } });
});

it("keeps reviewed components' state switches as their only state controls", () => {
  for (const id of ["card", "checkbox", "context-menu", "disclosure"]) expect(primitiveArgTypes(id).studioState).toBeUndefined();
  expect(primitiveArgTypes("disclosure").initiallyOpen).toMatchObject({ name: "Open", table: { category: "States" } });
});

it("presents reviewed tones as Intent, radii as short Corner Radius labels and real container widths", () => {
  for (const id of ["breadcrumb", "checkbox", "disclosure"]) {
    const tone = primitiveArgTypes(id).tone;
    expect(tone).toMatchObject({ name: "Intent", options: ["tone.accent", "tone.neutral", "tone.success", "tone.warning", "tone.danger"], studioDefaultValue: "tone.accent" });
    expect(tone.control.labels["tone.accent"]).toBe("Brand");
  }
  for (const id of ["code-block", "context-menu", "disclosure"]) {
    const shape = primitiveArgTypes(id).shape;
    expect(shape).toMatchObject({ name: "Corner Radius", studioInheritOption: true });
    expect(shape.options).not.toContain("shape.circle");
    expect(shape.control.labels["shape.md"]).toBe("Md");
  }
  expect(primitiveArgTypes("container").containerWidth.control.labels).toMatchObject({ lg: "1024px", full: "Full" });
  expect(primitiveArgTypes("description-list").dlColumns).toMatchObject({ options: [1, 2, 3], control: { type: "inline-radio" }, studioSegments: true });
});

it("offers Link and Breadcrumb the same three underline choices, defaulting to Always", () => {
  for (const id of ["link", "breadcrumb"]) {
    const underline = primitiveArgTypes(id).underline;
    expect(underline).toMatchObject({ options: ["always", "none", "hover"], studioDefaultValue: "always", control: { type: "inline-radio" } });
    expect(segmentsFit(Object.values(underline.control.labels) as string[])).toBe(true);
    expect(underline.control.labels).toEqual({ always: "Always", none: "Never", hover: "Hover" });
    expect(underline.studioOptionTitles).toEqual({ hover: "On hover" });
  }
});

it.each([
  ["validation-message", "status"],
  ["progress-bar", "status"],
  ["toast", "toastStatus"],
  ["sort-control", "sortDirection"],
])("%s includes every actual %s option without inventing values", (componentId, property) => {
  const controls = primitiveArgTypes(componentId);
  const presets = controls.studioState.studioStateArgs!;
  expect(Object.keys(presets).filter(key => key.startsWith(`${property}:`)))
    .toEqual(controls[property].options!.map(option => `${property}:${option}`));
  for (const option of controls[property].options!) {
    expect(presets[`${property}:${option}`]).toMatchObject({ [property]: option });
    expect(controls.studioState.control.labels?.[`${property}:${option}`])
      .toBe(controls[property].control.labels?.[String(option)] ?? String(option));
  }
});

it.each(Object.entries(stories))("%s limits presets to actual curated state properties and options", (_path, story) => {
  const controls = primitiveArgTypes(story.default.parameters.uxms.component);
  for (const [preset, patch] of Object.entries(controls.studioState?.studioStateArgs ?? {})) {
    if (preset === "none") {
      expect(patch).toEqual({});
      continue;
    }
    expect(Object.keys(patch).length).toBeGreaterThan(0);
    for (const [property, value] of Object.entries(patch)) {
      expect(controls[property]).toBeDefined();
      const definition = studio.properties.require(property);
      if (definition.kind === "boolean") expect(typeof value).toBe("boolean");
      else expect(controls[property].options).toContain(value);
    }
    expect(patch).not.toHaveProperty("presence");
    expect(patch).not.toHaveProperty("currentStep");
    expect(patch).not.toHaveProperty("hover");
    expect(patch).not.toHaveProperty("focus");
  }
});

it("does not add previews to static primitives or excluded state properties", () => {
  for (const componentId of ["stack", "inline", "cluster", "grid", "container", "divider", "spacer", "visually-hidden", "label", "helper-text", "badge", "avatar", "spinner", "skeleton", "list", "key-value-row", "description-list", "code-block", "simple-table", "progress-stepper"]) {
    expect(primitiveArgTypes(componentId).studioState).toBeUndefined();
  }
  expect(primitiveArgTypes("switch", ["selected", "disabled"]).studioState).toBeUndefined();
  expect(primitiveArgTypes("icon-button", ["selected"]).studioState.studioStateArgs).not.toHaveProperty("selected");
});

it("preserves generated choices, defaults, token metadata and explicit exclusions", () => {
  const generated = argTypesFromSchema("tag", studio);
  const controls = primitiveArgTypes("tag", ["label"]);
  expect(controls.label).toBeUndefined();
  const { name: _name, table: _table, ...presentation } = generated.tone;
  expect(controls.tone).toMatchObject(presentation);
  expect(controls.tone.table.defaultValue).toEqual(generated.tone.table.defaultValue);
  expect(controls.selected.control).toEqual(generated.selected.control);
  expect(controls.selected.studioDefaultValue).toEqual(generated.selected.studioDefaultValue);
  expect(controls.selected.studioProperty).toEqual(generated.selected.studioProperty);
});

it("leaves non-primitive and Button schema behavior unchanged", () => {
  for (const componentId of ["button", "dialog"]) {
    expect(schemaArgTypes(componentId)).toEqual(argTypesFromSchema(componentId, studio));
  }
  expect(() => primitiveArgTypes("button")).toThrow("No curated Studio primitive controls for button");
});

it("keeps Card schema order, real states and authored recipe choices", () => {
  const controls = primitiveArgTypes("card");
  expect(Object.keys(controls).filter(property => property !== "studioState"))
    .toEqual(studio.components.require("card").properties.map(property => property.property));
  for (const property of ["selected", "expanded", "dragging"]) {
    expect(controls[property].table.category).toBe("States");
  }
  for (const property of ["disabled", "loading", "hover", "focus", "title"]) {
    expect(controls[property]).toBeUndefined();
  }
  const recipes = studio.recipes.list("card");
  expect(cardStories.default.argTypes.recipe.options).toEqual(["", ...recipes.map(recipe => recipe.id)]);
  expect(cardStories.default.argTypes.recipe.control.labels)
    .toEqual(Object.fromEntries([["", "None"], ...recipes.map(recipe => [recipe.id, recipe.label])]));
  expect(cardStories.Playground.argTypes?.scenario.options)
    .toEqual(["playground", "recipes", "overlay-opacity-steps", "motion-and-states", "eden-mountain-editorial"]);
});

it("preserves Card source copy, conditional links and native disclosure", async () => {
  const user = userEvent.setup();
  const { Playground } = composeStories(cardStories);
  const { rerender } = render(<Playground title="Ignored title override" href="#custom-card" interactive={false} />);
  expect(screen.getByRole("heading", { name: "Designing for every reading direction" })).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  rerender(<Playground interactive href="#custom-card" />);
  expect(screen.getByRole("link").getAttribute("href")).toBe("#custom-card");
  expect(screen.getByRole("link").getAttribute("target")).toBeNull();
  rerender(<Playground interactive href="#custom-card" target="_top" />);
  expect(screen.getByRole("link").getAttribute("target")).toBe("_top");
  expect(screen.getByRole("article").getAttribute("target")).toBeNull();
  rerender(<Playground interactive href="#custom-card" target="_blank" />);
  expect(screen.getByRole("link").getAttribute("rel")).toBe("noopener noreferrer");
  rerender(<Playground interactive />);
  expect(screen.getByRole("link").getAttribute("href")).toBe("#demo");
  expect(screen.getByRole("link").getAttribute("target")).toBeNull();
  expect(screen.getByRole("link").getAttribute("rel")).toBeNull();
  rerender(<Playground interactive={false} expandable />);
  await user.click(screen.getByRole("button", { name: "Show more" }));
  expect(screen.getByRole("article").getAttribute("data-expanded")).toBe("true");
  await user.click(screen.getByRole("button", { name: "Show less" }));
  expect(screen.getByRole("article").getAttribute("data-expanded")).toBe("false");
});

it("preserves every Card recipe and comparison fixture", () => {
  const { Playground } = composeStories(cardStories);
  const { rerender, container } = render(<Playground scenario="recipes" />);
  const recipes = studio.recipes.list("card");
  expect(screen.getAllByRole("article")).toHaveLength(recipes.length);
  for (const recipe of recipes) expect(screen.getByRole("heading", { name: recipe.label })).toBeTruthy();
  expect(screen.getByRole("link").getAttribute("href")).toBe("#card-recipe");
  rerender(<Playground scenario="overlay-opacity-steps" />);
  expect([...container.querySelectorAll(".uxms-card__media")].map(media => media.getAttribute("data-overlay-opacity")))
    .toEqual(["0", "20", "40", "60", "80", "100"]);
  rerender(<Playground scenario="motion-and-states" />);
  expect(screen.getAllByRole("article")).toHaveLength(studio.choices.list("motion").length + 3);
  expect(container.querySelector('.uxms-card[data-selected="true"]')).toBeTruthy();
  expect(container.querySelector('.uxms-card[data-dragging="true"]')).toBeTruthy();
  expect(screen.getByRole("button", { name: "Show more" })).toBeTruthy();
  rerender(<Playground scenario="eden-mountain-editorial" />);
  expect(container.querySelector(".eden-editorial")).toBeTruthy();
  expect(container.querySelector('.eden-editorial .uxms-card[data-surface="surface.glass"]')).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Transform unused assets into capital" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "ENORs Listed" }).textContent).toContain("308");
});