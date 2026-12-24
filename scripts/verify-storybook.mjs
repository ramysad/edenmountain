import { serveStorybook } from "./serve-storybook.mjs";
import { chromium, firefox, webkit } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const local = process.argv[2] === "--local" ? await serveStorybook() : null;
const base = local?.origin || process.argv[2] || "http://127.0.0.1:6011";
const theme = process.argv[3] || "light";
const width = Number(process.argv[4]) || 1440;
// "theme" drives the native showcases; uxmsMode drives the Studio canvas. UXMS_GLOBALS adds more, e.g. "uxmsDir:rtl;uxmsContrast:more".
const extraGlobals = process.env.UXMS_GLOBALS ? `;${process.env.UXMS_GLOBALS}` : "";
const globalsParam = `theme:${theme};uxmsMode:${theme === "dark" ? "dark" : "light"}${extraGlobals}`;
const label = [theme, width, process.env.UXMS_GLOBALS?.replace(/[^a-z0-9]+/gi, "-")].filter(Boolean).join("-");
const index = await (await fetch(`${base}/index.json`)).json();
// UXMS_STORY_FILTER (a regular expression on story ids) re-checks a subset, e.g. "^studio-3-".
const storyFilter = process.env.UXMS_STORY_FILTER ? new RegExp(process.env.UXMS_STORY_FILTER) : null;
const stories = Object.values(index.entries).filter((story) => story.type === "story" && (!storyFilter || storyFilter.test(story.id)));
// UXMS_BROWSER=firefox|webkit runs the same render, axe and overflow checks in another engine.
const browserName = process.env.UXMS_BROWSER || "chromium";
const engine = { chromium, firefox, webkit }[browserName];
if (!engine) throw new Error(`Unknown UXMS_BROWSER "${browserName}"`);
const browser = await engine.launch();
const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: "reduce" });
const require = createRequire(import.meta.url);
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
/**
 * Runs axe in a page or frame. Storybook's a11y addon can still be running its own axe pass after
 * a story renders (seen on slower CI machines), so wait for it instead of failing.
 */
async function runAxe(target, selector, frameLabel) {
  await target.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  return target.evaluate(async ({ selector, tags, frameLabel }) => {
    const root = selector ? document.querySelector(selector) : document;
    for (let attempt = 0; ; attempt++) {
      try {
        const { violations } = await axe.run(root, { runOnly: { type: "tag", values: tags } });
        return violations.map((v) => ({ id: v.id, impact: v.impact, ...(frameLabel ? { frame: frameLabel } : {}), nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) }));
      } catch (error) {
        if (attempt >= 40 || !/already running/i.test(String(error?.message))) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }, { selector, tags: AXE_TAGS, frameLabel });
}
// Accepted findings in source designs, each with its reason (test/storybook-known-findings.json).
// Anything not listed still fails, and listed findings stay in the results file.
const knownFile = new URL("../test/storybook-known-findings.json", import.meta.url);
const known = existsSync(knownFile) ? JSON.parse(readFileSync(knownFile, "utf8")).findings.map((entry) => ({ ...entry, pattern: new RegExp(entry.stories) })) : [];
const isKnown = (storyId, violation) => known.some((entry) => entry.rule === violation.id && entry.pattern.test(storyId));
const results = [];
let currentErrors = [];
page.on("pageerror", (error) => currentErrors.push(error.message));
try {
  for (const story of stories) {
    currentErrors = [];
    await page.goto(`${base}/iframe.html?id=${story.id}&viewMode=story&globals=${globalsParam}`);
    await page.waitForFunction(() => document.body.classList.contains("sb-show-main") || document.body.classList.contains("sb-show-errordisplay"), null, { timeout: 15000 });
    await page.evaluate(async () => {
      async function settle(root) { for (const el of root.querySelectorAll("*")) { if (el.updateComplete) await el.updateComplete; if (el.shadowRoot) await settle(el.shadowRoot); } }
      await settle(document.querySelector("#storybook-root"));
    });
    // Solid stories host an isolated native preview; Studio stories render directly in the canvas.
    const nativeStory = await page.evaluate(() => Boolean(document.querySelector(".native-showcase, system-showcase")));
    if (nativeStory) await page.waitForFunction(() => {
      const el = document.querySelector("system-showcase");
      return el?.frameReady && el.contrast > 0 && !el.frameError;
    }, null, { timeout: 20000 });
    // Measure after webfonts load: fallback fonts are narrower and hide real overflow.
    await page.evaluate(() => document.fonts.ready);
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const error = await page.locator(".sb-errordisplay").isVisible();
    const violations = await runAxe(page, "#storybook-root");
    if (nativeStory) {
      // The Studio serves the isolated preview at /native-preview.html; the legacy showcase at /src/showcase/preview.html.
      const native = page.frames().find(frame => /\/(native-preview|src\/showcase\/preview)\.html([?#]|$)/.test(frame.url()));
      if (!native) currentErrors.push("Native specimen frame missing");
      else {
        overflow ||= await native.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        violations.push(...await runAxe(native, null, "native specimen"));
      }
    }
    const unexpected = violations.filter((violation) => !isKnown(story.id, violation)).map((violation) => violation.id);
    const result = { id: story.id, render: error || currentErrors.length ? "FAIL" : "PASS", errors: [...currentErrors], overflow, violations, unexpected };
    results.push(result);
    const knownCount = violations.length - unexpected.length;
    console.log(`${result.render} ${story.id} (${violations.length} accessibility findings${knownCount ? `, ${knownCount} known` : ""}${overflow ? "; page overflow" : ""})`);
  }
  await mkdir(".artifacts", { recursive: true });
  await writeFile(`.artifacts/storybook-${browserName}-${label}-results.json`, JSON.stringify(results, null, 2) + "\n");
  console.log(JSON.stringify({ browser: browserName, theme, width, globals: globalsParam, stories: results.length, renderFailures: results.filter((r) => r.render !== "PASS").length, storiesWithAxeFindings: results.filter((r) => r.violations.length).length, storiesWithUnexpectedFindings: results.filter((r) => r.unexpected.length).length, pageOverflows: results.filter((r) => r.overflow).length }));
  if (results.some((r) => r.render !== "PASS" || r.unexpected.length || r.overflow)) process.exitCode = 1;
} finally { await browser.close(); await local?.close(); }
