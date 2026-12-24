// Opens every popup-style component in a real browser and checks the OPEN state, which the story
// sweep (closed state only) cannot see: the popup is visible and inside the viewport, axe passes
// with the popup open, the page does not overflow, and Escape closes it and returns focus.
// Consolidated Playgrounds select their example through the `scenario` arg (see preset-playground.tsx).
// Usage: node apps/storybook-studio/test/overlays-e2e.mjs [storybook-url]   (default http://127.0.0.1:6006)
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://127.0.0.1:6006").replace(/\/$/, "");
const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

const focusAndPress = (selector, key) => async (page) => {
  await page.locator(selector).first().focus();
  await page.keyboard.press(key);
};
const CASES = [
  { id: "studio-2-primitives-tooltip--playground", popup: "[role=tooltip]", open: async (page) => page.locator(".uxms-tooltip button").first().focus(), escape: true },
  { id: "studio-2-primitives-popover--playground", popup: "[role=dialog]", open: async (page) => page.locator("button[aria-haspopup=dialog]").first().click(), escape: true },
  // This specimen starts open (defaultOpen), which does not move focus; check its open layout as rendered.
  { id: "studio-2-primitives-dropdown-menu--playground", scenario: "more-actions", popup: "[role=menu]", open: async () => {} },
  { id: "studio-2-primitives-dropdown-menu--playground", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "Enter"), escape: true, focusInside: true },
  { id: "studio-2-primitives-dropdown-menu--playground", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "ArrowUp"), escape: true, focusInside: true },
  {
    id: "studio-2-primitives-context-menu--playground",
    popup: "[role=menu]",
    open: async (page) => {
      await page.locator("[aria-label][tabindex='0']").first().focus();
      await page.keyboard.press("Shift+F10");
    },
    escape: true,
    focusInside: true,
  },
  { id: "studio-3-composites-combobox--playground", popup: "[role=listbox]", open: focusAndPress("[role=combobox]", "ArrowDown"), escape: true },
  {
    id: "studio-3-composites-autocomplete--playground", scenario: "async-user-search",
    popup: "[role=listbox]",
    open: async (page) => {
      await page.locator("[role=combobox]").first().fill("a");
      await page.waitForTimeout(900);
    },
    escape: true,
  },
  { id: "studio-3-composites-multi-select--playground", popup: "[role=listbox]", open: focusAndPress("[role=combobox]", "ArrowDown"), escape: true },
  { id: "studio-3-composites-saved-view-selector--playground", popup: "[role=listbox]", open: focusAndPress("[role=combobox]", "ArrowDown"), escape: true },
  // Level 4 complex components. Native <dialog> elements have no role attribute, so they match dialog[open].
  { id: "studio-4-complex-components-drawer--playground", popup: "dialog[open]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-drawer--playground", scenario: "filters-open", popup: "dialog[open]", open: async () => {}, escape: true },
  { id: "studio-4-complex-components-command-palette--playground", popup: "dialog[open]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-command-palette--playground", popup: "dialog[open]", open: async (page) => { await page.locator("body").click({ position: { x: 2, y: 2 } }); await page.keyboard.press("Control+k"); }, escape: true, focusInside: true },
  { id: "studio-4-complex-components-confirm-dialog--playground", popup: "dialog[open]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  {
    id: "studio-4-complex-components-confirm-dialog--playground", scenario: "delete-project-open",
    popup: "dialog[open]",
    // Escape must still close the dialog while typing in the type-to-confirm field.
    open: async (page) => page.locator("dialog[open] input").first().focus(),
    escape: true,
  },
  { id: "studio-4-complex-components-top-bar--playground", scenario: "desktop", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-page-header--playground", scenario: "project-header", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-toolbar--playground", scenario: "editor-toolbar", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "ArrowDown"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-side-navigation--playground", scenario: "collapsed-rail", popup: "[role=tooltip]", open: async (page) => page.locator(".uxms-tooltip a").first().focus(), escape: true },
  { id: "studio-4-complex-components-date-picker--playground", popup: "[role=dialog]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-date-picker--playground", scenario: "booking-with-min-max", popup: "[role=dialog]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-date-range-picker--playground", popup: "[role=dialog]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-date-range-picker--playground", scenario: "report-with-presets", popup: "[role=dialog]", open: focusAndPress("button[aria-haspopup=dialog]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-data-table--playground", scenario: "selection-pagination-and-row-actions", popup: "[role=menu]", open: focusAndPress("button[aria-haspopup=menu]", "Enter"), escape: true, focusInside: true },
  { id: "studio-4-complex-components-filter-bar--playground", scenario: "narrow-width", popup: ".uxms-filter-bar__controls", open: async (page) => page.locator(".uxms-filter-bar__toggle").first().click() },
];
const ONLY = process.env.UXMS_OVERLAY_FILTER ? new RegExp(process.env.UXMS_OVERLAY_FILTER) : null;
const VARIANTS = [
  { name: "light 1440", width: 1440, globals: "uxmsMode:light" },
  { name: "dark 375 rtl", width: 375, globals: "uxmsMode:dark;uxmsDir:rtl" },
];

const browser = await chromium.launch();
const failures = [];
try {
  for (const variant of VARIANTS) {
    const page = await browser.newPage({ viewport: { width: variant.width, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const c of CASES.filter((item) => !ONLY || ONLY.test(item.id))) {
      const label = `${c.id} (${variant.name})`;
      try {
        errors.length = 0;
        await page.goto(`${base}/iframe.html?id=${c.id}&viewMode=story&globals=${variant.globals}${c.scenario ? `&args=scenario:${c.scenario}` : ""}`);
        await page.waitForFunction(() => document.body.classList.contains("sb-show-main") || document.body.classList.contains("sb-show-errordisplay"), null, { timeout: 15000 });
        await page.evaluate(() => document.fonts.ready);
        await c.open(page);
        const popup = page.locator(c.popup).filter({ visible: true }).first();
        await popup.waitFor({ state: "visible", timeout: 3000 });
        const box = await popup.boundingBox();
        assert.ok(box, "popup has a box");
        assert.ok(box.x >= -1 && box.x + box.width <= variant.width + 1, `popup inside viewport (x ${Math.round(box.x)}–${Math.round(box.x + box.width)} of ${variant.width})`);
        if (c.focusInside) assert.ok(await popup.evaluate((el) => el.contains(document.activeElement)), "focus moved into the popup");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        assert.equal(overflow, false, "no horizontal page overflow with the popup open");
        await page.addScriptTag({ content: axeSource });
        const violations = await page.evaluate(async (tags) => (await axe.run(document.querySelector("#storybook-root"), { runOnly: { type: "tag", values: tags } })).violations.map((v) => `${v.id} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), AXE_TAGS);
        assert.deepEqual(violations, [], "axe passes with the popup open");
        if (c.escape) {
          const trigger = await page.evaluate(() => document.activeElement?.closest("[role=menu],[role=dialog],[role=listbox]") ? null : document.activeElement?.outerHTML.slice(0, 60));
          await page.keyboard.press("Escape");
          await popup.waitFor({ state: "hidden", timeout: 3000 });
          const focusOk = await page.evaluate(() => document.activeElement && document.activeElement !== document.body);
          assert.ok(focusOk, `focus returned after Escape${trigger ? "" : " (was inside the popup)"}`);
        }
        assert.deepEqual(errors, [], "no page errors");
        console.log(`PASS ${label}`);
      } catch (error) {
        failures.push(`${label}: ${error.message.split("\n")[0]}`);
        console.log(`FAIL ${label}: ${error.message.split("\n").slice(0, 12).join("\n  ")}`);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ cases: CASES.filter((item) => !ONLY || ONLY.test(item.id)).length * VARIANTS.length, failures: failures.length }));
if (failures.length) process.exitCode = 1;
