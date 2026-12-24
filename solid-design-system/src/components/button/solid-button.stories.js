// File: src/components/button/solid-button.stories.js
import { html } from "lit";
import { fn } from "storybook/test";
import "./solid-button.js";

export default {
  title: "Core Components/Button",
  component: "solid-button",
  render: (args) => Template(args),
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Buttons trigger immediate actions. Variants set structure; the parent data-context sets the palette. Inline padding presets are Small (12px text / 8px icon side), Medium (16px / 12px), and Large (24px / 16px). Auto follows the button size. Icon-side padding is always smaller, including when both icons are shown.",
      },
      source: {
        format: true,
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Visible button label.",
      table: { category: "Content" },
    },
    hasLeadingIcon: {
      control: "boolean",
      name: "Enable Leading Icon",
      description: "Shows an icon before the label.",
      table: { category: "Icons" },
    },
    leadingIcon: {
      control: "text",
      if: { arg: "hasLeadingIcon" },
      name: "Leading Icon Name",
      description: "Phosphor icon name rendered before the label.",
      table: { category: "Icons" },
    },
    hasTrailingIcon: {
      control: "boolean",
      name: "Enable Trailing Icon",
      description: "Shows an icon after the label.",
      table: { category: "Icons" },
    },
    trailingIcon: {
      control: "text",
      if: { arg: "hasTrailingIcon" },
      name: "Trailing Icon Name",
      description: "Phosphor icon name rendered after the label.",
      table: { category: "Icons" },
    },
    iconWeight: {
      control: "select",
      options: ["thin", "light", "regular", "bold", "fill", "duotone"],
      description: "Phosphor icon weight used by leading and trailing icons.",
      table: { category: "Icons" },
    },
    size: {
      control: "select",
      options: ["small", "medium", "large"],
      description: "Controls button height, typography, icon size, and automatic padding.",
      table: { category: "Layout" },
    },
    padding: {
      control: "select",
      options: ["auto", "small", "medium", "large"],
      description:
        "Inline padding preset. Auto follows size; icon sides use the smaller paired inset.",
      table: { category: "Layout" },
    },
    variant: { table: { disable: true } },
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
      description: "Applies the active component palette via data-context",
      table: { category: "Styling" },
    },
    disabled: {
      control: "boolean",
      description: "Prevents interaction and applies disabled surface/text tokens.",
      table: { category: "State" },
    },
    onClick: {
      action: "clicked",
      description: "Emitted when the internal button is clicked.",
      table: { category: "Events" },
    },
  },
  args: {
    onClick: fn(),
  },
};

const Template = ({
  label,
  hasLeadingIcon,
  leadingIcon,
  hasTrailingIcon,
  trailingIcon,
  iconWeight,
  size,
  padding,
  variant,
  disabled,
  context,
  onClick,
}) => html`
  <div
    data-context="${context || "brand"}"
    style="padding: 32px; display: inline-block;"
  >
    <solid-button
      leading-icon="${hasLeadingIcon ? leadingIcon : ""}"
      trailing-icon="${hasTrailingIcon ? trailingIcon : ""}"
      icon-weight="${iconWeight || ""}"
      size="${size}"
      padding="${padding}"
      variant="${variant}"
      ?disabled="${disabled}"
      @click="${onClick}"
    >
      ${label}
    </solid-button>
  </div>
`;

export const Primary = {
  parameters: {
    docs: {
      description: {
        story:
          "Filled action button. The fill color comes from the selected context palette.",
      },
      source: {
        code: `<div data-context="brand">
  <solid-button
    leading-icon="star"
    icon-weight="fill"
    size="medium"
    padding="auto"
    variant="primary"
  >
    Contextual Action
  </solid-button>
</div>`,
      },
    },
  },
  args: {
    label: "Contextual Action",
    hasLeadingIcon: true,
    leadingIcon: "star",
    hasTrailingIcon: false,
    trailingIcon: "arrow-right",
    iconWeight: "bold",
    size: "medium",
    padding: "auto",
    variant: "primary",
    context: "brand",
    disabled: false,
  },
};

export const Secondary = {
  parameters: {
    docs: {
      description: {
        story:
          "Outlined action button. The border and label color come from the selected context palette.",
      },
      source: {
        code: `<div data-context="brand">
  <solid-button
    leading-icon="star"
    icon-weight="fill"
    size="medium"
    padding="auto"
    variant="secondary"
  >
    Outlined Action
  </solid-button>
</div>`,
      },
    },
  },
  args: {
    ...Primary.args,
    label: "Outlined Action",
    variant: "secondary",
  },
};

export const Ghost = {
  parameters: {
    docs: {
      description: {
        story:
          "Low-emphasis action button. The label color and interactive states come from the selected context palette.",
      },
      source: {
        code: `<div data-context="brand">
  <solid-button
    leading-icon="star"
    icon-weight="fill"
    size="medium"
    padding="auto"
    variant="ghost"
  >
    Ghost Action
  </solid-button>
</div>`,
      },
    },
  },
  args: {
    ...Primary.args,
    label: "Ghost Action",
    variant: "ghost",
  },
};

export const Disabled = {
  parameters: {
    docs: {
      description: {
        story:
          "Disabled button. Disabled state uses global disabled surface and text tokens instead of the active context palette.",
      },
      source: {
        code: `<div data-context="brand">
  <solid-button
    leading-icon="star"
    icon-weight="fill"
    size="medium"
    padding="auto"
    variant="primary"
    disabled
  >
    Disabled Action
  </solid-button>
</div>`,
      },
    },
  },
  args: {
    ...Primary.args,
    label: "Disabled Action",
    disabled: true,
  },
};
