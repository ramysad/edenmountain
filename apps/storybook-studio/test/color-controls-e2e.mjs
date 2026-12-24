import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { colorScale, nearestShade } from "../../../src/showcase/color-scale.js";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const errors = [];

try {
  for (const [system, brandCount] of [["solid", 3], ["studio", 1]]) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, hasTouch: true });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    const url = `${origin}/?path=/story/${system === "studio" ? "studio-1-foundations--color" : `design-systems-${system}-foundations--colors`}`;
    const inspector = () => page.getByTestId("designer-controls").filter({ has: page.getByRole("heading", { name: "Brand colors", exact: true }) });
    const root = () => {
      const frame = page.frameLocator("#storybook-preview-iframe");
      return system === "studio" ? frame : frame.frameLocator("system-showcase iframe");
    };
    async function open() {
      await page.goto(url);
      await root().locator(".color-palette-row").first().waitFor();
      if (!await inspector().isVisible()) await page.getByRole("tab", { name: /^Controls/ }).click();
      await inspector().getByRole("heading", { name: "Brand colors", exact: true }).waitFor();
    }
    async function setColor(control, value) {
      const before = await control.boundingBox();
      await control.locator(".designer-color-hex").click();
      const input = control.getByRole("textbox", { name: / HEX$/ });
      assert.equal(await input.evaluate(input => input === document.activeElement), true, "HEX is focused first");
      assert.deepEqual(await control.boundingBox(), before, "Floating picker does not shift rows");
      assert.equal(await control.getByRole("slider").count(), 2, "Spectrum and hue are visible immediately");
      assert.equal(await control.getByRole("dialog").evaluate(panel => panel.matches(":popover-open") && getComputedStyle(panel).position === "fixed"), true, "Picker uses the unclipped floating top layer");
      await input.fill(value);
      await control.getByRole("button", { name: "Done", exact: true }).click();
    }
    async function assertColor(index, value) {
      const row = root().locator(".color-palette-row").nth(index);
      await row.and(root().locator(`[data-color="${value}"]`)).waitFor();
      await row.locator(".color-palette-dot").waitFor();
      await row.locator(".color-palette-swatch code").filter({ hasText: value }).waitFor();
      assert.equal(await row.getAttribute("data-color"), value);
      const cells = await row.locator(".color-palette-shades .color-palette-cell").evaluateAll(cells => cells.map(cell => ({ label: cell.getAttribute("aria-label"), dot: !!cell.querySelector(".color-palette-dot") })));
      const shades = cells.map(cell => { const [, step, shade] = cell.label.match(/ (\d+): (#[0-9a-f]+)/i); return { step: Number(step), value: shade, dot: cell.dot }; });
      const step = nearestShade(value, shades);
      assert.deepEqual(shades.filter(shade => shade.dot).map(shade => shade.step), [step], "The dot marks the shade closest to the picked colour");
      assert.match(cells.find(cell => cell.dot).label, new RegExp(` ${step}: #[0-9a-f]+, main color$`, "i"));
      assert.equal(await row.locator(".color-palette-opacity .color-palette-cell").first().evaluate(cell => getComputedStyle(cell).getPropertyValue("--swatch")), value);
    }
    await open();
    assert.equal(await inspector().locator('.designer-color-control').count(), brandCount + 6);
    await inspector().getByRole("heading", { name: "System colors", exact: true }).waitFor();
    const brandInput = inspector().locator('.designer-color-control').first();
    const systemInput = inspector().locator('.designer-color-control').nth(brandCount);
    const brandDefault = await brandInput.locator(".designer-color-hex").inputValue();
    const systemDefault = await systemInput.locator(".designer-color-hex").inputValue();
    const brandName = await root().locator(".color-palette-row h3").first().innerText();
    const sourceToken = await root().locator(".color-palette-shades typography-token").first().getAttribute("token");
    await brandInput.locator(".designer-color-name").fill("Ocean blue");
    await root().locator(".color-palette-row h3").first().filter({ hasText: "Ocean blue" }).waitFor();
    assert.equal(await root().locator(".color-palette-shades typography-token").first().getAttribute("token"), sourceToken, "Renaming preserves tokens");
    await setColor(brandInput, "#123456");
    await assertColor(0, "#123456");
    const format = brandInput.getByRole("combobox", { name: / color format$/ });
    const valueInput = brandInput.locator(".designer-color-hex");
    await valueInput.click();
    await format.selectOption("RGB");
    assert.equal(await valueInput.inputValue(), "(18,52,86)");
    assert.equal(await brandInput.getByRole("dialog").isVisible(), true, "Format dropdown keeps the picker open");
    assert.equal(await valueInput.evaluate(input => input === document.activeElement), true, "Value input remains engaged");
    await valueInput.fill("(255,0,0)");
    await assertColor(0, "#ff0000");
    // The swatch became a picker button in 370e244; its accessible name still carries the value.
    await brandInput.getByRole("button", { name: /swatch: #ff0000$/ }).waitFor();
    await valueInput.fill("(256,0,0)");
    await brandInput.getByRole("alert").waitFor();
    await assertColor(0, "#ff0000");
    await format.selectOption("HSL");
    assert.equal(await valueInput.inputValue(), "(0,100,50)");
    await valueInput.fill("(120,100,50)");
    await assertColor(0, "#00ff00");
    await brandInput.getByRole("slider", { name: "Hue", exact: true }).press("ArrowRight");
    await page.waitForFunction(() => document.querySelector(".designer-color-hex")?.value !== "(120,100,50)");
    assert.match(await valueInput.inputValue(), /^\([\d.,]+\)$/, "Spectrum changes use compact tuples");
    await format.selectOption("HEX");
    await valueInput.fill("#123456");
    await brandInput.getByRole("button", { name: "Done", exact: true }).click();
    await assertColor(0, "#123456");
    const systemToken = root().locator(".color-palette-row").nth(brandCount).locator(".color-palette-shades typography-token").first();
    const systemTokenName = await systemToken.getAttribute("token");
    await systemInput.locator(".designer-color-name").fill("Graphite");
    await root().locator(".color-palette-row h3").nth(brandCount).filter({ hasText: "Graphite" }).waitFor();
    assert.equal(await systemToken.getAttribute("token"), systemTokenName, "System preview tokens also remain stable");
    await setColor(systemInput, "#456789");
    await assertColor(brandCount, "#456789");
    await brandInput.locator(".designer-color-hex").click();
    const hex = brandInput.getByRole("textbox", { name: / HEX$/ });
    await hex.fill("#xyz");
    await brandInput.getByRole("alert").waitFor();
    assert.equal(await root().locator(".color-palette-row").first().getAttribute("data-color"), "#123456", "Invalid HEX never updates preview");
    await hex.fill("#123456");
    const spectrum = brandInput.locator(".react-colorful__saturation");
    const spectrumBounds = await spectrum.boundingBox();
    await page.mouse.move(spectrumBounds.x + 20, spectrumBounds.y + 20);
    await page.mouse.down();
    await page.mouse.move(spectrumBounds.x + spectrumBounds.width * .7, spectrumBounds.y + spectrumBounds.height * .4, { steps: 5 });
    await page.mouse.up();
    const dragged = await hex.inputValue();
    assert.notEqual(dragged, "#123456", "Dragging the visible spectrum updates HEX");
    await assertColor(0, dragged);
    await brandInput.getByRole("slider", { name: "Hue", exact: true }).press("ArrowRight");
    await page.waitForFunction(previous => document.querySelector(".designer-color-hex")?.value !== previous, dragged);
    const keyed = await hex.inputValue();
    assert.notEqual(keyed, dragged, "Hue supports keyboard changes");
    await assertColor(0, keyed);
    await page.touchscreen.tap(spectrumBounds.x + 35, spectrumBounds.y + 35);
    await page.waitForFunction(previous => document.querySelector(".designer-color-hex")?.value !== previous, keyed);
    const touched = await hex.inputValue();
    assert.notEqual(touched, keyed, "Spectrum supports touch");
    await assertColor(0, touched);
    await hex.fill("#123456");
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () => (await window.axe.run(".designer-color-control", {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
    })).violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) })));
    assert.deepEqual(violations, [], `${system}: expanded color controls accessibility`);
    for (const width of [240, 280, 320, 390]) {
      for (const dir of ["ltr", "rtl"]) {
        await inspector().evaluate((element, { width, dir }) => {
          element.style.width = `${width}px`;
          element.dir = dir;
        }, { width, dir });
        for (const notation of ["HEX", "RGB", "HSL"]) {
          await format.selectOption(notation);
          const layout = await brandInput.evaluate(row => {
            const name = row.querySelector(".designer-color-name");
            const chip = row.querySelector(".designer-color-chip");
            const field = row.querySelector(".designer-hex-field");
            const value = row.querySelector(".designer-color-hex");
            const label = row.querySelector(".designer-color-format-label > span");
            const arrow = row.querySelector(".designer-color-format-label svg");
            const bounds = row.getBoundingClientRect();
            const sameLine = [name, chip, field].every(element => {
              const rect = element.getBoundingClientRect();
              return Math.abs(rect.top + rect.height / 2 - (bounds.top + bounds.height / 2)) < 1;
            });
            const overflow = [name, chip, field].some(element => {
              const rect = element.getBoundingClientRect();
              return rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
            });
            const labelGap = arrow.getBoundingClientRect().left - label.getBoundingClientRect().right;
            const valueStart = value.getBoundingClientRect().left + parseFloat(getComputedStyle(value).borderLeftWidth) + parseFloat(getComputedStyle(value).paddingLeft);
            return { sameLine, overflow, ellipsis: getComputedStyle(name).textOverflow, grouped: labelGap < valueStart - arrow.getBoundingClientRect().right };
          });
          assert.deepEqual(layout, { sameLine: true, overflow: false, ellipsis: "ellipsis", grouped: true }, `${system}/${notation}/${width}/${dir}: compact row and grouped label-arrow spacing`);
        }
        const bounds = await brandInput.getByRole("dialog").boundingBox();
        const viewport = page.viewportSize();
        assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height, "Floating picker stays in viewport");
      }
    }
    await inspector().evaluate(element => { element.style.removeProperty("width"); element.removeAttribute("dir"); });
    await format.selectOption("HEX");
    await hex.press("Escape");
    assert.equal(await brandInput.locator(".designer-color-hex").evaluate(element => element === document.activeElement), true);
    await brandInput.locator(".designer-color-hex").click();
    await inspector().getByRole("heading", { name: "Brand colors", exact: true }).click();
    assert.equal(await brandInput.getByRole("dialog").count(), 0, "Outside click dismisses floating picker");
    assert.equal(await root().locator(".color-palette-group").nth(2).locator(".color-palette-swatch code").first().textContent(), system === "studio" ? "#121212" : "#000000");
    const save = page.getByTestId("uxms-save-content");
    const categorySave = page.getByRole("button", { name: "Save changes", exact: true });
    const categoryReset = page.getByRole("button", { name: "Reset", exact: true });
    const saveBounds = await categorySave.boundingBox();
    const resetBounds = await categoryReset.boundingBox();
    assert.ok(resetBounds.x < saveBounds.x, "Category reset is left of Save");
    const panel = page.getByTestId("designer-controls-panel").first();
    for (const scrollTop of [0, 10000, 0]) {
      await panel.locator(".designer-controls-scroll").evaluate((element, top) => { element.scrollTop = top; }, scrollTop);
      const bottom = await panel.evaluate(element => ({
        panel: element.getBoundingClientRect().bottom,
        footer: element.querySelector(".designer-panel-footer").getBoundingClientRect().bottom,
        count: element.querySelectorAll(".designer-panel-footer").length,
      }));
      assert.equal(bottom.count, 1, "One action bar covers every category");
      assert.ok(Math.abs(bottom.panel - bottom.footer) < 1, "Action bar stays at the panel bottom during scroll");
    }
    const fieldReset = inspector().getByRole("button", { name: `Reset ${brandName.toLowerCase()}`, exact: true });
    assert.equal(await fieldReset.innerText(), "", "Field reset is icon-only");
    assert.equal(await fieldReset.locator("svg").count(), 1);
    await categorySave.click();
    await page.waitForFunction(() => document.querySelector('[data-testid="uxms-save-content"]')?.disabled);
    assert.equal(await categorySave.count(), 0, "Saved category actions disappear");
    await open();
    await assertColor(0, "#123456");
    await assertColor(brandCount, "#456789");
    assert.equal(await systemInput.locator(".designer-color-name").inputValue(), "Graphite");
    assert.equal(await inspector().locator('.designer-color-hex').first().inputValue(), "#123456");
    assert.equal(await brandInput.locator(".designer-color-name").inputValue(), "Ocean blue");
    await root().locator(".color-palette-row h3").first().filter({ hasText: "Ocean blue" }).waitFor();
    await inspector().getByRole("button", { name: `Reset ${brandName.toLowerCase()}`, exact: true }).click();
    await inspector().getByRole("button", { name: `Reset ${brandName.toLowerCase()} label`, exact: true }).click();
    await page.waitForFunction(name => document.querySelector(".designer-color-name")?.value === name, brandName);
    await root().locator(".color-palette-row h3").first().filter({ hasText: brandName }).waitFor();
    await assertColor(0, brandDefault);
    assert.equal(await brandInput.locator(".designer-color-name").inputValue(), brandName);
    await setColor(systemInput, "#abcdef");
    await categoryReset.click();
    await assertColor(0, "#123456");
    await assertColor(brandCount, "#456789");
    assert.equal(await brandInput.locator(".designer-color-name").inputValue(), "Ocean blue");
    assert.equal(await systemInput.locator(".designer-color-name").inputValue(), "Graphite");
    await inspector().getByRole("button", { name: `Reset ${brandName.toLowerCase()}`, exact: true }).click();
    await inspector().getByRole("button", { name: `Reset ${brandName.toLowerCase()} label`, exact: true }).click();
    await inspector().getByRole("button", { name: "Reset slate", exact: true }).click();
    await inspector().getByRole("button", { name: "Reset slate label", exact: true }).click();
    await assertColor(0, brandDefault);
    await assertColor(brandCount, systemDefault);
    await page.waitForFunction(index => document.querySelectorAll(".designer-color-name")[index]?.value === "Slate", brandCount);
    assert.equal(await systemInput.locator(".designer-color-name").inputValue(), "Slate");
    if (system === "studio") {
      await save.click();
      await page.waitForFunction(() => document.querySelector('[data-testid="uxms-save-content"]')?.disabled);
      for (const [theme, themeSeed] of [["luxury", "#ae7e1c"], ["playful", "#a06ee1"]]) {
        const seed = colorScale(themeSeed, 500, [500])[0].value;
        await page.goto(`${url}&globals=uxmsTheme:${theme}`);
        await assertColor(0, seed);
        assert.equal(await inspector().locator('.designer-color-hex').first().inputValue(), seed, "Unedited pickers follow the theme");
        await setColor(inspector().locator('.designer-color-control').first(), "#112233");
        await assertColor(0, "#112233");
        await inspector().getByRole("button", { name: "Reset primary brand", exact: true }).click();
        await assertColor(0, seed);
      }
    }
    const brandGroup = inspector().getByRole("region", { name: "Brand colors controls" });
    const brandRows = () => brandGroup.locator(".designer-color-control");
    const initialName = await brandRows().first().locator(".designer-color-name").inputValue();
    assert.equal(await inspector().getByRole("button", { name: "+ Add color", exact: true }).count(), 1, "Only brand colors allow adding");
    await brandGroup.getByRole("button", { name: "+ Add color", exact: true }).click();
    await brandRows().nth(brandCount).waitFor();
    assert.equal(await brandRows().count(), brandCount + 1);
    await brandRows().last().locator(".designer-color-name").fill("Added ocean");
    await setColor(brandRows().last(), "#112233");
    await root().locator(".color-palette-row h3").filter({ hasText: "Added ocean" }).waitFor();
    await assertColor(brandCount, "#112233");
    await page.addScriptTag({ content: axe.source });
    await brandGroup.getByRole("button", { name: "Delete a brand color", exact: true }).click();
    const deletionViolations = await brandGroup.evaluate(async element => (await window.axe.run(element, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
    })).violations.map(violation => violation.id));
    assert.deepEqual(deletionViolations, [], "Brand delete selection remains accessible");
    await brandGroup.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await brandRows().count(), brandCount + 1, "Cancel leaves every row intact");
    await brandGroup.getByRole("button", { name: "Delete a brand color", exact: true }).click();
    await brandGroup.getByRole("button", { name: `Delete ${initialName}`, exact: true }).click();
    await root().getByRole("heading", { name: initialName, exact: true }).waitFor({ state: "detached" });
    await save.click();
    await page.waitForFunction(() => document.querySelector('[data-testid="uxms-save-content"]')?.disabled);
    await open();
    await brandGroup.getByRole("textbox", { name: `${initialName} label`, exact: true }).waitFor({ state: "detached" });
    assert.equal(await brandRows().count(), brandCount);
    assert.equal(await brandRows().last().locator(".designer-color-name").inputValue(), "Added ocean");
    assert.equal(await brandRows().last().locator(".designer-color-hex").inputValue(), "#112233");
    await root().getByRole("heading", { name: initialName, exact: true }).waitFor({ state: "detached" });
    assert.equal(await root().getByRole("heading", { name: initialName, exact: true }).count(), 0, "Deleted original stays deleted after reload");
    assert.equal(await brandGroup.getByRole("button", { name: "Delete a brand color", exact: true }).count(), brandCount > 1 ? 1 : 0, "Last color cannot be deleted");
    await brandGroup.getByRole("button", { name: "+ Add color", exact: true }).click();
    await brandGroup.getByRole("button", { name: "Delete a brand color", exact: true }).click();
    await brandGroup.getByRole("button", { name: "Delete Added ocean", exact: true }).click();
    await brandRows().nth(brandCount).waitFor({ state: "detached" });
    assert.equal(await brandRows().count(), brandCount, "New colors can be selected for deletion too");
    await brandGroup.getByRole("button", { name: "Reset brand colors", exact: true }).click();
    await root().locator(".color-palette-row h3").first().filter({ hasText: initialName }).waitFor();
    assert.equal(await brandRows().count(), brandCount, "Reset restores authored palette membership");
    console.log(`PASS ${system}: color edits/formats, add/delete/cancel, last-color protection, save/reload and reset.`);
    await context.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
