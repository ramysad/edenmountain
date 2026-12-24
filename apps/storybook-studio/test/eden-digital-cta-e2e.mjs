import assert from "node:assert/strict";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--digital-landscape&viewMode=story`, { waitUntil: "networkidle" });
  const heroRegister = page.locator(".eden-digital-landscape__register");
  const navRegister = page.locator(".eden-home-nav .eden-home-nav__register");
  assert.equal(await heroRegister.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(216, 47, 33)", "register CTA uses the accessible orange shade");
  const typography = await page.evaluate(() => [".eden-home-nav .eden-home-nav__register", ".eden-digital-landscape__register"].map(selector => {
    const element = document.querySelector(selector);
    const style = getComputedStyle(element);
    const range = document.createRange();
    range.selectNodeContents(element);
    return {
      family: style.fontFamily, size: style.fontSize, weight: style.fontWeight, stretch: style.fontStretch,
      spacing: style.letterSpacing, lineHeight: style.lineHeight, width: range.getBoundingClientRect().width,
    };
  }));
  assert.deepEqual(typography[1], typography[0], "hero CTA label matches navigation typography and width");
  const assertCtaContrast = async state => {
    assert.equal(await heroRegister.evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)", `${state}: CTA text is white`);
    const image = PNG.sync.read(await heroRegister.screenshot());
    const luminance = (r, g, b) => [r, g, b].map(value => value / 255).map(value =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    ).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    for (const x of [8, image.width - 9]) {
      const offset = (Math.floor(image.height / 2) * image.width + x) * 4;
      const contrast = 1.05 / (luminance(...image.data.subarray(offset, offset + 3)) + 0.05);
      assert.ok(contrast >= 4.5, `${state}: white CTA text contrast is at least 4.5:1 (${contrast})`);
    }
  };
  await assertCtaContrast("default");
  await heroRegister.hover();
  await page.waitForTimeout(300);
  await assertCtaContrast("hover");
  await navRegister.focus();
  await page.keyboard.press("Tab");
  assert.equal(await heroRegister.evaluate(element => element.matches(":focus-visible")), true, "hero CTA receives keyboard focus");
  await page.waitForTimeout(300);
  await assertCtaContrast("focus");
  await heroRegister.hover();
  await page.mouse.down();
  await page.waitForTimeout(300);
  await assertCtaContrast("active");
  await page.mouse.move(10, 10);
  await page.mouse.up();
  await page.emulateMedia({ forcedColors: "active" });
  await page.waitForTimeout(300);
  assert.equal(await heroRegister.evaluate(element => {
    const probe = document.createElement("span");
    probe.style.color = "ButtonText";
    document.body.append(probe);
    const same = getComputedStyle(element).color === getComputedStyle(probe).color;
    probe.remove();
    return same;
  }), true, "forced colors uses the system button text color");
  console.log("Digital landscape CTA typography and contrast verified.");
} finally {
  await browser.close();
  await server?.close();
}
