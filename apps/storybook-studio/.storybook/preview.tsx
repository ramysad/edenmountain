import type { Preview } from "@storybook/react";
import { studioGlobalTypes, studioInitialGlobals, studioPreviewArgs, studioPreviewArgTypes, withStudio } from "@uxms/storybook-addon-studio/preview";
import "@uxms/components-react/styles.css";
import "./preview.css";

const storybookViewports = {
  mobile: { name: "Mobile · 375", styles: { width: "375px", height: "812px" }, type: "mobile" },
  tablet: { name: "Tablet · 768", styles: { width: "768px", height: "1024px" }, type: "tablet" },
  desktop: { name: "Desktop · 1440", styles: { width: "1440px", height: "900px" }, type: "desktop" },
} as const;

const preview: Preview = {
  globalTypes: studioGlobalTypes,
  initialGlobals: { backgrounds: { value: undefined, grid: false }, ...studioInitialGlobals },
  args: studioPreviewArgs,
  argTypes: studioPreviewArgTypes,
  argTypesEnhancers: [
    ({ argTypes }) => Object.fromEntries(Object.entries(argTypes).map(([key, type]) =>
      key === "studioDevice" || key === "viewport" || type.name === "Viewport"
        ? [key, { ...type, control: false, table: { ...type.table, disable: true } }]
        : [key, type])),
  ],
  decorators: [withStudio],
  parameters: {
    layout: "fullscreen",
    controls: { expanded: true, sort: "none" },
    backgrounds: { disable: true },
    viewport: {
      viewports: storybookViewports,
      options: storybookViewports,
    },
    a11y: { test: "error" },
  },
};

export default preview;
