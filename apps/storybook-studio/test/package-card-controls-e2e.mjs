import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(`${origin}/?path=/story/studio-3-composites-display-card-package-card--playground`);
  const preview = page.frameLocator("#storybook-preview-iframe");
  const card = preview.locator(".uxms-package-card");
  await card.waitFor();
  const featured = page.getByRole("switch", { name: "Featured", exact: true });
  const showBadge = page.getByRole("switch", { name: "Show badge", exact: true });
  assert.equal(await featured.getAttribute("aria-checked"), "false");
  assert.equal(await card.getAttribute("data-featured"), null);
  assert.equal(await card.locator(".uxms-badge").getAttribute("data-variant"), "subtle");
  const badgeTone = () => card.locator(".uxms-badge").evaluate(e => e.style.getPropertyValue("--uxms-component-badge-tone-bg"));
  assert.equal(await badgeTone(), "var(--uxms-semantic-color-neutral-bg)");

  const media = page.getByRole("switch", { name: "Media", exact: true });
  assert.equal(await media.getAttribute("aria-checked"), "false");
  assert.equal(await card.locator(".uxms-media").count(), 0);
  assert.equal(await page.getByRole("combobox", { name: "Aspect ratio", exact: true }).count(), 0);
  await media.click();
  await media.and(page.locator('[aria-checked="true"]')).waitFor();
  await card.locator(".uxms-media").waitFor();
  assert.equal(await card.locator(":scope > :first-child").evaluate(element => element.classList.contains("uxms-media")), true);
  assert.equal(await card.locator(".uxms-media").getAttribute("data-fallback"), "placeholder");
  await page.getByRole("combobox", { name: "Aspect ratio", exact: true }).click();
  await page.getByRole("option", { name: "1:1", exact: true }).click();
  await card.locator('.uxms-media[data-aspect="1:1"]').waitFor();
  await media.click();
  await media.and(page.locator('[aria-checked="false"]')).waitFor();
  await card.locator(".uxms-media").waitFor({ state: "detached" });
  await page.getByRole("combobox", { name: "Aspect ratio", exact: true }).waitFor({ state: "detached" });
  assert.equal(await page.getByRole("combobox", { name: "Aspect ratio", exact: true }).count(), 0);
  await media.click();
  await media.and(page.locator('[aria-checked="true"]')).waitFor();
  await card.locator('.uxms-media[data-aspect="1:1"]').waitFor();
  await media.click();
  await media.and(page.locator('[aria-checked="false"]')).waitFor();
  await card.locator(".uxms-media").waitFor({ state: "detached" });

  await page.getByRole("radio", { name: "Bottom", exact: true }).click();
  await page.getByRole("radio", { name: "Bottom", exact: true }).and(page.locator(':checked, [aria-checked="true"]')).waitFor({ state: "attached" });
  await preview.locator('.uxms-package-card[data-action-placement="bottom"]').waitFor();
  assert.equal(await card.locator(".uxms-package-card__details > :last-child").evaluate(e => e.classList.contains("uxms-package-card__action")), true);
  await page.getByRole("radio", { name: "After price", exact: true }).click();
  await page.getByRole("radio", { name: "After price", exact: true }).and(page.locator(':checked, [aria-checked="true"]')).waitFor({ state: "attached" });
  await preview.locator('.uxms-package-card[data-action-placement="after-price"]').waitFor();

  await showBadge.click();
  await showBadge.and(page.locator('[aria-checked="false"]')).waitFor();
  await card.locator(".uxms-badge").waitFor({ state: "detached" });
  await featured.click();
  await featured.and(page.locator('[aria-checked="true"]')).waitFor();
  await preview.locator(".uxms-package-card[data-featured]").waitFor();
  assert.equal(await card.locator(".uxms-badge").count(), 0);
  await showBadge.click();
  await showBadge.and(page.locator('[aria-checked="true"]')).waitFor();
  await card.locator('.uxms-badge[data-variant="solid"]').waitFor();
  assert.equal(await badgeTone(), "var(--uxms-semantic-color-accent-bg)");
  await featured.click();
  await featured.and(page.locator('[aria-checked="false"]')).waitFor();
  await card.locator('.uxms-badge[data-variant="subtle"]').waitFor();
  assert.equal(await badgeTone(), "var(--uxms-semantic-color-neutral-bg)");

  const inspector = page.getByTestId("designer-controls").filter({ has: page.locator(".designer-item-list") }).first();
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode });
    await page.waitForFunction(ink => [...document.querySelectorAll('[data-testid="designer-controls"]')].some(root =>
      getComputedStyle(root).getPropertyValue("--studio-ink").trim() === ink), mode === "dark" ? "#f5f7ff" : "#17233b");
    for (const dir of ["ltr", "rtl"]) for (const width of [320, 375, 390, 768, 1280]) {
      const report = await inspector.evaluate((root, { width, dir }) => {
        root.style.width = `${width}px`;
        root.dir = dir;
        const rows = [...root.querySelectorAll(".designer-item-row")];
        return rows.map(row => {
          const bounds = row.getBoundingClientRect();
          const labelInput = row.querySelector(".designer-item-name");
          const input = labelInput.getBoundingClientRect();
          const remove = row.querySelector(".designer-item-delete").getBoundingClientRect();
          const icon = row.querySelector(".designer-item-icon")?.getBoundingClientRect();
          const expected = bounds.width - remove.width - (icon ? icon.width + 16 : 8);
          const trailingEdge = dir === "rtl" ? remove.left : remove.right;
          const rowEdge = dir === "rtl" ? bounds.left : bounds.right;
          const iconElement = row.querySelector(".designer-item-icon");
          const iconTrigger = iconElement?.querySelector('[role="combobox"]');
          const iconPrecedesLabel = !iconElement || Boolean(iconElement.compareDocumentPosition(labelInput) & Node.DOCUMENT_POSITION_FOLLOWING);
          const iconLeads = !icon || (dir === "rtl" ? icon.left >= input.right : icon.right <= input.left);
          const iconOnly = !iconTrigger || Boolean(iconTrigger.querySelector(".uxms-icon")) && !iconTrigger.querySelector(".designer-floating-select-value");
          const iconFits = !iconTrigger || iconTrigger.scrollWidth <= iconTrigger.clientWidth;
          return { width: input.width, expected, trailingEdge, rowEdge, iconPrecedesLabel, iconLeads, iconOnly, iconFits, iconWidth: icon?.width };
        });
      }, { width, dir });
      assert.ok(report.length >= 6, "Measure both feature and icon-led highlight rows");
      for (const row of report) {
        assert.ok(Math.abs(row.width - row.expected) <= 1, `${width}px ${dir}: input fills available row width`);
        assert.ok(Math.abs(row.trailingEdge - row.rowEdge) <= 1, `${width}px ${dir}: delete stays at trailing edge`);
        assert.ok(row.iconPrecedesLabel && row.iconLeads, `${width}px ${dir}: icon selector precedes the label in DOM and visual order`);
        assert.ok(row.iconOnly, `${width}px ${dir}: selected icon name is not visible in the trigger`);
        assert.ok(row.iconFits, `${width}px ${dir}: icon and arrow fit inside the trigger`);
        if (row.iconWidth !== undefined) assert.equal(row.iconWidth, 56, `${width}px ${dir}: compact icon selector`);
      }
    }
  }
  await inspector.evaluate(root => { root.style.width = "390px"; root.dir = "ltr"; });
  const iconTrigger = inspector.locator('.designer-item-icon [role="combobox"]').first();
  await iconTrigger.click();
  const iconMenu = page.getByRole("listbox", { name: /Unlimited boards icon options/ });
  assert.ok(await iconMenu.getByRole("option", { name: /Dashboard/ }).isVisible(), "Open menu retains icon labels");
  await iconTrigger.press("Escape");
  await media.click();
  await media.and(page.locator('[aria-checked="true"]')).waitFor();
  await card.locator('.uxms-media[data-aspect="1:1"]').waitFor();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).waitFor({ state: "detached" });
  await page.goto(`${origin}/?path=/story/studio-3-composites-display-card-package-card--playground`);
  await media.and(page.locator('[aria-checked="true"]')).waitFor();
  await card.locator('.uxms-media[data-aspect="1:1"]').waitFor();
  await page.getByRole("button", { name: "Reset media", exact: true }).click();
  await media.and(page.locator('[aria-checked="false"]')).waitFor();
  await card.locator(".uxms-media").waitFor({ state: "detached" });
  console.log("Package Controls: optional top Media, retained aspect choice, save/reload/reset, state/badge switches, action placements, full-width feature rows and glyph-only icon selectors at five panel widths in light/dark and LTR/RTL passed.");
} finally {
  await browser.close();
}
