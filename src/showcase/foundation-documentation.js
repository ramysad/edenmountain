export const FOUNDATION_GUIDES = {
  solid: {
    Colors: { summary: "Brand and semantic color roles, ramps, contexts, and theme mappings.", source: "solid-design-system/tokens/color.json; solid-design-system/src/styles/theme.css", story: "Design Systems/Solid/Foundations/Colors" },
    Typography: { summary: "Expressive and informative English/Arabic families, role scale, weights, and line heights.", source: "solid-design-system/tokens/typography.json; solid-design-system/src/styles/theme.css", story: "Design Systems/Solid/Foundations/Typography" },
    Spacing: { summary: "The spacing scale and component-specific padding used by layout and control components.", source: "solid-design-system/tokens/space.json; solid-design-system/tokens/component-padding.json", story: "Design Systems/Solid/Foundations/Spacing" },
    Radius: { summary: "Named corner radii for controls and surfaces.", source: "solid-design-system/tokens/radius.json", story: "Design Systems/Solid/Foundations/Radius" },
    Borders: { summary: "Border widths and styles used for control boundaries and dividers.", source: "solid-design-system/tokens/border.json", story: "Design Systems/Solid/Foundations/Borders" },
    Shadows: { summary: "Elevation and shadow values used by raised surfaces and interactive controls.", source: "solid-design-system/tokens/effect.json", story: "Design Systems/Solid/Foundations/Shadows" },
    Overlays: { summary: "Scrims, overlays, opacity and layer values for visual depth and stacking.", source: "solid-design-system/tokens/overlay.json; solid-design-system/tokens/opacity.json; solid-design-system/tokens/z-index.json", story: "Design Systems/Solid/Foundations/Overlays" },
  },
};

export const COMPONENT_FOUNDATIONS = {
  solid: {
    Button: { foundations: ["Colors", "Typography", "Spacing", "Radius", "Borders", "Motion"], source: "solid-design-system/src/components/button/solid-button.js", story: "Design Systems/Solid/Components/Button" },
    "Icon button": { foundations: ["Colors", "Typography", "Spacing", "Radius", "Borders", "Icons", "Motion"], source: "solid-design-system/src/components/icon-button/solid-icon-button.js", story: "Design Systems/Solid/Components/Icon button" },
    "Button group": { foundations: ["Spacing", "Layout", "Focus"], source: "solid-design-system/src/components/button-group/solid-button-group.js", story: "Design Systems/Solid/Components/Button group" },
    Input: { foundations: ["Colors", "Typography", "Spacing", "Radius", "Borders", "Focus", "Motion"], source: "solid-design-system/src/components/solid-input/solid-input.js", story: "Design Systems/Solid/Components/Input" },
    Icon: { foundations: ["Colors", "Icons"], source: "solid-design-system/src/components/solid-icon/solid-icon.js", story: "Design Systems/Solid/Components/Icon" },
    Typography: { foundations: ["Colors", "Typography"], source: "solid-design-system/src/components/typpography/solid-typography.js", story: "Design Systems/Solid/Components/Typography" },
  },
};

export function foundationStoryDocumentation(system, category) {
  const foundation = FOUNDATION_GUIDES[system]?.[category];
  if (!foundation) return "";
  const consumers = Object.entries(COMPONENT_FOUNDATIONS[system] ?? {})
    .filter(([, component]) => component.foundations.includes(category))
    .map(([name]) => name);
  return `${foundation.summary}\n\nToken source: ${foundation.source}.\n\nUsed by: ${consumers.length ? consumers.join(", ") : "No component mapping is registered yet."}\n\nStorybook: ${foundation.story}.`;
}

export function componentStoryDocumentation(system, name) {
  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const entry = Object.entries(COMPONENT_FOUNDATIONS[system] ?? {}).find(([component]) => normalize(component) === normalize(name))?.[1];
  if (!entry) return "";
  return `Foundation dependencies: ${entry.foundations.join(", ")}.\n\nImplementation: ${entry.source}. Storybook: ${entry.story}.`;
}
