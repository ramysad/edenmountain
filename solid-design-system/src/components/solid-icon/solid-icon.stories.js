// File: src/components/icon/solid-icon.stories.js
import { html } from "lit";
import "./solid-icon.js";

export default {
  title: "Core Components/Icon",
  component: "solid-icon",
  render: (args) => Template(args),
  argTypes: {
    // Changed back to 'text' so you can type any of the 7,000+ names
    name: { control: "text", description: "Phosphor icon name" },
    weight: {
      control: "select",
      options: ["thin", "light", "regular", "bold", "fill", "duotone"],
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

export const Default = {
  args: {
    name: "rocket", // Try typing a new icon!
    weight: "duotone",
  },
};
