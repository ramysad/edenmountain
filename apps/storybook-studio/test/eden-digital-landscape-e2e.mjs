import assert from "node:assert/strict";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const story = `${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--digital-landscape&viewMode=story`;

async function pixels(page) {
  const url = await page.locator(".eden-digital-landscape canvas").evaluate(canvas => canvas.toDataURL());
  return PNG.sync.read(Buffer.from(url.split(",")[1], "base64"));
}
function difference(first, second) {
  assert.equal(first.width, second.width);
  assert.equal(first.height, second.height);
  return pixelmatch(first.data, second.data, null, first.width, first.height, { threshold: 0.08 });
}
async function reset(page) {
  await motion(page, "reduce");
  await motion(page, "no-preference");
}
async function motion(page, value) {
  await page.evaluate(() => {
    window.motionChanged = new Promise(resolve => {
      matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", resolve, { once: true });
    });
  });
  await page.emulateMedia({ reducedMotion: value });
  await page.evaluate(() => window.motionChanged);
  await page.clock.runFor(64);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(story, { waitUntil: "networkidle" });
  await page.locator("[data-landscape-ready]").waitFor();
  const cities = page.locator(".eden-digital-landscape__city");
  assert.deepEqual(await cities.locator(".eden-digital-landscape__city-name").allTextContents(), ["Los Angeles", "New York", "London", "Dubai", "Singapore", "Tokyo", "Sydney"]);
  const placements = await cities.evaluateAll(elements => elements.map(element => {
    const box = element.getBoundingClientRect();
    const copy = document.querySelector(".eden-digital-landscape__content").getBoundingClientRect();
    const title = document.querySelector(".eden-digital-landscape__content h1").getBoundingClientRect();
    return { top: box.top / innerHeight, gap: box.left - Math.max(copy.right, title.right), visible: getComputedStyle(element).visibility === "visible" };
  }));
  assert.ok(placements.filter(city => city.visible).every(city => city.top > 0.54 && city.gap >= 32), "city markers stay below the mountain and clear of the entire title column");
  assert.ok(placements.filter(city => city.visible).length >= 3, "city markers remain visible in the foreground");
  const aurora = page.locator(".eden-digital-landscape__aurora");
  const glowMotion = await aurora.evaluate(element => {
    const animations = element.getAnimations({ subtree: true });
    for (const animation of animations) { animation.pause(); animation.currentTime = 0; }
    const start = getComputedStyle(element, "::before").transform;
    for (const animation of animations) animation.currentTime = 9000;
    const middle = getComputedStyle(element, "::before").transform;
    for (const animation of animations) animation.play();
    return { count: animations.length, start, middle };
  });
  assert.equal(glowMotion.count, 2, "aurora has two animated glow layers");
  assert.notEqual(glowMotion.start, glowMotion.middle, "glow shifts over time");
  const reveal = await cities.first().evaluate(async element => {
    const animations = element.parentElement.getAnimations({ subtree: true });
    const dot = element.querySelector(".eden-digital-landscape__city-dot");
    const stem = element.querySelector(".eden-digital-landscape__city-stem");
    const name = element.querySelector(".eden-digital-landscape__city-name");
    const context = document.querySelector(".eden-digital-landscape canvas").getContext("2d");
    const box = element.getBoundingClientRect();
    for (const animation of animations) animation.pause();
    const sample = async time => {
      for (const animation of animations) animation.currentTime = time;
      await new Promise(resolve => setTimeout(resolve, 65));
      return context.getImageData(Math.round(box.left + box.width / 2) - 160, Math.round(box.bottom) - 75, 320, 150).data;
    };
    const stages = [];
    for (const time of [250, 550, 950, 1100, 1250, 1500]) {
      // A fresh baseline separates the fading ripple from the terrain's ambient drift.
      const baseline = await sample(0);
      const pixels = await sample(time);
      let changed = 0;
      let distance = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (Math.abs(pixels[i] - baseline[i]) <= 50) continue;
        changed++;
        const pixel = (i - 3) / 4;
        distance += Math.hypot(pixel % 320 - 160, (Math.floor(pixel / 320) - 75) * 2.5);
      }
      stages.push({
        dot: Number(getComputedStyle(dot).opacity),
        line: new DOMMatrixReadOnly(getComputedStyle(stem).transform).m22,
        height: stem.getBoundingClientRect().height,
        label: Number(getComputedStyle(name).opacity),
        labelOffset: new DOMMatrixReadOnly(getComputedStyle(name).transform).m42,
        borderPosition: getComputedStyle(name, "::before").backgroundPosition,
        changed, radius: distance / Math.max(1, changed),
      });
    }
    for (const animation of animations) animation.play();
    return stages;
  });
  const [lit, inner, outer, labelled, fading, settled] = reveal;
  assert.ok(lit.dot > 0.8 && lit.line === 0 && lit.label === 0, "dot lights first");
  assert.ok(inner.line > 0 && inner.label === 0 && inner.changed > 30, "stem grows while the canvas particles ripple");
  assert.ok(outer.radius > inner.radius + 20 && outer.radius < 80, "the ripple spreads but stays close to the city");
  assert.ok(outer.changed > labelled.changed && labelled.changed > fading.changed && fading.changed < outer.changed * 0.2 && settled.changed < outer.changed * 0.1, "the ripple fades gradually before the label settles");
  assert.ok(labelled.line === 1 && labelled.label > 0 && labelled.label < 0.5 && settled.label > 0.95, "label gradually fades in once the stem extends");
  assert.ok(reveal.every(stage => stage.labelOffset === 0), "label fades in place without sliding");
  assert.notEqual(labelled.borderPosition, settled.borderPosition, "the glass border glints while the label is visible");
  assert.ok(Math.abs(labelled.height - 3 * 28.8) < 0.1, "desktop stems are three times the original height");
  const smallDotRipple = await cities.nth(1).evaluate(async element => {
    const animations = element.parentElement.getAnimations({ subtree: true });
    const context = document.querySelector(".eden-digital-landscape canvas").getContext("2d");
    const box = element.getBoundingClientRect();
    const offset = Number(getComputedStyle(element).getPropertyValue("--eden-city-offset")) * 10000;
    for (const animation of animations) animation.pause();
    const sample = async time => {
      for (const animation of animations) animation.currentTime = offset + time;
      await new Promise(resolve => setTimeout(resolve, 85));
      return context.getImageData(Math.round(box.left + box.width / 2) - 100, Math.round(box.bottom) - 45, 200, 90).data;
    };
    let changed = 0;
    for (let i = 0; i < 3; i++) {
      const baseline = await sample(0);
      const ripple = await sample(650);
      for (let pixel = 3; pixel < ripple.length; pixel += 4) {
        if (Math.abs(ripple[pixel] - baseline[pixel]) > 50) changed++;
      }
    }
    for (const animation of animations) animation.play();
    return changed / 3;
  });
  assert.ok(smallDotRipple > 200, `ripple remains visible among smaller particles (${smallDotRipple} changed pixels)`);
  const fadeRipple = await cities.first().evaluate(async element => {
    const animations = element.parentElement.getAnimations({ subtree: true });
    const own = new Set(element.getAnimations({ subtree: true }));
    const dot = element.querySelector(".eden-digital-landscape__city-dot");
    const context = document.querySelector(".eden-digital-landscape canvas").getContext("2d");
    const box = element.getBoundingClientRect();
    for (const animation of animations) { animation.pause(); animation.currentTime = 0; }
    const sample = async time => {
      for (const animation of own) animation.currentTime = time;
      await new Promise(resolve => setTimeout(resolve, 65));
      return context.getImageData(Math.round(box.left + box.width / 2) - 160, Math.round(box.bottom) - 75, 320, 150).data;
    };
    const stages = [];
    for (const time of [4000, 4650, 5700]) {
      const baseline = await sample(3800);
      const pixels = await sample(time);
      let changed = 0;
      let distance = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (Math.abs(pixels[i] - baseline[i]) <= 50) continue;
        changed++;
        const pixel = (i - 3) / 4;
        distance += Math.hypot(pixel % 320 - 160, (Math.floor(pixel / 320) - 75) * 2.5);
      }
      stages.push({ dot: Number(getComputedStyle(dot).opacity), changed, radius: distance / Math.max(1, changed) });
    }
    for (const animation of animations) animation.play();
    return stages;
  });
  const [beforeFade, duringFade, afterFade] = fadeRipple;
  assert.ok(beforeFade.dot === 1 && beforeFade.changed < 30, `no ripple while the dot is lit (${beforeFade.changed} changed pixels)`);
  assert.ok(duringFade.dot < 0.1 && duringFade.changed > 30 && duringFade.changed > beforeFade.changed * 3, `the fading dot sends a second ripple (${duringFade.changed} changed pixels)`);
  assert.ok(duringFade.radius < outer.radius * 0.8, `the exit ripple is smaller than the appear ripple (${duringFade.radius.toFixed(1)}px vs ${outer.radius.toFixed(1)}px)`);
  assert.ok(afterFade.changed < duringFade.changed * 0.2, `the fade ripple settles (${afterFade.changed} changed pixels)`);
  assert.equal(await cities.first().evaluate(element => element.closest("[aria-hidden]")?.getAttribute("aria-hidden")), "true", "decorative city labels are hidden from assistive technology");
  assert.equal(await page.getByRole("heading", { name: "The First ENOR trading platform." }).count(), 1);
  assert.equal(await page.getByRole("link", { name: "Register", exact: true }).last().getAttribute("href"), "#register");
  assert.match(await page.getByRole("link", { name: "How it works", exact: true }).last().getAttribute("href"), /how-it-works/);
  const contentStyle = await page.locator(".eden-digital-landscape__content").evaluate(element => ({
    alignment: getComputedStyle(element).textAlign,
    subtitleLines: element.querySelector(".eden-digital-landscape__subtitle").getBoundingClientRect().height / parseFloat(getComputedStyle(element.querySelector(".eden-digital-landscape__subtitle")).lineHeight),
  }));
  assert.equal(contentStyle.alignment, "left");
  assert.ok(contentStyle.subtitleLines >= 2.9 && contentStyle.subtitleLines <= 3.1, `subtitle spans three lines (${contentStyle.subtitleLines})`);
  const layout = await page.locator(".eden-digital-landscape__content").evaluate(element => {
    const box = element.getBoundingClientRect();
    const stage = element.parentElement.getBoundingClientRect();
    const children = [...element.children].map(child => child.getBoundingClientRect());
    return { centerOffset: Math.abs((box.top + box.bottom - stage.top - stage.bottom) / 2), gaps: children.slice(1).map((child, index) => child.top - children[index].bottom) };
  });
  assert.ok(layout.centerOffset < 1, "hero content is vertically centered");
  assert.ok(layout.gaps.every(gap => gap >= 20), "hero content elements have spacing");
  const linkLabel = page.locator(".eden-digital-landscape__link .uxms-link__label");
  assert.match(await linkLabel.evaluate(element => getComputedStyle(element, "::after").transform), /^matrix\(0,/);
  await page.locator(".eden-digital-landscape__link").hover();
  await page.waitForTimeout(250);
  assert.match(await linkLabel.evaluate(element => getComputedStyle(element, "::after").transform), /^matrix\(1,/);
  await page.mouse.move(10, 10);
  const initial = await pixels(page);
  assert.ok(initial.data.filter((value, index) => index % 4 === 3 && value > 0).length > 15000, "terrain contains a dense visible particle field");
  const coverage = fraction => {
    const start = Math.floor(initial.height * fraction) * initial.width * 4;
    return initial.data.subarray(start, start + 18 * initial.width * 4).filter((alpha, i) => i % 4 === 3 && alpha > 0).length;
  };
  assert.ok(coverage(0.98) < coverage(0.9) * 0.25 && coverage(0.9) < coverage(0.8), "particle coverage tapers toward the lower edge");
  const skyline = image => {
    const heights = [];
    for (let x = Math.round(image.width * 0.55); x < image.width * 0.89; x += 10) {
      let y = 0;
      while (y < image.height && ![0, 1, 2, 3, 4].some(dx => image.data[(y * image.width + x + dx) * 4 + 3] >= 12)) y++;
      heights.push(y);
    }
    return heights;
  };
  const ridge = skyline(initial);
  const peak = Math.min(...ridge);
  const originalRelief = 900 * 0.46 - 293.36;
  assert.ok(Math.abs(initial.height * 0.46 - peak - 2 * originalRelief) < 6, "the summit rises twice as far above the horizon at 1440px");
  assert.ok(ridge[0] > peak + 55 && ridge.at(-1) > peak + 55, "the mountain has lower shoulders");
  await page.waitForTimeout(800);
  const evolved = await pixels(page);
  assert.ok(difference(initial, evolved) > 1000, "terrain and particles move subtly over time");
  let shimmering = 0;
  for (let y = Math.floor(initial.height * 0.22); y < initial.height * 0.42; y++) {
    for (let x = Math.floor(initial.width * 0.60); x < initial.width * 0.78; x++) {
      const alpha = (y * initial.width + x) * 4 + 3;
      if (initial.data[alpha] && evolved.data[alpha] && Math.abs(initial.data[alpha] - evolved.data[alpha]) > 5) shimmering++;
    }
  }
  assert.ok(shimmering > 10, "mountain particles shimmer in place");
  assert.ok(skyline(evolved).every((y, i) => Math.abs(y - ridge[i]) < 6), "the mountain stays in place without pointer input");
  await page.screenshot({ path: "/tmp/eden-digital-landscape-desktop.png" });
  const heading = page.locator(".eden-digital-landscape__content h1");
  const initialTransform = await heading.evaluate(element => getComputedStyle(element).transform);
  await page.evaluate(() => window.scrollTo(0, 250));
  await page.waitForTimeout(100);
  assert.notEqual(await heading.evaluate(element => getComputedStyle(element).transform), initialTransform, "hero content moves on scroll");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(100);

  // Stop the live frame loop before switching to Playwright's clock.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".eden-digital-landscape:not([data-animating])").waitFor();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await motion(page, "no-preference");
  await page.clock.runFor(800);
  const ambient = await pixels(page);
  const anchor = city => city.evaluate(element => {
    const box = element.getBoundingClientRect();
    return { x: (box.left + box.right) / 2, y: box.bottom };
  });
  const near = await anchor(cities.nth(3));
  const far = await anchor(cities.nth(4));
  await reset(page);
  await page.mouse.move(near.x, near.y);
  await page.clock.runFor(160);
  const earlyLift = near.y - (await anchor(cities.nth(3))).y;
  await page.clock.runFor(640);
  const interacting = await pixels(page);
  const changed = difference(ambient, interacting);
  const lift = near.y - (await anchor(cities.nth(3))).y;
  assert.ok(lift > 35 && lift < 80 && changed > 400, "mouse raises a smaller peak at the selected terrain particle");
  assert.ok(earlyLift > 0 && earlyLift < lift * 0.6, "the peak eases in gradually");
  const distant = await anchor(cities.nth(4));
  assert.ok(Math.abs(far.y - distant.y) < 3, `distant terrain stays within its ambient drift: ${JSON.stringify({ near, far, distant })}`);
  await page.mouse.move(10, 10);
  await page.locator(".eden-digital-landscape").dispatchEvent("pointerleave");
  await page.clock.runFor(2200);
  const returned = await pixels(page);
  await reset(page);
  await page.clock.runFor(3000);
  assert.ok(difference(returned, await pixels(page)) < changed * 0.15, "pointer influence eases back to ambient terrain");

  await reset(page);
  await page.mouse.move(near.x + 99, near.y);
  await page.clock.runFor(800);
  const outerLift = near.y - (await anchor(cities.nth(3))).y;
  assert.ok(outerLift > 0 && outerLift < lift * 0.2, "particles halfway to the interaction edge rise much less than the peak");

  await motion(page, "reduce");
  const staticScene = await pixels(page);
  assert.equal(await aurora.evaluate(element => getComputedStyle(element, "::before").animationName), "none", "reduced motion stops the aurora");
  assert.equal(await cities.nth(1).evaluate(element => element.getAnimations({ subtree: true }).length), 0, "reduced motion keeps city labels static");
  await page.evaluate(() => window.scrollTo(0, 250));
  await page.clock.runFor(64);
  assert.equal(await heading.evaluate(element => getComputedStyle(element).transform), "none", "reduced motion disables scroll parallax");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.clock.runFor(64);
  await page.mouse.move(600, 600);
  await page.clock.runFor(1500);
  assert.equal(difference(staticScene, await pixels(page)), 0, "reduced motion disables ambient and pointer animation");
  await motion(page, "no-preference");
  await page.clock.runFor(800);
  assert.ok(difference(staticScene, await pixels(page)) > 1000, "animation resumes when the preference changes");

  await reset(page);
  await page.clock.runFor(800);
  const touchAmbient = await pixels(page);
  await reset(page);
  await page.locator(".eden-digital-landscape").dispatchEvent("pointermove", { pointerType: "touch", clientX: 850, clientY: 570 });
  await page.clock.runFor(800);
  const touchDifference = difference(touchAmbient, await pixels(page));
  assert.ok(touchDifference < 100, `touch does not enable cursor deformation (${touchDifference} pixels changed)`);

  await page.evaluate(() => { document.querySelector(".eden-digital-landscape").style.marginTop = "200vh"; });
  await page.clock.runFor(128);
  await page.locator(".eden-digital-landscape:not([data-animating])").waitFor();
  assert.equal(await aurora.evaluate(element => getComputedStyle(element, "::before").animationPlayState), "paused", "offscreen aurora pauses");
  const offscreen = await pixels(page);
  await page.clock.runFor(1000);
  assert.equal(difference(offscreen, await pixels(page)), 0, "offscreen animation pauses");
  await page.evaluate(() => { document.querySelector(".eden-digital-landscape").style.marginTop = ""; });
  await page.locator(".eden-digital-landscape[data-animating]").waitFor();
  await page.clock.runFor(800);
  assert.ok(difference(offscreen, await pixels(page)) > 100, "animation resumes on re-entry");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await pixels(page);
  await page.clock.runFor(1000);
  assert.equal(difference(hidden, await pixels(page)), 0, "hidden documents stop animating");
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal(await page.locator(".eden-digital-landscape canvas").isVisible(), false);
  assert.equal(await page.locator(".eden-digital-landscape__fallback").isVisible(), true);
  await page.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  mobile.on("pageerror", error => errors.push(error.message));
  await mobile.goto(story, { waitUntil: "networkidle" });
  await mobile.locator("[data-landscape-ready]").waitFor();
  await mobile.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[390, 844], [320, 844], [320, 568]]) {
    await mobile.setViewportSize({ width, height });
    await mobile.waitForFunction(([w, h]) => {
      const canvas = document.querySelector(".eden-digital-landscape canvas");
      return canvas.width === w * devicePixelRatio && canvas.height === h * devicePixelRatio;
    }, [width, height]);
    const summit = await mobile.locator(".eden-digital-landscape__stage").evaluate(stage =>
      getComputedStyle(stage).getPropertyValue("--eden-summit").trim().split(/\s+/).map(parseFloat));
    assert.ok(summit[0] > width * 0.4 && summit[0] < width * 0.6, `${width}x${height}: mountain peak is centered`);
    assert.ok(height * 0.84 - summit[1] > width * 0.25, `${width}x${height}: mountain peak is enlarged`);
    const mobileLabels = await mobile.locator(".eden-digital-landscape").evaluate(scene => {
      const content = scene.querySelector(".eden-digital-landscape__content").getBoundingClientRect();
      const title = scene.querySelector(".eden-digital-landscape__content h1").getBoundingClientRect();
      return [...scene.querySelectorAll(".eden-digital-landscape__city")]
        .filter(city => getComputedStyle(city).display !== "none" && getComputedStyle(city).visibility === "visible")
        .map(city => {
          const box = city.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, contentBottom: content.bottom,
            outsideTitleColumn: box.right < title.left || box.left > title.right,
            stem: city.querySelector(".eden-digital-landscape__city-stem").getBoundingClientRect().height };
        });
    });
    assert.ok(mobileLabels.every(label => label.stem === 3 * (height <= 650 ? 12 : 20)), "mobile stems are three times the original height");
    assert.ok(mobileLabels.every(label => label.left >= 0 && label.right <= width && label.top > label.contentBottom), `${width}px: mobile city labels fit below the hero copy: ${JSON.stringify(mobileLabels)}`);
    assert.ok(mobileLabels.every(label => label.outsideTitleColumn), `${width}px: mobile labels stay outside the title's vertical column`);
  }
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.emulateMedia({ reducedMotion: "no-preference" });
  await mobile.screenshot({ path: "/tmp/eden-digital-landscape-mobile.png" });
  for (const width of [390, 320, 1920]) {
    await mobile.setViewportSize({ width, height: 844 });
    await mobile.waitForTimeout(100);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no overflow at ${width}px`);
    assert.ok((await pixels(mobile)).width > 0);
  }
  await mobile.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`, { waitUntil: "networkidle" });
  await mobile.locator(".eden-digital-landscape[data-landscape-ready]").waitFor();
  assert.equal(await mobile.locator("main > .eden-digital-landscape").count(), 1, "the homepage uses the digital landscape hero");
  const homepage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await homepage.goto(`${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`, { waitUntil: "networkidle" });
  await homepage.locator(".eden-digital-landscape[data-animating]").waitFor();
  for (const width of [768, 1280, 1440]) {
    await homepage.setViewportSize({ width, height: 900 });
    await homepage.waitForFunction(w => document.querySelector(".eden-digital-landscape canvas").width === w, width);
    const gaps = await homepage.locator(".eden-digital-landscape__city").evaluateAll(elements => {
      const title = document.querySelector(".eden-digital-landscape h1").getBoundingClientRect();
      return elements.filter(element => getComputedStyle(element).visibility === "visible")
        .map(element => element.getBoundingClientRect().left - title.right);
    });
    assert.ok(gaps.length > 0 && gaps.every(gap => gap >= 32), `${width}px: homepage markers keep a clear gap to the right of the title`);
  }
  await homepage.emulateMedia({ reducedMotion: "reduce" });
  await homepage.locator(".eden-digital-landscape:not([data-animating])").waitFor();
  await homepage.clock.install();
  await homepage.clock.pauseAt(new Date(Date.now() + 1000));
  await motion(homepage, "no-preference");
  const homeCity = homepage.locator(".eden-digital-landscape__city").nth(3);
  const homeAnchor = await anchor(homeCity);
  await homepage.mouse.move(homeAnchor.x, homeAnchor.y);
  await homepage.clock.runFor(800);
  assert.ok(homeAnchor.y - (await anchor(homeCity)).y > 35, "homepage terrain responds to the pointer");
  await motion(homepage, "reduce");
  assert.equal(await homepage.locator(".eden-digital-landscape").getAttribute("data-animating"), null, "homepage landscape respects reduced motion");
  await homepage.close();
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      return this.matches(".eden-digital-landscape canvas") ? null : getContext.apply(this, args);
    };
  });
  const fallbackErrors = [];
  fallback.on("console", message => { if (message.type() === "error") fallbackErrors.push(message.text()); });
  await fallback.goto(story, { waitUntil: "networkidle" });
  await fallback.locator("[data-canvas-unavailable]").waitFor();
  assert.equal(await fallback.locator(".eden-digital-landscape__fallback").isVisible(), true, "unavailable canvas has an explicit text fallback");
  assert.equal(await fallback.locator(".eden-digital-landscape__cities").isVisible(), false, "city labels are hidden when the terrain is unavailable");
  assert.ok(fallbackErrors.includes("Unable to initialize the digital landscape canvas."));
  assert.deepEqual(errors, []);
  console.log("Digital landscape: integrated mountain, shimmering particles, city labels, motion preferences and responsive layout verified.");
} finally {
  await browser.close();
  await server?.close();
}
