// Visual regression for the Studio Storybook.
//
//   node scripts/visual-regression.mjs --local [--browser chromium|firefox|webkit] [--update] [--strict]
//
// Screenshots every Studio story in each scenario and compares it with
// test/visual-baselines/<platform>-<browser>/<story>--<scenario>.png. Baselines are per platform
// and browser because font rasterisation differs. Missing baselines are written and reported as
// "new" (a failure only with --strict); --update rewrites every baseline. Diffs go to .artifacts/visual/.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium, firefox, webkit } from "playwright";
import { serveStorybook } from "./serve-storybook.mjs";
import { compareImages } from "./visual-compare.mjs";

const { values } = parseArgs({
  options: {
    local: { type: "boolean", default: false },
    url: { type: "string" },
    browser: { type: "string", default: process.env.UXMS_BROWSER ?? "chromium" },
    update: { type: "boolean", default: false },
    strict: { type: "boolean", default: false },
    filter: { type: "string", default: "^studio-(overview|[1-7]-)" },
  },
});

const engines = { chromium, firefox, webkit };
const engine = engines[values.browser];
if (!engine) throw new Error(`Unknown browser "${values.browser}"`);

export const SCENARIOS = [
  { id: "corporate-light", globals: "uxmsTheme:corporate;uxmsMode:light;uxmsMotion:reduce" },
  { id: "luxury-dark", globals: "uxmsTheme:luxury;uxmsMode:dark;uxmsMotion:reduce" },
];

const target = `${process.platform}-${values.browser}`;
const baselineDir = join("test/visual-baselines", target);
const outDir = join(".artifacts/visual", target);
const local = values.local ? await serveStorybook() : null;
const base = local?.origin ?? values.url ?? "http://127.0.0.1:6011";

const index = await (await fetch(`${base}/index.json`)).json();
const pattern = new RegExp(values.filter);
const stories = Object.values(index.entries).filter((entry) => entry.type === "story" && pattern.test(entry.id));
const browser = await engine.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 });
const results = [];
await mkdir(baselineDir, { recursive: true });
await mkdir(outDir, { recursive: true });

try {
  for (const story of stories) {
    for (const scenario of SCENARIOS) {
      const name = `${story.id}--${scenario.id}`;
      await page.goto(`${base}/iframe.html?id=${story.id}&viewMode=story&globals=${scenario.globals}`);
      await page.waitForFunction(() => document.body.classList.contains("sb-show-main") || document.body.classList.contains("sb-show-errordisplay"), null, { timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      // Hide the text caret and any focus left by the previous story so captures are stable.
      await page.addStyleTag({ content: "*,*::before,*::after{caret-color:transparent!important;transition:none!important;animation:none!important}" });
      await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
      const actual = await page.locator("#storybook-root").screenshot({ animations: "disabled" });
      const baselinePath = join(baselineDir, `${name}.png`);
      if (values.update || !existsSync(baselinePath)) {
        await writeFile(baselinePath, actual);
        results.push({ name, status: values.update ? "updated" : "new" });
        continue;
      }
      const comparison = compareImages(await readFile(baselinePath), actual);
      if (comparison.status !== "match") {
        await writeFile(join(outDir, `${name}.actual.png`), actual);
        if (comparison.diff) await writeFile(join(outDir, `${name}.diff.png`), comparison.diff);
      }
      results.push({ name, status: comparison.status, detail: comparison.detail });
    }
  }
} finally {
  await browser.close();
  await local?.close();
}

const summary = Object.fromEntries(["match", "changed", "size-changed", "new", "updated"].map((s) => [s, results.filter((r) => r.status === s).length]));
await writeFile(join(outDir, "results.json"), `${JSON.stringify({ target, summary, results }, null, 2)}\n`);
for (const r of results.filter((r) => r.status !== "match")) console.log(`${r.status.toUpperCase()} ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
console.log(JSON.stringify({ target, stories: stories.length, scenarios: SCENARIOS.length, ...summary }));
if (summary.changed || summary["size-changed"] || (values.strict && summary.new)) process.exitCode = 1;
