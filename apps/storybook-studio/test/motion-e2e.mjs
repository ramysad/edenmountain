import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { STUDIO_MOTION_TOKENS } from "@uxms/token-registry";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const story = "studio-1-foundations--motion";
const browser = await chromium.launch();
const frame = page => page.frameLocator("#storybook-preview-iframe");
const panel = page => page.locator('[data-testid="designer-controls-panel"]:visible');
async function choose(page, field, label) {
  await panel(page).getByRole("combobox", { name: field, exact: true }).click();
  await page.getByRole("option", { name: label, exact: true }).click();
}
async function status(page, text) {
  const spring = frame(page).getByTestId("spring-preview");
  await spring.getByRole("button").focus();
  await spring.getByRole("tooltip").filter({ hasText: text }).waitFor();
}
async function timing(page, text) {
  const demo = frame(page).getByTestId("motion-demo");
  await demo.getByRole("button").focus();
  await demo.getByRole("tooltip").filter({ hasText: text }).waitFor();
}
async function catalogPaths(specimens) {
  const descriptions = await specimens.getByRole("tooltip", { includeHidden: true }).allTextContents();
  return descriptions.flatMap(text => text.match(/motion\.studio\.[a-z0-9.-]+/g) ?? []);
}
async function animationSample(locator, progress) {
  return locator.evaluate((element, progress) => {
    const animation = element.getAnimations()[0];
    if (!animation) throw new Error("Expected an active animation");
    animation.pause();
    animation.currentTime = animation.effect.getTiming().duration * progress;
    const style = getComputedStyle(element);
    return { transform: style.transform, opacity: style.opacity, width: style.width };
  }, progress);
}
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${origin}/?path=/story/${story}`);
  const damping = () => panel(page).getByRole("spinbutton", { name: "Default damping", exact: true });
  await damping().waitFor({ timeout: 90000 });
  await status(page, /Damping 0.8, stiffness 380/);
  const specimens = frame(page).getByRole("region", { name: "Motion token specimens", exact: true });
  const tabs = frame(page).getByRole("tablist", { name: "Motion categories", exact: true });
  const seen = new Set(await catalogPaths(specimens));
  assert.equal(seen.size, 48, "Springs shows only its 48 values");
  await tabs.getByRole("tab", { name: "Springs", exact: true }).focus();
  await page.mouse.move(0, 0);
  assert.equal(await specimens.getByRole("tooltip").count(), 0, "Resting tiles hide token paths and properties");
  assert.equal(await frame(page).locator(".studio-motion-description:visible").count(), 1, "Spring guidance is shared instead of repeated under all 12 presets");
  assert.ok(await frame(page).getByTestId("spring-preview").locator(".studio-motion-stage__object .studio-motion-art").isVisible(), "Main spring preview uses an illustrated card");
  assert.equal(await frame(page).getByRole("main", { name: "Motion", exact: true }).getByRole("button", { name: /^(Replay|Play|Reset)\b/i }).count(), 0, "No separate playback buttons");
  const selectedSpring = specimens.locator('[data-motion-path="motion.studio.spring.standard.slow.effects"]').getByRole("button");
  await selectedSpring.click();
  await panel(page).getByRole("combobox", { name: "Spring", exact: true }).filter({ hasText: "standard / slow / effects" }).waitFor();
  await specimens.getByRole("button", { pressed: true, name: "standard / slow / effects", exact: true }).waitFor();
  await status(page, /motion\.studio\.spring\.standard\.slow\.effects\.damping/);
  assert.equal(await specimens.getByRole("button", { pressed: true }).count(), 1, "Exactly one spring is selected");
  await page.keyboard.press("Escape");
  await specimens.getByRole("button", { name: "expressive / default / spatial", exact: true }).press("Space");
  await panel(page).getByRole("combobox", { name: "Spring", exact: true }).filter({ hasText: "expressive / default / spatial" }).waitFor();
  assert.equal(await damping().inputValue(), "0.8", "Selecting a preset does not edit its tokens");
  await tabs.getByRole("tab", { name: "Springs", exact: true }).focus();
  for (const tile of await specimens.locator(".studio-motion-token").all()) {
    await tile.getByRole("button").hover();
    const dot = tile.locator(".studio-spring__dot");
    assert.notDeepEqual(await animationSample(dot, 0), await animationSample(dot, 0.25), "Every spring specimen plays real physics on hover");
    await tile.getByRole("tooltip").waitFor();
    assert.equal((await tile.getByRole("tooltip").innerText()).match(/motion\.studio\.[a-z0-9.-]+/g).length, 4, "Hover reveals all four spring values");
  }
  await specimens.getByRole("button", { name: "expressive / default / spatial", pressed: true, exact: true }).waitFor();
  const properties = specimens.getByRole("tooltip");
  await properties.hover();
  assert.equal(await properties.isVisible(), true, "Properties remain visible while the pointer inspects them");
  await page.keyboard.press("Escape");
  assert.equal(await specimens.getByRole("tooltip").count(), 0, "Escape also dismisses hover-opened properties");
  await page.mouse.move(0, 0);
  await frame(page).locator('section[aria-label="Motion token specimens"]').evaluate(async element => {
    for (let frame = 0; frame < 10; frame++) {
      await new Promise(requestAnimationFrame);
      if (element.getAnimations({ subtree: true }).length === 0) return;
    }
    throw new Error("Leaving tiles did not cancel preview animations");
  });
  await tabs.getByRole("tab", { name: "Durations", exact: true }).click();
  await panel(page).getByRole("combobox", { name: "Preview", exact: true }).filter({ hasText: "Durations" }).waitFor();
  assert.equal((await catalogPaths(specimens)).length, 16, "Duration tab shows its own tokens");
  for (const path of await catalogPaths(specimens)) seen.add(path);
  await choose(page, "Preview", "Easing");
  await tabs.getByRole("tab", { name: "Easing", exact: true, selected: true }).waitFor();
  assert.equal((await catalogPaths(specimens)).length, 10, "Controls selects the matching canvas tab");
  for (const path of await catalogPaths(specimens)) seen.add(path);
  assert.equal(seen.size, 74, "All 74 token values remain available across the tabs");
  const durationBeforeEasing = await panel(page).getByRole("combobox", { name: "Duration", exact: true }).innerText();
  await specimens.locator('[data-motion-path="motion.studio.easing.emphasized"]').getByRole("button").press("Enter");
  await panel(page).getByRole("combobox", { name: "Easing", exact: true }).filter({ hasText: "Emphasized" }).waitFor();
  await specimens.locator('[data-motion-path="motion.studio.easing.emphasized"] [aria-pressed="true"]').waitFor();
  await timing(page, /Easing: cubic-bezier\(0.2, 0, 0, 1\)/);
  assert.equal(await panel(page).getByRole("combobox", { name: "Duration", exact: true }).innerText(), durationBeforeEasing, "Easing selection preserves the duration choice");
  for (const tile of await specimens.locator(".studio-motion-token").all()) {
    await tile.getByRole("button").hover();
    const dot = tile.locator(".studio-motion-token__track span");
    assert.notDeepEqual(await animationSample(dot, 0), await animationSample(dot, 0.5), "Every easing curve plays on hover");
  }
  await panel(page).getByRole("combobox", { name: "Easing", exact: true }).click();
  await page.getByRole("option", { name: /^Linear\b/ }).first().click();
  await timing(page, /Easing: (linear|cubic-bezier\(0, 0, 1, 1\))/);
  assert.ok(await frame(page).getByTestId("motion-demo").locator(".studio-motion-curve").isVisible(), "Linear easing remains a valid hero graph");
  await tabs.getByRole("tab", { name: "Easing", exact: true }).press("Home");
  await tabs.getByRole("tab", { name: "Springs", exact: true, selected: true }).waitFor();
  await tabs.getByRole("tab", { name: "Springs", exact: true }).press("ArrowRight");
  await tabs.getByRole("tab", { name: "Durations", exact: true, selected: true }).waitFor();
  await tabs.getByRole("tab", { name: "Durations", exact: true }).press("End");
  await tabs.getByRole("tab", { name: "Transitions", exact: true, selected: true }).waitFor();
  assert.equal(await frame(page).locator(".studio-motion-token").count(), 0, "Transition tab does not mount unrelated token galleries");
  assert.equal(await frame(page).getByRole("tabpanel").count(), 1, "Only the selected panel is exposed");
  await tabs.getByRole("tab", { name: "Transitions", exact: true }).press("Home");
  await status(page, /Damping 0.8, stiffness 380/);
  assert.equal(await frame(page).getByRole("main", { name: "Motion", exact: true }).getByRole("link", { name: /material|motion physics/i }).count(), 0, "No external reference links");
  const dampingSpecimen = specimens.locator('[data-motion-path="motion.studio.spring.expressive.default.spatial"]');
  await damping().fill("0.6");
  await damping().press("Enter");
  await status(page, /Damping 0.6, stiffness 380/);
  await dampingSpecimen.getByRole("button").focus();
  assert.match(await dampingSpecimen.getByRole("tooltip").innerText(), /motion\.studio\.spring\.expressive\.default\.spatial\.damping: 0\.6\b/, "Hover/focus properties follow the live editor");
  await tabs.getByRole("tab", { name: "Durations", exact: true }).click();
  await tabs.getByRole("tab", { name: "Springs", exact: true }).click();
  await status(page, /Damping 0.6, stiffness 380/);
  await damping().fill("0");
  await damping().press("Enter");
  assert.equal(await damping().getAttribute("aria-invalid"), "true");
  assert.equal(await damping().inputValue(), "0", "Invalid draft is retained");
  await status(page, /Damping 0.6/);
  await damping().fill("0.6");
  await damping().press("Enter");
  await panel(page).getByRole("button", { name: "Save changes", exact: true }).click();
  await page.reload();
  await damping().waitFor({ timeout: 90000 });
  assert.equal(await damping().inputValue(), "0.6", "Token survives save/reload");
  await status(page, /Damping 0.6/);
  await frame(page).getByTestId("spring-preview").getByRole("button").hover();
  const dot = frame(page).getByTestId("spring-demo-dot");
  const before = await animationSample(dot, 0);
  const during = await animationSample(dot, 0.25);
  assert.notEqual(before.transform, during.transform, "Physics has measurable intermediate frames");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await status(page, /Reduced motion: static end state/);
  assert.equal(await dot.evaluate(el => el.getAnimations().length), 0, "Reduced motion cancels active animations");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await panel(page).getByRole("button", { name: "Reset default damping", exact: true }).click();
  await status(page, /Damping 0.8/);
  await panel(page).getByRole("button", { name: "Save changes", exact: true }).click();
  await panel(page).getByRole("radio", { name: "Web curve", exact: true }).click();
  await status(page, /Engine: Web curve/);
  await frame(page).getByTestId("spring-preview").locator(".studio-motion-description").filter({ hasText: "not an interruptible spring" }).waitFor();
  await panel(page).getByRole("radio", { name: "Physics", exact: true }).click();
  await status(page, /Damping 0.8/);
  for (const scheme of ["expressive", "standard"]) for (const speed of ["fast", "default", "slow"]) for (const style of ["spatial", "effects"]) {
    await choose(page, "Spring", `${scheme} / ${speed} / ${style}`);
    const prefix = `motion.studio.spring.${scheme}.${speed}.${style}`;
    const damping = STUDIO_MOTION_TOKENS.find(token => token.path === `${prefix}.damping`).token.$value;
    const stiffness = STUDIO_MOTION_TOKENS.find(token => token.path === `${prefix}.stiffness`).token.$value;
    await status(page, `Damping ${damping}, stiffness ${stiffness}.`);
    await specimens.getByRole("button", { name: `${scheme} / ${speed} / ${style}`, exact: true, pressed: true }).waitFor();
    const label = speed[0].toUpperCase() + speed.slice(1);
    const group = panel(page).getByRole("region", { name: `${scheme[0].toUpperCase() + scheme.slice(1)} ${style} controls`, exact: true });
    assert.equal(await group.getByRole("spinbutton", { name: `${label} damping`, exact: true }).inputValue(), String(damping));
    assert.equal(await group.getByRole("spinbutton", { name: `${label} stiffness`, exact: true }).inputValue(), String(stiffness));
  }
  await choose(page, "Preview", "Durations");
  const short = panel(page).getByRole("spinbutton", { name: "Short 1", exact: true });
  await short.fill("60");
  await short.press("Enter");
  const easingBeforeSelection = await panel(page).getByRole("combobox", { name: "Easing", exact: true }).innerText();
  await specimens.locator('[data-motion-path="motion.studio.duration.extra-long4"]').getByRole("button").click();
  await panel(page).getByRole("combobox", { name: "Duration", exact: true }).filter({ hasText: "Extra-long 4" }).waitFor();
  assert.equal(await panel(page).getByRole("combobox", { name: "Easing", exact: true }).innerText(), easingBeforeSelection, "Duration selection preserves the easing choice");
  await timing(page, /Duration: 1000ms/);
  const timingHero = frame(page).getByTestId("motion-demo");
  await timingHero.getByRole("button").press("Enter");
  const heroDot = timingHero.getByTestId("motion-demo-dot");
  assert.notDeepEqual(await animationSample(heroDot, 0), await animationSample(heroDot, 0.5), "Illustrated hero card has real intermediate movement");
  assert.equal(await heroDot.evaluate(el => el.getAnimations()[0].effect.getTiming().duration), 1000, "Main hero honors the selected token, not a decorative fixed duration");
  await heroDot.evaluate(el => { el.getAnimations()[0].playbackRate = 0; });
  await page.keyboard.press("Escape");
  await specimens.locator('[data-motion-path="motion.studio.duration.extra-long4"]').getByRole("button").press("Enter");
  await heroDot.evaluate(async el => {
    for (let frame = 0; frame < 20; frame++) {
      await new Promise(requestAnimationFrame);
      if (el.getAnimations()[0]?.playbackRate === 1) return;
    }
    throw new Error("Selecting the current preset did not replay the main preview");
  });
  await choose(page, "Duration", /^Short 1\b/);
  await timing(page, /Duration: 60ms/);
  const shortSpecimen = specimens.locator('[data-motion-path="motion.studio.duration.short1"]');
  await shortSpecimen.getByRole("button").focus();
  assert.match(await shortSpecimen.getByRole("tooltip").innerText(), /motion\.studio\.duration\.short1: 60ms/, "Duration properties reflect token edits");
  const sample = await shortSpecimen.evaluate(async element => {
    element.querySelector('[role="button"]').dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    let animation;
    for (let frame = 0; frame < 10 && !animation; frame++) {
      await new Promise(requestAnimationFrame);
      animation = element.querySelector(".studio-motion-token__track span").getAnimations()[0];
    }
    if (!animation) throw new Error("Token specimen did not animate");
    animation.pause();
    const duration = animation.effect.getTiming().duration;
    animation.currentTime = duration / 2;
    return { duration, transform: getComputedStyle(element.querySelector(".studio-motion-token__track span")).transform };
  });
  assert.equal(sample.duration, 60, "Hover uses the edited duration, not a hard-coded time");
  assert.notEqual(sample.transform, "none", "Duration specimen has a real intermediate frame");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await shortSpecimen.getByRole("tooltip").filter({ hasText: "Reduced motion: static end state." }).waitFor();
  assert.equal(await shortSpecimen.locator(".studio-motion-token__track span").evaluate(el => el.getAnimations().length), 0, "Reduced motion cancels token replay");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await short.fill("100");
  await short.press("Enter");
  assert.equal(await short.getAttribute("aria-invalid"), "true", "Duration ordering is validated in the real inspector");
  await timing(page, /Duration: 60ms/);
  await short.fill("60");
  await short.press("Enter");
  await panel(page).getByRole("button", { name: "Reset short 1", exact: true }).click();
  await timing(page, /Duration: 50ms/);
  await choose(page, "Preview", "Transitions");
  await frame(page).locator(".studio-pattern").first().waitFor();
  assert.equal(await frame(page).locator(".studio-pattern").count(), 6);
  for (const id of ["container", "forward", "lateral", "top-level", "enter-exit", "skeleton"]) {
    const demo = frame(page).getByTestId(`motion-pattern-${id}`);
    assert.ok(await demo.locator(".studio-motion-description").isVisible(), `${id} has visible usage documentation, not tooltip-only prose`);
    assert.ok(await demo.locator(".studio-pattern__front .studio-motion-art").count(), `${id} demonstrates a real illustrated UI state`);
    await demo.getByRole("button").hover();
    assert.equal(await demo.getAttribute("data-open"), "true");
    assert.ok(await demo.locator(".studio-pattern__front").evaluate(el => el.getAnimations().length), `${id} animates`);
    const first = await animationSample(demo.locator(".studio-pattern__front"), 0);
    const middle = await animationSample(demo.locator(".studio-pattern__front"), 0.5);
    if (id === "top-level") {
      const gap = await animationSample(demo.locator(".studio-pattern__front"), 0.3);
      assert.equal(Number(gap.opacity), 0, "Fade-through waits before incoming content appears");
    }
    const last = await animationSample(demo.locator(".studio-pattern__front"), 1);
    assert.notDeepEqual(first, middle, `${id} visibly changes during animation`);
    assert.notDeepEqual(middle, last, `${id} has a distinct intermediate state`);
    if (id === "container") assert.ok(parseFloat(middle.width) > parseFloat(first.width) && parseFloat(middle.width) < parseFloat(last.width));
    if (id === "enter-exit") {
      const backdrop = await animationSample(demo.locator(".studio-pattern__back"), 1);
      assert.equal(Number(backdrop.opacity), 0.4, "Sheet keeps its underlying context visible");
    }
    await page.mouse.move(0, 0);
    assert.equal(await demo.getAttribute("data-open"), "false");
    if (id === "enter-exit") assert.equal(await demo.locator(".studio-pattern__front").evaluate(el => el.getAnimations()[0].effect.getTiming().duration), 200);
  }
  const container = frame(page).getByTestId("motion-pattern-container");
  await container.getByRole("button").focus();
  await container.getByRole("tooltip").waitFor();
  await container.getByRole("button").press("Escape");
  assert.equal(await container.getByRole("tooltip").count(), 0, "Escape hides properties without removing focus");
  assert.equal(await container.getByRole("button").evaluate(el => el === document.activeElement), true);
  await container.getByRole("button").press("Enter");
  assert.equal(await container.getAttribute("data-open"), "true", "Transition demo works with a keyboard");
  await container.getByRole("button").press("Space");
  assert.ok(await container.locator(".studio-pattern__front").evaluate(el => el.getAnimations().length), "Space plays again");
  assert.equal(await container.getByRole("button").evaluate(el => {
    const repeatedSpace = new KeyboardEvent("keydown", { key: " ", repeat: true, bubbles: true, cancelable: true });
    el.dispatchEvent(repeatedSpace);
    return repeatedSpace.defaultPrevented;
  }), true, "Holding Space must not scroll the page");
  await container.getByRole("button").press("Tab");
  assert.equal(await container.getAttribute("data-open"), "false", "Blur resets the transition");
  await page.goto(`${origin}/?path=/story/${story}&addonPanel=uxms/studio/documentation`);
  await page.locator('[data-testid="documentation-readable"]').getByText(/Tokens use motion.studio/).waitFor();
  await context.close();
  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const touchPage = await touch.newPage();
  await touchPage.goto(`${origin}/iframe.html?id=${story}&viewMode=story&args=motionPreview:duration;durationPreview:motion.studio.duration.extra-long4`);
  const touchTile = touchPage.locator('[data-motion-path="motion.studio.duration.extra-long4"]');
  await touchTile.getByRole("button").tap();
  await touchTile.locator('[aria-pressed="true"]').waitFor();
  await touchPage.getByTestId("motion-demo").getByRole("button").focus();
  await touchPage.getByTestId("motion-demo").getByRole("tooltip").filter({ hasText: "Duration: 1000ms" }).waitFor();
  await touchPage.keyboard.press("Escape");
  await touchTile.getByRole("button").tap();
  await touchTile.getByRole("tooltip").filter({ hasText: "Duration: 1000ms" }).waitFor();
  assert.notDeepEqual(await animationSample(touchTile.locator(".studio-motion-token__track span"), 0), await animationSample(touchTile.locator(".studio-motion-token__track span"), 0.5), "Tap plays a real motion without hover");
  await touchTile.getByRole("button").press("Escape");
  await touchTile.getByRole("button").tap();
  await touchTile.getByRole("tooltip").waitFor();
  await touch.close();
  for (const mode of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const width of [320, 375, 390, 768, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 1100 }, colorScheme: mode });
    const page = await ctx.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&args=motionPreview:transitions&globals=uxmsMode:${mode};uxmsDir:${dir};uxmsMotion:reduce`);
    await page.locator(".studio-pattern").first().waitFor({ timeout: 90000 });
    for (const [id, label, count] of [["spring", "Springs", 48], ["duration", "Durations", 16], ["easing", "Easing", 10], ["transitions", "Transitions", 0]]) {
      await page.keyboard.press("Escape");
      const list = page.getByRole("tablist", { name: "Motion categories", exact: true });
      if (await list.isVisible()) {
        await list.getByRole("tab", { name: label, exact: true }).click();
        await list.getByRole("tab", { name: label, exact: true, selected: true }).waitFor();
      } else {
        await page.getByRole("combobox", { name: "Motion categories", exact: true }).selectOption(id);
      }
      await page.getByRole("tabpanel", { name: label, exact: true }).waitFor();
      const specimens = page.getByRole("region", { name: "Motion token specimens", exact: true });
      assert.equal(id === "transitions" ? await page.locator(".studio-motion-token").count() : (await catalogPaths(specimens)).length, count, `${label}: only matching tokens are mounted`);
      for (const demo of await page.locator(".studio-pattern").all()) await demo.getByRole("button").focus();
      const tile = page.locator(".studio-motion-tile").first();
      await tile.getByRole("button").focus();
      await tile.getByRole("tooltip").waitFor();
      assert.equal(await page.getByRole("main", { name: "Motion", exact: true }).evaluate(el => el.getAnimations({ subtree: true }).length), 0);
      const geometry = await page.evaluate(() => ({
        width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
        cards: [...document.querySelectorAll(".studio-motion-target, .uxms-tabs__nav")].map(el => ({
          width: el.clientWidth, scroll: el.scrollWidth,
          fillsTile: !el.matches(".studio-motion-target") || Math.abs(el.getBoundingClientRect().width - el.parentElement.getBoundingClientRect().width) <= 1,
        })),
        artwork: [...document.querySelectorAll(".studio-motion-art")].map(el => {
          const bounds = el.getBoundingClientRect();
          return bounds.width > 0 && bounds.height > 0;
        }),
      }));
      assert.ok(geometry.scroll <= geometry.width + 1, `${mode}/${dir}/${width}/${label}: document overflow ${JSON.stringify(geometry)}`);
      assert.ok(geometry.cards.every(card => card.scroll <= card.width + 1), `${mode}/${dir}/${width}/${label}: card overflow`);
      assert.ok(geometry.cards.every(card => card.fillsTile), `${mode}/${dir}/${width}/${label}: previews fill their tile instead of shrinking to the label`);
      assert.ok(geometry.artwork.length && geometry.artwork.every(Boolean), `${mode}/${dir}/${width}/${label}: demo artwork has real coverage`);
      const bounds = await tile.getByRole("tooltip").boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `${mode}/${dir}/${width}/${label}: property tooltip stays within the viewport`);
      if (id === "spring" && width === 1440 && dir === "rtl") {
        await list.getByRole("tab", { name: "Springs", exact: true }).press("ArrowLeft");
        await list.getByRole("tab", { name: "Durations", exact: true, selected: true }).waitFor();
        await list.getByRole("tab", { name: "Durations", exact: true }).press("Home");
        await list.getByRole("tab", { name: "Springs", exact: true, selected: true }).waitFor();
      }
      if ((width === 390 && dir === "rtl") || (width === 1440 && dir === "ltr")) {
        if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ content: axe.source });
        const violations = await page.evaluate(async () => {
          while (window.axe._running) await new Promise(requestAnimationFrame);
          return (await window.axe.run("main")).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
        });
        assert.deepEqual(violations, [], `${mode}/${width}/${label}: Motion canvas axe findings`);
      }
    }
    await ctx.close();
  }
  const forced = await browser.newContext({ viewport: { width: 390, height: 844 }, forcedColors: "active", reducedMotion: "reduce" });
  const forcedPage = await forced.newPage();
  await forcedPage.goto(`${origin}/iframe.html?id=${story}&viewMode=story`);
  const forcedTile = forcedPage.getByTestId("spring-preview");
  await forcedTile.getByRole("button").focus();
  await forcedTile.getByRole("tooltip").waitFor();
  assert.equal(await forcedTile.getByRole("button").evaluate(el => getComputedStyle(el).outlineStyle), "solid", "Forced colors retains a visible keyboard focus outline");
  assert.equal(await forcedTile.locator(".studio-spring__dot").evaluate(el => el.getAnimations().length), 0);
  await forced.close();
  assert.deepEqual(errors, [], "No page errors");
  console.log("Motion: Spring/Duration/Easing card selection and main-preview replay, synchronized Controls/pressed states, independent timing choices, first-tap selection and same-card replay; illustrated heroes and six transition scenes, shared/unique usage guidance, 74 values, hover/keyboard/touch, invalid drafts, save/reload/reset, reduced motion, Documentation, 80 responsive/artwork/tooltip fits, forced colors and 16 scoped canvas axe checks passed.");
} finally {
  await browser.close();
}
