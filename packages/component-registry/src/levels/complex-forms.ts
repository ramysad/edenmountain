import type { ComponentDefinition, ComponentRule } from "../types.js";
import { ERROR_NEEDS_MESSAGE, LABEL_REQUIRED, SHAPE_BINDS } from "../shared.js";

const TITLE_REQUIRED = (what: string, example: string): ComponentRule => ({
  id: "title-required",
  severity: "error",
  message: `${what} need a title that names them, e.g. "${example}".`,
  when: [{ property: "title", equals: "" }],
});

export const DATE_PICKER: ComponentDefinition = {
  id: "date-picker",
  name: "Date picker",
  level: "complex",
  family: "forms",
  reactExport: "DatePicker",
  composes: ["calendar", "helper-text", "icon-button", "label", "validation-message"],
  status: "beta",
  description:
    "Labelled text input for a date typed in the locale's short format (or ISO YYYY-MM-DD) plus a \"Choose date\" button (aria-haspopup=\"dialog\") opening a non-modal dialog with the Calendar; picking a day fills the field, closes the dialog and returns focus to the button, Escape closes it, and dates outside min/max or not on the calendar get a validation message.",
  element: "div",
  interactive: true,
  capabilities: ["keyboard", "locale", "direction-aware", "range-limits", "popover", "validation", "forced-colors"],
  slots: [
    { name: "label", description: "Field label", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Help text under the label (the format hint is added automatically)", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "disabled", "readonly", "error", "warning", "success", "expanded"],
  variants: ["size"],
  properties: [
    { property: "size", default: "md" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "label", default: "Check-in date" },
    { property: "description", default: "" },
    { property: "placeholder", default: "" },
    { property: "required", default: false },
    { property: "status", default: "default" },
    { property: "message", default: "" },
    { property: "disabled", default: false },
    { property: "readOnly", default: false },
    { property: "firstDayOfWeek", default: "monday" },
    { property: "open", default: false },
  ],
  rules: [LABEL_REQUIRED("Date pickers"), ERROR_NEEDS_MESSAGE],
};

export const DATE_RANGE_PICKER: ComponentDefinition = {
  id: "date-range-picker",
  name: "Date range picker",
  level: "complex",
  family: "forms",
  reactExport: "DateRangePicker",
  composes: ["button", "calendar", "helper-text", "icon-button", "label", "validation-message"],
  status: "beta",
  description:
    "Fieldset whose legend names the range, with Start date and End date inputs and one \"Choose dates\" button opening a non-modal dialog: quick-range presets and a range Calendar (one month in narrow containers, two side by side when there is room) with optional Apply / Cancel; an end before the start is reported as an error.",
  element: "fieldset",
  interactive: true,
  capabilities: ["keyboard", "locale", "direction-aware", "range-limits", "range-selection", "presets", "popover", "validation", "container-responsive", "forced-colors"],
  slots: [
    { name: "label", description: "Legend naming the range", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "Help text under the legend", accepts: ["text"], min: 0, max: 1 },
  ],
  states: ["default", "hover", "focus-visible", "disabled", "error", "warning", "success", "expanded", "selected"],
  variants: ["size"],
  properties: [
    { property: "size", default: "md" },
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "label", default: "Report period" },
    { property: "description", default: "" },
    { property: "required", default: false },
    { property: "status", default: "default" },
    { property: "message", default: "" },
    { property: "disabled", default: false },
    { property: "firstDayOfWeek", default: "monday" },
    { property: "confirmSelection", default: false },
    { property: "open", default: false },
  ],
  rules: [LABEL_REQUIRED("Date range pickers"), ERROR_NEEDS_MESSAGE],
};

export const SETTINGS_SECTION: ComponentDefinition = {
  id: "settings-section",
  name: "Settings section",
  level: "complex",
  family: "forms",
  reactExport: "SettingsSection",
  composes: ["button", "validation-message"],
  status: "beta",
  description:
    "A <section> named by its heading, with a description and setting rows (label and description on the start side, the control on the end side, stacked in narrow containers) and a save bar for unsaved changes: \"You have unsaved changes\" (role=\"status\"), Discard and Save with a saving state.",
  element: "section",
  interactive: false,
  capabilities: ["landmark", "heading-level", "dirty-state", "live-region", "container-responsive", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Section heading", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "What the settings control", accepts: ["text"], min: 0, max: 1 },
    { name: "rows", description: "Settings rows, each with one control (defaults to a Notifications section)", accepts: ["switch", "select", "input", "textarea", "radio-group", "number-input"], min: 0, max: 12 },
  ],
  states: ["default", "focus-visible", "loading"],
  variants: [],
  properties: [
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "title", default: "Notifications" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "Choose what we email you about." },
    { property: "divided", default: true },
    { property: "showSaveBar", default: false },
  ],
  rules: [TITLE_REQUIRED("Settings sections", "Notifications")],
};

