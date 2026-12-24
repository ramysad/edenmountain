import { html } from "lit";
import "./solid-button-group.js";
export default { title: "Core Components/Button Group", component: "solid-button-group", tags: ["autodocs"], args: { label: "Document actions", orientation: "horizontal" }, argTypes: { label: { control: "text" }, orientation: { control: "radio", options: ["horizontal", "vertical"] } }, render: (args) => html`<solid-button-group label=${args.label} orientation=${args.orientation}><solid-button>Save changes</solid-button><solid-button variant="tertiary">Cancel</solid-button></solid-button-group>` };
export const Default = {};
