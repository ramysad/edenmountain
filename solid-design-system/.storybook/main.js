// File: .storybook/main.js
export default {
  stories: [
    "../src/**/*.stories.@(js|jsx|ts|tsx)",
    "../src/docs/**/*.mdx",
  ],
  addons: [
    "@storybook/addon-essentials",
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
  ],
  framework: {
    name: "@storybook/web-components-vite",
    options: {},
  },
  docs: {
    autodocs: "tag",
    defaultName: "Documentation",
  },
};
