import type { StorybookConfig } from "@storybook/react-vite";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/**
 * Eden Mountain page prototypes and Solid Studio components. The manager and Studio addon use
 * React, while Solid components render in a same-origin preview document to isolate their
 * custom-element registry and source CSS. Packages are consumed from built `dist` output.
 */
const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: { name: "@storybook/react-vite", options: {} },
  core: { disableTelemetry: true },
  // The Studio panel replaces Controls, and its canvas draws its own measurements and grid.
  features: { controls: false, measure: false, backgrounds: false },
  typescript: { reactDocgen: false },
  // Storybook reads this function from source and evaluates it as plain JavaScript, so it must stay
  // self-contained and free of type annotations; default values give TypeScript the parameter types.
  // Every design system follows the layout of Design Systems/Solid; see docs/DESIGN-SYSTEM-ORGANIZATION.md.
  storySorts: [
    // @ts-expect-error Default values only give the parameters types; the real arguments are full index entries.
    (a = { title: "", name: "" }, b = { title: "", name: "" }) => {
      const topLevel = ["Design Systems", "Studio"];
      const systems = ["Solid"];
      // A system's own pages (Overview, and Patterns and Review in Solid) come first, then these folders.
      const sections = ["Patterns", "Review", "Foundations", "Components", "Pages", "Studio"];
      // The seven levels of the Studio, from foundations to full pages.
      const studioLevels = ["Overview", "1 Foundations", "2 Primitives", "3 Composites", "4 Complex components", "5 Patterns", "6 Templates", "7 Pages", "Quality", "Archive"];
      // Primitive groups, from actions to utilities.
      const primitiveGroups = ["Actions", "Form controls", "Form text", "Display", "Feedback", "Overlays and behaviour", "Lists and navigation", "Utility"];
      const compositeGroups = ["Actions", "Form controls", "Display", "Feedback", "Overlays and behaviour", "Lists and navigation"];
      const complexGroups = ["Actions", "Forms and workflows", "Date and time", "Data and content", "Overlays and behaviour", "Lists and navigation"];
      const byList = (list = [""], x = "", y = "") => {
        const i = list.indexOf(x);
        const j = list.indexOf(y);
        if (i === -1 && j === -1) return null;
        return (i === -1 ? list.length : i) - (j === -1 ? list.length : j);
      };
      const pathA = a.title.split("/");
      const pathB = b.title.split("/");
      for (let depth = 0; depth < Math.max(pathA.length, pathB.length); depth++) {
        const x = pathA[depth];
        const y = pathB[depth];
        if (x === y) continue;
        // A folder's own stories come before its subfolders.
        if (x === undefined) return -1;
        if (y === undefined) return 1;
        const root = pathA[0];
        let result = null;
        if (depth === 0) result = byList(topLevel, x, y);
        else if (root === "Studio" && depth === 1) result = byList(studioLevels, x, y);
        else if (root === "Studio" && depth === 2 && pathA[1] === "2 Primitives") result = byList(primitiveGroups, x, y);
        else if (root === "Studio" && depth === 2 && pathA[1] === "3 Composites") result = byList(compositeGroups, x, y);
        else if (root === "Studio" && depth === 2 && pathA[1] === "4 Complex components") result = byList(complexGroups, x, y);
        else if (root === "Design Systems" && depth === 1) result = byList(systems, x, y);
        else if (root === "Design Systems" && depth === 2) result = byList(sections, x, y);
        return result ?? x.localeCompare(y, "en", { numeric: true, sensitivity: "base" });
      }
      // Within a component: Docs, then Playground, then its named variants alphabetically.
      const lead = (name = "") => ["Docs", "Playground"].indexOf(name);
      const leadA = lead(a.name);
      const leadB = lead(b.name);
      if (leadA !== -1 || leadB !== -1) return (leadA === -1 ? 2 : leadA) - (leadB === -1 ? 2 : leadB);
      return a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" });
    },
  ],
  // Bundled webfonts are referenced as ./fonts/* relative to the preview document.
  staticDirs: [
    { from: "../../../packages/typography-engine/fonts", to: "/fonts" },
    { from: "../../../solid-design-system/assets/fonts", to: "/fonts/solid" },
    { from: "../../../src/fonts/Raleway", to: "/fonts/eden" },
  ],
  viteFinal: async (viteConfig) => {
    const nativePreview = fileURLToPath(new URL("../native-preview.html", import.meta.url));
    const nativePreviewModule = fileURLToPath(new URL("../../../src/showcase/preview.js", import.meta.url));
    viteConfig.plugins ??= [];
    const nativePreviewPlugin: Plugin = {
      name: "uxms-native-design-system-preview",
      enforce: "post",
      config(resolved, { command }) {
        if (command !== "build") return;
        const input = resolved.build?.rollupOptions?.input;
        resolved.build ??= {};
        resolved.build.rollupOptions ??= {};
        resolved.build.rollupOptions.input = Array.isArray(input)
          ? [...input, nativePreview]
          : typeof input === "string"
            ? [input, nativePreview]
            : { ...(input ?? {}), systemPreview: nativePreview };
      },
      configureServer(server) {
        server.middlewares.use(async (request, response, next) => {
          if (request.url?.split("?")[0] !== "/native-preview.html") return next();
          try {
            // The production HTML is two directories below the repository root. In dev it is
            // served at `/native-preview.html`, so give Vite an explicit filesystem module URL.
            const source = (await readFile(nativePreview, "utf8")).replace(
              "../../src/showcase/preview.js",
              `/@fs/${nativePreviewModule}`,
            );
            const html = await server.transformIndexHtml("/native-preview.html", source);
            response.setHeader("Content-Type", "text/html");
            response.end(html);
          } catch (error) {
            next(error as Error);
          }
        });
      },
    };
    viteConfig.plugins.push(nativePreviewPlugin);
    viteConfig.resolve ??= {};
    viteConfig.resolve.dedupe = [...new Set([...(viteConfig.resolve.dedupe ?? []), "lit", "lit-html", "lit-element"])];
    return viteConfig;
  },
};

export default config;
