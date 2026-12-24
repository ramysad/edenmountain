import type { ComponentType } from "react";
import { FileUpload } from "./FileUpload.js";
import { HelperText } from "./HelperText.js";
import { IconButton } from "./IconButton.js";
import { Label } from "./Label.js";
import { NumberInput } from "./NumberInput.js";
import { Radio } from "./Radio.js";
import { RadioGroup } from "./RadioGroup.js";
import { Slider } from "./Slider.js";
import { Switch } from "./Switch.js";
import { Textarea } from "./Textarea.js";
import { ValidationMessage } from "./ValidationMessage.js";

export * from "./Textarea.js";
export * from "./Radio.js";
export * from "./RadioGroup.js";
export * from "./Switch.js";
export * from "./Slider.js";
export * from "./NumberInput.js";
export * from "./FileUpload.js";
export * from "./Label.js";
export * from "./HelperText.js";
export * from "./ValidationMessage.js";
export * from "./IconButton.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const PRIMITIVES_FORMS_RENDERERS: Record<string, ComponentType<any>> = {
  textarea: Textarea,
  radio: Radio,
  "radio-group": RadioGroup,
  switch: Switch,
  slider: Slider,
  "number-input": NumberInput,
  "file-upload": FileUpload,
  label: Label,
  "helper-text": HelperText,
  "validation-message": ValidationMessage,
  "icon-button": IconButton,
};
