import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

// Global UI Density: one saved foundation shifts semantic spacing and control heights. Auto heights follow the
// size ladder; optional per-size overrides stay on the correct side of Default.
const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const SPACING = "studio-1-foundations--spacing-and-sizes";
const BUTTON = "studio-2-primitives-button--playground";
const browser = await chromium.launch();

async function openStory(page, id, { reload = false } = {}) {
  if (reload) await page.goto(`${origin}/?path=/story/${id}`);
  else await page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, `/?path=/story/${id}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  return panel;
}
async function settled(read, expected, context, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await read(); if (JSON.stringify(last) === JSON.stringify(expected)) return; } catch { /* the preview is still rendering */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.deepEqual(last, expected, context);
}

const frame = page => page.frameLocator("#storybook-preview-iframe");
const density = panel => panel.getByRole("radiogroup", { name: "Global UI Density", exact: true });
const choose = (panel, label) => density(panel).getByRole("radio", { name: label, exact: true });
const fieldReset = panel => panel.getByRole("button", { name: "Reset ui density", exact: true });
const saveButton = panel => panel.getByRole("button", { name: "Save changes", exact: true });
const heightControl = (panel, label) => panel.getByRole("combobox", { name: label, exact: true });
/** Each size is one paired row (padding + height) with one row reset named after the size. */
const heightReset = (panel, label) => panel.getByRole("button", { name: `Reset ${label.split(" ")[0].toLowerCase()}`, exact: true });
/** Block and inline padding plus border-box height of the medium specimen Button. */
const medium = page => frame(page).getByTestId("density-specimens").locator('.uxms-button[data-size="md"]').evaluate(element => {
  const css = getComputedStyle(element);
  return { block: css.paddingTop, inline: css.paddingInlineStart, height: Math.round(element.getBoundingClientRect().height) };
});

try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  // 1. Default: the segment sits in its own category after the spacing scale, unedited, with today's geometry.
  let panel = await openStory(page, SPACING, { reload: true });
  assert.equal(await page.getByRole("button", { name: "Density", exact: true }).count(), 0, "Density is not a toolbar control");
  await panel.getByRole("heading", { name: "UI density", exact: true }).waitFor();
  assert.deepEqual(await density(panel).getByRole("radio").evaluateAll(radios => radios.map(radio => radio.getAttribute("aria-label"))), ["Compact", "Default", "Relaxed"]);
  assert.equal(await choose(panel, "Default").isChecked(), true, "Default is selected until edited");
  assert.equal(await fieldReset(panel).count(), 0, "No reset before an edit");
  assert.ok(await panel.locator(".designer-label", { hasText: "Global UI Density" }).evaluate(label => label.classList.contains("designer-visually-hidden") && label.getBoundingClientRect().width <= 1), "The density label is visually hidden");
  for (const size of ["Small", "Medium", "Large"]) for (const kind of ["height", "padding"])
    assert.equal(await heightControl(panel, `${size} ${kind}`).count(), 1, `Default shows ${size} ${kind}`);
  assert.deepEqual(await panel.locator('section[aria-label="UI density controls"] .designer-field:not([data-full-row]) > .designer-label').allInnerTexts(), ["Small", "Medium", "Large"], "One row per size");
  const headerHeight = () => panel.locator('section[aria-label="UI density controls"] > .designer-category-header').evaluate(header => header.getBoundingClientRect().height);
  const unedited = await headerHeight();
  assert.equal(await frame(page).locator(".uxms-root").first().getAttribute("data-uxms-density-shift"), "0", "Default density reaches component styles");
  const headings = (await panel.getByRole("heading").allInnerTexts()).map(text => text.toLowerCase());
  assert.ok(headings.indexOf("ui density") > headings.indexOf("spacing scale"), "UI density follows the spacing scale");
  await settled(() => medium(page), { block: "8px", inline: "16px", height: 40 }, "Default keeps the 40px medium Button");
  await frame(page).getByTestId("density-result").getByText(/Density: Default/).waitFor();

  // 2. Relaxed: spacing and height follow their +1 index Auto values; optional overrides only offer values above Default.
  await choose(panel, "Relaxed").click();
  await settled(() => choose(panel, "Relaxed").isChecked(), true, "Relaxed is selected");
  assert.equal(await frame(page).locator(".uxms-root").first().getAttribute("data-uxms-density-shift"), "1", "Relaxed density reaches component styles");
  await settled(async () => (await medium(page)).block, "12px", "Relaxed shifts block padding to Space 3");
  const relaxed = await medium(page);
  assert.equal(relaxed.inline, "20px", "Relaxed shifts inline padding to Space 5");
  assert.equal(relaxed.height, 44, "Relaxed Medium Auto follows one size.control step above Default");
  assert.equal(await heightControl(panel, "Medium height").getAttribute("title"), "Set height\nAuto · size.control.44 · 44px · one step above Default");
  await heightControl(panel, "Medium height").click();
  let heightOptions = await panel.getByRole("listbox", { name: "Medium height options" }).getByRole("option").allInnerTexts();
  assert.ok(heightOptions.length > 0 && heightOptions.every(option => Number(option.match(/· (\d+)px/)?.[1]) > 40), `Relaxed choices are all larger than Default: ${JSON.stringify(heightOptions)}`);
  await heightControl(panel, "Medium height").press("End");
  await page.waitForTimeout(100);
  await heightControl(panel, "Medium height").press("Enter");
  assert.equal((await heightControl(panel, "Medium height").innerText()).trim(), "48px", "Relaxed override is selected");
  assert.equal(await heightReset(panel, "Medium height").count(), 1, "Relaxed override is stored");
  await settled(() => medium(page).then(value => value.height), 48, "Relaxed override updates the preview");
  await heightReset(panel, "Medium height").click();
  await settled(() => medium(page).then(value => value.height), 44, "Reset restores Relaxed Auto");
  await fieldReset(panel).waitFor();
  assert.ok(await fieldReset(panel).evaluate(button => button.closest(".designer-category-header") !== null), "Density reset sits beside the category heading");
  assert.equal(await headerHeight(), unedited, "The category header keeps its height when the reset appears");
  assert.equal(await panel.getByRole("button", { name: "Reset global ui density", exact: true }).count(), 0, "No row reset on the density segment");
  await heightControl(panel, "Medium padding").click();
  const paddingOptions = await panel.getByRole("listbox", { name: "Medium padding options" }).getByRole("option").allInnerTexts();
  assert.ok(paddingOptions.length > 0 && paddingOptions.every(option => Number(option.match(/· (\d+)px/)?.[1]) > 16), `Relaxed padding choices are all larger than Default: ${JSON.stringify(paddingOptions)}`);
  await panel.getByRole("listbox", { name: "Medium padding options" }).getByRole("option", { name: "Space 6 · 24px" }).click();
  await settled(async () => (await medium(page)).inline, "24px", "Relaxed padding override updates the Button");
  await heightReset(panel, "Medium padding").click();
  await settled(async () => (await medium(page)).inline, "20px", "Padding reset restores Relaxed Auto");

  // 3. Compact on desktop: Space index − 1 and Auto height; optional values stay below Default.
  await choose(panel, "Compact").click();
  await settled(() => choose(panel, "Compact").isChecked(), true, "Compact is selected");
  assert.equal(await frame(page).locator(".uxms-root").first().getAttribute("data-uxms-density-shift"), "-1", "Compact density reaches component styles");
  await settled(async () => (await medium(page)).block, "4px", "Compact shifts block padding to Space 1");
  const compact = await medium(page);
  assert.equal(compact.inline, "12px", "Compact shifts inline padding to Space 3");
  assert.equal(compact.height, 36, "Compact Medium Auto follows one size.control step below Default");
  assert.equal(await heightControl(panel, "Medium height").getAttribute("title"), "Set height\nAuto · size.control.36 · 36px · one step below Default");
  await heightControl(panel, "Medium height").click();
  heightOptions = await panel.getByRole("listbox", { name: "Medium height options" }).getByRole("option").allInnerTexts();
  assert.ok(heightOptions.length > 0 && heightOptions.every(option => Number(option.match(/· (\d+)px/)?.[1]) < 40), "Compact choices are all smaller than Default");
  await panel.getByRole("listbox", { name: "Medium height options" }).getByRole("option", { name: "size.control.32 · 32px" }).click();
  await settled(() => medium(page).then(value => value.height), 32, "Compact override updates the preview");
  await frame(page).getByTestId("density-result").getByText(/Mobile touch target: at least 48px/).waitFor();

  // 4. The Button has no Density control of its own, yet follows the foundation.
  panel = await openStory(page, BUTTON);
  assert.equal(await panel.getByRole("radiogroup", { name: /density/i }).count(), 0, "No Density control on the Button");
  assert.equal(await panel.getByRole("radio", { name: /^(Compact|Relaxed)$/ }).count(), 0, "No density choices on the Button");
  await settled(() => frame(page).locator(".uxms-button").first().evaluate(element => getComputedStyle(element).paddingTop), "4px", "Button Playground follows Compact");

  // 5. Save, reload: the choice persists.
  panel = await openStory(page, SPACING);
  await saveButton(panel).click();
  await saveButton(panel).waitFor({ state: "detached" });
  panel = await openStory(page, SPACING, { reload: true });
  await settled(() => choose(panel, "Compact").isChecked(), true, "Compact survives reload");
  await settled(() => medium(page), { block: "4px", inline: "12px", height: 32 }, "Saved Compact density and height override survive reload");
  await page.evaluate(axe.source);
  const result = await page.evaluate(() => window.axe.run('[data-testid="designer-controls-panel"]', { rules: { region: { enabled: false } } }));
  assert.deepEqual(result.violations.map(issue => issue.id), [], "Spacing panel axe violations");

  // 6. Mobile interceptor: below 768px, Compact keeps Button, Input and Checkbox at least 48px; desktop stays dense.
  const frameTargets = () => frame(page).getByTestId("density-specimens").evaluate(root => [".uxms-button", ".uxms-input__control", ".uxms-checkbox"].map(selector =>
    Math.round(root.querySelector(selector).getBoundingClientRect().height)));
  await page.setViewportSize({ width: 375, height: 800 });
  await settled(async () => (await frameTargets()).every(height => height >= 48), true, "Compact mobile touch targets are at least 48px");
  assert.equal(await frame(page).getByTestId("density-specimens").locator('.uxms-button[data-size="md"]').evaluate(element => getComputedStyle(element).paddingTop), "4px", "Compact padding stays tight inside the 48px box");
  await page.setViewportSize({ width: 1600, height: 1000 });
  await settled(async () => (await frameTargets())[0] < 48, true, "Desktop Compact Button is not forced to 48px");
  panel = await openStory(page, SPACING);

  // 7. Height reset restores Compact Auto; density reset restores Default and saving clears both overrides.
  await heightReset(panel, "Medium height").click();
  await settled(() => medium(page).then(value => value.height), 36, "Height reset restores Compact Auto");
  await fieldReset(panel).click();
  await settled(() => choose(panel, "Default").isChecked(), true, "Reset returns to Default");
  await settled(() => medium(page), { block: "8px", inline: "16px", height: 40 }, "Reset restores the default geometry");
  await saveButton(panel).click();
  await saveButton(panel).waitFor({ state: "detached" });
  panel = await openStory(page, SPACING, { reload: true });
  assert.equal(await choose(panel, "Default").isChecked(), true);
  assert.equal(await fieldReset(panel).count(), 0, "A cleared override stays cleared");

  // 8. Default density on mobile keeps the existing 32/40/48px control heights.
  await page.setViewportSize({ width: 375, height: 800 });
  await settled(async () => (await medium(page)).height, 40, "Default mobile medium Button stays 40px");

  assert.deepEqual(errors, [], "No page errors");
  console.log("Global UI Density e2e passed.");
} finally {
  await browser.close();
  await server?.close();
}
