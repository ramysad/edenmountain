import { html } from "lit";
import { fn } from "storybook/test";
import "./solid-icon-button.js";

export default {
  title: "Core Components/Icon Button",
  component: "solid-icon-button",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Icon-only buttons trigger immediate actions. Provide an accessible label, select a structural variant, and set the inherited palette with the parent data-context.",
      },
      source: { format: true },
    },
  },
  argTypes: {
    icon: {
      control: "text",
      description: "Phosphor icon name.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      name: "Accessible label",
      description: "Required accessible name announced by assistive technology.",
      table: { category: "Accessibility" },
    },
    iconWeight: {
      control: "select",
      options: ["thin", "light", "regular", "bold", "fill", "duotone"],
      description: "Phosphor icon weight.",
      table: { category: "Icons" },
    },
    size: {
      control: "select",
      options: ["small", "medium", "large"],
      description: "Sets the minimum button dimensions and icon size.",
      table: { category: "Layout" },
    },
    padding: {
      control: "select",
      options: ["auto", "small", "medium", "large"],
      description: "Sets the icon inset. Auto follows size.",
      table: { category: "Layout" },
    },
    variant: {
      control: "select",
      options: ["primary", "secondary", "ghost"],
      description: "Sets the button structure; the parent context sets its palette.",
      table: { category: "Styling" },
    },
    context: {
      control: "select",
      options: [
        "brand",
        "brand-2",
        "brand-3",
        "system",
        "neutral",
        "success",
        "warning",
        "danger",
        "focus",
      ],
      description: "Applies the contextual palette through data-context.",
      table: { category: "Styling" },
    },
    rounded: {
      control: "boolean",
      description: "Renders the button with a pill/circular radius.",
      table: { category: "Styling" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents interaction and applies disabled tokens.",
      table: { category: "State" },
    },
    type: {
      control: "select",
      options: ["button", "submit", "reset"],
      description: "Native button type.",
      table: { category: "Behavior" },
    },
    onClick: {
      action: "clicked",
      description: "Emitted when the button is clicked.",
      table: { category: "Events" },
    },
  },
  args: {
    onClick: fn(),
  },
};

const Template = ({
  icon,
  ariaLabel,
  iconWeight,
  size,
  padding,
  variant,
  context,
  rounded,
  disabled,
  type,
  onClick,
}) => html`
  <div data-context="${context || "brand"}" style="padding: 32px; display: inline-block;">
    <solid-icon-button
      icon="${icon}"
      aria-label="${ariaLabel}"
      icon-weight="${iconWeight}"
      size="${size}"
      padding="${padding}"
      variant="${variant}"
      ?rounded="${rounded}"
      ?disabled="${disabled}"
      type="${type}"
      @click="${onClick}"
    ></solid-icon-button>
  </div>
`;

export const Default = {
  parameters: {
    docs: {
      source: {
        code: `<div data-context="brand">
  <solid-icon-button
    icon="heart"
    aria-label="Add to favorites"
    icon-weight="regular"
    size="medium"
    padding="auto"
    variant="primary"
  ></solid-icon-button>
</div>`,
        format: true,
      },
    },
  },
  render: (args) => Template(args),
  args: {
    icon: "heart",
    ariaLabel: "Add to favorites",
    iconWeight: "regular",
    size: "medium",
    padding: "auto",
    variant: "primary",
    context: "brand",
    rounded: false,
    disabled: false,
    type: "button",
  },
};

export const Secondary = {
  parameters: {
    docs: {
      source: {
        code: `<div data-context="brand">
  <solid-icon-button
    icon="heart"
    aria-label="Add to favorites"
    icon-weight="regular"
    size="medium"
    padding="auto"
    variant="secondary"
  ></solid-icon-button>
</div>`,
        format: true,
      },
    },
  },
  render: (args) => Template(args),
  args: { ...Default.args, variant: "secondary" },
};

export const Ghost = {
  parameters: {
    docs: {
      source: {
        code: `<div data-context="brand">
  <solid-icon-button
    icon="heart"
    aria-label="Add to favorites"
    icon-weight="regular"
    size="medium"
    padding="auto"
    variant="ghost"
  ></solid-icon-button>
</div>`,
        format: true,
      },
    },
  },
  render: (args) => Template(args),
  args: { ...Default.args, variant: "ghost" },
};

export const Rounded = {
  parameters: {
    docs: {
      source: {
        code: `<div data-context="brand">
  <solid-icon-button
    icon="heart"
    aria-label="Add to favorites"
    icon-weight="regular"
    size="medium"
    padding="auto"
    variant="primary"
    rounded
  ></solid-icon-button>
</div>`,
        format: true,
      },
    },
  },
  render: (args) => Template(args),
  args: { ...Default.args, rounded: true },
};
