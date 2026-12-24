import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

// Phase 3B: the Elevation shadow editor, the Surface elevation slot, the Motion durations / easing editor and the
// Motion demo are live. Edits reach the Elevation Card, the Card Playground and the Motion demo; out-of-range values
// are rejected beside the field; reduced motion shows the static end state; save -> reload and Reset behave as elsewhere.
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.FOUNDATIONS_SHOTS;
const STORIES = { elevation: "studio-1-foundations--elevation", motion: "studio-1-foundations--motion", card: "studio-2-primitives-card--playground", layers: "studio-1-foundations--breakpoints-and-layers", spacing: "studio-1-foundations--spacing-and-sizes" };
const browser = await chromium.launch();

async function openStory(page, id, { reload = false, globals = "" } = {}) {
  if (reload) await page.goto(`${origin}/?path=/story/${id}${globals}`);
  else await page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, `/?path=/story/${id}${globals}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  return panel;
}
const frame = page => page.frameLocator("#storybook-preview-iframe");
const style = (page, selector, property) => frame(page).locator(selector).first().evaluate((element, property) => getComputedStyle(element)[property], property);
async function settled(read, expected, context, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  const matches = value => (expected instanceof RegExp ? expected.test(String(value)) : value === expected);
  while (Date.now() < deadline) {
    try { last = await read(); if (matches(last)) return; } catch { /* the preview is still rendering */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(false, `${context}: expected ${expected}, last ${last}`);
}
async function axeScan(page, context) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(selector => window.axe.run(selector, { rules: { region: { enabled: false } } }), '[data-testid="designer-controls-panel"]');
  assert.deepEqual(result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(" ")) })), [], `${context}: axe violations`);
}
async function noOverflow(page, panel, context) {
  assert.equal(await panel.evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: panel scrolls sideways`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, `${context}: manager overflows`);
  assert.equal(await frame(page).locator("html").evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: preview overflows`);
}
const spin = (panel, name) => panel.getByRole("spinbutton", { name, exact: true });
const row = (panel, name) => panel.getByRole("button", { name, exact: true });
const resetField = (panel, name) => panel.getByRole("button", { name: `Reset ${name.toLowerCase()}`, exact: true });
const saveButton = panel => panel.getByRole("button", { name: "Save changes", exact: true });
const resetButton = panel => panel.getByRole("button", { name: "Reset", exact: true });
async function apply(input, value) { await input.fill(String(value)); await input.press("Enter"); }
async function choose(page, panel, name, option) {
  await panel.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option }).first().click();
}
const cardShadow = page => style(page, '[data-testid="elevation-card"] .uxms-card', "boxShadow");

try {
  for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: scheme });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const shot = name => shots ? page.screenshot({ path: `${shots}/${name}-${scheme}.png` }) : undefined;

    // 1. Elevation: collapsed rows show a live chip and a compact summary; no "inherit" or design-value text.
    let panel = await openStory(page, STORIES.elevation, { reload: true });
    await frame(page).getByTestId("elevation-card").waitFor({ timeout: 90000 });
    for (const heading of ["Preview", "Shadow steps", "Surface elevation"]) await panel.getByRole("heading", { name: heading, exact: true }).waitFor();
    for (const step of ["Low", "Medium", "High"]) {
      const summary = row(panel, step);
      await summary.waitFor();
      assert.equal(await summary.getAttribute("aria-expanded"), "false");
      assert.equal(await summary.locator(".designer-shadow-chip").count(), 1, `${step} shows a shadow chip`);
      assert.match(await summary.innerText(), /^-?\d+ -?\d+ \d+ · \d+%/, `${step} summary reads x y blur · alpha`);
    }
    assert.doesNotMatch(await panel.innerText(), /\binherit\b|design value|Default ·/i);
    const surface = panel.getByRole("combobox", { name: "Surface elevation", exact: true });
    const current = (await surface.innerText()).trim();
    assert.match(current, /^(Low|Medium|High|Flat|Accent glow)$/, "The slot shows the real design choice");
    assert.equal(await surface.locator(".designer-shadow-chip").count(), 1, "The slot trigger shows a shadow chip");
    await noOverflow(page, panel, `${scheme} elevation`);
    await axeScan(page, `${scheme} Elevation panel`);
    await shot("elevation");
    const step = current === "Medium" ? "Medium" : "Low";
    const before = await cardShadow(page);
    assert.notEqual(before, "none");

    // 2. Edit the step the Card uses: Y, blur, color opacity and an added layer reach the Card; Card Playground follows.
    await row(panel, `${step}`).click();
    const editor = panel.getByRole("group", { name: `${step} editor` });
    await editor.waitFor();
    assert.equal(await row(panel, `${step}`).getAttribute("aria-expanded"), "true");
    await shot("elevation-expanded");
    await apply(spin(editor, `${step} layer 1 Y`), 23);
    await settled(() => cardShadow(page), /23px/, `${scheme}: shadow y reaches the Elevation Card`);
    await apply(spin(editor, `${step} layer 1 Blur`), 41);
    await settled(() => cardShadow(page), /41px/, `${scheme}: shadow blur reaches the Elevation Card`);
    await apply(spin(editor, `${step} layer 1 opacity`), 50);
    await settled(() => cardShadow(page), /0\.5\)|\/ 0\.5/, `${scheme}: shadow opacity reaches the Elevation Card`);
    await resetField(panel, `${step}`).waitFor();
    assert.match(await row(panel, `${step}`).innerText(), /0 23 41 · 50%/);
    const layerCount = async () => ((await cardShadow(page)).match(/rgba?\(/g) ?? []).length;
    const layers0 = await layerCount();
    await editor.getByRole("button", { name: /^Add layer/ }).click();
    await settled(async () => String(await layerCount()), String(layers0 + 1), `${scheme}: a new layer reaches the Card`);
    if (layers0 + 1 === 3) assert.equal(await editor.getByRole("button", { name: /^Add layer/ }).isDisabled(), true, "At most three layers");
    for (let n = layers0 + 1; n > 1; n--) await editor.getByRole("button", { name: new RegExp(`^Remove .* layer ${n}$`) }).click();
    await settled(async () => String(await layerCount()), "1", `${scheme}: removed layers leave the Card`);
    assert.equal(await editor.getByRole("button", { name: /^Remove .* layer 1$/ }).isDisabled(), true, "The last layer cannot be removed");

    // Out-of-range blur is rejected beside the field and the typed draft stays.
    const blur = spin(editor, `${step} layer 1 Blur`);
    await apply(blur, 500);
    const alert = panel.getByRole("alert").filter({ hasText: /blur.*outside 0–128px/ });
    await alert.waitFor();
    assert.equal(await blur.getAttribute("aria-invalid"), "true");
    assert.ok((await blur.getAttribute("aria-describedby")).split(" ").includes(await alert.getAttribute("id")), "The error is associated with the field");
    assert.equal(await blur.inputValue(), "500", "The typed draft stays");
    await settled(() => cardShadow(page), /41px/, `${scheme}: a rejected blur is not applied`);
    await apply(blur, 41);
    await alert.waitFor({ state: "detached" });
    await axeScan(page, `${scheme} Elevation panel with the editor open`);
    await noOverflow(page, panel, `${scheme} elevation editor`);

    // Keyboard: Escape closes the editor and restores focus to the row.
    await spin(editor, `${step} layer 1 Y`).focus();
    await page.keyboard.press("Escape");
    await editor.waitFor({ state: "detached" });
    assert.equal(await row(panel, `${step}`).evaluate(el => el === document.activeElement), true, "Focus returns to the row");
    await page.keyboard.press("Enter");
    await editor.waitFor();
    await page.keyboard.press("Enter");
    await editor.waitFor({ state: "detached" });
    await row(panel, `${step}`).click();

    // The Card Playground follows the same shadow.
    const playground = await openStory(page, STORIES.card);
    await settled(() => style(page, ".uxms-card", "boxShadow"), /23px/, `${scheme}: Card Playground follows the shadow step`);
    await playground.getByRole("button", { name: "Save changes", exact: true }).waitFor();

    // 3. Surface elevation: the Card follows the chosen step.
    panel = await openStory(page, STORIES.elevation);
    await choose(page, panel, "Surface elevation", /^High/);
    const highGrid = () => style(page, '.elevation-grid li[data-token="shadow.high"]', "boxShadow");
    await settled(async () => (await cardShadow(page)) === (await highGrid()), true, `${scheme}: Surface elevation moves the Card to shadow.high`);
    await resetField(panel, "Surface elevation").waitFor();
    await shot("elevation-edited");
    await resetField(panel, "Surface elevation").click();
    await settled(async () => (await panel.getByRole("combobox", { name: "Surface elevation", exact: true }).innerText()).trim(), current, `${scheme}: slot reset shows the real design choice`);

    // 4. Save -> reload persists; Reset reverts to the saved values; inline reset removes the override.
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.elevation, { reload: true });
    await frame(page).getByTestId("elevation-card").waitFor({ timeout: 90000 });
    await settled(() => cardShadow(page), /23px/, `${scheme}: the saved shadow survives a reload`);
    await row(panel, `${step}`).click();
    await apply(spin(panel, `${step} layer 1 Y`), 5);
    await settled(() => cardShadow(page), /5px/, `${scheme}: second edit applies`);
    await resetButton(panel).click();
    await settled(() => cardShadow(page), /23px/, `${scheme}: panel Reset restores the saved shadow`);
    await resetField(panel, `${step}`).click();
    await settled(() => cardShadow(page), before, `${scheme}: inline reset restores the design shadow`);
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });

    // 5. Motion: durations and easing edit the demo; out-of-range curves are rejected; reduced motion is static.
    panel = await openStory(page, STORIES.motion);
    await frame(page).getByTestId("motion-demo").waitFor({ timeout: 90000 });
    for (const heading of ["Preview", "Durations", "Easing", "Motion"]) await panel.getByRole("heading", { name: heading, exact: true }).waitFor();
    assert.equal(await row(panel, "Standard").locator(".designer-curve").count(), 1, "Easing rows show a curve glyph");
    assert.doesNotMatch(await panel.innerText(), /\binherit\b|design value|Default ·/i);
    await noOverflow(page, panel, `${scheme} motion`);
    await axeScan(page, `${scheme} Motion panel`);
    await shot("motion");
    const dot = property => style(page, '[data-testid="motion-demo-dot"]', property);
    const slow = Number(await spin(panel, "Slow").inputValue());
    await apply(spin(panel, "Base"), slow - 10);
    await settled(() => dot("transitionDuration"), `${(slow - 10) / 1000}s`, `${scheme}: duration.base reaches the demo`);
    await resetField(panel, "Base").waitFor();
    await apply(spin(panel, "Base"), 5000);
    await panel.getByRole("alert").filter({ hasText: /Duration Base|outside/i }).first().waitFor();
    await settled(() => dot("transitionDuration"), `${(slow - 10) / 1000}s`, `${scheme}: a rejected duration is not applied`);
    await resetField(panel, "Base").click();
    await choose(page, panel, "Easing", /^Standard\b/);
    await row(panel, "Standard").click();
    const easing = panel.getByRole("group", { name: "Standard editor" });
    await easing.waitFor();
    assert.equal(await easing.locator("svg.designer-curve-large").count(), 1, "The expanded editor previews the curve");
    await shot("motion-expanded");
    await apply(spin(easing, "Standard x1"), 0.5);
    await settled(() => dot("transitionTimingFunction"), /^cubic-bezier\(0\.5,/, `${scheme}: easing x1 reaches the demo`);
    const x1 = spin(easing, "Standard x1");
    await apply(x1, 1.5);
    const bad = panel.getByRole("alert").filter({ hasText: /x values must be within 0–1/ });
    await bad.waitFor();
    assert.equal(await x1.getAttribute("aria-invalid"), "true");
    assert.ok((await x1.getAttribute("aria-describedby")).split(" ").includes(await bad.getAttribute("id")));
    assert.equal(await x1.inputValue(), "1.5");
    await settled(() => dot("transitionTimingFunction"), /^cubic-bezier\(0\.5,/, `${scheme}: an out-of-bounds curve is not applied`);
    await apply(spin(easing, "Standard y1"), 1.5);
    await settled(() => dot("transitionTimingFunction"), /^cubic-bezier\(0\.5, 1\.5,/, `${scheme}: y overshoot within -1..2 applies`);
    await axeScan(page, `${scheme} Motion panel with the editor open`);
    await noOverflow(page, panel, `${scheme} motion editor`);
    await apply(spin(panel, "Slide distance"), 2);
    await settled(() => style(page, '[data-testid="motion-demo-slide"]', "transform"), /matrix|none/, `${scheme}: slide distance accepted`);
    await frame(page).getByRole("button", { name: "Replay" }).click();
    await settled(() => frame(page).getByTestId("motion-demo").getAttribute("data-phase"), "end", `${scheme}: Replay finishes at the end state`);

    // Save, reload, Reset and clear for the motion edits.
    assert.equal(await saveButton(panel).count() > 0, true, "Unsaved motion edits show the save bar");
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.motion, { reload: true });
    await frame(page).getByTestId("motion-demo").waitFor({ timeout: 90000 });
    await settled(() => spin(panel, "Slide distance").inputValue(), "2", `${scheme}: saved slide distance restored`);
    await row(panel, "Standard").click();
    await settled(() => spin(panel, "Standard x1").inputValue(), "0.5", `${scheme}: saved easing restored`);
    await resetField(panel, "Standard").click();
    await resetField(panel, "Slide distance").click();
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });

    // 6. Polish: category icons on the new foundation categories and readable layer names.
    panel = await openStory(page, STORIES.spacing);
    for (const heading of ["Spacing scale", "Control sizes", "Icon sizes"]) {
      const svg = panel.getByRole("heading", { name: heading, exact: true }).locator("svg");
      assert.equal(await svg.count(), 1, `${heading} has an icon`);
    }
    const iconMarkup = async heading => panel.getByRole("heading", { name: heading, exact: true }).locator("svg").innerHTML();
    assert.equal(await iconMarkup("Spacing scale"), await iconMarkup("Control sizes"), "Spacing categories share the ruler icon");
    await shot("spacing");
    panel = await openStory(page, STORIES.layers);
    await frame(page).locator(".foundation-layer-preview").waitFor({ timeout: 90000 });
    const covered = await frame(page).locator(".foundation-layer-preview__item").evaluateAll(items => items.map(item => {
      const text = item.getBoundingClientRect();
      const probe = document.elementFromPoint(text.left + 14, text.top + 8);
      return { name: item.textContent, visible: probe === item };
    }));
    assert.deepEqual(covered.filter(item => !item.visible), [], "Every layer name is readable (not covered by the next layer)");
    await shot("layers");

    // Reduced motion (toolbar): the demo shows the static end state and says motion is off.
    panel = await openStory(page, STORIES.motion, { reload: true, globals: "&globals=uxmsMotion:reduce" });
    await frame(page).getByTestId("motion-demo").waitFor({ timeout: 90000 });
    assert.equal(await frame(page).getByTestId("motion-demo").getAttribute("data-reduced"), "true");
    assert.match(await frame(page).getByTestId("motion-demo-status").innerText(), /Reduced motion is on/);
    assert.equal(await style(page, '[data-testid="motion-demo-dot"]', "transitionDuration"), "0s");
    assert.equal(await style(page, '[data-testid="motion-demo-slide"]', "opacity"), "1");
    await frame(page).getByRole("button", { name: "Replay" }).click();
    assert.equal(await frame(page).getByTestId("motion-demo").getAttribute("data-phase"), "end", "Replay stays static");

    assert.deepEqual(pageErrors, []);
    await page.close();
  }
  console.log("PASS Foundation editors (light, dark): shadow layers, Surface elevation, durations, easing and slide distance are live in the Elevation Card, Card Playground and Motion demo; invalid values are rejected beside the field; reduced motion is static; keyboard open/close restores focus; save -> reload, Reset and inline reset work; layer names readable; category icons; no overflow; axe-clean panels.");
} finally {
  await browser.close();
}
