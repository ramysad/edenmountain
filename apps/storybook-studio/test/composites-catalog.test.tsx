// @vitest-environment jsdom
import { expect, it } from "vitest";
import { primitiveArgTypes, studio } from "../stories/support.js";

type CompositeStoryModule = {
  default: {
    title: string;
    id: string;
    includeStories: string[];
    parameters: { uxms: { component: string } };
  };
};

const stories = import.meta.glob<CompositeStoryModule>([
  "../stories/3-composites/**/*.stories.tsx",
  "../stories/Card.stories.tsx",
  "../stories/Tabs.stories.tsx",
], { eager: true });

const expected = {
  "button-group": ["Actions", "studio-3-composites-button-group"],
  "bulk-action-bar": ["Actions", "studio-3-composites-bulk-action-bar"],
  autocomplete: ["Form controls", "studio-3-composites-autocomplete"],
  combobox: ["Form controls", "studio-3-composites-combobox"],
  "file-upload": ["Form controls", "studio-2-primitives-file-upload"],
  "form-field": ["Form controls", "studio-3-composites-form-field"],
  "multi-select": ["Form controls", "studio-3-composites-multi-select"],
  "radio-group": ["Form controls", "studio-2-primitives-radio-group"],
  "search-input": ["Form controls", "studio-3-composites-search-input"],
  "segmented-control": ["Form controls", "studio-3-composites-segmented-control"],
  "tag-input": ["Form controls", "studio-3-composites-tag-input"],
  "avatar-group": ["Display", "studio-3-composites-avatargroup"],
  card: ["Display", "studio-2-primitives-card"],
  "feature-card": ["Display/Card", "studio-3-composites-display-card-feature-card"],
  "news-card": ["Display/Card", "studio-3-composites-display-card-news-card"],
  "product-card": ["Display/Card", "studio-3-composites-display-card-product-card"],
  "package-card": ["Display/Card", "studio-3-composites-display-card-package-card"],
  "user-card": ["Display/Card", "studio-3-composites-display-card-user-card"],
  "code-block": ["Display", "studio-2-primitives-codeblock"],
  "contact-details": ["Display", "studio-3-composites-contact-details"],
  "description-list": ["Display", "studio-2-primitives-descriptionlist"],
  stat: ["Display/Card", "studio-3-composites-stat"],
  alert: ["Feedback", "studio-3-composites-alert"],
  banner: ["Feedback", "studio-3-composites-banner"],
  "empty-state": ["Feedback", "studio-3-composites-emptystate"],
  "empty-table-state": ["Feedback", "studio-3-composites-emptytablestate"],
  "error-state": ["Feedback", "studio-3-composites-errorstate"],
  "success-confirmation": ["Feedback", "studio-3-composites-successconfirmation"],
  toast: ["Feedback", "studio-2-primitives-toast"],
  accordion: ["Overlays and behaviour", "studio-2-primitives-accordion"],
  menu: ["Overlays and behaviour", "studio-2-primitives-menu"],
  breadcrumb: ["Lists and navigation", "studio-2-primitives-breadcrumb"],
  "link-group": ["Lists and navigation", "studio-3-composites-link-group"],
  pagination: ["Lists and navigation", "studio-2-primitives-pagination"],
  "progress-stepper": ["Lists and navigation", "studio-2-primitives-progress-stepper"],
  "saved-view-selector": ["Lists and navigation", "studio-3-composites-saved-view-selector"],
  "social-links": ["Lists and navigation", "studio-3-composites-social-links"],
  "sort-control": ["Lists and navigation", "studio-2-primitives-sort-control"],
  tabs: ["Lists and navigation", "studio-2-primitives-tabs"],
} as const;

it("groups every composite once while preserving its story ID and single Playground", () => {
  const modules = Object.values(stories);
  expect(modules).toHaveLength(Object.keys(expected).length);
  expect(modules.map(module => module.default.parameters.uxms.component).sort()).toEqual(Object.keys(expected).sort());

  for (const module of modules) {
    const meta = module.default;
    const componentId = meta.parameters.uxms.component as keyof typeof expected;
    const component = studio.components.require(componentId);
    const [category, storyId] = expected[componentId];
    expect(component.level).toBe("composite");
    const storyName = componentId === "stat" ? "Display/Card/Stats card" : `${category}/${component.name}`;
    expect(meta.title).toBe(`Studio/3 Composites/${storyName}`);
    expect(meta.id).toBe(storyId);
    expect(meta.includeStories).toEqual(["Playground"]);
  }
});

it("curates Button group to its supported, token-backed controls", () => {
  const controls = primitiveArgTypes("button-group");
  expect(Object.keys(controls)).toEqual(["axis", "attached", "gap", "label"]);
  expect(controls.axis).toMatchObject({
    name: "Direction",
    options: ["vertical", "horizontal"],
    control: { type: "inline-radio" },
  });
  expect(controls.gap?.table?.category).toBe("Layout");
  expect(controls.gap?.options).toContain("spacing.xs");
  expect(controls.gap?.studioDefaultValue).toBe("spacing.xs");
  expect(controls.gap?.if).toEqual({ arg: "attached", truthy: false });
  expect(controls.attached?.control?.type).toBe("boolean");
  expect(controls.label).toMatchObject({
    name: "Accessible name",
    studioAuthoredPresentation: true,
  });
  expect(Object.keys(controls)).not.toContain("fullWidth");
});

