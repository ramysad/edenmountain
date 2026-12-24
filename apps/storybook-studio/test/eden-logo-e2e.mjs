import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto(`${origin}/?path=/story/studio-1-foundations--logo`);
  const preview = page.frameLocator("#storybook-preview-iframe");
  const logo = preview.getByTestId("logo-preview");
  await logo.getByRole("img", { name: "Eden Mountain logo", exact: true }).waitFor();
  for (const image of await preview.locator('img[alt^="Eden Mountain"]').all()) {
    assert.equal(await image.evaluate(element => element.complete && element.naturalWidth > 0), true);
  }
  assert.equal(await page.getByRole("radiogroup", { name: "Tone" }).count(), 0);
  await page.getByRole("radio", { name: "Mark", exact: true }).click();
  await logo.getByRole("img", { name: "Eden Mountain logo mark", exact: true }).waitFor();
  await page.getByRole("radio", { name: "S", exact: true }).click();
  await page.waitForFunction(() => Math.round(document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector('[data-testid="logo-preview"] img')?.getBoundingClientRect().height) === 28);
  assert.equal(await logo.locator("img").evaluate(element => Math.round(element.getBoundingClientRect().height)), 28);
  assert.deepEqual(await preview.locator("a[download]").evaluateAll(links => links.map(link => link.download)), ["logo-h.svg", "logomark.svg", "logotype.svg"]);
  await page.getByRole("button", { name: /Preview as/ }).click();
  await page.getByRole("radio", { name: "Corporate", exact: true }).click();
  await logo.getByRole("img", { name: "Logoipsum" }).waitFor();
  assert.equal(await page.getByRole("radiogroup", { name: "Tone" }).count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/iframe.html?id=studio-1-foundations--logo&viewMode=story&globals=uxmsTheme:eden-mountain;uxmsMode:dark;uxmsDir:rtl`);
  const mobile = page.getByTestId("logo-preview");
  await mobile.getByRole("img", { name: "Eden Mountain logo", exact: true }).waitFor();
  assert.equal(await mobile.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(250, 250, 250)");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  await page.close();
} finally {
  await browser.close();
  await server?.close();
}

console.log("Eden Mountain logo foundation verified.");
