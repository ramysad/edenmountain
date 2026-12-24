import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
const config = {
  stories: [
    "../src/docs/Introduction.mdx",
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)",
  ],
  storySorts: [{
    order: [
      "00 Dashboard", "Design Systems", ["Solid", ["Overview", "Foundations", ["Typography", "Colors", "Spacing", "Radius", "Borders", "Shadows", "Overlays"], "Components", ["Button", "Input", "*"], "Patterns", "Review"]], "Core Components", "Design System",
      "Example",
    ],
  }],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: {
    name: "@storybook/web-components-vite",
    options: {},
  },
  viteFinal: async (config) => {
    const entry = fileURLToPath(new URL("../src/showcase/preview.html", import.meta.url));
    config.plugins ??= [];
    config.plugins.push({
      name: "design-system-native-preview",
      enforce: "post",
      config(viteConfig, { command }) {
        if (command !== "build") return;
        const input = viteConfig.build.rollupOptions.input;
        viteConfig.build.rollupOptions.input = Array.isArray(input) ? [...input, entry]
          : typeof input === "string" ? [input, entry] : { ...input, systemPreview: entry };
      },
      configureServer(server) {
        server.middlewares.use(async (request, response, next) => {
          if (request.url?.split("?")[0] !== "/src/showcase/preview.html") return next();
          try {
            const html = await server.transformIndexHtml("/src/showcase/preview.html", await readFile(entry, "utf8"));
            response.setHeader("Content-Type", "text/html"); response.end(html);
          } catch (error) { next(error); }
        });
      },
    });
    config.resolve ??= {};
    config.resolve.dedupe = [...new Set([...(config.resolve.dedupe ?? []), "lit", "lit-html", "lit-element"])];
    return config;
  },
};

export default config;