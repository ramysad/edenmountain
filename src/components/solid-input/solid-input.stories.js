// File: src/components/solid-input/solid-input.stories.js
import { html } from "lit";
import "./solid-input.js";

export default {
  title: "Core Components/Input",
  component: "solid-input",
  tags: ["autodocs"],
  parameters: {
    docs: {
      source: {
        code: `<solid-input label="Email Address" placeholder="alex@example.com" leadingIcon="envelope" helperText="We will never share your details."></solid-input>`,
        format: true,
      },
    },
  },
  argTypes: {
    variant: {
      control: { type: "select" },
      options: ["default", "floating"],
      name: "Variant",
    },
    size: {
      control: { type: "select" },
      options: ["large", "medium", "small"],
      name: "Size (Height)",
    },
    rounded: { control: "boolean", name: "Full Rounded (Pill)" },
    label: { control: "text", name: "Label" },
    placeholder: { control: "text", name: "Placeholder" },
    value: { control: "text", name: "Value" },
    state: {
      control: { type: "select" },
      options: ["default", "error", "warning", "success"],
      name: "Validation State",
    },
    disabled: { control: "boolean", name: "Disabled" },
    iconWeight: {
      control: { type: "select" },
      options: ["regular", "thin", "light", "bold", "fill", "duotone"],
      name: "Phosphor Icon Style",
    },
    showLeadingIcon: { control: "boolean", name: "Enable Leading Icon" },
    leadingIcon: {
      control: { type: "select" },
      options: [
        "envelope",
        "user",
        "lock",
        "magnifying-glass",
        "phone",
        "globe",
      ],
      name: "Phosphor Leading Icon",
      if: { arg: "showLeadingIcon" },
    },
    showTrailingIcon: { control: "boolean", name: "Enable Trailing Icon" },
    trailingIcon: {
      control: { type: "select" },
      options: ["check-circle", "x-circle", "eye", "caret-down", "arrow-right"],
      name: "Phosphor Trailing Icon",
      if: { arg: "showTrailingIcon" },
    },
    helperText: { control: "text", name: "Helper Text" },
    showHelperIcon: {
      control: "boolean",
      name: "Enable Helper Icon",
      if: { arg: "helperText", truthy: true },
    },
    helperIcon: {
      control: { type: "select" },
      options: ["info", "warning-circle", "check", "question"],
      name: "Phosphor Helper Icon",
      if: { arg: "showHelperIcon" },
    },
  },
};

export const Default = {
  render: (args) => html`
    <div style="max-width: 360px; padding: 24px;">
      <solid-input
        variant="${args.variant}"
        size="${args.size}"
        ?rounded="${args.rounded}"
        label="${args.label}"
        placeholder="${args.placeholder}"
        value="${args.value}"
        state="${args.state}"
        ?disabled="${args.disabled}"
        helperText="${args.helperText}"
        iconWeight="${args.iconWeight}"
        leadingIcon="${args.showLeadingIcon ? args.leadingIcon : ""}"
        trailingIcon="${args.showTrailingIcon ? args.trailingIcon : ""}"
        helperIcon="${args.showHelperIcon ? args.helperIcon : ""}"
      ></solid-input>
    </div>
  `,
  args: {
    variant: "default",
    size: "medium",
    rounded: false,
    label: "Email Address",
    placeholder: "alex@example.com",
    value: "",
    state: "default",
    iconWeight: "regular",
    helperText: "We will never share your details.",
    showLeadingIcon: true,
    leadingIcon: "envelope",
    showTrailingIcon: false,
    trailingIcon: "check-circle",
    showHelperIcon: true,
    helperIcon: "info",
  },
};
