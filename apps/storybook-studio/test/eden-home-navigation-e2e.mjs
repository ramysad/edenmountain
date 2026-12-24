import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();

async function assertGlassCTA(element, opacity = "0.88") {
  const styles = await element.evaluate(button => {
    const style = getComputedStyle(button);
    const border = getComputedStyle(button, "::before");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d");
    context.fillStyle = "white";
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = style.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const glow = getComputedStyle(button, "::after");
    context.globalAlpha = parseFloat(glow.opacity);
    context.fillStyle = style.getPropertyValue("--eden-cta-glow");
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    const linear = value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
    return {
      color: style.color,
      fontWeight: style.fontWeight,
      fontSize: parseFloat(style.fontSize),
      letterSpacing: parseFloat(style.letterSpacing),
      fill: style.backgroundColor,
      blur: style.backdropFilter,
      gradient: border.backgroundImage,
      mask: border.maskComposite,
      radius: style.borderRadius,
      borderRadius: border.borderRadius,
      glow: glow.backgroundImage,
      glowOpacity: glow.opacity,
      luminance,
      contrastOnWhite: 1.05 / (luminance + 0.05),
    };
  });
  assert.equal(styles.color, "rgb(255, 255, 255)");
  assert.equal(styles.fontWeight, "500");
  assert.ok(Math.abs(styles.letterSpacing / styles.fontSize - 0.02) < 0.001);
  assert.ok(styles.fill.includes(` / ${opacity})`));
  assert.equal(styles.blur, "blur(12px)");
  assert.match(styles.gradient, /^linear-gradient/);
  const borderOpacities = [...styles.gradient.matchAll(/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\)/g)].map(match => Number(match[1]));
  assert.ok(borderOpacities.length > 0 && Math.max(...borderOpacities) <= 0.5);
  assert.match(styles.mask, /exclude/);
  assert.equal(styles.borderRadius, styles.radius);
  assert.ok(styles.contrastOnWhite >= 4.5);
  return styles;
}

