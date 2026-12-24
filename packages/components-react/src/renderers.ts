import type { ComponentType } from "react";
import { Button } from "./Button.js";
import { Calendar } from "./Calendar.js";
import { Card } from "./Card.js";
import { Checkbox } from "./Checkbox.js";
import { DataTable } from "./DataTable.js";
import { Dialog } from "./Dialog.js";
import { Input } from "./Input.js";
import { Select } from "./Select.js";
import { Tabs } from "./Tabs.js";
import { PRIMITIVES_LAYOUT_RENDERERS } from "./primitives-layout/index.js";
import { PRIMITIVES_FORMS_RENDERERS } from "./primitives-forms/index.js";
import { PRIMITIVES_DISPLAY_RENDERERS } from "./primitives-display/index.js";
import { PRIMITIVES_NAVIGATION_RENDERERS } from "./primitives-navigation/index.js";
import { COMPOSITES_RENDERERS } from "./composites/index.js";
import { COMPOSITES_FEEDBACK_RENDERERS } from "./composites-feedback/index.js";
import { COMPLEX_NAVIGATION_RENDERERS } from "./complex-navigation/index.js";
import { COMPLEX_DATA_RENDERERS } from "./complex-data/index.js";
import { COMPLEX_FORMS_RENDERERS } from "./complex-forms/index.js";
import { TEMPLATES_RENDERERS } from "./templates/index.js";

/** Registry component id → React component. */
export const COMPONENT_RENDERERS: Record<string, ComponentType<any>> = {
  button: Button,
  input: Input,
  card: Card,
  checkbox: Checkbox,
  select: Select,
  dialog: Dialog,
  tabs: Tabs,
  table: DataTable,
  calendar: Calendar,
  ...PRIMITIVES_LAYOUT_RENDERERS,
  ...PRIMITIVES_FORMS_RENDERERS,
  ...PRIMITIVES_DISPLAY_RENDERERS,
  ...PRIMITIVES_NAVIGATION_RENDERERS,
  ...COMPOSITES_RENDERERS,
  ...COMPOSITES_FEEDBACK_RENDERERS,
  ...COMPLEX_NAVIGATION_RENDERERS,
  ...COMPLEX_DATA_RENDERERS,
  ...COMPLEX_FORMS_RENDERERS,
  ...TEMPLATES_RENDERERS,
};
