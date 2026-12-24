/** One registry drives catalog entries, showcase routes and isolated previews. */
export const systems = [
  {
    id: "solid", title: "Solid Design System", initials: "SD", accent: "#2563eb",
    description: "Context-driven foundations, flexible controls and expressive typography.",
    source: "solid-design-system", storyId: "design-systems-solid--showcase",
    buttonTag: "solid-button", inputTag: "solid-input", iconTag: "solid-icon",
    appearances: { filled: "primary", outlined: "secondary", ghost: "ghost" },
    contexts: ["brand", "secondary", "tertiary", "system", "neutral", "success", "warning", "danger", "focus"],
    iconWeights: ["thin", "light", "regular", "bold", "fill", "duotone"],
    nativeComponents: ["Button", "Icon button", "Button group", "Input", "Icon", "Typography"],
  },
];
export const getSystem = (id) => systems.find((system) => system.id === id) || systems[0];
export const showcaseUrl = (system, base = window.location.href) => {
  const url = new URL(".", base);
  url.searchParams.set("path", `/story/${system.storyId}`);
  return url.href;
};
export const sections = ["Overview", "Foundations", "Components", "Patterns", "Review"];
export const componentViews = ["appearances", "sizes", "padding", "contexts", "icons", "states", "content", "field-states", "field-sizes", "field-icons", "direction", "accessibility"];
export const defaultSettings = {
  theme: "light", canvas: "default", locale: "en", viewport: "fluid", baseSize: "16", ratio: "brand",
  fontWeights: {},
  font: "brand", fontInformative: "", fontExpressive: "", fontArabicInformative: "", fontArabicExpressive: "", density: "comfortable", radius: "brand", component: "Button",
  size: "medium", padding: "auto", appearance: "filled", context: "brand",
  leading: true, trailing: false, leadingIcon: "plus", trailingIcon: "arrow-right",
  iconLibrary: "brand", iconWeight: "regular", state: "default", fieldState: "default", motion: "system", type: "email",
  label: "Save changes", fieldLabel: "Email address", helperText: "Use your work email address.", message: "",
};
const enums = {
  theme: ["light", "dark"], canvas: ["default", "white", "warm", "ink"], locale: ["en", "ar"], viewport: ["fluid", "375", "768", "1280"],
  baseSize: ["14", "16", "18", "20"], ratio: ["brand", "1.067", "1.125", "1.2", "1.25", "1.333", "1.414", "1.5", "1.618"],
  font: ["brand", "system", "lato", "arabic", "serif", "mono"], density: ["compact", "comfortable"], radius: ["brand", "square", "soft", "pill"],
  component: [...new Set(["Button group", ...systems.flatMap(system => system.nativeComponents)])], size: ["small", "medium", "large"], padding: ["auto", "small", "medium", "large"],
  appearance: ["filled", "outlined", "ghost"], context: ["brand", "secondary", "tertiary", "system", "neutral", "success", "warning", "danger", "focus"],
  iconLibrary: ["brand", "phosphor", "lucide", "fontawesome", "heroicons", "tabler", "bootstrap", "material-symbols"],
  iconWeight: ["thin", "light", "regular", "bold", "fill", "duotone"], state: ["default", "disabled", "loading"], fieldState: ["default", "error", "warning", "success", "disabled", "readonly"],
  motion: ["system", "reduce", "no-preference"], type: ["text", "email", "url", "tel", "password", "search"],
};
export function normalizeSettings(input = {}) {
  const output = { ...defaultSettings };
  for (const [name, values] of Object.entries(enums)) if (values.includes(String(input[name]))) output[name] = String(input[name]);
  const baselineFont = Number(input.baseSize);
  if (Number.isFinite(baselineFont)) output.baseSize = String(Math.min(32, Math.max(12, Math.round(baselineFont))));
  for (const name of ["leading", "trailing"]) if (typeof input[name] === "boolean") output[name] = input[name];
  if (input.fontWeights && typeof input.fontWeights === "object" && !Array.isArray(input.fontWeights)) {
    output.fontWeights = Object.fromEntries(Object.entries(input.fontWeights).filter(([style, weight]) =>
      /^[a-z0-9-]{1,32}$/.test(style) && Number.isInteger(weight) && Number(weight) >= 100 && Number(weight) <= 1000));
  }
  for (const name of ["label", "fieldLabel", "helperText", "message", "leadingIcon", "trailingIcon"]) if (typeof input[name] === "string") output[name] = input[name].slice(0, 180);
  for (const name of ["fontInformative", "fontExpressive", "fontArabicInformative", "fontArabicExpressive"]) if (typeof input[name] === "string" && /^[\w\s,'"-]{0,120}$/.test(input[name])) output[name] = input[name];
  return output;
}
