// File: src/components/icon/solid-icon.stories.js
import { html } from "lit";
import "./solid-icon.js";

export default {
  title: "Core Components/Icon",
  component: "solid-icon",
  argTypes: {
    name: { control: "text", description: "Icon name from the active library" },
    weight: {
      control: "select",
      options: [
        "regular",
        "thin",
        "light",
        "bold",
        "fill",
        "duotone",
        "solid",
        "outline",
        "mini",
        "brands",
        "rounded",
        "sharp",
      ],
      description: "Variant depends on the selected icon library",
    },
  },
};

const Template = ({ name, weight }) => html`
  <solid-icon
    name="${name}"
    weight="${weight}"
    style="font-size: 48px; color: var(--color-brand-primary-500);"
  ></solid-icon>
`;

export const Default = Template.bind({});
Default.args = {
  name: "star",
  weight: "duotone",
};
