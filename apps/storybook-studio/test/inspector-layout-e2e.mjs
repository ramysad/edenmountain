import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
if (process.env.INSPECTOR_SHOTS) mkdirSync(process.env.INSPECTOR_SHOTS, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

async function open(story, category) {
  await page.goto(`${origin}/?path=/story/${story}`);
  const inspector = page.getByTestId("designer-controls").filter({ has: page.getByRole("heading", { name: category, exact: true }) }).first();
  await inspector.waitFor();
  return inspector;
}

async function headingGeometry(inspector) {
  return inspector.evaluate(root => {
    const search = root.querySelector(".designer-search-field").getBoundingClientRect();
    const heading = root.querySelector(".designer-category");
    const bounds = heading.getBoundingClientRect();
    const icon = heading.querySelector("svg").getBoundingClientRect();
    const text = [...heading.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const range = document.createRange();
    range.selectNodeContents(text);
    const title = range.getBoundingClientRect();
    return { gap: bounds.top - search.bottom, iconCenter: icon.y + icon.height / 2, titleCenter: title.y + title.height / 2 };
  });
}

async function assertFieldMetrics(inspector, context, height = 40, radius = 12) {
  const report = await inspector.evaluate((root, { height, radius }) => {
    const errors = [];
    const fields = [...root.querySelectorAll('input:not([type="checkbox"],[type="radio"],[type="range"],[type="color"],[type="hidden"]), select:not(.designer-color-format), textarea, .designer-floating-select-trigger, .designer-segments, .designer-editor-summary')]
      .filter(field => field.getBoundingClientRect().height > 1 && !field.classList.contains("designer-search"));
    for (const field of fields) {
      const bounds = field.getBoundingClientRect();
      const style = getComputedStyle(field);
      const name = field.getAttribute("aria-label") ?? field.className;
      if (field.tagName === "TEXTAREA" ? bounds.height < height : Math.abs(bounds.height - height) > 0.5) errors.push(`${name}: height ${bounds.height}, expected ${height}`);
      if (style.borderTopLeftRadius !== `${radius}px`) errors.push(`${name}: radius ${style.borderTopLeftRadius}, expected ${radius}px`);
    }
    for (const row of root.querySelectorAll(".designer-field, .designer-opacity-row, .designer-space-row, .designer-gradient-row:not(.designer-gradient-row-delete)")) {
      if (row.getBoundingClientRect().height <= 1) continue;
      const style = getComputedStyle(row);
      if (style.paddingTop !== "3px" || style.paddingBottom !== "3px") errors.push(`${row.className}: row padding is not 3px`);
    }
    if (root.scrollWidth > root.clientWidth + 1) errors.push("Inspector overflows horizontally");
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) errors.push("Manager overflows horizontally");
    return { errors, count: fields.length };
  }, { height, radius });
  assert.ok(report.count > 0, `${context}: measured actual fields`);
  assert.deepEqual(report.errors, [], context);
}

try {
  const colors = await open("studio-1-foundations--color", "Brand colors");
  const reference = await headingGeometry(colors);
  const icons = await open("studio-1-foundations--icons", "Library");
  const geometry = await headingGeometry(icons);
  assert.equal(geometry.gap, reference.gap, "Search-to-category spacing must match Colors");
  assert.equal(geometry.gap, 28);
  assert.ok(Math.abs(geometry.iconCenter - geometry.titleCenter) <= 1, "Category title and icon must be centered");

  const field = icons.locator(".designer-field").filter({ has: page.getByRole("textbox", { name: "Library icon", exact: true }) });
  const metrics = await field.evaluate(row => {
    const label = row.querySelector(".designer-label");
    const input = row.querySelector(".designer-editor-control input");
    const describedBy = input.getAttribute("aria-describedby");
    const description = describedBy ? document.getElementById(describedBy) : null;
    const labelBounds = label.getBoundingClientRect();
    const inputBounds = input.getBoundingClientRect();
    return {
      labelCenter: labelBounds.y + labelBounds.height / 2,
      inputCenter: inputBounds.y + inputBounds.height / 2,
      labelRight: labelBounds.right,
      inputLeft: inputBounds.left,
      visibleHint: Boolean(row.querySelector(":scope > .designer-hint")),
      description: description?.textContent ?? "",
      descriptionClipped: description ? description.getBoundingClientRect().width <= 1 : false,
      tooltip: label.getAttribute("title") ?? "",
    };
  });
  assert.ok(Math.abs(metrics.labelCenter - metrics.inputCenter) <= 1, "Field label must align with its input");
  assert.ok(metrics.labelRight <= metrics.inputLeft, "Label sits left of the value");
  assert.equal(metrics.visibleHint, false, "Designers see no hint paragraph under fields");
  assert.match(metrics.description, /Select an icon in the grid/, "The hint remains the input's accessible description");
  assert.equal(metrics.descriptionClipped, true, "The accessible description is visually hidden");
  assert.match(metrics.tooltip, /Select an icon in the grid/, "The hint is the label tooltip");
  await icons.getByRole("searchbox", { name: "Find a design property" }).fill("grid");
  await icons.getByRole("textbox", { name: "Library icon", exact: true }).waitFor();
  await icons.getByRole("searchbox", { name: "Find a design property" }).fill("");
  const inputHeight = await field.locator("input").evaluate(input => input.getBoundingClientRect().height);
  const segments = icons.getByRole("radiogroup", { name: "Style / weight", exact: true });
  assert.equal(await segments.evaluate(element => element.getBoundingClientRect().height), inputHeight);
  assert.equal(inputHeight, 40);
  await segments.getByRole("radio", { name: "Bold", exact: true }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('[role="radiogroup"][aria-label="Style / weight"] input')].some(input => input.checked && input.getAttribute("aria-label") === "Bold"));
  assert.equal(await segments.getByRole("radio", { name: "Bold", exact: true }).isChecked(), true);

  for (const width of [320, 440]) {
    await icons.evaluate((root, width) => { root.style.width = `${width}px`; }, width);
    const overflow = await icons.evaluate(root => root.scrollWidth > root.clientWidth + 1);
    assert.equal(overflow, false, `${width}px inspector must not overflow`);
    const label = await field.locator(".designer-label").boundingBox();
    const input = await field.locator("input").boundingBox();
    assert.ok(Math.abs((label.y + label.height / 2) - (input.y + input.height / 2)) <= 1, `${width}px keeps label and value on one row`);
  }
  await icons.evaluate(root => { root.style.width = "280px"; });
  const stacked = await field.evaluate(row => row.querySelector(".designer-label").getBoundingClientRect().bottom <= row.querySelector("input").getBoundingClientRect().top);
  assert.equal(stacked, true, "Below a 300px panel the label stacks above the value");
  console.log("PASS Colors-matched 28px spacing, hints as tooltip + accessible description, input-centered labels, 40px segments, centered category icons, one-row fields at 320–440px and stacking below 300px.");

  let fits = 0;
  for (const mode of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const width of [320, 375, 390, 768, 1600]) {
    const context = await browser.newContext({ viewport: { width, height: 1100 }, colorScheme: mode });
    const sample = await context.newPage();
    const stories = width === 320 || width === 1600 ? ["color", "shapes", "elevation", "button"] : ["shapes"];
    for (const story of stories) {
      const id = story === "button" ? "studio-2-primitives-button--playground" : `studio-1-foundations--${story}`;
      await sample.goto(`${origin}/?path=/story/${id}&globals=uxmsMode:${mode};uxmsDir:${dir}`);
      if (width < 600 && await sample.locator('button[title="Open addon panel"]').isVisible()) await sample.locator('button[title="Open addon panel"]').click();
      const panel = sample.locator('[data-testid="designer-controls-panel"]:visible');
      await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
      await sample.evaluate(dir => { document.documentElement.dir = dir; }, dir);
      await assertFieldMetrics(panel, `${story}/${mode}/${dir}/${width}`);
      if (story === "elevation" && mode === "light") {
        await panel.locator(".designer-editor-summary").first().click();
        await panel.locator(".designer-shadow-editor").waitFor();
        await assertFieldMetrics(panel, `expanded shadow/${mode}/${dir}/${width}`);
      }
      if (width === 1600) {
        const surface = panel.getByTestId("designer-controls").first();
        await surface.evaluate(root => {
          root.style.setProperty("--studio-input-height", "44px");
          root.style.setProperty("--studio-input-radius", "16px");
        });
        await assertFieldMetrics(panel, `shared metric override/${story}/${mode}/${dir}`, 44, 16);
        await surface.evaluate(root => {
          root.style.removeProperty("--studio-input-height");
          root.style.removeProperty("--studio-input-radius");
        });
      }
      if (process.env.INSPECTOR_SHOTS && dir === "ltr" && [320, 1600].includes(width)) {
        await panel.screenshot({ path: `${process.env.INSPECTOR_SHOTS}/${story}-${width}-${mode}.png` });
      }
      fits++;
    }
    await context.close();
  }
  console.log(`PASS Shared field height/radius, row spacing, central metric overrides and ${fits} component/foundation light/dark LTR/RTL responsive fits.`);
} finally {
  await browser.close();
}