export const CREATE_EDIT_FORM: ComponentDefinition = {
  id: "create-edit-form",
  name: "Create / edit form",
  level: "complex",
  family: "forms",
  reactExport: "CreateEditForm",
  composes: ["alert", "button", "date-picker", "form-field", "link", "radio-group", "success-confirmation", "switch", "textarea", "validation-message"],
  status: "beta",
  description:
    "Create or edit form built from field descriptions in titled fieldsets. Submitting validates every field: inline messages plus an error summary at the top (role=\"alert\", focused, \"There are 2 problems\", links that move focus to each field); a promise from onSubmit shows the saving state, then a success confirmation. An empty title uses the mode's title.",
  element: "form",
  interactive: false,
  capabilities: ["validation", "error-summary", "heading-level", "async", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Form heading (empty: \"Create project\" / \"Edit project\")", accepts: ["text"], min: 0, max: 1 },
    { name: "description", description: "What the form is for", accepts: ["text"], min: 0, max: 1 },
    { name: "fields", description: "Fields grouped in sections (defaults to a project form)", accepts: ["input", "textarea", "select", "radio-group", "switch", "date-picker"], min: 0, max: 24 },
  ],
  states: ["default", "focus-visible", "error", "loading", "success"],
  variants: ["formMode", "size"],
  properties: [
    { property: "formMode", default: "create" },
    { property: "title", default: "" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "" },
    { property: "size", default: "md" },
    { property: "loading", default: false },
  ],
  rules: [],
};

export const WIZARD: ComponentDefinition = {
  id: "wizard",
  name: "Wizard / multi-step flow",
  level: "complex",
  family: "forms",
  reactExport: "Wizard",
  composes: ["button", "description-list", "progress-stepper", "success-confirmation", "validation-message"],
  status: "beta",
  description:
    "Multi-step flow: a ProgressStepper, the current step's content and Back / Next / Finish. Next runs the step's validation and stays put with a message; each step change moves focus to the step heading and announces \"Step 2 of 4: Workspace\" politely. An optional review step summarises earlier answers; Finish shows a success confirmation.",
  element: "div",
  interactive: false,
  capabilities: ["keyboard", "validation", "live-region", "heading-level", "progress", "async", "direction-aware", "forced-colors"],
  slots: [
    { name: "title", description: "Flow heading", accepts: ["text"], min: 1, max: 1 },
    { name: "description", description: "What finishing achieves", accepts: ["text"], min: 0, max: 1 },
    { name: "steps", description: "Step content (defaults to a four-step onboarding)", accepts: ["input", "textarea", "radio-group", "switch", "select", "date-picker", "text"], min: 0, max: 8 },
  ],
  states: ["default", "focus-visible", "error", "loading", "success"],
  variants: [],
  properties: [
    { property: "shape", default: "inherit", binds: SHAPE_BINDS, inheritable: true },
    { property: "title", default: "Set up your workspace" },
    { property: "headingLevel", default: "h2" },
    { property: "description", default: "" },
    { property: "currentStep", default: 1 },
  ],
  rules: [TITLE_REQUIRED("Wizards", "Set up your workspace")],
};

export const COMPLEX_FORMS: readonly ComponentDefinition[] = [DATE_PICKER, DATE_RANGE_PICKER, SETTINGS_SECTION, CREATE_EDIT_FORM, WIZARD];
