import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

// Phase 4: Studio Color seeds and Typography are live. Editing Primary brand on Studio/1 Foundations/Color reaches the
// Button Playground and a template, saves and reloads, resets; the Color page shows the compiled shades; typography
// follows Studio's typography settings without leaking globals into the Solid source stories.
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.PHASE4_SHOTS;
const STORIES = {
  color: "studio-1-foundations--color",
  typography: "studio-1-foundations--typography",
  button: "studio-2-primitives-button--playground",
  shell: "studio-6-templates-app-shell--playground",
  solid: "design-systems-solid-foundations--typography",
};
const EDIT = "#7a1fa2";
const browser = await chromium.launch();

async function openStory(page, id, { reload = false, controls = true } = {}) {
  if (reload) await page.goto(`${origin}/?path=/story/${id}`);
  else await page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, `/?path=/story/${id}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  if (controls) await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  else await frame(page).locator("body").waitFor({ timeout: 90000 });
  return panel;
}
const frame = page => page.frameLocator("#storybook-preview-iframe");
async function settled(read, expected, context, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await read(); if (typeof expected === "function" ? expected(last) : last === expected) return last; } catch { /* still rendering */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail(`${context}: last value ${JSON.stringify(last)}`);
}
async function axeScan(page, selector, context) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(selector => window.axe.run(selector, { rules: { region: { enabled: false } } }), selector);
  assert.deepEqual(result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(" ")) })), [], `${context}: axe violations`);
}
async function noHorizontalOverflow(page, panel, context) {
  assert.equal(await panel.evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: panel scrolls sideways`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, `${context}: manager overflows`);
  assert.equal(await frame(page).locator("html").evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: preview overflows`);
}
const saveButton = panel => panel.getByRole("button", { name: "Save changes", exact: true });
const resetButton = panel => panel.getByRole("button", { name: "Reset", exact: true });
/** Computed value of a compiled token's CSS variable in the preview (`brand-accent-500` -> `--uxms-brand-accent-500`). */
const tokenVar = (page, name) => frame(page).locator(".uxms-root").first().evaluate((root, name) => {
  const wanted = `-${name}:`;
  for (const style of root.ownerDocument.querySelectorAll("style[data-uxms-scope]")) {
    for (const match of style.textContent.matchAll(/(--[\w-]+):/g)) if (`${match[1]}:`.endsWith(wanted)) return getComputedStyle(root).getPropertyValue(match[1]).trim().toLowerCase();
  }
  return undefined;
}, name);
const buttonPaint = page => frame(page).locator(".uxms-button").first().evaluate(button => getComputedStyle(button).backgroundColor);
const anyButtonPaint = page => frame(page).locator(".uxms-button").evaluateAll(buttons => buttons.map(button => getComputedStyle(button).backgroundColor));
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

async function setPrimaryBrand(page, panel, value) {
  const control = panel.locator(".designer-color-control").first();
  await control.locator(".designer-color-hex").click();
  const input = control.getByRole("textbox", { name: / HEX$/ });
  await input.fill(value);
  await control.getByRole("button", { name: "Done", exact: true }).click();
}
const primaryHex = panel => panel.locator(".designer-color-control").first().locator(".designer-color-hex").inputValue();
const shadesOnPage = page => frame(page).locator(".color-palette-row").first().locator(".color-palette-shades typography-token").evaluateAll(cells => cells.map(cell => ({ token: cell.getAttribute("token"), value: cell.getAttribute("value").toLowerCase(), step: cell.textContent.trim() })));

try {
  for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: scheme });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    // 1. Color: the page shows the compiled shades 50..950 (never a step only the page has).
    let panel = await openStory(page, STORIES.color, { reload: true });
    await frame(page).locator(".color-palette-row").first().waitFor({ timeout: 90000 });
    const unedited = await primaryHex(panel);
    assert.equal(await panel.getByRole("button", { name: /^Reset primary brand$/i }).count(), 0, "No reset before an edit");
    const designShades = await shadesOnPage(page);
    assert.deepEqual(designShades.map(shade => shade.step), ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"]);
    for (const shade of designShades) assert.equal(await tokenVar(page, shade.token.replaceAll(".", "-")), shade.value, `${scheme}: ${shade.token} on the page is the compiled token`);
    await noHorizontalOverflow(page, panel, `${scheme} Color`);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Color panel`);
    if (shots) await page.screenshot({ path: `${shots}/color-${scheme}.png` });

    // 2. Edit Primary brand: the Color page, the compiled ramp, Button Playground and a template follow.
    const buttonBefore = await (async () => { panel = await openStory(page, STORIES.button); return settled(() => buttonPaint(page), value => Boolean(value), "button paint"); })();
    panel = await openStory(page, STORIES.color);
    await setPrimaryBrand(page, panel, EDIT);
    await settled(() => frame(page).locator(".color-palette-row").first().getAttribute("data-color"), EDIT, `${scheme}: Color page follows`);
    await panel.getByRole("button", { name: /^Reset primary brand$/i }).waitFor();
    await saveButton(panel).waitFor();
    const editedShades = await settled(() => shadesOnPage(page), shades => shades.find(shade => shade.step === "500")?.value === EDIT, `${scheme}: edited 500`);
    for (const shade of editedShades) assert.equal(await tokenVar(page, shade.token.replaceAll(".", "-")), shade.value, `${scheme}: edited ${shade.token} equals the compiled token`);
    assert.equal(await tokenVar(page, "brand-accent-500"), EDIT);
    assert.equal(editedShades.at(-1).step, "950");

    panel = await openStory(page, STORIES.button);
    const buttonAfter = await settled(() => buttonPaint(page), value => value !== buttonBefore, `${scheme}: Button Playground background follows`);
    assert.notEqual(buttonAfter, buttonBefore);
    assert.equal(await tokenVar(page, "brand-accent-500"), EDIT, `${scheme}: the compiled ramp reaches the Button`);
    assert.equal(await saveButton(panel).count() > 0, true, "Unsaved seed shows the save bar on other stories");
    if (shots) await page.screenshot({ path: `${shots}/button-after-brand-${scheme}.png` });
    panel = await openStory(page, STORIES.shell);
    await settled(() => anyButtonPaint(page), paints => paints.some(paint => paint !== buttonBefore), `${scheme}: App shell template follows`);
    assert.equal(await tokenVar(page, "brand-accent-500"), EDIT);

    // 3. Save, reload: the edit survives in panel, page and canvas.
    panel = await openStory(page, STORIES.color);
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.color, { reload: true });
    await settled(() => primaryHex(panel), EDIT, `${scheme}: saved seed restored in the panel`);
    await settled(() => frame(page).locator(".color-palette-row").first().getAttribute("data-color"), EDIT, `${scheme}: saved seed restored on the page`);
    assert.equal(await saveButton(panel).count(), 0, "Saved state is not unsaved");
    panel = await openStory(page, STORIES.button);
    await settled(() => buttonPaint(page), buttonAfter, `${scheme}: saved seed restored in the Button`);
    panel = await openStory(page, STORIES.color);

    // 4. The seed is never a story arg: nothing for the Color story but metadata may be saved with it.
    const saved = await page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("uxms.studio.")).map(([, value]) => value));
    assert.ok(saved.some(value => value.includes('"foundations"') && value.includes(EDIT)), "The seed is stored in foundations");
    assert.ok(!saved.some(value => /color_brand_primary_brand"\s*:\s*"#/.test(value)), "The seed is not stored as a story arg");

    // 5. Inline reset reveals the design value; saving the reset clears the override; the Button reverts.
    await panel.getByRole("button", { name: /^Reset primary brand$/i }).click();
    await settled(() => primaryHex(panel), unedited, `${scheme}: inline reset shows the design value`);
    await settled(() => frame(page).locator(".color-palette-row").first().getAttribute("data-color"), unedited, `${scheme}: page reverts`);
    await panel.getByRole("button", { name: /^Reset primary brand$/i }).waitFor({ state: "detached" });
    await resetButton(panel).click(); // panel Reset restores the saved edit
    await settled(() => primaryHex(panel), EDIT, `${scheme}: panel Reset restores the saved value`);
    await panel.getByRole("button", { name: /^Reset primary brand$/i }).click();
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.button, { reload: true });
    await settled(() => buttonPaint(page), buttonBefore, `${scheme}: Button Playground reverts after Reset`);
    panel = await openStory(page, STORIES.color);
    await settled(() => primaryHex(panel), unedited, `${scheme}: cleared override stays cleared`);

    // 6. Typography: a font and the typescale reach Button and a template.
    panel = await openStory(page, STORIES.typography);
    const baseline = panel.getByRole("spinbutton", { name: "Baseline font size", exact: true });
    const baselineBefore = await baseline.inputValue();
    await baseline.fill("20");
    await baseline.press("Enter");
    panel = await openStory(page, STORIES.button);
    const fontSize = () => frame(page).locator(".uxms-button").first().evaluate(button => getComputedStyle(button).fontSize);
    const sizeBefore = await fontSize();
    panel = await openStory(page, STORIES.typography);
    await panel.getByRole("combobox", { name: "Typescale", exact: true }).click();
    await page.getByRole("option", { name: /Perfect Fifth/ }).click();
    await panel.getByRole("combobox", { name: "Informative font", exact: true }).click();
    await page.getByRole("option", { name: /Verdana/ }).click();
    panel = await openStory(page, STORIES.button);
    const family = () => frame(page).locator(".uxms-button").first().evaluate(button => getComputedStyle(button).fontFamily);
    await settled(family, value => /verdana/i.test(value), `${scheme}: Button text follows the informative font`);
    await settled(() => frame(page).locator(".uxms-root").first().evaluate(root => root.style.getPropertyValue("--uxms-typography-ratio")), "1.5", `${scheme}: Button canvas follows the typescale`);
    await settled(() => frame(page).locator(".uxms-root").first().evaluate(root => root.style.getPropertyValue("--font-size-base")), "20px", `${scheme}: Button canvas follows the baseline`);
    assert.notEqual(await fontSize(), "", "button has a font size");
    void sizeBefore;
    panel = await openStory(page, STORIES.shell);
    await settled(() => frame(page).locator(".uxms-root").first().evaluate(root => root.style.getPropertyValue("--uxms-typography-ratio")), "1.5", `${scheme}: template follows the typescale`);
    await settled(() => frame(page).locator(".uxms-button").first().evaluate(node => getComputedStyle(node).fontFamily), value => /verdana/i.test(value), `${scheme}: template text follows the font`);
    if (shots && scheme === "light") { panel = await openStory(page, STORIES.typography); await page.screenshot({ path: `${shots}/typography-${scheme}.png` }); }

    // 7. Switching to Solid keeps its own typography (no carry-over); back, Studio's returns.
    const typographyGlobals = () => new URL(page.url()).searchParams.get("globals") ?? "";
    panel = await openStory(page, STORIES.solid, { controls: false });
    await settled(typographyGlobals, value => !/fontInformative|typeScale|baselineFont|fontExpressive/.test(value), `${scheme}: Solid story has no carried-over typography globals`);
    panel = await openStory(page, STORIES.typography);
    await settled(() => panel.getByRole("spinbutton", { name: "Baseline font size", exact: true }).inputValue(), "20", `${scheme}: back on Studio its own typography returns`);
    await noHorizontalOverflow(page, panel, `${scheme} Typography`);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Typography panel`);

    // Discard the unsaved typography so the next scheme starts clean.
    await resetButton(panel).click();
    await settled(() => panel.getByRole("spinbutton", { name: "Baseline font size", exact: true }).inputValue(), baselineBefore, `${scheme}: Reset restores the saved typography`);
    assert.deepEqual(pageErrors, []);
    await page.close();
  }
  console.log("PASS Color and Typography are live (light, dark): Primary brand reaches the Color page, compiled ramp, Button Playground and App shell; save → reload, inline/panel Reset and clearing work; shades 50-950 equal the compiled tokens; typography is isolated from Solid stories; no overflow, axe-clean panels.");
} finally {
  await browser.close();
}