it("places News card beneath Card and keeps its metadata in Content", () => {
  const meta = Object.values(stories).find(module => module.default.parameters.uxms.component === "news-card")?.default;
  expect(meta?.title).toBe("Studio/3 Composites/Display/Card/News card");
  const controls = primitiveArgTypes("news-card");
  for (const key of ["title", "category", "summary", "author", "publishedAt", "publishedAtDateTime", "readingTime", "href"]) {
    expect(controls[key]?.table?.category, key).toBe("Content");
  }
  for (const key of ["showAuthor", "showAvatar", "showPublishedAt", "showReadingTime"]) {
    expect(controls[key]?.table?.category, key).toBe("Metadata");
  }
  expect(controls.showAvatar?.if).toEqual({ arg: "showAuthor", truthy: true });
  expect(controls.avatarSrc?.if).toEqual({ arg: "showAvatar", truthy: true });
});

it("places Feature card beneath Card and exposes its service copy in Content", () => {
  const meta = Object.values(stories).find(module => module.default.parameters.uxms.component === "feature-card")?.default;
  expect(meta?.title).toBe("Studio/3 Composites/Display/Card/Feature card");
  const controls = primitiveArgTypes("feature-card");
  expect(controls.featureDescription?.table?.category).toBe("Content");
  expect(controls.category?.table?.category).toBe("Content");
});

it("places Product card beneath Card and groups independently actionable product content", () => {
  const meta = Object.values(stories).find(module => module.default.parameters.uxms.component === "product-card")?.default;
  expect(meta?.title).toBe("Studio/3 Composites/Display/Card/Product card");
  const controls = primitiveArgTypes("product-card");
  expect(controls.name?.table?.category).toBe("Content");
  expect(controls.productHref?.table?.category).toBe("Content");
  expect(controls.productAttributes?.studioItemList).toBeDefined();
  expect(controls.actionVariant?.table?.category).toBe("Actions");
  expect(controls.mediaFit?.studioDefaultValue).toBe("contain");
});

it("places Package card beneath Card and groups plan, price, features and action separately", () => {
  const meta = Object.values(stories).find(module => module.default.parameters.uxms.component === "package-card")?.default;
  expect(meta?.title).toBe("Studio/3 Composites/Display/Card/Package card");
  const controls = primitiveArgTypes("package-card");
  expect(controls.packageDescription?.table?.category).toBe("Plan");
  expect(controls.packageMode).toMatchObject({ studioDefaultValue: "paid", table: { category: "Price" } });
  expect(controls.amount?.table?.category).toBe("Price");
  expect(controls.packageFreeLabel?.if).toEqual({ arg: "packageMode", eq: "free" });
  expect(controls.packageContactLabel?.if).toEqual({ arg: "packageMode", eq: "contact-sales" });
  expect(controls.packageFeatures?.table?.category).toBe("Features");
  expect(controls.packageFeatures?.studioItemList).toBeDefined();
  expect(controls.packageActionLabel?.table?.category).toBe("Actions");
});

it("places User card beneath Card and separates profile content from avatar controls", () => {
  const meta = Object.values(stories).find(module => module.default.parameters.uxms.component === "user-card")?.default;
  expect(meta?.title).toBe("Studio/3 Composites/Display/Card/User card");
  const controls = primitiveArgTypes("user-card");
  for (const key of ["name", "userRole", "organization", "bio", "avatarSrc", "profileHref"]) {
    expect(controls[key]?.table?.category, key).toBe("Content");
  }
  for (const key of ["showAvatar", "avatarSize", "presence"]) {
    expect(controls[key]?.table?.category, key).toBe("Avatar");
  }
  expect(controls.presence?.if).toEqual({ arg: "showAvatar", truthy: true });
  expect(controls.userOrientation?.table?.category).toBe("Layout");
});

it("curates Bulk action bar to selection, overflow, and inherited surface controls", () => {
  const controls = primitiveArgTypes("bulk-action-bar");
  expect(Object.keys(controls)).toEqual(["selectedCount", "maxVisibleActions", "elevation", "shape", "label"]);
  expect(controls.selectedCount?.studioDefaultValue).toBe(3);
  expect(controls.selectedCount?.table?.category).toBe("States");
  expect(controls.maxVisibleActions).toMatchObject({
    name: "Visible actions",
    studioZeroLabel: "Menu only",
    control: { min: 0, max: 8, step: 1 },
  });
  expect(controls.maxVisibleActions?.table?.category).toBe("Layout");
  expect(controls.elevation?.studioDefaultValue ?? controls.elevation?.studioDefaultSelection ?? controls.elevation?.studioDefaultLabel).toBeTruthy();
  expect(controls.shape?.studioInheritOption).toBe(true);
  expect(controls.shape?.studioDefaultValue ?? controls.shape?.studioDefaultSelection ?? controls.shape?.studioDefaultLabel).toBeTruthy();
  expect(controls.shape?.options).not.toContain("shape.circle");
  expect(controls.label).toMatchObject({ name: "Accessible name", studioAuthoredPresentation: true });
});

