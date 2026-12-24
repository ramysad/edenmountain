import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
try {
  for (const system of ["studio", "solid"]) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const story = system === "studio" ? "studio-1-foundations--color" : `design-systems-${system}-foundations--colors`;
    const preview = page.frameLocator("#storybook-preview-iframe");
    const root = system === "studio" ? preview : preview.frameLocator("system-showcase iframe");
    const group = page.getByRole("region", { name: "Opacity scale controls" });
    async function open() {
      await page.goto(`${origin}/?path=/story/${story}`);
      await root.locator(".color-palette-row").first().waitFor();
      if (!await group.isVisible()) await page.getByRole("tab", { name: /^Controls/ }).click();
      await group.waitFor();
    }
    async function assertSteps(expected) {
      try {
        await page.waitForFunction(expected => JSON.stringify([...document.querySelectorAll(".designer-opacity-row input")].map(input => Number(input.value))) === JSON.stringify(expected), expected);
      } catch (cause) {
        throw new Error(`${system}: expected ${expected}; controls contain ${await group.getByRole("spinbutton").evaluateAll(inputs => inputs.map(input => input.value))}`, { cause });
      }
      assert.deepEqual(await group.getByRole("spinbutton").evaluateAll(inputs => inputs.map(input => Number(input.value))), expected);
      await root.locator(".color-palette-opacity").first().locator(".color-palette-cell").nth(expected.length - 1).waitFor();
      await root.locator(".color-palette-opacity").first().evaluate(async (strip, expected) => {
        const palette = strip.closest("foundation-color-palette");
        await palette.updateComplete;
        if ([...strip.children].map(cell => cell.textContent.trim()).join() !== expected.map(value => `${value}%`).join()) {
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => { observer.disconnect(); reject(new Error("Opacity preview did not update.")); }, 15000);
            const observer = new MutationObserver(() => {
              if ([...strip.children].map(cell => cell.textContent.trim()).join() === expected.map(value => `${value}%`).join()) {
                clearTimeout(timeout);
                observer.disconnect();
                resolve();
              }
            });
            observer.observe(strip, { childList: true, subtree: true, characterData: true });
          });
        }
      }, expected);
      const scales = await root.locator(".color-palette-opacity").evaluateAll(strips => strips.map(strip => [...strip.children].map(cell => ({
        value: cell.textContent.trim(), alpha: Number(getComputedStyle(cell, "::before").opacity),
      }))));
      for (const scale of scales) assert.deepEqual(scale, expected.map(value => ({ value: `${value}%`, alpha: value / 100 })));
    }
    async function save() {
      const button = page.getByRole("button", { name: "Save changes", exact: true });
      await button.click();
      await button.waitFor({ state: "hidden" });
    }
    await open();
    await assertSteps([100, 80, 60, 40, 20, 10]);
    const first = group.getByRole("spinbutton", { name: "Opacity step 1" });
    await first.fill("80");
    await first.press("Enter");
    assert.match(await group.getByRole("alert").innerText(), /already exists/);
    await first.fill("95");
    await first.press("Enter");
    await assertSteps([95, 80, 60, 40, 20, 10]);
    await group.getByRole("button", { name: "+ Add step" }).click();
    await assertSteps([100, 95, 80, 60, 40, 20, 10]);
    await group.getByRole("button", { name: "Delete an opacity step" }).click();
    await group.getByRole("button", { name: "Cancel", exact: true }).click();
    await group.getByRole("button", { name: "Delete an opacity step" }).click();
    await group.getByRole("button", { name: "Delete 20% opacity", exact: true }).click();
    await assertSteps([100, 95, 80, 60, 40, 10]);
    await save();
    await open();
    await assertSteps([100, 95, 80, 60, 40, 10]);
    await group.getByRole("button", { name: "+ Add step" }).click();
    await assertSteps([100, 95, 90, 80, 60, 40, 10]);
    await page.locator(".designer-panel-footer").getByRole("button", { name: "Reset", exact: true }).click();
    await assertSteps([100, 95, 80, 60, 40, 10]);
    await page.evaluate(axe.source);
    const accessibility = await page.evaluate(async () => window.axe.run(".designer-opacity-group"));
    assert.deepEqual(accessibility.violations.map(issue => issue.id), []);
    for (const width of [240, 320, 390]) {
      await group.evaluate((group, width) => { group.style.width = `${width}px`; }, width);
      assert.equal(await group.evaluate(group => group.scrollWidth <= group.clientWidth + 1), true, `${system}: ${width}px overflow`);
    }
    await group.evaluate(group => { group.style.removeProperty("width"); group.dir = "rtl"; });
    assert.equal(await group.evaluate(group => group.scrollWidth <= group.clientWidth + 1), true, `${system}: RTL overflow`);
    await group.getByRole("button", { name: "Reset opacity scale", exact: true }).click();
    await assertSteps([100, 80, 60, 40, 20, 10]);
    await save();
    await open();
    await assertSteps([100, 80, 60, 40, 20, 10]);
    assert.deepEqual(errors, []);
    console.log(`PASS ${system}: shared opacity previews, validation, add/delete/cancel, save/reload/discard/reset, axe and responsive/RTL.`);
    await context.close();
  }
} finally {
  await browser.close();
}
