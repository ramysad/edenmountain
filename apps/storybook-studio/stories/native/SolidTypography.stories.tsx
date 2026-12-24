import { Typography } from "../SolidComponents.stories.js";
import { componentDocs } from "../story-docs.js";
const docs = componentDocs("solid", "Typography");
export default { ...docs, tags: ["autodocs"], title: "Design Systems/Solid/Components/Typography", parameters: { ...docs.parameters, uxms: { system: "solid" } } };
export const Playground = Typography;
