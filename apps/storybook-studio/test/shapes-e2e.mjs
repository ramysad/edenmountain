import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import axe from "axe-core";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const story = "studio-1-foundations--shapes";
const shots = process.env.SHAPES_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
const frame = page => page.frameLocator("#storybook-preview-iframe");
const corner = (panel, factor, name) => panel.getByRole("region", { name: `${factor} controls`, exact: true }).getByRole("combobox", { name, exact: true });

async function choose(page, field, label) {
  await field.click();
  await page.getByRole("option", { name: new RegExp(`^${label} `) }).first().click();
}

async function open(page, mode, dir = "ltr") {
  await page.goto(`${origin}/?path=/story/${story}&globals=uxmsMode:${mode};uxmsDir:${dir}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  if (page.viewportSize().width < 600) await page.locator('button[title="Open addon panel"]').click();
  await panel.locator('[data-corners="true"]').first().waitFor({ timeout: 90000 });
  return panel;
}

async function waitAttribute(locator, name, value) {
  await locator.evaluate((element, { name, value }) => new Promise((resolve, reject) => {
    if (element.getAttribute(name) === value) { resolve(); return; }
    const timer = setTimeout(() => { observer.disconnect(); reject(new Error(`${name}: ${element.getAttribute(name)} instead of ${value}`)); }, 15000);
    const observer = new MutationObserver(() => {
      if (element.getAttribute(name) === value) { clearTimeout(timer); observer.disconnect(); resolve(); }
    });
    observer.observe(element, { attributes: true });
  }), { name, value });
}

async function stepperPosition(field) {
  return field.evaluate(element => {
    const input = element.getBoundingClientRect();
    const spinner = element.closest(".designer-floating-select").querySelector(".designer-stepper").getBoundingClientRect();
    return [spinner.left - input.left, spinner.top - input.top, spinner.width, spinner.height, input.width];
  });
}

try {
  for (const mode of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1100 }, colorScheme: mode });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    let panel = await open(page, mode);
    await frame(page).getByTestId("corner-card").waitFor({ timeout: 90000 });
    const outer = frame(page).getByTestId("corner-card");
    const nested = frame(page).getByTestId("corner-nested-card");
    assert.equal(await outer.getAttribute("data-radius"), "24,24,24,24");
    assert.equal(await nested.getAttribute("data-radius"), "12,12,12,12");
    assert.equal(await frame(page).locator(".specimen__grid figure").count(), 0, "Legacy gallery stays hidden");
    assert.equal(await panel.getByRole("combobox", { name: "Control shape", exact: true }).count(), 0, "Shape roles stay out of this panel");
    for (const factor of ["Radius", "Chamfer"]) {
      const region = panel.getByRole("region", { name: `${factor} controls`, exact: true });
      assert.equal(await region.getByRole("spinbutton", { name: `Base ${factor.toLowerCase()}`, exact: true }).count(), 1);
      assert.equal(await region.getByRole("button", { name: `Link ${factor} corners` }).getAttribute("aria-pressed"), "true");
    }
    const slantRegion = panel.getByRole("region", { name: "Slant controls", exact: true });
    assert.equal(await slantRegion.getByRole("spinbutton", { name: "Base slant", exact: true }).inputValue(), "5");
    assert.equal(await slantRegion.getByRole("button", { name: "Link Slant edges" }).getAttribute("aria-pressed"), "true");
    assert.equal(await outer.getAttribute("data-slant"), "0,0", "Slant defaults to Sharp on both edges");
    assert.equal(await slantRegion.getByRole("switch").count(), 0, "The Slant link is not a switch row");
    assert.equal(await slantRegion.locator(':scope > .designer-category-header > .designer-category svg[data-glyph="slant"]').count(), 1);
    assert.equal(await slantRegion.locator(':scope > .designer-category-header > button.designer-corner-link').count(), 1, "The Slant lock faces the category label");
    for (const factor of ["Radius", "Chamfer", "Slant"]) {
      const label = factor === "Slant" ? "Link Slant edges" : `Link ${factor} corners`;
      await panel.getByRole("region", { name: `${factor} controls`, exact: true }).getByRole("button", { name: label }).click();
    }
    await choose(page, corner(panel, "Slant", "Left edge"), "2XL");
    await choose(page, corner(panel, "Slant", "Right edge"), "2XL");
    await waitAttribute(outer, "data-slant", "30,30");
    assert.ok(Math.abs(Math.atan(0.3) * 180 / Math.PI - 16.7) < 0.1, "2XL is the reference angle at every measured height");
    const calculation = frame(page).getByTestId("slant-calculation");
    await calculation.waitFor();
    const [, heightText, leftText, rightText] = (await calculation.innerText()).match(/^At ([\d.]+)px high, the left\/right offsets are ([\d.]+)px \/ ([\d.]+)px\.$/) ?? [];
    assert.ok(heightText, "The preview reports measured Slant offsets");
    const measuredHeight = await outer.locator(":scope > article").evaluate(element => element.getBoundingClientRect().height);
    assert.equal(Number(heightText), measuredHeight);
    assert.equal(Number(leftText), Number((measuredHeight * 0.3).toFixed(1)));
    assert.equal(Number(rightText), Number((measuredHeight * 0.3).toFixed(1)));

    await choose(page, corner(panel, "Chamfer", "Top left"), "2XL");
    await waitAttribute(outer, "data-chamfer", "24,0,0,0");
    assert.ok((await outer.locator(":scope > svg path").getAttribute("d")).match(/ A/g).length >= 5, "Rounded chamfer has two round joins");
    for (const name of ["Top left", "Top right", "Bottom left", "Bottom right"]) await choose(page, corner(panel, "Radius", name), "Sharp");
    await waitAttribute(outer, "data-radius", "0,0,0,0");
    assert.doesNotMatch(await outer.locator(":scope > svg path").getAttribute("d"), / A/, "Chamfer works without radius");
    await choose(page, corner(panel, "Radius", "Top left"), "Sm");
    const radiusInput = panel.getByRole("spinbutton", { name: "Base radius", exact: true });
    await radiusInput.fill("6");
    await radiusInput.press("Enter");
    await waitAttribute(outer, "data-radius", "6,0,0,0");
    const chamferInput = panel.getByRole("spinbutton", { name: "Base chamfer", exact: true });
    await chamferInput.fill("6");
    await chamferInput.press("Enter");
    await waitAttribute(outer, "data-chamfer", "36,0,0,0");
    assert.equal(await corner(panel, "Chamfer", "Top left").innerText(), "36 · 2XL");
    await chamferInput.fill("17");
    await chamferInput.press("Enter");
    assert.equal(await chamferInput.inputValue(), "17");
    assert.equal(await chamferInput.getAttribute("aria-invalid"), "true");
    assert.equal(await outer.getAttribute("data-chamfer"), "36,0,0,0");
    await chamferInput.fill("6");
    await chamferInput.press("Enter");
    await panel.getByRole("button", { name: "Save changes", exact: true }).click();
    await page.reload();
    panel = page.locator('[data-testid="designer-controls-panel"]:visible');
    await panel.locator('[data-corners="true"]').first().waitFor({ timeout: 90000 });
    await waitAttribute(outer, "data-radius", "6,0,0,0");
    await waitAttribute(outer, "data-chamfer", "36,0,0,0");
    assert.equal(await panel.getByRole("spinbutton", { name: "Base chamfer", exact: true }).inputValue(), "6");
    const topLeft = corner(panel, "Radius", "Top left");
    await topLeft.focus();
    await topLeft.press("ArrowUp");
    await waitAttribute(outer, "data-radius", "12,0,0,0");
    assert.equal(await topLeft.evaluate(element => element === document.activeElement), true);
    await panel.getByRole("button", { name: "Reset", exact: true }).click();
    await waitAttribute(outer, "data-radius", "6,0,0,0");
    const beforeReset = await topLeft.boundingBox();
    const reset = panel.getByRole("region", { name: "Radius controls", exact: true }).getByRole("button", { name: "Reset top left", exact: true });
    const resetBox = await reset.boundingBox();
    assert.ok(resetBox.x >= beforeReset.x && resetBox.x + resetBox.width <= beforeReset.x + beforeReset.width, "Reset stays inside its field");
    await reset.click();
    await waitAttribute(outer, "data-radius", "36,0,0,0");
    const afterReset = await topLeft.boundingBox();
    assert.deepEqual([afterReset.x, afterReset.width], [beforeReset.x, beforeReset.width], "Reset does not move or resize the field");
    await frame(page).getByRole("button", { name: "Try this shape" }).click();
    await frame(page).getByRole("button", { name: "Preview confirmed" }).waitFor();
    await frame(page).getByRole("button", { name: "Preview confirmed" }).focus();
    assert.equal(await frame(page).getByRole("button", { name: "Preview confirmed" }).evaluate(element => getComputedStyle(element).outlineOffset), "-4px");
    const radiusRegion = panel.getByRole("region", { name: "Radius controls", exact: true });
    const chamferRegion = panel.getByRole("region", { name: "Chamfer controls", exact: true });
    await radiusRegion.getByRole("button", { name: "Link Radius corners" }).click();
    await waitAttribute(outer, "data-radius", "36,36,36,36");
    await radiusRegion.getByRole("button", { name: "Decrease bottom right", exact: true }).click();
    await waitAttribute(outer, "data-radius", "24,24,24,24");
    await chamferRegion.getByRole("button", { name: "Link Chamfer corners" }).click();
    await waitAttribute(outer, "data-chamfer", "36,36,36,36");
    await chamferRegion.getByRole("button", { name: "Decrease top left", exact: true }).click();
    await waitAttribute(outer, "data-chamfer", "24,24,24,24");
    assert.equal(await outer.getAttribute("data-radius"), "24,24,24,24", "Locks are independent by factor");
    await slantRegion.getByRole("button", { name: "Link Slant edges" }).click();
    await waitAttribute(outer, "data-slant", "30,30");
    await slantRegion.getByRole("button", { name: "Decrease left edge", exact: true }).click();
    await waitAttribute(outer, "data-slant", "20,20");
    await panel.getByRole("button", { name: "Save changes", exact: true }).click();
    await page.reload();
    await waitAttribute(outer, "data-radius", "24,24,24,24");
    await waitAttribute(outer, "data-chamfer", "24,24,24,24");
    await waitAttribute(outer, "data-slant", "20,20");
    for (const factor of ["Radius", "Chamfer"]) assert.equal(await panel.getByRole("button", { name: `Link ${factor} corners` }).getAttribute("aria-pressed"), "true");
    assert.equal(await slantRegion.getByRole("button", { name: "Link Slant edges" }).getAttribute("aria-pressed"), "true");
    await radiusRegion.getByRole("button", { name: "Reset bottom right", exact: true }).click();
    await waitAttribute(outer, "data-radius", "36,36,36,36");
    await panel.getByRole("button", { name: "Reset", exact: true }).click();
    await waitAttribute(outer, "data-radius", "24,24,24,24");
    await waitAttribute(outer, "data-slant", "20,20");
    await slantRegion.getByRole("button", { name: "Reset right edge", exact: true }).click();
    await waitAttribute(outer, "data-slant", "0,0");
    await panel.getByRole("button", { name: "Reset", exact: true }).click();
    await waitAttribute(outer, "data-slant", "20,20");
    await radiusRegion.getByRole("button", { name: "Link Radius corners" }).click();
    await radiusRegion.getByRole("button", { name: "Decrease bottom right", exact: true }).click();
    await waitAttribute(outer, "data-radius", "24,24,18,24");
    await panel.getByRole("button", { name: "Reset", exact: true }).click();
    await waitAttribute(outer, "data-radius", "24,24,24,24");
    assert.equal(await radiusRegion.getByRole("button", { name: "Link Radius corners" }).getAttribute("aria-pressed"), "true");
    const search = panel.getByRole("searchbox", { name: "Find a design property" });
    await search.fill("bottom right");
    const filteredCorner = corner(panel, "Radius", "Bottom right");
    await filteredCorner.waitFor();
    assert.deepEqual(await filteredCorner.evaluate(element => {
      const style = getComputedStyle(element.closest(".designer-field"));
      return [style.gridRowStart, style.gridColumnStart];
    }), ["4", "2"], "Filtering preserves the corner's physical position");
    await search.fill("");
    assert.deepEqual(errors, [], `${mode}: no page errors`);
    await context.close();
  }

  let fits = 0;
  for (const mode of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const width of [320, 375, 390, 768, 1600]) {
    const context = await browser.newContext({ viewport: { width, height: 1100 }, colorScheme: mode });
    const page = await context.newPage();
    const panel = await open(page, mode, dir);
    for (const factor of ["Radius", "Chamfer", "Slant"]) {
      const label = factor === "Slant" ? "Link Slant edges" : `Link ${factor} corners`;
      const lock = panel.getByRole("region", { name: `${factor} controls`, exact: true }).getByRole("button", { name: label });
      assert.equal(await lock.getAttribute("aria-pressed"), "true", `${factor} is locked by default`);
      await lock.click();
    }
    await page.evaluate(dir => { document.documentElement.dir = dir; }, dir);
    for (const [factor, direction, attribute, edited, initial] of [
      ["Radius", "Decrease", "data-radius", "16,24,24,24", "24,24,24,24"],
      ["Chamfer", "Increase", "data-chamfer", "2,0,0,0", "0,0,0,0"],
    ]) {
      const region = panel.getByRole("region", { name: `${factor} controls`, exact: true });
      const field = corner(panel, factor, "Top left");
      const before = await stepperPosition(field);
      await region.getByRole("button", { name: `${direction} top left`, exact: true }).click();
      const reset = region.getByRole("button", { name: "Reset top left", exact: true });
      await reset.waitFor();
      await waitAttribute(frame(page).getByTestId("corner-card"), attribute, edited);
      assert.deepEqual(await stepperPosition(field), before, `${mode}/${dir}/${width}/${factor}: editing keeps arrow positions fixed`);
      const order = await field.evaluate(element => {
        const row = element.closest(".designer-field");
        const reset = row.querySelector(".designer-reset").getBoundingClientRect();
        const spinner = row.querySelector(".designer-stepper").getBoundingClientRect();
        return reset.right <= spinner.left;
      });
      assert.equal(order, true, `${factor}: reset is left of the arrows`);
      await reset.click();
      await reset.waitFor({ state: "detached" });
      await waitAttribute(frame(page).getByTestId("corner-card"), attribute, initial);
      assert.deepEqual(await stepperPosition(field), before, `${mode}/${dir}/${width}/${factor}: resetting keeps arrow positions fixed`);
    }
    const slantRegion = panel.getByRole("region", { name: "Slant controls", exact: true });
    const leftEdge = corner(panel, "Slant", "Left edge");
    const slantBefore = await stepperPosition(leftEdge);
    await slantRegion.getByRole("button", { name: "Increase left edge", exact: true }).click();
    await waitAttribute(frame(page).getByTestId("corner-card"), "data-slant", "2.5,0");
    assert.deepEqual(await stepperPosition(leftEdge), slantBefore, `${mode}/${dir}/${width}/Slant: editing keeps arrow positions fixed`);
    await slantRegion.getByRole("button", { name: "Reset left edge", exact: true }).click();
    await waitAttribute(frame(page).getByTestId("corner-card"), "data-slant", "0,0");
    const issues = await panel.evaluate(root => {
      const errors = [];
      const grids = [...root.querySelectorAll('[data-corners="true"]')];
      if (grids.length !== 2) errors.push(`Expected two grids, got ${grids.length}`);
      for (const grid of grids) {
        const fields = [...grid.querySelectorAll(".designer-field[data-corner]")].map(element => element.getBoundingClientRect());
        if (fields.length !== 4 || Math.abs(fields[0].top - fields[1].top) > 1 || Math.abs(fields[2].top - fields[3].top) > 1 || fields[2].top <= fields[0].top || fields[0].left >= fields[1].left) errors.push("Corners are not a physical 2x2 grid");
        for (const element of grid.querySelectorAll(".designer-field, .designer-floating-select-value")) {
          if (element.scrollWidth > element.clientWidth + 1) errors.push(`${element.className} overflows`);
        }
        const edgeGrid = root.querySelector('[data-edges="true"]');
        if (!edgeGrid) errors.push("Missing the Slant edge grid");
        else {
          const fields = [...edgeGrid.querySelectorAll(".designer-field[data-edge]")].map(element => element.getBoundingClientRect());
          if (fields.length !== 2 || Math.abs(fields[0].top - fields[1].top) > 1 || fields[0].left >= fields[1].left) errors.push("Edges are not a physical two-column grid");
          for (const field of edgeGrid.querySelectorAll(".designer-field[data-edge]")) {
            const label = field.querySelector(".designer-label");
            const input = field.querySelector('[role="combobox"]');
            const icon = input?.querySelector(`svg[data-glyph="edge-${field.dataset.edge}"]`);
            const value = input?.querySelector(".designer-floating-select-value");
            if (!label?.classList.contains("designer-visually-hidden")) errors.push("An edge has an external cell label");
            if (!icon || icon.getAttribute("aria-hidden") !== "true") errors.push("Missing decorative edge glyph");
            if (!value || !/^(Sharp|XS|Sm|Md|Lg|XL|2XL)(?: · \d+(?:\.\d+)?%)?$/.test(value.textContent.trim())) errors.push("An edge does not display its named slant scale and calculated percentage");
          }
        }
        for (const field of grid.querySelectorAll(".designer-field[data-corner]")) {
          const label = field.querySelector(".designer-label");
          const input = field.querySelector('[role="combobox"]');
          const icon = input?.querySelector(`svg[data-glyph="corner-${field.dataset.corner}"]`);
          const value = input?.querySelector(".designer-floating-select-value");
          if (!label?.classList.contains("designer-visually-hidden") || label.getBoundingClientRect().width > 1) errors.push("A corner has an external cell label");
          if (!icon || icon.getAttribute("aria-hidden") !== "true") errors.push("Missing decorative corner glyph");
          if (!value || !/^\d+(?:\.\d+)? · (Sharp|XS|Sm|Md|Lg|XL|2XL)$/.test(value.textContent)) errors.push("A corner does not display its calculated number and scale label");
          const detail = value?.querySelector(".designer-floating-select-detail");
          if (!detail || getComputedStyle(detail).display === "none") errors.push("A corner scale label is hidden");
          const spinner = field.querySelector(".designer-stepper")?.getBoundingClientRect();
          if (!spinner?.width) errors.push("Corner chevrons are missing");
          const row = field.getBoundingClientRect();
          const trigger = input.getBoundingClientRect();
          if (trigger.top - row.top < 3 || row.bottom - trigger.bottom < 3) errors.push("Hover has no vertical breathing room");
          if (icon && value) {
            const i = icon.getBoundingClientRect();
            const v = value.getBoundingClientRect();
            const minimumGap = grid.getBoundingClientRect().width <= 288 ? 4 : 8;
            if (v.left - i.right < minimumGap - 0.5) errors.push("Corner glyph is too close to the value");
            if (Math.abs(i.top + i.height / 2 - v.top - v.height / 2) > 2) errors.push("Corner glyph and number are not inline");
          }
        }
      }
      for (const group of root.querySelectorAll('.designer-group[data-corners="true"], .designer-group[data-edges="true"]')) {
        const header = group.querySelector(":scope > .designer-category-header");
        const heading = header?.querySelector(":scope > .designer-category");
        const lock = header?.querySelector(":scope > button.designer-corner-link");
        if (!heading || !lock?.querySelector("svg")) { errors.push(`${group.getAttribute("aria-label")}: missing header lock`); continue; }
        const labelBox = heading.getBoundingClientRect();
        const lockBox = lock.getBoundingClientRect();
        if (Math.abs(labelBox.top + labelBox.height / 2 - lockBox.top - lockBox.height / 2) > 1) errors.push("A lock is not aligned with its category label");
        if (getComputedStyle(header).direction === "rtl" ? lockBox.right > labelBox.left : lockBox.left < labelBox.right) errors.push("A lock does not face its category label");
      }
      if (!root.querySelector('[data-edges="true"] .designer-category svg[data-glyph="slant"]')) errors.push("Slant has no relevant category glyph");
      if (root.querySelector('[data-edges="true"] [role="switch"]')) errors.push("Slant exposes a separate link switch");
      const scroller = root.querySelector(".designer-controls-scroll");
      if (scroller.scrollWidth > scroller.clientWidth + 1) errors.push("Inspector overflows");
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) errors.push("Manager overflows");
      return errors;
    });
    assert.deepEqual(issues, [], `${mode}/${dir}/${width}`);
    await page.evaluate(axe.source);
    await page.mouse.move(0, 0);
    await page.keyboard.press("Escape");
    const audit = await page.evaluate(() => window.axe.run('[data-testid="designer-controls-panel"]', { rules: { region: { enabled: false } } }));
    assert.deepEqual(audit.violations.map(issue => issue.id), [], `${mode}/${dir}/${width}: inspector axe`);
    if (shots && width === 320 && dir === "ltr") {
      await panel.getByRole("region", { name: "Radius controls", exact: true }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${shots}/panel-320-${mode}.png` });
    }
    for (const factor of ["Base radius", "Base chamfer"]) {
      const input = panel.getByRole("spinbutton", { name: factor, exact: true });
      await input.fill("8");
      await input.press("Enter");
    }
    const liveCard = frame(page).getByTestId("corner-card");
    await waitAttribute(liveCard, "data-radius", "48,48,48,48");
    const expectedCuts = [0, 0, 0, 0];
    for (const [name, index] of [["Top left", 0], ["Top right", 1], ["Bottom left", 3], ["Bottom right", 2]]) {
      await choose(page, corner(panel, "Chamfer", name), "2XL");
      expectedCuts[index] = 48;
      await waitAttribute(liveCard, "data-chamfer", expectedCuts.join(","));
    }
    const resetIssues = await panel.evaluate(root => [...root.querySelectorAll('[data-corners="true"] .designer-field[data-corner][data-resettable="true"]')].flatMap(field => {
      const input = field.querySelector('[role="combobox"]').getBoundingClientRect();
      const reset = field.querySelector(".designer-reset").getBoundingClientRect();
      const text = field.querySelector(".designer-floating-select-value");
      const value = text.getBoundingClientRect();
      const icon = field.querySelector(".designer-field-glyph").getBoundingClientRect();
      const minimumGap = field.closest('[data-corners="true"]').getBoundingClientRect().width <= 288 ? 4 : 8;
      const spinner = field.querySelector(".designer-stepper").getBoundingClientRect();
      return reset.left < input.left || spinner.right > input.right || value.right > reset.left || reset.right > spinner.left || value.left - icon.right < minimumGap - 0.5 || text.scrollWidth > text.clientWidth + 1 ? [field.dataset.corner] : [];
    }));
    assert.deepEqual(resetIssues, [], `${mode}/${dir}/${width}: resets stay inside fields without obscuring their numbers`);
    if (width < 600) await page.locator('button[title="Close addon panel"]').click();
    const liveInsets = await frame(page).getByTestId("corner-card").locator(":scope > article > .uxms-card__content").evaluate(element => getComputedStyle(element).paddingTop);
    assert.equal(liveInsets, "24px", "Maximum combined corners grow to a safe token-backed inset");
    const actualWidth = await page.locator("#storybook-preview-iframe").evaluate(element => element.getBoundingClientRect().width);
    if (actualWidth >= 300) assert.equal(await frame(page).locator("html").evaluate(element => element.scrollWidth <= element.clientWidth + 1), true, `${mode}/${dir}/${width}: maximum combined preview overflow`);
    if (shots && dir === "ltr" && [320, 1600].includes(width)) await liveCard.screenshot({ path: `${shots}/combined-${width}-${mode}.png` });
    const preview = await context.newPage();
    await preview.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode};uxmsDir:${dir}`);
    await preview.getByTestId("corner-card").locator(":scope > svg path").waitFor({ state: "attached", timeout: 90000 });
    assert.equal(await preview.locator("html").evaluate(element => element.scrollWidth <= element.clientWidth + 1), true, `${mode}/${dir}/${width}: preview overflow`);
    const inset = await preview.getByTestId("corner-card").locator(":scope > article > .uxms-card__content").evaluate(element => getComputedStyle(element).paddingTop);
    assert.equal(inset, "12px", "Nested calculations use the rendered inset");
    const nestedInset = await preview.getByTestId("corner-nested-card").locator(":scope > article > .uxms-card__content").evaluate(element => getComputedStyle(element).paddingTop);
    assert.equal(nestedInset, "12px", "CTA calculations use the rendered nested inset");
    fits++;
    await context.close();
  }
  console.log(`Shapes: grouped bases, corner locks/unlock, fixed chevrons with reset to their left, hover padding, radius/chamfer independence, invalid drafts, save/reload/discard, keyboard/reset, CTA and ${fits} responsive light/dark LTR/RTL fits passed.`);
} finally {
  await browser.close();
}
