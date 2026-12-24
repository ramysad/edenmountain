import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { nearestShade } from "../../../src/showcase/color-scale.js";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
const errors = [];
page.on("pageerror", error => errors.push(error.message));

try {
  for (const [system, brandCount] of [["solid", 3], ["studio", 1]]) {
    for (const mode of ["light", "dark"]) {
      const react = system === "studio";
      await page.goto(`${origin}/iframe.html?id=${system === "studio" ? "studio-1-foundations--color" : `design-systems-${system}-foundations--colors`}&viewMode=story&globals=uxmsMode:${mode}`);
      const specimen = react ? page : page.frameLocator("system-showcase iframe");
      const root = specimen.locator(react ? system === "studio" ? ".specimen" : ".foundation-page" : "#preview").first();
      const palette = root.locator("foundation-color-palette");
      await palette.locator(".color-palette-row").first().waitFor();
      const actualMode = react
        ? await root.locator("xpath=ancestor::*[@data-uxms-mode]").getAttribute("data-uxms-mode")
        : await root.evaluate(root => root.ownerDocument.documentElement.dataset.theme);
      assert.equal(actualMode, mode, `${system}: preview mode must be applied`);
      assert.equal(await root.locator("header h1").innerText(), system === "studio" ? "Color." : "Colors.");
      assert.equal(await palette.locator(".color-palette-scale p").count(), 0, "No strip headings");
      assert.deepEqual(await palette.locator(".section-heading h2").allTextContents(), ["Brand colors", "System colors", "Basic colors"]);
      assert.equal(await palette.locator(".color-palette-group").nth(0).locator(".color-palette-row").count(), brandCount);
      assert.deepEqual(await palette.locator(".color-palette-group").nth(1).locator("h3").allTextContents(),
        ["Slate", "Neutral", "Success", "Warning", "Danger", "Focus"]);
      const rows = await palette.locator(".color-palette-row").evaluateAll(rows => rows.map(row => {
        const shades = [...row.querySelectorAll(".color-palette-shades .color-palette-cell")];
        const hex = paint => `#${paint.match(/\d+(\.\d+)?/g).slice(0, 3).map(channel => Math.round(Number(channel)).toString(16).padStart(2, "0")).join("")}`;
        return {
          base: row.dataset.color,
          shades: shades.map(shade => shade.textContent.trim()),
          dots: row.querySelectorAll(".color-palette-dot").length,
          paints: shades.map(shade => ({ step: Number(shade.textContent.trim()), value: hex(getComputedStyle(shade).backgroundColor), dot: !!shade.querySelector(".color-palette-dot") })),
          basePaint: hex(getComputedStyle(row.querySelector(".color-palette-swatch")).backgroundColor),
          opacity: [...row.querySelectorAll(".color-palette-opacity .color-palette-cell")].map(cell => ({
            label: cell.textContent.trim(),
            alpha: getComputedStyle(cell, "::before").opacity,
          })),
        };
      }));
      rows.forEach((row, index) => {
        const basic = index >= brandCount + 6;
        assert.deepEqual(row.shades, basic ? [] : ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", system === "studio" ? "950" : "1000"]);
        assert.equal(row.dots, basic ? 0 : 1);
        if (!basic) assert.deepEqual(row.paints.filter(shade => shade.dot).map(shade => shade.step), [nearestShade(row.basePaint, row.paints)], `${system}: dot must mark the shade closest to the picked colour`);
        assert.deepEqual(row.opacity.map(cell => cell.label), ["100%", "80%", "60%", "40%", "20%", "10%"]);
        assert.deepEqual(row.opacity.map(cell => Number(cell.alpha)), [1, .8, .6, .4, .2, .1]);
      });

      for (const width of [320, 375, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const dir of ["ltr", "rtl"]) {
          await root.evaluate((root, dir) => { root.dir = dir; }, dir);
          const layout = await palette.evaluate(palette => {
            const viewport = document.documentElement.clientWidth;
            return {
              overflow: document.documentElement.scrollWidth > viewport,
              outside: [...palette.querySelectorAll(".color-palette-cell, .color-palette-swatch")].some(cell => {
                const bounds = cell.getBoundingClientRect();
                return bounds.left < -.5 || bounds.right > viewport + .5;
              }),
              aligned: [...palette.querySelectorAll(".color-palette-row")].every(row => {
                const swatch = row.querySelector(".color-palette-swatch").getBoundingClientRect();
                const scales = row.querySelector(".color-palette-scales").getBoundingClientRect();
                return Math.abs(swatch.height - swatch.width) < 1 && Math.abs(scales.height - swatch.height) < 1
                  && (viewport <= 700 || Math.abs(scales.top - swatch.top) < 1);
              }),
              hexInside: [...palette.querySelectorAll(".color-palette-row")].every(row => {
                const swatch = row.querySelector(".color-palette-swatch").getBoundingClientRect();
                const code = row.querySelector(".color-palette-swatch code");
                const label = code?.getBoundingClientRect();
                return code?.textContent === row.dataset.color && label.left > swatch.left && label.right < swatch.right
                  && label.top > swatch.top + swatch.height / 2 && label.bottom < swatch.bottom
                  && label.left - swatch.left < 16 && swatch.bottom - label.bottom < 16
                  && !row.querySelector(".color-palette-main > code");
              }),
            };
          });
          assert.deepEqual(layout, { overflow: false, outside: false, aligned: true, hexInside: true }, `${system}/${mode}/${width}/${dir}`);
        }
      }

      await root.evaluate(root => { root.dir = "ltr"; });
      const frame = react ? page : page.frames().find(frame => frame.url().includes("native-preview.html"));
      for (const strip of [".color-palette-shades", ".color-palette-opacity"]) {
        const token = palette.locator(`${strip} typography-token`).first();
        const dialog = token.getByRole("dialog");
        await token.hover();
        await page.waitForTimeout(700);
        assert.equal(await dialog.isVisible(), false, "Tooltip retains one-second hover delay");
        await dialog.waitFor();
        assert.equal(await dialog.getByRole("button").count(), 2);
        assert.equal(await dialog.locator(".value-label, .note").count(), 0, "No visible tooltip labels");
        for (const [label, attribute] of [["Copy token name", "token"], ["Copy HEX", "value"]]) {
          const row = dialog.getByRole("button", { name: label, exact: true });
          await row.locator("code").hover();
          assert.equal(await row.evaluate(row => getComputedStyle(row).backgroundColor), "rgb(31, 41, 55)");
          const geometry = await row.evaluate(row => {
            const value = row.querySelector("code").getBoundingClientRect();
            const icon = row.querySelector(".icons").getBoundingClientRect();
            return { line: Math.abs((value.top + value.height / 2) - (icon.top + icon.height / 2)) < 1, whiteSpace: getComputedStyle(row.querySelector("code")).whiteSpace };
          });
          assert.deepEqual(geometry, { line: true, whiteSpace: "nowrap" });
          await row.locator("code").click();
          assert.equal(await frame.evaluate(() => navigator.clipboard.readText()), await token.getAttribute(attribute));
          assert.equal(await dialog.locator(".copied").count(), 1);
          await row.locator(".check-icon").evaluate(icon => Promise.all(icon.getAnimations().map(animation => animation.finished)));
          assert.equal(await row.locator(".check-icon").evaluate(icon => getComputedStyle(icon).opacity), "1");
        }
        await token.locator(".trigger").press("Escape");
        assert.equal(await dialog.isVisible(), false);
        await page.mouse.move(0, 0);
        await token.locator(".trigger").blur();
        await token.locator(".trigger").focus();
        await dialog.waitFor({ timeout: 500 });
        await token.locator(".trigger").press("Tab");
        assert.equal(await dialog.getByRole("button", { name: "Copy token name", exact: true }).evaluate(button => button === button.getRootNode().activeElement), true);
        await dialog.getByRole("button", { name: "Copy token name", exact: true }).press("Escape");
        assert.equal(await dialog.isVisible(), false);
        await page.mouse.move(0, 0);
        await page.setViewportSize({ width: 320, height: 900 });
        await token.locator(".trigger").blur();
        await token.locator(".trigger").focus();
        await dialog.waitFor();
        const bounds = await dialog.evaluate(dialog => {
          const bounds = dialog.getBoundingClientRect();
          return { inside: bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
        });
        assert.deepEqual(bounds, { inside: true, overflow: false });
        await token.locator(".trigger").press("Escape");
        await page.setViewportSize({ width: 1440, height: 900 });
      }
      await frame.addScriptTag({ content: axe.source });
      const violations = await frame.evaluate(async () => {
        const result = await window.axe.run("foundation-color-palette", { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } });
        return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
      });
      assert.deepEqual(violations, [], `${system}/${mode}: palette accessibility`);
      console.log(`PASS ${system}/${mode}: colors, equal-height rows, dual-copy tooltips, keyboard, responsive LTR/RTL, axe.`);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
