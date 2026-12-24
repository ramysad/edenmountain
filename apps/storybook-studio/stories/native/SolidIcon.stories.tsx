import { Icon } from "../SolidComponents.stories.js";
import { componentDocs } from "../story-docs.js";
const docs = componentDocs("solid", "Icon");
export default { ...docs, tags: ["autodocs"], title: "Design Systems/Solid/Components/Icon", parameters: { ...docs.parameters, uxms: { system: "solid" } } };
export const Playground = Icon;
