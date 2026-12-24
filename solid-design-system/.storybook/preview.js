// File: .storybook/preview.js

// 🛑 INITIAL_VIEWPORTS import removed to hide defaults

import "../build/css/variables.css";
import "../src/styles/theme.css";
import colorTokens from "../tokens/color.json";
import { generateThemeCSS } from "../src/utils/theme-parser.js";
import {
  applyFoundationOverrides,
  readFoundationOverrides,
} from "../src/utils/foundation-preferences.js";

const lightThemeVars = generateThemeCSS(colorTokens, "light");
const darkThemeVars = generateThemeCSS(colorTokens, "dark");

const toCssString = (vars) =>
  Object.entries(vars)
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");

const styleTag = document.createElement("style");
document.head.appendChild(styleTag);

// Curated breakpoints with 'type' properties mapped to Storybook's native UI icons
const customViewports = {
  mobileMin: {
    name: "Small mobile",
    styles: { width: "320px", height: "568px" },
    type: "mobile",
  },
  mobileMax: {
    name: "Large mobile",
    styles: { width: "414px", height: "896px" },
    type: "mobile",
  },
  tablet: {
    name: "Tablet",
    styles: { width: "768px", height: "1024px" },
    type: "tablet",
  },
  desktop: {
    name: "Desktop",
    styles: { width: "1024px", height: "768px" },
    type: "desktop",
  },
  desktopLarge: {
    name: "Large Desktop",
    styles: { width: "1440px", height: "900px" },
    type: "desktop",
  },
};

const preview = {
  parameters: {
    viewport: {
      // Replaced the merged object with strictly your custom viewports
      viewports: customViewports,
      defaultViewport: "responsive",
    },
    controls: {
      matchers: { color: /(background|color)$/i, date: /Date$/i },
    },
  },
  globalTypes: {
    theme: {
      name: "Theme Mode",
      defaultValue: "light",
      toolbar: { icon: "mirror", items: ["light", "dark"], dynamicTitle: true },
    },
    locale: {
      name: "Locale",
      defaultValue: "en",
      toolbar: { icon: "globe", items: ["en", "ar"], dynamicTitle: true },
    },
    typeRatio: {
      name: "Type Scale",
      description: "Global typography scale ratio",
      defaultValue: "1.250",
      toolbar: {
        icon: "paragraph",
        items: [
          { value: "1.067", title: "Minor Third (1.067)" },
          { value: "1.125", title: "Major Third (1.125)" },
          { value: "1.200", title: "Minor Fourth (1.200)" },
          { value: "1.250", title: "Major Fourth (1.250)" },
          { value: "1.333", title: "Perfect Fourth (1.333)" },
          { value: "1.414", title: "Augmented Fourth (1.414)" },
          { value: "1.500", title: "Perfect Fifth (1.500)" },
          { value: "1.618", title: "Golden Ratio (1.618)" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (story, context) => {
      const root = document.documentElement;
      const { theme, locale, typeRatio } = context.globals;

      root.setAttribute("data-theme", theme);
      root.setAttribute("lang", locale);
      root.setAttribute("dir", locale === "ar" ? "rtl" : "ltr");

      root.style.setProperty("--font-ratio-active", typeRatio);

      const activeVars = theme === "dark" ? darkThemeVars : lightThemeVars;
      styleTag.innerHTML = `:root { ${toCssString(activeVars)} }`;
      applyFoundationOverrides(readFoundationOverrides(), root);

      return story();
    },
  ],
};

export default preview;
