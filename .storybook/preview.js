import "../src/styles/theme.css";
import { designSystemDecorator, designSystemGlobalTypes, designSystemInitialGlobals } from "./design-system-globals.js";

const preview = {
  tags: ["autodocs"],
  initialGlobals: { ...designSystemInitialGlobals, iconLibrary: "brand" },
  globalTypes: {
    ...designSystemGlobalTypes,
    iconLibrary: {
      name: "Icon library",
      description: "Choose the active icon family across the design system",
      toolbar: {
        icon: "circlehollow",
        items: [
          { value: "brand", title: "Brand icons" },
          { value: "lucide", title: "Lucide" },
          { value: "fontawesome", title: "Font Awesome Free" },
          { value: "heroicons", title: "Heroicons" },
          { value: "tabler", title: "Tabler Icons" },
          { value: "phosphor", title: "Phosphor" },
          { value: "bootstrap", title: "Bootstrap Icons" },
          { value: "material-symbols", title: "Material Symbols" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (story, context) => {
      const library = !context.globals.iconLibrary || context.globals.iconLibrary === "brand" ? "phosphor" : context.globals.iconLibrary;
      if (document.documentElement.dataset.iconLibrary !== library) {
        document.documentElement.dataset.iconLibrary = library;
        window.dispatchEvent(new CustomEvent("solid-icon-library-change", {
          detail: { library },
        }));
      }

      return context.parameters.showcase ? story() : designSystemDecorator(story, context);
    },
  ],
  parameters: {
  },
};

export default preview;