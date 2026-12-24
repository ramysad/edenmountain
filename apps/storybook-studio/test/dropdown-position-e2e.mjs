import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
let checked = 0;

async function assertPosition(page, trigger, context) {
  await page.waitForFunction(() => {
    const popup = document.querySelector(".designer-floating-options");
    const trigger = document.querySelector('[role="combobox"][aria-expanded="true"]');
    if (!popup || !trigger) return false;
    const menu = popup.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    const below = anchor.bottom + 6;
    const top = below + menu.height <= innerHeight - 8 ? below : Math.max(8, anchor.top - menu.height - 6);
    const left = Math.max(8, Math.min(anchor.left, innerWidth - menu.width - 8));
    return Math.abs(menu.top - top) < 1 && Math.abs(menu.left - left) < 1;
  }, undefined, { timeout: 5000 });
  const anchor = await trigger.boundingBox();
  const menu = await page.locator(".designer-floating-options").boundingBox();
  const { width, height } = page.viewportSize();
  assert.ok(anchor && menu, `${context}: trigger and menu are visible`);
  const below = anchor.y + anchor.height + 6;
  const top = below + menu.height <= height - 8 ? below : Math.max(8, anchor.y - menu.height - 6);
  const left = Math.max(8, Math.min(anchor.x, width - menu.width - 8));
  assert.ok(Math.abs(menu.y - top) < 1, `${context}: menu is vertically anchored`);
  assert.ok(Math.abs(menu.x - left) < 1, `${context}: menu is horizontally anchored`);
  assert.ok(menu.x >= 7 && menu.x + menu.width <= width - 7, `${context}: menu fits horizontally`);
  assert.ok(menu.y >= 7 && menu.y + menu.height <= height - 7, `${context}: menu fits vertically`);
  checked++;
}

try {
  for (const colorScheme of ["light", "dark"]) {
    for (const direction of ["ltr", "rtl"]) {
      const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme });
      await page.goto(`${origin}/?path=/story/studio-2-primitives-button--playground`);
      const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
      await panel.getByRole("combobox", { name: "Corner Radius", exact: true }).waitFor({ timeout: 30000 });
      await panel.getByRole("switch", { name: "Leading Icon", exact: true }).click();
      await panel.getByRole("switch", { name: "Trailing Icon", exact: true }).click();
      await panel.evaluate((element, direction) => { element.dir = direction; }, direction);
      for (const width of [320, 375, 390, 768, 1600]) {
        await panel.evaluate((element, width) => {
          Object.assign(element.style, { position: "fixed", width: `${width}px`, left: `${innerWidth - width}px`, right: "auto", top: "40px" });
        }, width);
        for (const name of ["Corner Radius", "Leading Icon Selector", "Trailing Icon Selector"]) {
          const trigger = panel.getByRole("combobox", { name, exact: true });
          await trigger.scrollIntoViewIfNeeded();
          await trigger.focus();
          await trigger.press("Enter");
          const context = `${colorScheme}/${direction}/${width}/${name}`;
          await assertPosition(page, trigger, context);
          const search = page.getByRole("searchbox", { name: `Find ${name}`, exact: true });
          if (await search.count()) {
            await search.fill("star");
            await assertPosition(page, trigger, `${context}/filtered`);
            await search.press("Escape");
          } else await trigger.press("Escape");
          assert.equal(await trigger.evaluate(element => element === document.activeElement), true, `${context}: Escape restores focus`);
          await page.locator(".designer-floating-options").waitFor({ state: "detached" });
        }
        await panel.evaluate(element => { element.removeAttribute("style"); });
      }
      const trigger = panel.getByRole("combobox", { name: "Leading Icon Selector", exact: true });
      await trigger.focus();
      await trigger.press("Enter");
      await page.setViewportSize({ width: 1200, height: 900 });
      await assertPosition(page, trigger, `${colorScheme}/${direction}/resized`);
      await panel.locator(".designer-controls-scroll").evaluate(element => { element.scrollTop -= 80; });
      await assertPosition(page, trigger, `${colorScheme}/${direction}/scrolled`);
      await trigger.press("Escape");
      await page.close();
    }
  }
  console.log(`PASS: ${checked} Button dropdown positioning checks (light/dark, LTR/RTL, responsive, filtered, resize and scroll).`);
} finally {
  await browser.close();
}
