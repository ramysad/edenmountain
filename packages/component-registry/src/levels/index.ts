import { PRIMITIVES_LAYOUT } from "./primitives-layout.js";
import { PRIMITIVES_FORMS } from "./primitives-forms.js";
import { PRIMITIVES_DISPLAY } from "./primitives-display.js";
import { PRIMITIVES_NAVIGATION } from "./primitives-navigation.js";
import { COMPOSITES } from "./composites.js";
import { COMPOSITES_FEEDBACK } from "./composites-feedback.js";
import { COMPLEX_NAVIGATION } from "./complex-navigation.js";
import { COMPLEX_DATA } from "./complex-data.js";
import { COMPLEX_FORMS } from "./complex-forms.js";
import { TEMPLATES } from "./templates.js";

export { PRIMITIVES_LAYOUT, PRIMITIVES_FORMS, PRIMITIVES_DISPLAY, PRIMITIVES_NAVIGATION, COMPOSITES, COMPOSITES_FEEDBACK, COMPLEX_NAVIGATION, COMPLEX_DATA, COMPLEX_FORMS, TEMPLATES };

export const LEVEL_COMPONENTS = [
  ...PRIMITIVES_LAYOUT,
  ...PRIMITIVES_FORMS,
  ...PRIMITIVES_DISPLAY,
  ...PRIMITIVES_NAVIGATION,
  ...COMPOSITES,
  ...COMPOSITES_FEEDBACK,
  ...COMPLEX_NAVIGATION,
  ...COMPLEX_DATA,
  ...COMPLEX_FORMS,
  ...TEMPLATES,
];
