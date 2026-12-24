import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// No React plugin is needed: esbuild's automatic JSX runtime compiles the TSX.
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  esbuild: { jsx: "automatic" },
  build: { outDir: "dist", emptyOutDir: true },
  server: { host: "127.0.0.1", port: 6020 },
});
