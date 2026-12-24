import { html } from "lit";
import "./solid-button-group.js";
import "../button/solid-button.js";

export default {
  title: "Core Components/Button Group",
  component: "solid-button-group",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Groups related buttons with consistent spacing. The group provides semantics and layout only; each child button keeps its own variant, context, and behavior.",
      },
      source: { format: true },
    },
  },
  argTypes: {
    orientation: {
      control: "select",
      options: ["horizontal", "vertical"],
      description: "Arranges the child buttons in a row or column.",
      table: { category: "Layout" },
    },
    ariaLabel: {
      control: "text",
      name: "Accessible label",
      description: "Accessible name for the button group.",
      table: { category: "Accessibility" },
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
      description: "Applies the contextual palette to the child buttons.",
      table: { category: "Styling" },
    },
  },
};

export const Default = {
  render: ({ orientation, ariaLabel, context }) => html`
    <div data-context="${context || "brand"}" style="padding: 32px;">
      <solid-button-group
        orientation="${orientation}"
        aria-label="${ariaLabel}"
      >
        <solid-button variant="primary">Save</solid-button>
        <solid-button variant="secondary">Save as</solid-button>
        <solid-button variant="ghost">Cancel</solid-button>
      </solid-button-group>
    </div>
  `,
  args: {
    orientation: "horizontal",
    ariaLabel: "Document actions",
    context: "brand",
  },
};
