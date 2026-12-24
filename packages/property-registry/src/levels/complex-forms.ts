import type { PropertyDefinition } from "../index.js";
import { seg } from "../options.js";

/** Properties first introduced by this family. Reuse existing properties wherever possible. */
export const COMPLEX_FORMS_PROPERTIES: readonly PropertyDefinition[] = [
  {
    id: "confirmSelection",
    kind: "boolean",
    control: "toggle",
    group: "behavior",
    affects: "behavior",
    label: "Apply / Cancel",
    description: "Keep calendar picks as a draft until Apply; Cancel or Escape discards them. Off: the range applies as soon as the end date is picked.",
  },
  {
    id: "showSaveBar",
    kind: "boolean",
    control: "toggle",
    group: "state",
    affects: "behavior",
    label: "Unsaved changes",
    description: "Start with the save bar showing (\"You have unsaved changes\" with Discard and Save); it also appears whenever a setting changes.",
  },
  {
    id: "formMode",
    kind: "enum",
    control: "segmented",
    group: "content",
    affects: "content",
    label: "Mode",
    description: "Create a new record or edit an existing one: changes the default title, the submit label and the success message.",
    options: seg("create", "edit"),
  },
];
