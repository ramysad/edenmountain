import { ButtonGroup } from "../SolidComponents.stories.js";
import { componentDocs } from "../story-docs.js";
const docs = componentDocs("solid", "Button group");
export default { ...docs, tags: ["autodocs"], title: "Design Systems/Solid/Components/Button group", parameters: { ...docs.parameters, uxms: { system: "solid" } } };
export const Playground = ButtonGroup;
