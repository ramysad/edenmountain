import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

function prepare() {
  const compile = spawnSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-b"], { cwd: root, stdio: "inherit" });
  if (compile.error) throw compile.error;
  if (compile.status !== 0) throw new Error(`TypeScript compilation failed (${compile.signal ?? compile.status})`);
  const assets = spawnSync(process.execPath, [join(root, "scripts/copy-package-assets.mjs")], { cwd: root, stdio: "inherit" });
  if (assets.error) throw assets.error;
  if (assets.status !== 0) throw new Error(`Package asset copy failed (${assets.signal ?? assets.status})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    prepare();
  } catch (error) {
    console.error(`[prepare] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
