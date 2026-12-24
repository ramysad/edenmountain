// Copies non-TypeScript package assets (CSS) into each package's dist after `tsc -b`.
import { appendFileSync, cpSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packagesDir = fileURLToPath(new URL("../packages/", import.meta.url));
for (const name of readdirSync(packagesDir)) {
  const src = join(packagesDir, name, "src");
  if (!existsSync(src)) continue;
  for (const file of readdirSync(src)) {
    if (file.endsWith(".css")) cpSync(join(src, file), join(packagesDir, name, "dist", file));
  }
  // Level family stylesheets (src/styles/*.css) are appended to styles.css so consumers import one file.
  const families = join(src, "styles");
  if (existsSync(families) && existsSync(join(src, "styles.css"))) {
    for (const file of readdirSync(families).filter((f) => f.endsWith(".css")).sort()) {
      appendFileSync(join(packagesDir, name, "dist", "styles.css"), `\n${readFileSync(join(families, file), "utf8")}`);
    }
  }
}
