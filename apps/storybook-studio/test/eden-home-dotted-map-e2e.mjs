import assert from "node:assert/strict";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();

async function verifyMap(page, variant) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const story = `${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--${variant === "dotted" ? "playground" : "contour-map"}&viewMode=story`;
  await page.goto(story, { waitUntil: "networkidle" });
  const plane = page.locator(".eden-home__world-plane");
  const canvas = page.locator(`.eden-home__${variant}-canvas`);
  if (variant === "dotted") {
    const land = page.locator(".eden-home__dotted-land");
    await land.waitFor({ state: "attached" });
    assert.match(await land.evaluate(element => getComputedStyle(element).maskImage), /world-land/);
  }
  const readyMap = page.locator(`.eden-home__${variant}-map[data-${variant === "dotted" ? "dots" : "contours"}-ready]`);
  await readyMap.waitFor();
  assert.equal(await page.getByRole("img", { name: /Illustrative world map featuring/ }).count(), 1);
  assert.equal(await page.locator(".eden-home__world-land").count(), 0);

  await page.evaluate(() => {
    const hero = document.querySelector(".eden-home__hero");
    window.scrollTo(0, hero.offsetHeight - innerHeight);
  });
  await page.locator(".eden-home__hero[data-map-settled]").waitFor();
  const mapTransform = await plane.evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { is2D: matrix.is2D, a: matrix.a, d: matrix.d };
  });
  assert.deepEqual(mapTransform, { is2D: true, a: 1, d: 1 }, "the alternate map is flat");
  await page.locator(".eden-home__city *").evaluateAll(elements => elements.forEach(element => {
    element.getAnimations().forEach(animation => {
      animation.pause();
      animation.currentTime = animation.effect.getTiming().delay + 4000;
    });
  }));
  await page.locator(".eden-home-nav").evaluate(element => { element.style.visibility = "hidden"; });
  const snapshot = () => canvas.evaluate(element => element.toDataURL("image/png"));
  const toPng = data => PNG.sync.read(Buffer.from(data.split(",")[1], "base64"));
  const difference = (first, second) => {
    const a = toPng(first);
    const b = toPng(second);
    return pixelmatch(a.data, b.data, null, a.width, a.height);
  };
  const before = await snapshot();
  let baseDots;
  if (variant === "dotted") {
    baseDots = await page.evaluate(() => [...new Map(window.edenDotGeometry.base.map(dot => [`${dot.x},${dot.y}`, dot])).values()]);
    const sizes = baseDots.map(dot => dot.radius);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) > 0.6, "dots have visibly varied sizes");
    const nearest = baseDots.filter((_, index) => index % Math.ceil(baseDots.length / 200) === 0).map(dot =>
      Math.sqrt(baseDots.reduce((distance, other) => other === dot ? distance : Math.min(distance, (dot.x - other.x) ** 2 + (dot.y - other.y) ** 2), Infinity)));
    const average = nearest.reduce((sum, distance) => sum + distance, 0) / nearest.length;
    const deviation = Math.sqrt(nearest.reduce((sum, distance) => sum + (distance - average) ** 2, 0) / nearest.length);
    assert.ok(average < 6.5, "the randomized field is denser than the original 9px dot grid");
    assert.ok(deviation > 0.7, "dot spacing is irregular rather than a uniform grid");
  }
  if (variant === "contour") {
    const image = toPng(before);
    let darkLand = 0;
    let transparent = 0;
    for (let index = 0; index < image.data.length; index += 4) {
      const [red, green, blue, alpha] = image.data.subarray(index, index + 4);
      if (red <= 10 && green <= 25 && blue <= 25 && alpha >= 60 && alpha <= 110) darkLand++;
      if (alpha === 0) transparent++;
    }
    const area = image.width * image.height;
    assert.ok(darkLand > area * 0.01, "contour land areas have a subtle dark fill");
    assert.ok(transparent > area * 0.2, "the dark fill leaves the ocean transparent");
  }
  const bounds = await plane.boundingBox();
  assert.ok(bounds);
  await page.mouse.move(bounds.x + bounds.width * 0.53, bounds.y + bounds.height * 0.52);
  await page.waitForTimeout(75);
  const entering = await snapshot();
  await page.waitForTimeout(500);
  const enlarged = await snapshot();
  if (variant === "dotted") {
    const animatedDots = await page.evaluate(() => window.edenDotGeometry.frame);
    const largestBase = Math.max(...baseDots.map(dot => dot.radius));
    assert.ok(animatedDots.length > 0);
    assert.ok(animatedDots.every(dot => dot.radius <= largestBase * 1.3), "cursor growth remains subtle");
    assert.ok(animatedDots.every(dot => baseDots.some(base => Math.hypot(dot.x - base.x, dot.y - base.y) <= 4.1)), "cursor displacement stays within 4px");
  }
  await page.mouse.move(2, 2);
  await page.waitForTimeout(100);
  const returning = await snapshot();
  await page.waitForTimeout(2200);
  const restored = await snapshot();
  assert.ok(difference(before, entering) > 50, `${variant} map moves near the pointer`);
  assert.ok(difference(entering, enlarged) > 10, `${variant} map eases into its enlarged positions`);
  assert.ok(difference(enlarged, returning) > 10, `${variant} map eases back after the pointer leaves`);
  assert.ok(before === restored, `${variant} map returns to its original positions`);
  await plane.dispatchEvent("pointermove", { pointerType: "touch", clientX: 500, clientY: 500 });
  await page.waitForTimeout(200);
  assert.ok(before === await snapshot(), "touch scrolling does not activate the effect");

  for (const [x, y] of [[0.25, 0.35], [0.7, 0.4], [0.4, 0.65]]) {
    await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y);
    await page.waitForTimeout(50);
  }
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2200);
  assert.ok(before === await snapshot(), `${variant} map restores cleanly after rapid cursor travel`);
  if (variant === "dotted") {
    await page.goto(story, { waitUntil: "networkidle" });
    await readyMap.waitFor();
    assert.ok(before === await snapshot(), "random dot positions and sizes remain stable after reloading");
    await page.evaluate(() => {
      const hero = document.querySelector(".eden-home__hero");
      window.scrollTo(0, hero.offsetHeight - innerHeight);
    });
    await page.locator(".eden-home__hero[data-map-settled]").waitFor();
  }

  await page.mouse.move(bounds.x + bounds.width * 0.53, bounds.y + bounds.height * 0.52);
  await page.waitForTimeout(100);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(100);
  assert.ok(before === await snapshot(), "enabling reduced motion immediately restores the static map");
  await page.mouse.move(bounds.x + bounds.width * 0.55, bounds.y + bounds.height * 0.54);
  await page.waitForTimeout(200);
  assert.ok(before === await snapshot(), "reduced motion disables pointer animation");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(selector => {
    const element = document.querySelector(selector);
    return element.width === Math.ceil(element.clientWidth * Math.min(devicePixelRatio || 1, 2));
  }, `.eden-home__${variant}-canvas`);
  await page.goto(story, { waitUntil: "networkidle" });
  await readyMap.waitFor();
  await page.evaluate(() => {
    const hero = document.querySelector(".eden-home__hero");
    window.scrollTo(0, hero.offsetHeight - innerHeight);
  });
  await page.locator(".eden-home__hero[data-map-settled]").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator(".eden-home__city").count(), 7);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await canvas.isVisible(), true);
  assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => getComputedStyle(element).animationName), "none");
  assert.equal(await page.locator(".eden-home__city-name").nth(2).evaluate(element => getComputedStyle(element).opacity), "1");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  console.log(`Eden Mountain ${variant} map verified.`);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.edenDotGeometry = { base: [], frame: [] };
    const paths = new WeakMap();
    const { arc, beginPath, fill } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.beginPath = function (...args) {
      paths.set(this, []);
      return beginPath.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...args) {
      const canvas = document.querySelector(".eden-home__dotted-canvas");
      if (canvas && this.canvas.width === canvas.width) {
        const dot = { x, y, radius };
        if (!this.canvas.isConnected) window.edenDotGeometry.base.push(dot);
        else if (this.canvas === canvas) paths.get(this)?.push(dot);
      }
      return arc.call(this, x, y, radius, ...args);
    };
    CanvasRenderingContext2D.prototype.fill = function (...args) {
      if (this.canvas.matches(".eden-home__dotted-canvas")) window.edenDotGeometry.frame = paths.get(this) ?? [];
      return fill.apply(this, args);
    };
  });
  for (const variant of ["dotted", "contour"]) await verifyMap(page, variant);
  await page.goto(`${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--perspective-map&viewMode=story`);
  await page.locator(".eden-home__world-land").waitFor({ state: "attached" });
  assert.equal(await page.locator(".eden-home__world-land").count(), 1, "original map remains available as a pattern variant");
  assert.equal(await page.locator(".eden-home__dotted-land").count(), 0);
  assert.equal(await page.locator(".eden-home__contour-map").count(), 0);
  await page.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`);
  await page.locator(".eden-home-nav").waitFor();
  assert.equal(await page.getByRole("main", { name: "Homepage content" }).count(), 1);
  assert.equal(await page.locator(".eden-home__hero, .eden-home__world, .eden-home__clouds").count(), 0, "homepage does not include the saved hero pattern");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
