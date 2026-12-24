import { SHARED_LEVEL_PROPERTIES } from "./shared.js";
import { PRIMITIVES_LAYOUT_PROPERTIES } from "./primitives-layout.js";
import { PRIMITIVES_FORMS_PROPERTIES } from "./primitives-forms.js";
import { PRIMITIVES_DISPLAY_PROPERTIES } from "./primitives-display.js";
import { PRIMITIVES_NAVIGATION_PROPERTIES } from "./primitives-navigation.js";
import { COMPOSITES_PROPERTIES } from "./composites.js";
import { COMPOSITES_FEEDBACK_PROPERTIES } from "./composites-feedback.js";
import { COMPLEX_NAVIGATION_PROPERTIES } from "./complex-navigation.js";
import { COMPLEX_DATA_PROPERTIES } from "./complex-data.js";
import { COMPLEX_FORMS_PROPERTIES } from "./complex-forms.js";
import { TEMPLATES_PROPERTIES } from "./templates.js";

export { SHARED_LEVEL_PROPERTIES };

export const LEVEL_PROPERTIES = [
  ...SHARED_LEVEL_PROPERTIES,
  ...PRIMITIVES_LAYOUT_PROPERTIES,
  ...PRIMITIVES_FORMS_PROPERTIES,
  ...PRIMITIVES_DISPLAY_PROPERTIES,
  ...PRIMITIVES_NAVIGATION_PROPERTIES,
  ...COMPOSITES_PROPERTIES,
  ...COMPOSITES_FEEDBACK_PROPERTIES,
  ...COMPLEX_NAVIGATION_PROPERTIES,
  ...COMPLEX_DATA_PROPERTIES,
  ...COMPLEX_FORMS_PROPERTIES,
  ...TEMPLATES_PROPERTIES,
];
