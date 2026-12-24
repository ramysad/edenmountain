import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve("apps/storybook-studio/storybook-static");
const ORIGIN = "http://studio.test";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const index = JSON.parse(await readFile(resolve(ROOT, "index.json"), "utf8"));
const stories = Object.values(index.entries)
  .filter((entry) => entry.type === "story" && /^design-systems-solid-/.test(entry.id))
  .sort((a, b) => a.id.localeCompare(b.id));

assert.ok(stories.length > 0, "the built Studio must contain native Solid stories");

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
await context.route(`${ORIGIN}/**`, async (route) => {
  let file = resolve(ROOT, `.${decodeURIComponent(new URL(route.request().url()).pathname)}`);
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return route.fulfill({ status: 403 });
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    await route.fulfill({ status: 200, body: await readFile(file), contentType: TYPES[extname(file)] ?? "application/octet-stream" });
  } catch {
    await route.fulfill({ status: 404, body: "Not found" });
  }
});

const page = await context.newPage();
const failures = [];
let activeId = "";
page.on("pageerror", (error) => failures.push(`${activeId}: ${error.message}`));

try {
  for (const story of stories) {
    activeId = story.id;
    try {
      await page.goto(`${ORIGIN}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`, { waitUntil: "domcontentloaded" });
      const bridge = page.locator("system-showcase");
      await bridge.waitFor({ timeout: 30000 });
      const preview = bridge.frameLocator("iframe");
      await preview.locator("#preview[data-sequence]").waitFor({ timeout: 30000 });
      const errorText = await preview.locator("[data-showcase-error]").allTextContents();
      if (errorText.length) failures.push(`${story.id}: ${errorText.join("; ")}`);
    } catch (error) {
      failures.push(`${story.id}: ${error.message}`);
    }
  }
  assert.deepEqual(failures, []);
  console.log(`PASS ${stories.length} native Solid stories rendered without preview errors.`);
} finally {
  await browser.close();
}
