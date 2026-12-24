import { defineConfig } from "vitest/config";

// Unit and component tests for the workspace. Packages resolve to their built `dist` output, so run
// `npm run build:packages` first (studio:test does).
export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.{ts,tsx}", "apps/*/test/**/*.test.{ts,tsx}"],
    environment: "node",
    // Node 25+ defines its own global localStorage/sessionStorage (undefined without --localstorage-file), which shadows
    // jsdom's Storage in jsdom tests. Turn Node's off so component tests get jsdom's.
    execArgv: ["--no-experimental-webstorage"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      reportsDirectory: ".artifacts/coverage",
      reportOnFailure: true,
    },
  },
});
