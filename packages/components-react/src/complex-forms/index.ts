import type { ComponentType } from "react";
import { CreateEditForm } from "./CreateEditForm.js";
import { DatePicker } from "./DatePicker.js";
import { DateRangePicker } from "./DateRangePicker.js";
import { SettingsSection } from "./SettingsSection.js";
import { Wizard } from "./Wizard.js";

export { DatePicker, DEFAULT_DATE_PICKER_MESSAGES, type DatePickerChangeDetail, type DatePickerMessages, type DatePickerProps } from "./DatePicker.js";
export {
  DateRangePicker,
  DEFAULT_DATE_RANGE_PICKER_MESSAGES,
  getDefaultDateRangePresets,
  type DateRangePickerChangeDetail,
  type DateRangePickerMessages,
  type DateRangePickerProps,
  type DateRangePreset,
  type DateRangeValue,
} from "./DateRangePicker.js";
export { SettingsRow, SettingsSection, type SettingsItem, type SettingsRowControl, type SettingsRowControlProps, type SettingsRowProps, type SettingsSectionProps } from "./SettingsSection.js";
export {
  CreateEditForm,
  DEFAULT_CREATE_EDIT_FORM_SECTIONS,
  type CreateEditFormField,
  type CreateEditFormFieldType,
  type CreateEditFormMode,
  type CreateEditFormOption,
  type CreateEditFormProblem,
  type CreateEditFormProps,
  type CreateEditFormSection,
  type CreateEditFormValue,
  type CreateEditFormValues,
} from "./CreateEditForm.js";
export { Wizard, DEFAULT_WIZARD_STEPS, DEFAULT_WIZARD_VALUES, type WizardApi, type WizardProps, type WizardStep, type WizardSummaryItem, type WizardValue, type WizardValues } from "./Wizard.js";
export { formatDateInput, getDateInputPattern, parseDateInput, type DateInputPattern } from "./dates.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const COMPLEX_FORMS_RENDERERS: Record<string, ComponentType<any>> = {
  "date-picker": DatePicker,
  "date-range-picker": DateRangePicker,
  "settings-section": SettingsSection,
  "create-edit-form": CreateEditForm,
  wizard: Wizard,
};