try {
  const page = await browser.newPage();
  for (const width of [320, 390, 414, 480, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`);
    const header = page.locator(".eden-home-nav");
    await header.waitFor();
    await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-compact") === (innerWidth < 1040));
    const logo = header.locator(".eden-home-nav__brand img:visible");
    assert.equal(await logo.evaluate(image => image.complete && image.naturalWidth > 0), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `horizontal overflow at ${width}px`);
    const menu = header.getByRole("button", { name: "Menu" });
    if (width < 1040) {
      assert.equal(await menu.isVisible(), true);
      for (const name of ["Language", "Search"]) assert.equal(await header.locator(`summary[aria-label="${name}"]`).isVisible(), true);
      assert.equal(await header.getByRole("link", { name: "Login" }).isVisible(), true);
      assert.equal(await header.getByRole("link", { name: "Login" }).evaluate(element => getComputedStyle(element).fontWeight), "500");
      assert.ok(await header.getByRole("link", { name: "Login" }).evaluate(element => parseFloat(getComputedStyle(element).letterSpacing) > 0));
      const positions = await Promise.all([
        header.locator(".eden-home-nav__brand"),
        header.locator('summary[aria-label="Language"]'),
        header.locator('summary[aria-label="Search"]'),
        header.getByRole("link", { name: "Login" }),
        menu,
      ].map(element => element.boundingBox()));
      assert.ok(positions.every(Boolean));
      assert.ok(positions.every((box, index) => index === 0 || positions[index - 1].x + positions[index - 1].width <= box.x), `mobile controls overlap or are out of order at ${width}px`);
      await menu.click();
      const panel = header.locator(".uxms-main-navigation__menu");
      const bounds = await panel.boundingBox();
      assert.deepEqual(bounds, { x: 0, y: 0, width, height: 900 }, `menu should fill the viewport at ${width}px`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflow), "hidden");
      for (const name of ["ENORs", "How it works", "About us", "Press"]) {
        const link = header.getByRole("link", { name, exact: true });
        assert.equal(await link.isVisible(), true);
        assert.ok(await link.evaluate(element => parseFloat(getComputedStyle(element).fontSize)) >= 24);
      }
      const register = header.getByRole("button", { name: "Register" });
      assert.equal(await register.isVisible(), true);
      await assertGlassCTA(register);
      await register.focus();
      await page.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
      assert.equal(await menu.evaluate(element => element === document.activeElement), true);
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), "hidden");
      await header.locator('summary[aria-label="Search"]').click();
      assert.equal(await header.getByText("Search will be available when connected.").isVisible(), true);
      await header.locator('summary[aria-label="Language"]').click();
      assert.equal(await header.getByText("English", { exact: true }).isVisible(), true);
      assert.equal(await header.getByText("Search will be available when connected.").isVisible(), false);
      await page.keyboard.press("Escape");
      assert.equal(await header.getByText("English", { exact: true }).isVisible(), false);
      assert.equal(await header.locator('summary[aria-label="Language"]').evaluate(element => element === document.activeElement), true);
    } else {
      for (const name of ["ENORs", "How it works", "About us", "Press", "Login", "Register"]) {
        assert.equal(await header.getByRole("link", { name, exact: true }).isVisible(), true);
      }
      await assertGlassCTA(header.getByRole("link", { name: "Register", exact: true }));
      assert.equal(await menu.count(), 0);
    }
  }
  for (const width of [320, 390, 480, 1440]) {
    await page.setViewportSize({ width, height: 600 });
    await page.goto(`${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--playground&viewMode=story`);
    const header = page.locator(".eden-home-nav");
    await header.waitFor();
    await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-compact") === (innerWidth < 1040));
    const initialHeight = await header.evaluate(element => element.getBoundingClientRect().height);
    const elementPositions = () => header.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const selectors = [".eden-home-nav__brand", ".eden-home-nav__login", element.hasAttribute("data-compact") ? ".uxms-main-navigation__menu-button" : ".eden-home-nav__register"];
      return selectors.map(selector => {
        const rect = element.querySelector(selector).getBoundingClientRect();
        return [rect.left - bounds.left, rect.top - bounds.top, rect.width, rect.height];
      });
    });
    const initialPositions = await elementPositions();
    const initialGradient = await header.evaluate(element => getComputedStyle(element).backgroundImage);
    assert.equal(await header.evaluate(element => getComputedStyle(element).borderBottomWidth), "0px");
    assert.equal(await header.evaluate(element => getComputedStyle(element, "::before").content), "none");
    await page.evaluate(() => window.scrollTo(0, 120));
    await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-eden-hidden"));
    assert.equal(await header.getAttribute("data-eden-scrolled"), null);
    assert.match(await header.evaluate(element => getComputedStyle(element).backgroundImage), /^linear-gradient/);
    await page.waitForFunction(() => document.querySelector(".eden-home-nav").getBoundingClientRect().bottom <= 0);
    await page.evaluate(() => window.scrollTo(0, 80));
    await page.waitForFunction(() => !document.querySelector(".eden-home-nav")?.hasAttribute("data-eden-hidden"));
    await page.waitForFunction(() => document.querySelector(".eden-home-nav").getBoundingClientRect().top >= 0);
    assert.equal(await header.getAttribute("data-eden-scrolled"), "true");
    assert.equal(await header.evaluate(element => getComputedStyle(element, "::before").backdropFilter), "blur(16px)");
    assert.equal(await header.evaluate(element => getComputedStyle(element, "::before").opacity), "1");
    const floatingFill = await header.evaluate(element => {
      const sample = document.createElement("span");
      sample.style.backgroundColor = "color-mix(in srgb, var(--uxms-brand-accent-950) 80%, transparent)";
      element.append(sample);
      const previous = getComputedStyle(sample).backgroundColor;
      sample.remove();
      const current = getComputedStyle(element, "::before").backgroundColor;
      const context = document.createElement("canvas").getContext("2d");
      const composite = (color, backdrop) => {
        context.fillStyle = backdrop;
        context.fillRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      return { current: composite(current, "white"), previous: composite(previous, "white"), onBlack: composite(current, "black") };
    });
    assert.ok(floatingFill.current.every((channel, index) => channel < floatingFill.previous[index]), "returning navigation has a darker fill than before");
    assert.ok(floatingFill.current.some((channel, index) => channel > floatingFill.onBlack[index]), "returning navigation remains translucent");
    assert.deepEqual(await header.evaluate(element => {
      const style = getComputedStyle(element, "::before");
      return [style.top, style.right, style.bottom, style.left, style.borderRadius];
    }), ["16px", "16px", "16px", "16px", "28px"]);
    const floatingGradient = await header.evaluate(element => getComputedStyle(element).backgroundImage);
    assert.notEqual(floatingGradient, initialGradient);
    assert.deepEqual(await elementPositions(), initialPositions);
    const geometry = await header.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const background = getComputedStyle(element, "::before");
      const control = element.querySelector(element.hasAttribute("data-compact") ? ".eden-home-nav__login" : ".eden-home-nav__register");
      const button = control.getBoundingClientRect();
      return {
        height: bounds.height,
        innerPadding: button.top - bounds.top - parseFloat(background.top),
        outerRadius: parseFloat(background.borderRadius),
        innerRadius: parseFloat(getComputedStyle(control).borderRadius),
        brandLeft: element.querySelector(".eden-home-nav__brand").getBoundingClientRect().left,
      };
    });
    assert.equal(geometry.height, initialHeight);
    assert.equal(geometry.innerPadding, 16);
    assert.equal(geometry.outerRadius, geometry.innerRadius + geometry.innerPadding);
    assert.equal(geometry.brandLeft, 40);
    await page.evaluate(() => window.scrollTo(0, 60));
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".eden-home-nav"), "::before").opacity === "0.75");
    assert.notEqual(await header.evaluate(element => getComputedStyle(element).backgroundImage), floatingGradient);
    assert.deepEqual(await elementPositions(), initialPositions);
    if (width < 1040) {
      const positions = await Promise.all([
        header.locator(".eden-home-nav__brand"),
        header.locator('summary[aria-label="Language"]'),
        header.locator('summary[aria-label="Search"]'),
        header.getByRole("link", { name: "Login" }),
        header.getByRole("button", { name: "Menu" }),
      ].map(element => element.boundingBox()));
      assert.ok(positions.every((box, index) => index === 0 || positions[index - 1].x + positions[index - 1].width <= box.x), `scrolled controls overlap at ${width}px`);
      await header.getByRole("button", { name: "Menu" }).click();
      assert.equal(await page.evaluate(() => window.scrollY), 60, "opening the menu preserves the hero scroll position");
      assert.deepEqual(await header.locator(".uxms-main-navigation__menu").boundingBox(), { x: 0, y: 0, width, height: 600 });
      assert.ok((await header.getByRole("link", { name: "ENORs" }).boundingBox()).y >= (await header.locator(".uxms-main-navigation__bar").boundingBox()).height);
      await page.keyboard.press("Escape");
      assert.equal(await page.evaluate(() => window.scrollY), 60, "closing the menu preserves the hero scroll position");
      await header.getByRole("button", { name: "Menu" }).blur();
    }
    await page.evaluate(() => window.scrollTo(0, 40));
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".eden-home-nav"), "::before").opacity === "0.5");
    await page.evaluate(() => window.scrollTo(0, 1));
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".eden-home-nav"), "::before").opacity === "0.0125");
    assert.deepEqual(await elementPositions(), initialPositions);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.querySelector(".eden-home-nav")?.hasAttribute("data-eden-scrolled"));
    assert.equal(await header.evaluate(element => getComputedStyle(element, "::before").content), "none");
  }
  await page.setViewportSize({ width: 390, height: 320 });
  await page.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`);
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.click();
  const panel = page.locator(".uxms-main-navigation__menu");
  assert.ok(await panel.evaluate(element => element.scrollHeight > element.clientHeight));
  await panel.getByRole("button", { name: "Register" }).click();
  assert.equal(await menu.getAttribute("aria-expanded"), "false");

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [story, label] of [
    ["browse-eno-rs", "Apply filters"],
    ["how-it-works", "Start browsing"],
    ["my-listings", "Create new ENOR"],
    ["list-your-enor", "Review and publish"],
  ]) {
    await page.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--${story}&viewMode=story`);
    const primary = page.getByRole("button", { name: label });
    await primary.waitFor({ state: "attached" });
    const defaultStyles = await assertGlassCTA(primary);
    await primary.scrollIntoViewIfNeeded();
    const positionBeforeHover = await primary.boundingBox();
    await primary.hover();
    await page.waitForFunction(element => getComputedStyle(element, "::after").opacity === "1", await primary.elementHandle());
    const hoverStyles = await assertGlassCTA(primary);
    assert.ok(hoverStyles.luminance > defaultStyles.luminance);
    assert.ok(hoverStyles.contrastOnWhite > 6);
    assert.match(hoverStyles.glow, /^radial-gradient\(.*at 0% 100%/);
    assert.equal(hoverStyles.glowOpacity, "1");
    assert.deepEqual(await primary.boundingBox(), positionBeforeHover);
    assert.equal(await primary.evaluate(element => getComputedStyle(element, "::before").animationName), "eden-cta-glint");
    const hoverShadow = await primary.evaluate(element => getComputedStyle(element).boxShadow);
    assert.match(hoverShadow, /5px 16px/);
    assert.match(hoverShadow, /12px 24px -8px/);
    if (story === "how-it-works") {
      const start = await primary.evaluate(element => getComputedStyle(element, "::before").backgroundPosition);
      await page.waitForTimeout(350);
      assert.notEqual(await primary.evaluate(element => getComputedStyle(element, "::before").backgroundPosition), start);
      await page.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await primary.evaluate(element => getComputedStyle(element, "::before").animationName), "none");
      assert.equal(await primary.evaluate(element => getComputedStyle(element).transitionDuration), "0s");
      assert.equal(await primary.evaluate(element => getComputedStyle(element, "::after").transitionDuration), "0s");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.mouse.move(0, 0);
      await page.keyboard.press("Tab");
      await primary.focus();
      assert.equal(await primary.evaluate(element => element.matches(":focus-visible")), true);
      assert.notEqual(await primary.evaluate(element => getComputedStyle(element).outlineStyle), "none");
      await page.waitForTimeout(300);
      await assertGlassCTA(primary);
    }
    if (story === "browse-eno-rs") {
      const secondary = page.getByRole("button", { name: "Reset all filters" });
      assert.equal(await secondary.evaluate(element => getComputedStyle(element, "::before").content), "none");
      assert.equal(await secondary.evaluate(element => getComputedStyle(element).fontWeight), "500");
      assert.ok(await secondary.evaluate(element => parseFloat(getComputedStyle(element).letterSpacing) > 0));
      await primary.evaluate(element => { element.disabled = true; });
      assert.equal(await primary.evaluate(element => getComputedStyle(element, "::before").content), "none");
      assert.equal(await primary.evaluate(element => getComputedStyle(element).fontWeight), "500");
      await primary.evaluate(element => { element.disabled = false; });
      await page.emulateMedia({ forcedColors: "active" });
      assert.equal(await primary.evaluate(element => getComputedStyle(element, "::before").display), "none");
      assert.equal(await primary.evaluate(element => getComputedStyle(element, "::after").display), "none");
      assert.notEqual(await primary.evaluate(element => getComputedStyle(element).borderTopStyle), "none");
      await page.emulateMedia({ forcedColors: "none" });
    }
  }
  await page.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`);
  const homeCTA = page.locator(".eden-home-nav").getByRole("link", { name: "Register", exact: true });
  await homeCTA.hover();
  assert.equal(await homeCTA.evaluate(element => getComputedStyle(element, "::before").animationName), "eden-cta-glint");

  const catalogStory = `${origin}/iframe.html?id=studio-4-complex-components-main-navigation--playground&viewMode=story`;
  await page.goto(catalogStory);
  const example = page.locator("[data-eden-navigation-example]");
  await example.waitFor();
  const catalogHeader = page.locator(".eden-home-nav");
  assert.equal(await page.locator(".eden-page").count(), 0);
  assert.equal(await catalogHeader.locator(".eden-home-nav__logo").evaluate(image => image.complete && image.naturalWidth > 0), true);
  await assertGlassCTA(catalogHeader.getByRole("link", { name: "Register", exact: true }));
  await example.evaluate(element => { element.style.width = "390px"; });
  await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-compact"));
  assert.equal(await catalogHeader.locator(".eden-home-nav__mark").isVisible(), true);
  const catalogMenu = catalogHeader.getByRole("button", { name: "Menu" });
  await catalogMenu.click();
  assert.deepEqual(await catalogHeader.locator(".uxms-main-navigation__menu").boundingBox(), { x: 0, y: 0, width: 1440, height: 900 });
  assert.equal(await catalogMenu.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await catalogMenu.blur();
  await example.evaluate(element => { element.scrollTop = 120; });
  await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-eden-hidden"));
  await example.evaluate(element => { element.scrollTop = 60; });
  await page.waitForFunction(() => document.querySelector(".eden-home-nav")?.hasAttribute("data-eden-scrolled"));
  await page.goto(`${catalogStory}&args=scenario:website`);
  await page.locator(".uxms-main-navigation").waitFor();
  assert.equal(await page.locator(".eden-home-nav").count(), 0);
  await page.close();
} finally {
  await browser.close();
  await server?.close();
}

console.log("Eden Mountain homepage navigation verified.");
