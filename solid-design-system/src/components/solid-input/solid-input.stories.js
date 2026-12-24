// File: src/components/solid-input/solid-input.stories.js
import { html } from "lit";
import "./solid-input.js";

export default {
  title: "Core Components/Input",
  component: "solid-input",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Inputs use the shared inline padding presets: Small (12px text / 8px icon side), Medium (16px / 12px), and Large (24px / 16px). Auto follows input size; an explicit preset changes inline spacing without changing input height.",
      },
      source: {
        code: `<solid-input
  label="Email Address"
  placeholder="alex@example.com"
  leadingIcon="envelope"
  helperText="We will never share your details."
  padding="auto"
></solid-input>`,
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
    padding: {
      control: "select",
      options: ["auto", "small", "medium", "large"],
      name: "Padding",
      description:
        "Inline padding preset. Auto follows size; icon sides use the smaller paired inset.",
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
        padding="${args.padding}"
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
    padding: "auto",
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

const stateExamples = [
  {
    name: "Default",
    placeholder: "Enter your name",
    helperText: "Your name as it appears on your profile.",
  },
  {
    name: "Focused",
    placeholder: "Start typing",
  },
  {
    name: "Filled",
    value: "alex@example.com",
    placeholder: "Email address",
  },
  {
    name: "Error",
    value: "alex@",
    state: "error",
    helperText: "Enter a valid email address.",
    helperIcon: "warning-circle",
  },
  {
    name: "Warning",
    value: "alex@example.com",
    state: "warning",
    helperText: "This email is not verified yet.",
    helperIcon: "warning-circle",
  },
  {
    name: "Success",
    value: "alex@example.com",
    state: "success",
    helperText: "Email address verified.",
    helperIcon: "check-circle",
  },
  {
    name: "Disabled",
    value: "alex@example.com",
    disabled: true,
  },
  {
    name: "Read only",
    value: "alex@example.com",
    readonly: true,
  },
];

export const AllStates = {
  render: () => html`
    <style>
      .input-states {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
        gap: 24px;
        max-width: 960px;
        padding: 24px;
      }

      .input-state {
        display: grid;
        align-content: start;
        gap: 8px;
      }

      .input-state-name {
        color: var(--color-text-secondary, #475569);
        font: 600 12px/1.4 var(--font-family-informative, system-ui, sans-serif);
      }
    </style>
    <div class="input-states">
      ${stateExamples.map(
        ({
          name,
          value = "",
          placeholder = "",
          state = "default",
          helperText = "",
          helperIcon = "",
          disabled = false,
          readonly = false,
        }) => html`
          <section class="input-state" data-state="${name.toLowerCase()}">
            <span class="input-state-name">${name}</span>
            <solid-input
              label="Email address"
              .value="${value}"
              .placeholder="${placeholder}"
              .state="${state}"
              .helperText="${helperText}"
              .helperIcon="${helperIcon}"
              ?disabled="${disabled}"
              ?readonly="${readonly}"
            ></solid-input>
          </section>
        `,
      )}
    </div>
  `,
  play: async ({ canvasElement }) => {
    const focusedState = canvasElement.querySelector('[data-state="focused"]');
    const input = focusedState.querySelector("solid-input");
    await input.updateComplete;
    input.shadowRoot.querySelector("input").focus();
  },
  parameters: {
    docs: {
      description: {
        story:
          "A visual reference for the text input's empty, focused, filled, validation, disabled, and read-only states.",
      },
    },
  },
};
