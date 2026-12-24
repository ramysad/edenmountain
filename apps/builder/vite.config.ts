import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { parseStudioCatalog } from "./src/model/studio-catalog.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const repo = resolve(root, "../..");
const studio = resolve(repo, "apps/storybook-studio");

/** Same font folders the Studio Storybook serves, so `fontBaseUrl: "./fonts/"` resolves identically. */
const FONT_DIRS = [
  { prefix: "/fonts/solid/", dir: resolve(repo, "solid-design-system/assets/fonts"), out: "fonts/solid" },
  { prefix: "/fonts/", dir: resolve(repo, "packages/typography-engine/fonts"), out: "fonts" },
];
const FONT_TYPES: Record<string, string> = { ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf" };

function designSystemFonts(): Plugin {
  let outDir = resolve(root, "dist");
  return {
    name: "uxms-builder-fonts",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path: string;
        try {
          path = decodeURIComponent((req.url ?? "").split("?")[0] ?? "");
        } catch {
          return next();
        }
        const entry = FONT_DIRS.find((candidate) => path.startsWith(candidate.prefix));
        if (!entry) return next();
        const file = resolve(entry.dir, path.slice(entry.prefix.length));
        const type = FONT_TYPES[extname(file).toLowerCase()];
        // Only font files inside the font folder (no traversal, no other file types).
        if (!type || !file.startsWith(`${entry.dir}${sep}`) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader("content-type", type);
        res.setHeader("cache-control", "no-cache");
        createReadStream(file).pipe(res);
      });
    },
    async writeBundle() {
      for (const entry of FONT_DIRS) {
        if (!existsSync(entry.dir)) continue;
        await mkdir(resolve(outDir, entry.out), { recursive: true });
        await cp(entry.dir, resolve(outDir, entry.out), { recursive: true, filter: (source) => statSync(source).isDirectory() || Boolean(FONT_TYPES[extname(source).toLowerCase()]) });
      }
    },
  };
}

/** Studio story files, without the source-owned systems' native stories (they are not part of the Studio catalog). */
function storyFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "native" ? [] : storyFiles(path);
    return entry.name.endsWith(".stories.tsx") ? [path] : [];
  });
}

const CATALOG_ID = "virtual:uxms-studio-catalog";

/** The Add panel mirrors the Studio sidebar, read from the Studio's own story titles and sidebar sort. */
function studioCatalog(): Plugin {
  return {
    name: "uxms-studio-catalog",
    resolveId(id) {
      return id === CATALOG_ID ? `\0${CATALOG_ID}` : undefined;
    },
    load(id) {
      if (id !== `\0${CATALOG_ID}`) return undefined;
      const sort = resolve(studio, ".storybook/main.ts");
      const manager = resolve(studio, ".storybook/manager.js");
      const stories = storyFiles(resolve(studio, "stories"));
      for (const file of [sort, manager, ...stories]) this.addWatchFile(file);
      const catalog = parseStudioCatalog({
        sort: readFileSync(sort, "utf8"),
        manager: readFileSync(manager, "utf8"),
        stories: stories.map((file) => ({ file, source: readFileSync(file, "utf8") })),
      });
      if (!catalog.levels.length || !Object.keys(catalog.components).length) this.warn("The Studio sidebar could not be read; the Add panel falls back to registry levels.");
      return `export default ${JSON.stringify(catalog)};`;
    },
  };
}

export default defineConfig({
  root,
  base: "./",
  esbuild: { jsx: "automatic" },
  plugins: [designSystemFonts(), studioCatalog()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: { builder: resolve(root, "index.html"), canvas: resolve(root, "canvas.html"), site: resolve(root, "site.html") } },
  },
  server: { host: "127.0.0.1", port: 6030, strictPort: true },
  preview: { host: "127.0.0.1", port: 6030, strictPort: true },
});
