import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

/*
 * Foundation panels at real narrow layouts and in RTL. Storybook switches to its mobile layout below ~600px, so 320,
 * 375 and 390px viewports give a full-width panel of exactly that width; 768px uses the desktop layout. For each
 * foundation (editors expanded where it has them) the panel must not scroll sideways, rows keep label and value on
 * one row (or stack below ~300px), nothing is clipped and the manager and preview do not overflow.
 *   STORYBOOK_URL  manager origin    FOUNDATIONS_SHOTS  folder for screenshots (optional)
 */
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.FOUNDATIONS_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const STORIES = ["spacing-and-sizes", "shapes", "borders-and-opacity", "elevation", "motion", "color", "typography"];
const WIDTHS = [320, 375, 390, 768];
const STEP_TIMEOUT = Number(process.env.FOUNDATIONS_STEP_TIMEOUT ?? 20000);
const started = Date.now();
const progress = message => console.log(`[${((Date.now() - started) / 1000).toFixed(0)}s] ${message}`);
const browser = await chromium.launch();
const problems = [];
let checked = 0;

/**
 * Opens the Controls panel: the desktop right panel, or the mobile layout's addon panel. In the mobile layout the
 * panel is not mounted until it is opened with the bar's "Open addon panel" button, so it must be opened first;
 * waiting for it to attach (as an earlier version did, for up to 60s per story) never succeeds and made the run take
 * well over ten minutes.
 */
async function openControls(page, width) {
  const visible = () => page.locator('[data-testid="designer-controls-panel"]:visible').first();
  if (width < 600) {
    await page.locator('button[title="Open addon panel"]').first().click({ timeout: STEP_TIMEOUT });
  }
  const panel = visible();
  await panel.locator(".designer-field").first().waitFor({ timeout: STEP_TIMEOUT });
  return panel;
}

async function audit(page, panel, context) {
  const report = await panel.evaluate(root => {
    const issues = [];
    const scroller = root.querySelector(".designer-controls-scroll") ?? root;
    if (scroller.scrollWidth > scroller.clientWidth + 1) issues.push(`panel scrolls sideways (${scroller.scrollWidth} > ${scroller.clientWidth})`);
    const panelBox = root.getBoundingClientRect();
    for (const row of root.querySelectorAll(".designer-field")) {
      if (!row.offsetParent) continue;
      const label = row.querySelector(":scope > .designer-label");
      const name = label?.textContent?.trim() ?? "field";
      if (row.scrollWidth > row.clientWidth + 1) issues.push(`${name}: row overflows`);
      const box = row.getBoundingClientRect();
      if (box.left < panelBox.left - 1 || box.right > panelBox.right + 1) issues.push(`${name}: row leaves the panel`);
      if (label && label.scrollWidth > label.clientWidth + 1) issues.push(`${name}: label is clipped`);
      for (const value of row.querySelectorAll(".designer-floating-select-value")) if (value.scrollWidth > value.clientWidth + 1) issues.push(`${name}: trigger "${value.textContent}" is clipped`);
      for (const control of row.querySelectorAll("input, button, [role=combobox], .designer-editor-panel")) {
        const rect = control.getBoundingClientRect();
        if (rect.width && (rect.right > panelBox.right + 1 || rect.left < panelBox.left - 1)) issues.push(`${name}: a control leaves the panel`);
      }
      const segments = row.querySelector(".designer-segments");
      if (segments && new Set([...segments.querySelectorAll(".designer-segment")].map(item => Math.round(item.getBoundingClientRect().top))).size > 1) issues.push(`${name}: segments wrap`);
    }
    return issues;
  });
  const page_ = await page.evaluate(() => ({ document: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  if (page_.document > 1) report.push(`manager overflows by ${page_.document}px`);
  // At 768px Storybook's desktop layout gives the preview iframe only ~100px beside the sidebar and panel, so the
  // canvas is judged only when it is at least phone-sized; the 320-390px mobile layouts exercise the preview at width.
  const frameWidth = await page.locator("#storybook-preview-iframe").evaluate(frame => frame.getBoundingClientRect().width).catch(() => 0);
  const preview = frameWidth < 300 ? 0 : await page.frameLocator("#storybook-preview-iframe").locator("html").evaluate(root => root.scrollWidth - root.clientWidth).catch(() => 0);
  if (preview > 1) report.push(`preview overflows by ${preview}px`);
  for (const issue of report) problems.push(`${context}: ${issue}`);
  checked += 1;
}

try {
  for (const rtl of [false, true]) {
    for (const width of WIDTHS) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      // Every wait and click is bounded, so a broken step fails that story quickly instead of stalling the run.
      page.setDefaultTimeout(STEP_TIMEOUT);
      page.setDefaultNavigationTimeout(STEP_TIMEOUT * 2);
      progress(`${width}px${rtl ? " RTL" : ""}`);
      for (const story of STORIES) {
        const context = `${story} @ ${width}px${rtl ? " RTL" : ""}`;
        try {
          await page.goto(`${origin}/?path=/story/studio-1-foundations--${story}${rtl ? "&globals=uxmsDir:rtl" : ""}`, { waitUntil: "domcontentloaded" });
          const panel = await openControls(page, width);
          await page.waitForTimeout(500);
          await audit(page, panel, context);
          // Expand every editor the story offers (shadow, easing) and audit again. The triggers are found by their
          // stable aria-controls id: a locator filtered on aria-expanded="false" would re-resolve to the NEXT editor
          // as soon as one is opened, and pressing Escape on that hidden element waited out the whole timeout.
          const editorIds = await panel.locator('button[aria-expanded="false"][aria-controls$="-editor"]').evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-controls")));
          for (const [index, editorId] of editorIds.entries()) {
            const trigger = panel.locator(`button[aria-controls="${editorId}"]`);
            if (!(await trigger.isVisible())) continue;
            await trigger.click();
            await page.waitForTimeout(200);
            await audit(page, panel, `${context} (editor ${index + 1} open)`);
            await trigger.focus();
            await page.keyboard.press("Escape");
          }
          if (shots) await page.screenshot({ path: `${shots}/${story}-${width}${rtl ? "-rtl" : ""}.png` });
        } catch (error) {
          problems.push(`${context}: ${String(error.message).split("\n")[0]}`);
        }
        progress(`${context}: ${problems.filter(problem => problem.startsWith(context)).length} problem(s)`);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(problems, [], `Foundation responsive/RTL problems:\n${problems.join("\n")}`);
console.log(`PASS Foundation responsive: ${checked} audits across ${STORIES.length} foundations at ${WIDTHS.join("/")}px, LTR and RTL, editors expanded.`);
