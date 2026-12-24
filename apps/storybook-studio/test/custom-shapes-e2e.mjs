import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import axe from "axe-core";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.SHAPES_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
const frame = page => page.frameLocator("#storybook-preview-iframe");
const panelOf = page => page.locator('[data-testid="designer-controls-panel"]:visible');
const edge = (panel, name) => panel.getByRole("region", { name: "Slant controls", exact: true }).getByRole("combobox", { name, exact: true });

async function choose(page, field, label) {
  await field.click();
  await page.getByRole("option", { name: new RegExp(`^${label}(?: |$)`) }).first().click();
}

async function openShapes(page, mode, dir) {
  await page.goto(`${origin}/?path=/story/studio-1-foundations--shapes&globals=uxmsMode:${mode};uxmsDir:${dir}`);
  if (page.viewportSize().width < 600) await page.locator('button[title="Open addon panel"]').click();
  const panel = panelOf(page);
  await panel.locator('[data-edges="true"]').waitFor({ timeout: 90000 });
  return panel;
}

try {
  // The full flow: edit factors, add them as a named custom shape, and use it on Button without changing global shapes.
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  let panel = await openShapes(page, "light", "ltr");
  const outer = frame(page).getByTestId("corner-card");
  assert.equal(await panel.getByRole("button", { name: "Add new shape", exact: true }).count(), 0, "Nothing to add before an edit");
  for (const factor of ["Radius", "Chamfer", "Slant"]) {
    const label = factor === "Slant" ? "Link Slant edges" : `Link ${factor} corners`;
    assert.equal(await panel.getByRole("region", { name: `${factor} controls`, exact: true }).getByRole("button", { name: label }).getAttribute("aria-pressed"), "true");
  }
  for (const factor of ["radius", "chamfer"]) {
    const base = panel.getByRole("spinbutton", { name: `Base ${factor}`, exact: true });
    await base.fill("16");
    await base.press("Enter");
    assert.notEqual(await base.getAttribute("aria-invalid"), "true", `${factor} accepts the larger base`);
  }
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector('[data-testid="corner-card"]').getAttribute("data-radius") === "96,96,96,96");
  await choose(page, panel.getByRole("region", { name: "Chamfer controls", exact: true }).getByRole("combobox", { name: "Top left", exact: true }), "2XL");
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector('[data-testid="corner-card"]').getAttribute("data-chamfer") === "96,96,96,96");
  await panel.getByRole("button", { name: "Reset", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector('[data-testid="corner-card"]').getAttribute("data-radius") === "24,24,24,24");
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector('[data-testid="corner-card"]').getAttribute("data-chamfer") === "0,0,0,0");
  for (const corner of ["Top left", "Top right", "Bottom right", "Bottom left"]) {
    await choose(page, panel.getByRole("region", { name: "Radius controls", exact: true }).getByRole("combobox", { name: corner, exact: true }), "Sharp");
  }
  await choose(page, edge(panel, "Left edge"), "2XL");
  await choose(page, edge(panel, "Right edge"), "2XL");
  const toggle = panel.getByRole("button", { name: "Add new shape", exact: true });
  await toggle.waitFor();
  const [saveBox, actionsBox] = [
    await panel.getByRole("button", { name: "Save changes", exact: true }).boundingBox(),
    await panel.locator(".designer-add-shape .designer-color-actions").boundingBox(),
  ];
  assert.ok(actionsBox.y + actionsBox.height <= saveBox.y, "Add new shape sits above the Reset / Save changes bar");
  assert.ok(Math.abs(actionsBox.x + actionsBox.width - saveBox.x - saveBox.width) <= 1, "Add new shape action group is trailing-aligned with Save changes");
  assert.equal(await panel.getByRole("button", { name: "About add new shape" }).count(), 0, "No separate info icon");
  const tooltip = page.getByRole("tooltip").filter({ hasText: "Custom shapes" });
  await page.mouse.move(0, 0);
  await page.keyboard.press("Escape");
  if (await tooltip.count()) await tooltip.waitFor({ state: "hidden" });
  await page.clock.install();
  await toggle.hover();
  await page.clock.runFor(999);
  assert.equal(await tooltip.isVisible(), false, "Tooltip waits a full second");
  await page.clock.runFor(1);
  await tooltip.waitFor();
  await page.clock.resume();
  await toggle.click();
  const name = panel.getByRole("textbox", { name: "New shape name" });
  assert.equal(await name.evaluate(element => element === document.activeElement), true);
  await name.fill("Square");
  await name.press("Enter");
  const alert = panel.getByRole("alert");
  assert.match(await alert.innerText(), /already/);
  assert.equal(await name.getAttribute("aria-describedby"), await alert.getAttribute("id"));
  assert.equal(await outer.getAttribute("data-slant"), "30,30", "A rejected name keeps the edits");
  await name.press("Escape");
  assert.equal(await toggle.evaluate(element => element === document.activeElement), true, "Escape restores focus");
  await toggle.click();
  await name.fill("Date pill");
  await panel.getByRole("button", { name: "Add", exact: true }).click();
  await panel.getByRole("button", { name: "Save changes", exact: true }).waitFor({ state: "detached" });
  assert.equal(await outer.getAttribute("data-slant"), "0,0", "Global slant stays at its saved value");
  assert.equal(await outer.getAttribute("data-radius"), "24,24,24,24", "Global radius stays at its saved value");

  await page.goto(`${origin}/?path=/story/studio-2-primitives-button--playground`);
  panel = panelOf(page);
  const radius = panel.getByRole("combobox", { name: "Corner Radius", exact: true });
  await radius.waitFor({ timeout: 90000 });
  await radius.click();
  const group = page.getByRole("group", { name: "Custom shapes" });
  await group.waitFor();
  assert.equal(await group.getByRole("option").count(), 1);
  await group.getByRole("option", { name: /^Date pill/ }).click();
  const button = frame(page).locator(".uxms-button").first();
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button")).clipPath.startsWith("polygon"));
  const clip = await button.evaluate(element => getComputedStyle(element).clipPath);
  assert.equal(clip, "polygon(12px 0px, 100% 0px, calc(100% - 12px) 100%, 0px 100%)");
  if (shots) await button.screenshot({ path: `${shots}/button-custom-shape.png` });
  await page.reload();
  const reloaded = panelOf(page).getByRole("combobox", { name: "Corner Radius", exact: true });
  await reloaded.waitFor({ timeout: 90000 });
  await reloaded.click();
  await page.getByRole("group", { name: "Custom shapes" }).getByRole("option", { name: /^Date pill/ }).waitFor();
  await page.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  await context.close();

  // The Add new shape row fits every width, mode and direction.
  let fits = 0;
  for (const mode of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const width of [320, 375, 390, 768, 1600]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: mode });
    const page = await context.newPage();
    const panel = await openShapes(page, mode, dir);
    await page.evaluate(dir => { document.documentElement.dir = dir; }, dir);
    await panel.getByRole("region", { name: "Slant controls", exact: true }).getByRole("button", { name: "Increase left edge", exact: true }).click();
    if (shots && dir === "ltr" && [320, 1600].includes(width)) await page.locator(".designer-panel-footer:visible").screenshot({ path: `${shots}/closed-${width}-${mode}.png` });
    await panel.getByRole("button", { name: "Add new shape", exact: true }).click();
    await panel.getByRole("textbox", { name: "New shape name" }).fill("A very long custom shape name for testing");
    const issues = await panel.evaluate(root => {
      const problems = [];
      const form = root.querySelector(".designer-add-shape-form");
      for (const element of [form, ...form.children]) if (element.scrollWidth > element.clientWidth + 1 && element.tagName !== "INPUT") problems.push(`${element.className || element.tagName} overflows`);
      const boxes = [...form.children].map(element => element.getBoundingClientRect());
      if (boxes.some(box => Math.abs(box.top + box.height / 2 - boxes[0].top - boxes[0].height / 2) > 1)) problems.push("Name, Add and Cancel are not on one row");
      if (boxes.some(box => box.height < 32)) problems.push("A target is below 32px high");
      const scroller = root.querySelector(".designer-controls-scroll");
      if (scroller.scrollWidth > scroller.clientWidth + 1) problems.push("Inspector overflows");
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push("Manager overflows");
      return problems;
    });
    assert.deepEqual(issues, [], `${mode}/${dir}/${width}`);
    await page.evaluate(axe.source);
    const audit = await page.evaluate(() => window.axe.run(".designer-panel-footer", { rules: { region: { enabled: false } } }));
    assert.deepEqual(audit.violations.map(issue => issue.id), [], `${mode}/${dir}/${width}: footer axe`);
    if (shots && dir === "ltr" && [320, 1600].includes(width)) await page.locator(".designer-panel-footer:visible").screenshot({ path: `${shots}/add-shape-${width}-${mode}.png` });
    fits++;
    await context.close();
  }
  console.log(`Custom shapes: add from factors, name validation, focus, global factors unchanged, Button menu group, clip, reload and ${fits} responsive fits passed.`);
} finally {
  await browser.close();
}