const FIELDS = ["form-field", "search-input", "combobox", "autocomplete", "multi-select", "tag-input"] as const;
const SUMMARIES = ["segmented-control", "stat", "avatar-group", "saved-view-selector"] as const;

function moduleFor(componentId: string) {
  const module = Object.values(stories).find(item => item.default.parameters.uxms.component === componentId);
  if (!module) throw new Error(`No story module for ${componentId}`);
  return module.default as CompositeStoryModule["default"] & {
    tags?: string[];
    parameters: { docs?: { page?: unknown; previewLayout?: string } };
    argTypes: Record<string, { name?: string; table?: { category?: string; disable?: boolean }; control?: unknown }>;
  };
}

it("gives Form controls, Display and Saved view selector shared Docs and curated Controls without fixture JSON", () => {
  for (const componentId of [...FIELDS, ...SUMMARIES]) {
    const meta = moduleFor(componentId);
    expect(meta.tags, componentId).toContain("autodocs");
    expect(meta.parameters.docs?.page, componentId).toBeTypeOf("function");
    // Fields fill their container, so their Docs windows stack as full-width rows.
    expect(meta.parameters.docs?.previewLayout, componentId).toBe(FIELDS.includes(componentId as never) || componentId === "saved-view-selector" ? "rows" : undefined);
    for (const [key, type] of Object.entries(meta.argTypes)) {
      if (type.control === false) expect(type.table?.disable, `${componentId}.${key} hidden`).toBe(true);
    }
  }
  for (const [componentId, keys] of [
    ["combobox", ["options"]], ["autocomplete", ["loadOptions"]], ["multi-select", ["options"]], ["tag-input", ["defaultValue"]],
    ["stat", ["series"]], ["avatar-group", ["people"]], ["saved-view-selector", ["views", "onSaveView", "onManageViews"]],
  ] as const) {
    for (const key of keys) expect(moduleFor(componentId).argTypes[key], `${componentId}.${key}`).toMatchObject({ control: false, table: { disable: true } });
  }
});

it("curates field composites: validation and flags in Controls, visible copy in Content", () => {
  for (const componentId of FIELDS) {
    const controls = primitiveArgTypes(componentId);
    expect(controls.shape, componentId).toMatchObject({ name: "Corner Radius", studioInheritOption: true });
    expect(controls.shape?.options).not.toContain("shape.circle");
    expect(controls.label?.table?.category, componentId).toBe("Content");
    expect(controls.description, componentId).toMatchObject({ name: "Helper text", table: { category: "Content" } });
    expect(controls.studioState, `${componentId} has no duplicate Preview state`).toBeUndefined();
    if (componentId === "search-input") continue;
    expect(controls.status, componentId).toMatchObject({ name: "Validation", table: { category: "States" } });
    expect(controls.message, componentId).toMatchObject({ name: "Validation message", if: { arg: "status", neq: "default" }, table: { category: "Content" } });
  }
  expect(primitiveArgTypes("form-field").optional?.table?.category).toBe("States");
  expect(primitiveArgTypes("search-input").showSubmit?.table?.category).toBe("Search input");
  expect(primitiveArgTypes("multi-select").maxSelections?.studioZeroLabel).toBe("No limit");
  expect(primitiveArgTypes("tag-input").maxTags?.studioZeroLabel).toBe("No limit");
});

it("curates Segmented control, Stat, Avatar group and Saved view selector", () => {
  const segmented = primitiveArgTypes("segmented-control");
  expect(segmented.tone?.name).toBe("Intent");
  expect(segmented.fullWidth).toMatchObject({ name: "Width Behavior", studioDefaultValue: false });
  expect(segmented.label).toMatchObject({ name: "Group label", table: { category: "Content" } });

  const stat = moduleFor("stat").argTypes;
  expect(stat.tone).toMatchObject({ name: "Sparkline intent", if: { arg: "sparkline", truthy: true } });
  expect(stat.sparkline).toMatchObject({ name: "Sparkline", control: { type: "boolean" } });
  expect(["label", "statValue", "statUnit", "delta", "comparison"].map(key => stat[key]?.table?.category)).toEqual(Array(5).fill("Content"));
  expect(stat.invertTrend?.table?.category).toBe("Stat");

  const avatars = primitiveArgTypes("avatar-group");
  expect(avatars.label).toMatchObject({ name: "Accessible name", table: { category: "Avatar group" } });
  expect(avatars.shape?.options).toContain("shape.circle");
  // A 50% radius without the circle() clip draws the same circle, so the default selects Circle, not a bare "50%" entry.
  expect(avatars.shape?.studioDefaultSelection).toBe("shape.circle");
  expect(avatars.shape?.studioDefaultLabel).toBe("Circle · 50%");

  expect(primitiveArgTypes("saved-view-selector").label?.table?.category).toBe("Content");
});
