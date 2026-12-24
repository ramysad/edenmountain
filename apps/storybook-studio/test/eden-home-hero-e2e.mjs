import assert from "node:assert/strict";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();

try {
  const page = await browser.newPage();
  await page.goto(`${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--perspective-map&viewMode=story`);
  const clouds = page.locator(".eden-home__clouds");
  await clouds.first().waitFor();
  assert.equal(await clouds.count(), 2);
  const frames = await clouds.evaluateAll(elements => {
    const animations = elements.map(element => {
      const animation = element.getAnimations()[0];
      if (!animation) throw new Error("Cloud animation was not started");
      animation.pause();
      return animation;
    });
    const duration = animations[0].effect.getComputedTiming().duration;
    if (duration <= 24000) throw new Error("Cloud animation was not slowed down");
    return [0, 0.25, 0.499, 0.501, 0.75, 0.999, 1.001].map(progress => {
      animations.forEach(animation => { animation.currentTime = duration * progress; });
      return elements.map(element => {
        const style = getComputedStyle(element);
        return { opacity: Number(style.opacity), scale: new DOMMatrixReadOnly(style.transform).a };
      });
    });
  });
  assert.ok(frames[1][0].opacity > 0 && frames[1][1].opacity > 0, "clouds overlap during the crossfade");
  assert.ok(frames[1][0].scale < frames[1][1].scale, "incoming clouds are smaller than outgoing clouds");
  assert.ok(frames[2][1].scale > 1.99 && frames[2][1].opacity < 0.01, "outgoing clouds disappear near 2x scale");
  assert.ok(frames[2][0].opacity > 0.99 && frames[3][0].opacity > 0.99, "incoming clouds remain visible through the reset");
  assert.ok(frames[3][1].scale < 1.01 && frames[3][1].opacity < 0.01, "outgoing clouds reset while invisible");
  assert.ok(frames[4][0].opacity > 0 && frames[4][1].opacity > 0, "the opposite crossfade also overlaps");
  assert.ok(frames[5][0].scale > 1.99 && frames[5][0].opacity < 0.01);
  assert.ok(frames[6][0].scale < 1.01 && frames[6][0].opacity < 0.01);

  for (const [width, height] of [[1440, 800], [390, 800], [320, 800], [1920, 600]]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${origin}/iframe.html?id=studio-5-patterns-eden-mountain-hero--perspective-map&viewMode=story`);
    await page.locator(".eden-home__mountain-front").waitFor();
    assert.equal(await page.locator(".eden-home__mountain-front").evaluate(image => image.complete && image.naturalWidth > 0), true);
    assert.equal(await page.locator(".eden-home__world-land").evaluate(image => image.complete && image.naturalWidth > 0), true);
    assert.equal(await page.locator(".eden-home__world").evaluate(element => getComputedStyle(element).opacity), "1");
    assert.equal(await page.locator(".eden-home__hero").getAttribute("data-map-settled"), null);
    assert.ok(await page.locator(".eden-home__world-plane").evaluate(element => element.getBoundingClientRect().top >= innerHeight), "map starts below the viewport");
    const mapWidth = await page.locator(".eden-home__world-plane").evaluate(element => element.offsetWidth);
    const previousMapWidth = width <= 768 ? width : Math.min(width * 0.8, 1440);
    assert.ok(mapWidth > previousMapWidth * 1.1, "settled map is larger than before");
    assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => element.getAnimations().length), 0);
    const initialMap = await page.locator(".eden-home__world-motion").evaluate(element => {
      const style = getComputedStyle(element);
      const matrix = new DOMMatrixReadOnly(style.transform);
      return { scale: matrix.a, y: matrix.f, blur: style.filter };
    });

    await page.evaluate(() => {
      const hero = document.querySelector(".eden-home__hero");
      window.scrollTo(0, (hero.offsetHeight - innerHeight) / 2);
    });
    await page.waitForFunction(() => Number(document.querySelector(".eden-home__hero").style.getPropertyValue("--eden-hero-progress")) >= 0.49);
    const midpoint = await page.evaluate(() => {
      const mountain = getComputedStyle(document.querySelector(".eden-home__mountain"));
      const foreground = getComputedStyle(document.querySelector(".eden-home__mountain-front"));
      const map = getComputedStyle(document.querySelector(".eden-home__world-motion"));
      const mapMatrix = new DOMMatrixReadOnly(map.transform);
      return {
        stageTop: document.querySelector(".eden-home__stage").getBoundingClientRect().top,
        mountainScale: new DOMMatrixReadOnly(mountain.transform).a,
        mountainY: new DOMMatrixReadOnly(mountain.transform).f,
        foregroundScale: new DOMMatrixReadOnly(foreground.transform).a,
        foregroundY: new DOMMatrixReadOnly(foreground.transform).f,
        mountainBlur: mountain.filter,
        mountainOpacity: mountain.opacity,
        foregroundOpacity: foreground.opacity,
        skyOpacity: Number(getComputedStyle(document.querySelector(".eden-home__sky")).opacity),
        cloudOpacity: Number(getComputedStyle(document.querySelector(".eden-home__cloud-layer")).opacity),
        mapOpacity: Number(getComputedStyle(document.querySelector(".eden-home__world")).opacity),
        mapScale: mapMatrix.a,
        mapY: mapMatrix.f,
        mapBlur: map.filter,
      };
    });
    assert.ok(Math.abs(midpoint.stageTop) <= 1, "scene stays pinned during the transition");
    assert.ok(midpoint.mountainScale > 1 && midpoint.foregroundScale > midpoint.mountainScale);
    assert.ok(midpoint.mountainY > 0, "mountain moves down as it zooms");
    assert.ok(midpoint.foregroundY < midpoint.mountainY, "foreground travels down more slowly");
    assert.notEqual(midpoint.mountainBlur, "blur(0px)");
    assert.equal(midpoint.mountainOpacity, "1");
    assert.equal(midpoint.foregroundOpacity, "1");
    assert.ok(midpoint.skyOpacity < 1 && midpoint.cloudOpacity < 1 && midpoint.mapOpacity === 1);
    assert.equal(await page.locator(".eden-home__hero").getAttribute("data-map-settled"), null);
    assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => element.getAnimations().length), 0);
    assert.ok(midpoint.mapScale > initialMap.scale && midpoint.mapScale < 1, "map zooms in");
    assert.ok(midpoint.mapY > 0 && midpoint.mapY < initialMap.y, "map rises from below");
    assert.ok(parseFloat(midpoint.mapBlur.slice(5)) < parseFloat(initialMap.blur.slice(5)), "map comes into focus");

    await page.evaluate(() => {
      const hero = document.querySelector(".eden-home__hero");
      window.scrollTo(0, hero.offsetHeight - innerHeight);
    });
    await page.locator(".eden-home__hero[data-map-settled]").waitFor();
    assert.equal(await page.locator(".eden-home__world").evaluate(element => getComputedStyle(element).opacity), "1");
    assert.equal(await page.locator(".eden-home__mountain").evaluate(element => getComputedStyle(element).opacity), "1");
    assert.equal(await page.locator(".eden-home__mountain-front").evaluate(element => getComputedStyle(element).opacity), "1");
    const finalMap = await page.locator(".eden-home__world-motion").evaluate(element => {
      const style = getComputedStyle(element);
      const matrix = new DOMMatrixReadOnly(style.transform);
      return { scale: matrix.a, y: matrix.f, blur: style.filter };
    });
    assert.ok(Math.abs(finalMap.scale - 1) < 0.001 && Math.abs(finalMap.y) < 0.1);
    assert.equal(finalMap.blur, "blur(0px)");
    assert.equal(await page.locator(".eden-home__sky").evaluate(element => getComputedStyle(element).opacity), "0");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    const citySequence = await page.locator(".eden-home__city").nth(2).evaluate(city => {
      const dot = city.querySelector(".eden-home__city-dot");
      const stem = city.querySelector(".eden-home__city-stem");
      const name = city.querySelector(".eden-home__city-name");
      const animations = [dot, stem, name].map(element => {
        const animation = element.getAnimations()[0];
        if (!animation) throw new Error("City animation was not started");
        animation.pause();
        return animation;
      });
      return [0, 500, 1100, 2500, 7800, 9000, 10500].map(time => {
        animations.forEach(animation => { animation.currentTime = animation.effect.getTiming().delay + time; });
        return {
          dot: Number(getComputedStyle(dot).opacity),
          stem: new DOMMatrixReadOnly(getComputedStyle(stem).transform).d,
          name: Number(getComputedStyle(name).opacity),
        };
      });
    });
    assert.deepEqual(citySequence[0], { dot: 0, stem: 0, name: 0 });
    assert.ok(citySequence[1].dot > 0.99 && citySequence[1].stem === 0 && citySequence[1].name === 0, "dot appears first");
    assert.ok(citySequence[2].stem > 0 && citySequence[2].stem < 1 && citySequence[2].name === 0, "line grows after the dot");
    assert.ok(citySequence[3].stem > 0.99 && citySequence[3].name > 0.99, "label appears after the line");
    assert.ok(citySequence[4].dot > 0.99 && citySequence[4].stem < 1 && citySequence[4].name === 0, "label disappears before the line and dot");
    assert.deepEqual(citySequence[5], { dot: 0, stem: 0, name: 0 });
    assert.ok(citySequence[6].dot > 0.99, "city sequence repeats");

    await page.locator(".eden-home__city *").evaluateAll(elements => elements.forEach(element => {
      element.getAnimations().forEach(animation => {
        animation.pause();
        animation.currentTime = animation.effect.getTiming().delay + 4000;
      });
    }));
    await page.locator(".eden-home-nav").evaluate(element => { element.style.visibility = "hidden"; });
    const stage = page.locator(".eden-home__stage");
    const before = PNG.sync.read(await stage.screenshot());
    await page.locator(".eden-home__mountain, .eden-home__mountain-front").evaluateAll(elements => {
      elements.forEach(element => { element.style.visibility = "hidden"; });
    });
    const after = PNG.sync.read(await stage.screenshot());
    assert.equal(pixelmatch(before.data, after.data, null, before.width, before.height), 0, `mountains have left the ${width}px frame`);
    await page.locator(".eden-home__mountain, .eden-home__mountain-front, .eden-home-nav").evaluateAll(elements => {
      elements.forEach(element => { element.style.visibility = ""; });
    });

    const labels = await page.locator(".eden-home__city-name:visible").evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    })).then(items => items.filter(label => label.left >= 0 && label.right <= width));
    assert.ok(labels.length >= (width <= 768 ? 3 : 5));
    for (const [index, label] of labels.entries()) {
      for (const other of labels.slice(index + 1)) {
        assert.ok(label.right <= other.left || other.right <= label.left || label.bottom <= other.top || other.bottom <= label.top, `city labels do not overlap at ${width}px`);
      }
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.querySelector(".eden-home__hero").hasAttribute("data-map-settled"));
    assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => element.getAnimations().length), 0, "city sequence resets when leaving the map");
  }

  await page.evaluate(() => {
    const hero = document.querySelector(".eden-home__hero");
    window.scrollTo(0, hero.offsetHeight - innerHeight);
  });
  await page.locator(".eden-home__hero[data-map-settled]").waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await clouds.first().evaluate(element => getComputedStyle(element).animationName), "none");
  assert.equal(await clouds.first().evaluate(element => getComputedStyle(element).opacity), "1");
  assert.equal(await clouds.last().isVisible(), false);
  assert.equal(await page.locator(".eden-home__mountain").evaluate(element => getComputedStyle(element).transform), "none");
  assert.equal(await page.locator(".eden-home__world").evaluate(element => getComputedStyle(element).opacity), "1");
  assert.equal(await page.locator(".eden-home__world-motion").evaluate(element => getComputedStyle(element).transform), "none");
  assert.equal(await page.locator(".eden-home__world-motion").evaluate(element => getComputedStyle(element).filter), "none");
  assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => getComputedStyle(element).animationName), "none");
  assert.equal(await page.locator(".eden-home__city-dot").nth(2).evaluate(element => getComputedStyle(element).opacity), "1");
  assert.equal(await page.locator(".eden-home__city-name").nth(2).evaluate(element => getComputedStyle(element).opacity), "1");
  assert.equal(await page.evaluate(() => {
    const scene = document.querySelector(".eden-home__scene").getBoundingClientRect();
    const map = document.querySelector(".eden-home__world").getBoundingClientRect();
    return Math.abs(scene.bottom - map.top) < 1;
  }), true, "reduced motion presents the map after the static mountain");
  console.log("Eden Mountain hero pattern verified.");
} finally {
  await browser.close();
  await server?.close();
}
