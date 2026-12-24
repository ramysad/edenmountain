import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const preview = page.frameLocator("#storybook-preview-iframe");
const group = page.getByRole("region", { name: "Gradient controls" });
const gradients = preview.locator(".color-palette-group[aria-label='Gradient']");
const colorStory = "studio-1-foundations--color";
async function open(story = colorStory, globals = "") {
  await page.goto(`${origin}/?path=/story/${story}${globals ? `&globals=${globals}` : ""}`);
  await preview.locator(story === colorStory ? "foundation-color-palette" : ".uxms-card").first().waitFor();
  await page.locator(".designer-controls-panel:visible").waitFor();
}
async function save() {
  await page.locator(".designer-panel-footer").getByRole("button", { name: "Save changes", exact: true }).click();
  await page.locator(".designer-panel-footer").getByRole("button", { name: "Reset", exact: true }).waitFor({ state: "hidden" });
}
async function role(role) {
  await page.evaluate(role => { localStorage.setItem("uxms.studio.role", role); window.dispatchEvent(new Event("uxms:persistent-state")); }, role);
}
try {
  await open();
  await role("designer");
  assert.equal(await gradients.count(), 0);
  await group.getByRole("button", { name: "+ Add Gradient" }).click();
  await gradients.waitFor();
  // The row is swatch / editable name / intent; the editor shows a large preview beside the inward-arrow grid.
  await group.getByRole("textbox", { name: "Gradient 1 name", exact: true }).fill("Sunrise");
  assert.match(await group.getByRole("combobox", { name: "Sunrise intent", exact: true }).textContent(), /Brand/);
  const stage = await group.locator(".designer-gradient-stage").evaluate(stage => ({
    preview: stage.querySelector(".designer-gradient-preview").getBoundingClientRect(),
    grid: stage.querySelector('[role="radiogroup"]').getBoundingClientRect(),
  }));
  assert.equal(Math.round(stage.preview.height), Math.round(stage.grid.height), "Preview is as high as the direction grid");
  assert.ok(stage.preview.right <= stage.grid.left, "Preview sits before the direction grid");
  assert.equal(await group.getByRole("radiogroup", { name: "Gradient direction" }).getByRole("radio").first().getAttribute("aria-label"), "Point down-right");
  await group.getByRole("radio", { name: "Point up-left" }).click();
  await group.getByRole("radio", { name: "Radial", exact: true }).click();
  await gradients.locator('.color-palette-swatch[style*="radial-gradient"]').waitFor();
  await group.getByRole("radio", { name: "Linear", exact: true }).click();
  assert.equal(await group.getByRole("radio", { name: "Point up-left" }).getAttribute("aria-checked"), "true");
  await group.getByRole("combobox", { name: "Start color", exact: true }).click();
  await group.getByRole("option", { name: /Primary brand · 400/ }).click();
  await group.getByRole("combobox", { name: "Opacity", exact: true }).first().selectOption("80");
  await group.getByRole("combobox", { name: "Opacity", exact: true }).last().selectOption("40");
  await group.getByRole("button", { name: "Increase start position" }).click();
  assert.equal(await group.getByRole("spinbutton", { name: "Start position" }).inputValue(), "5");
  await group.getByRole("spinbutton", { name: "Start position" }).fill("100");
  await group.getByRole("alert").waitFor();
  await group.getByRole("spinbutton", { name: "Start position" }).fill("10");
  await group.getByRole("alert").waitFor({ state: "hidden" });
  const opacity = page.getByRole("region", { name: "Opacity scale controls" });
  await opacity.getByRole("button", { name: "Delete an opacity step" }).click();
  await opacity.getByRole("button", { name: "Delete 80% opacity", exact: true }).click();
  assert.match(await opacity.getByRole("alert").innerText(), /Sunrise/);
  // A designer's save makes a new gradient a reusable choice; no administrator step is needed.
  await save();
  assert.equal(await page.getByRole("button", { name: "Publish", exact: true }).count(), 0);
  await open("studio-2-primitives-card--playground");
  await page.locator(".designer-field").filter({ has: page.getByText("Gradient fill", { exact: true }) }).getByRole("combobox", { name: "Gradient fill", exact: true }).click();
  await page.getByRole("option", { name: /Sunrise/ }).waitFor();
  await page.keyboard.press("Escape");
  await role("admin");
  await open();
  await page.locator(".designer-controls-panel:visible").getByRole("button", { name: "Save changes", exact: true }).waitFor({ state: "hidden" });
  await group.getByRole("button", { name: "Edit Sunrise" }).click();
  assert.equal(await group.getByRole("spinbutton", { name: "Start position" }).inputValue(), "10");
  const css = await gradients.locator(".color-palette-swatch").evaluate(swatch => getComputedStyle(swatch, "::before").backgroundImage);
  assert.match(css, /^linear-gradient\(315deg/);
  const geometry = await gradients.locator(".color-palette-row").evaluate(row => ({
    square: row.querySelector(".color-palette-swatch").getBoundingClientRect().height,
    strip: row.querySelector(".color-palette-strip").getBoundingClientRect().height,
  }));
  assert.equal(geometry.square, geometry.strip);
  const last = await gradients.locator(".color-palette-cell").last().evaluate(cell => getComputedStyle(cell, "::before").backgroundImage);
  assert.match(last, /0\.08/);
  assert.match(last, /0\.04/);
  const tooltip = gradients.locator(".color-palette-swatch typography-token");
  await tooltip.locator("button.trigger").click();
  assert.equal(await tooltip.getByRole("button", { name: "Copy gradient CSS" }).count(), 1);
  await tooltip.getByRole("button", { name: "Copy gradient CSS" }).click();
  assert.match(await preview.locator("body").evaluate(() => navigator.clipboard.readText()), /^linear-gradient\(315deg/);
  await tooltip.locator("button.trigger").press("Escape");
  await page.evaluate(axe.source);
  const accessibility = await page.evaluate(async () => window.axe.run('[aria-label="Gradient controls"]'));
  assert.deepEqual(accessibility.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.html) })), []);
  for (const width of [240, 320, 375, 390]) {
    await group.evaluate((group, width) => { group.style.width = `${width}px`; }, width);
    assert.equal(await group.evaluate(group => group.scrollWidth <= group.clientWidth + 1), true, `Gradient controls overflow at ${width}`);
  }
  await group.evaluate(group => { group.style.removeProperty("width"); group.dir = "rtl"; });
  assert.equal(await group.evaluate(group => group.scrollWidth <= group.clientWidth + 1), true, "Gradient controls RTL overflow");
  await role("designer");
  await group.getByRole("textbox", { name: "Gradient 1 name", exact: true }).fill("Sunrise updated");
  await save();
  const publicationActions = page.locator(".designer-gradient-publication-actions");
  assert.match(await publicationActions.innerText(), /Saved preview differs from published choices/);
  assert.match(await publicationActions.innerText(), /administrator/);
  const publicationButton = publicationActions.getByRole("button", { name: "Save changes", exact: true });
  const labelLines = await publicationButton.evaluate(button => {
    const range = document.createRange();
    range.selectNodeContents(button);
    return range.getClientRects().length;
  });
  assert.equal(labelLines, 1, "The publication action label stays on one line");
  assert.ok(await publicationButton.evaluate(button => button.getBoundingClientRect().height <= 48), "The publication action stays compact");
  await role("admin");
  await save();
  await open("studio-2-primitives-card--playground");
  const panel = page.locator(".designer-controls-panel:visible");
  const fill = page.locator(".designer-field").filter({ has: page.getByText("Gradient fill", { exact: true }) });
  // Gradient choices are a floating dropdown with swatches; the published gradient joins the approved options.
  await fill.getByRole("combobox", { name: "Gradient fill", exact: true }).click();
  await page.getByRole("option", { name: /Sunrise updated/ }).click();
  await preview.locator(".uxms-card[data-gradient-fill]").waitFor();
  assert.match(await preview.locator(".uxms-card").first().evaluate(card => getComputedStyle(card).backgroundImage), /^linear-gradient\(315deg/);
  const overlay = panel.locator(".designer-field").filter({ has: page.getByRole("combobox", { name: "Gradient", exact: true }) });
  await panel.locator(".designer-field").filter({ has: page.getByText("Overlay type", { exact: true }) }).getByRole("radio", { name: "Gradient", exact: true }).click();
  await page.waitForURL(/overlayType:gradient/);
  // The default overlay gradient is the Intent's Main color fading to transparent, from the bottom.
  await overlay.getByRole("combobox", { name: "Gradient", exact: true }).filter({ hasText: "Intent fade" }).waitFor();
  await preview.locator('.uxms-card__media[data-overlay-gradient="default"]').waitFor();
  assert.match(await preview.locator(".uxms-card__media > .uxms-media__overlay").first().evaluate(overlay => getComputedStyle(overlay).backgroundImage), /^linear-gradient\(0deg, rgb\(.+\) 0%, rgba\(0, 0, 0, 0\) 100%\)$/);
  assert.equal(await panel.getByRole("radio", { name: "Point up", exact: true }).getAttribute("aria-checked"), "true");
  await overlay.getByRole("combobox", { name: "Gradient", exact: true }).click();
  assert.match((await page.getByRole("option").allInnerTexts())[0], /Intent fade/);
  assert.match((await page.getByRole("option").allInnerTexts())[1], /Sunrise updated/, JSON.stringify(await page.getByRole("option").allInnerTexts()));
  assert.equal((await page.getByRole("option").allInnerTexts()).some(text => /Dusk|Mist|Gilded/.test(text)), false, "Built-in gradients are not overlay choices");
  await page.getByRole("option", { name: /Sunrise updated/ }).click();
  await overlay.getByRole("combobox", { name: "Gradient", exact: true }).filter({ hasText: "Sunrise updated" }).waitFor();
  await preview.locator(".uxms-card[data-gradient-overlay]").waitFor();
  const overlayImage = () => preview.locator(".uxms-card__media > .uxms-media__overlay").first().evaluate(overlay => getComputedStyle(overlay).backgroundImage);
  const brandOverlay = await overlayImage();
  assert.match(brandOverlay, /^linear-gradient\(315deg/);
  // Direction follows the selected gradient until overridden; reset returns to the gradient's own direction.
  assert.equal(await panel.getByRole("radio", { name: "Point up-left", exact: true }).getAttribute("aria-checked"), "true");
  await panel.getByRole("radio", { name: "Point right", exact: true }).click();
  assert.match(await (async () => { for (let tries = 0; tries < 40 && !/^linear-gradient\(90deg/.test(await overlayImage()); tries++) await page.waitForTimeout(100); return overlayImage(); })(), /^linear-gradient\(90deg/);
  await panel.getByRole("button", { name: "Reset direction", exact: true }).click();
  await panel.getByRole("radio", { name: "Point up-left", exact: true, checked: true }).waitFor();
  // Direction uses the editor's layout: a preview as high as the grid, before it. The center dot draws it radially.
  const directionStage = await panel.locator(".designer-gradient-stage").evaluate(stage => ({
    preview: stage.querySelector(".designer-gradient-preview").getBoundingClientRect(),
    grid: stage.querySelector('[role="radiogroup"]').getBoundingClientRect(),
  }));
  assert.equal(Math.round(directionStage.preview.height), Math.round(directionStage.grid.height), "Direction preview is as high as the grid");
  await panel.getByRole("radio", { name: "Radial from center", exact: true }).click();
  assert.match(await (async () => { for (let tries = 0; tries < 40 && !/^radial-gradient/.test(await overlayImage()); tries++) await page.waitForTimeout(100); return overlayImage(); })(), /^radial-gradient/);
  assert.match(await panel.locator(".designer-gradient-stage .designer-gradient-preview").evaluate(node => node.style.backgroundImage), /^radial-gradient/);
  await panel.getByRole("button", { name: "Reset direction", exact: true }).click();
  await panel.getByRole("radio", { name: "Point up-left", exact: true, checked: true }).waitFor();
  // Gradient intent re-points the gradient at the same shades of another intent.
  await panel.getByRole("combobox", { name: "Gradient intent", exact: true }).click();
  await page.getByRole("option", { name: /^Danger/ }).click();
  const settle = async (changed) => { for (let tries = 0; tries < 40 && !changed(await overlayImage()); tries++) await page.waitForTimeout(100); return overlayImage(); };
  assert.notEqual(await settle(image => image !== brandOverlay), brandOverlay, "Gradient intent changes the overlay colors");
  await panel.getByRole("button", { name: "Reset gradient intent", exact: true }).click();
  assert.equal(await settle(image => image === brandOverlay), brandOverlay, "Reset restores the gradient's own intent");
  await save();
  const corporateCard = await preview.locator(".uxms-card").first().evaluate(card => getComputedStyle(card).backgroundImage);
  await open("studio-2-primitives-card--playground", "uxmsTheme:luxury;uxmsMode:dark;uxmsDir:rtl");
  assert.notEqual(await preview.locator(".uxms-card").first().evaluate(card => getComputedStyle(card).backgroundImage), corporateCard, "Published sources must follow the active theme");
  assert.equal(await preview.locator(".uxms-card").first().evaluate(card => getComputedStyle(card).direction), "rtl");
  await open();
  await group.getByRole("button", { name: "Delete a gradient" }).click();
  await group.getByRole("button", { name: "Delete Sunrise updated", exact: true }).click();
  assert.match(await group.getByRole("alert").innerText(), /stories.*gradientFill/);
  await group.getByRole("button", { name: "Cancel", exact: true }).click();
  for (const width of [320, 375, 390, 768, 1280]) {
    await preview.locator("body").evaluate((body, width) => { body.style.width = `${width}px`; }, width);
    assert.equal(await preview.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth + 1), true, `Preview overflow at ${width}`);
  }
  await open("studio-2-primitives-card--playground");
  // Reset removes the override so the design value shows again (there is no "Default" option to pick).
  await fill.getByRole("button", { name: "Reset gradient fill", exact: true }).click();
  await overlay.getByRole("button", { name: "Reset gradient", exact: true }).click();
  await preview.locator(".uxms-card[data-gradient-fill]").waitFor({ state: "detached" });
  await save();
  await open();
  await opacity.getByRole("button", { name: "+ Add step" }).click();
  const extraStep = opacity.getByRole("spinbutton", { name: "Opacity step 2", exact: true });
  await extraStep.fill("50");
  await extraStep.press("Enter");
  await group.getByRole("button", { name: "+ Add Gradient" }).click();
  await group.getByRole("combobox", { name: "Opacity", exact: true }).first().selectOption("50");
  await opacity.getByRole("button", { name: "Reset opacity scale", exact: true }).click();
  assert.equal(await group.getByRole("button", { name: "Edit Gradient 2", exact: true }).count(), 0, "Opacity reset removes only gradients whose step disappears");
  await group.getByRole("button", { name: "Edit Sunrise updated", exact: true }).waitFor();
  await group.getByRole("button", { name: "Reset gradients", exact: true }).click();
  await gradients.waitFor({ state: "hidden" });
  await save();
  await open();
  assert.equal(await gradients.count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS Studio gradients: editing, directions, stops/alpha, source selection, dependency guards, save/reload, role-gated publication, published updates, CSS copy, Card fill/overlay (Intent fade default, Direction override), axe and responsive/RTL.");
} catch (cause) {
  console.error("Visible gradient footer:", await page.locator(".designer-panel-footer:visible").allInnerTexts());
  console.error("Browser errors:", errors);
  throw cause;
} finally {
  await context.close();
  await browser.close();
}
