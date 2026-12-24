import { IconButton } from "../SolidComponents.stories.js";
import { componentDocs } from "../story-docs.js";
const docs = componentDocs("solid", "Icon button");
export default { ...docs, tags: ["autodocs"], title: "Design Systems/Solid/Components/Icon button", parameters: { ...docs.parameters, uxms: { system: "solid" } } };
export const Playground = IconButton;
