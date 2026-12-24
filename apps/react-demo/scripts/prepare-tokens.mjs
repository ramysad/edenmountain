// Exports the token CSS this app consumes. Uses the live published release from the configuration
// server's data directory when there is one, otherwise the checked-in sample configuration.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createDefaultStudioContext, exportCss, importConfigurationJson } from "@uxms/configuration-compiler";
import { validateConfiguration } from "@uxms/validation-engine";

const here = dirname(fileURLToPath(import.meta.url));
const appDir = join(here, "..");
const repo = join(appDir, "../..");

export function sourceConfiguration() {
  const published = join(repo, "configurations/studio/published/configuration.json");
  const path = existsSync(published) ? published : join(appDir, "src/configuration.json");
  return { path, configuration: importConfigurationJson(readFileSync(path, "utf8")) };
}

export function buildTokens(configuration) {
  const ctx = createDefaultStudioContext();
  const errors = validateConfiguration(configuration, ctx).filter((issue) => issue.severity === "error");
  if (errors.length) throw new Error(`Configuration is invalid:\n${errors.map((e) => `- ${e.path}: ${e.message}`).join("\n")}`);
  return exportCss(configuration, ctx, { generator: "UX/UI Master Studio React demo" });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { path, configuration } = sourceConfiguration();
  const out = join(appDir, "public/uxms");
  mkdirSync(join(out, "fonts"), { recursive: true });
  writeFileSync(join(out, "tokens.css"), buildTokens(configuration));
  writeFileSync(join(appDir, "src/active-configuration.json"), `${JSON.stringify(configuration, null, 2)}\n`);
  const fonts = join(repo, "packages/typography-engine/fonts");
  for (const file of readdirSync(fonts)) copyFileSync(join(fonts, file), join(out, "fonts", file));
  console.log(`Exported tokens from ${path.replace(`${repo}/`, "")} to apps/react-demo/public/uxms/tokens.css`);
}
