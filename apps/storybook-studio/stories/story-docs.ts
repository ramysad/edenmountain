import { componentStoryDocumentation, foundationStoryDocumentation } from "../../../src/showcase/foundation-documentation.js";

type DesignSystem = "solid";

export function componentDocs(system: DesignSystem, component: string) {
  return {
    parameters: { docs: { description: { component: componentStoryDocumentation(system, component) } } },
  };
}

export function foundationDocs(system: DesignSystem, category: string) {
  return {
    tags: ["autodocs"],
    parameters: { docs: { description: { story: foundationStoryDocumentation(system, category) } } },
  };
}