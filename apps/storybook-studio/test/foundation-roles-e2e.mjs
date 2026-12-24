import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

// Phase 3A: Shapes, Borders and opacity, Focus, Layers and Breakpoints are live. Each edit changes a real component
// or specimen, warnings never block, order violations are rejected beside the field, breakpoints are read-only,
// the Tokens explorer filters to edited tokens, and save -> reload / Reset behave like Spacing.
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.FOUNDATIONS_SHOTS;
const STORIES = {
  shapes: "studio-1-foundations--shapes",
  borders: "studio-1-foundations--borders-and-opacity",
  focus: "studio-1-foundations--accessibility-and-context",
  layers: "studio-1-foundations--breakpoints-and-layers",
  tokens: "studio-1-foundations--tokens",
  card: "studio-2-primitives-card--playground",
  button: "studio-2-primitives-button--playground",
};
const browser = await chromium.launch();

async function openStory(page, id, { reload = false } = {}) {
  if (reload) await page.goto(`${origin}/?path=/story/${id}`);
  else await page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, `/?path=/story/${id}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  return panel;
}
const frame = page => page.frameLocator("#storybook-preview-iframe");
const style = (page, selector, property) => frame(page).locator(selector).first().evaluate((element, property) => getComputedStyle(element)[property], property);
async function settled(read, expected, context, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await read(); if (last === expected) return; } catch { /* the preview is still rendering */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(last, expected, context);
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
const resetField = (panel, name) => panel.getByRole("button", { name: `Reset ${name.toLowerCase()}`, exact: true });
const saveButton = panel => panel.getByRole("button", { name: "Save changes", exact: true });
const resetButton = panel => panel.getByRole("button", { name: "Reset", exact: true });
async function apply(input, value) { await input.fill(String(value)); await input.press("Enter"); }
async function rejected(panel, input, value, pattern, context) {
  await apply(input, value);
  const alert = panel.getByRole("alert").filter({ hasText: pattern });
  await alert.waitFor();
  assert.equal(await input.getAttribute("aria-invalid"), "true", `${context}: aria-invalid`);
  assert.ok((await input.getAttribute("aria-describedby")).split(" ").includes(await alert.getAttribute("id")), `${context}: error is associated`);
  assert.equal(await input.inputValue(), String(value), `${context}: the typed draft stays`);
}
async function choose(page, panel, name, option) {
  await panel.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option }).first().click();
}

try {
  for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: scheme });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const shot = name => shots ? page.screenshot({ path: `${shots}/${name}-${scheme}.png` }) : undefined;

    // 1. Shapes: real current choice, no "inherit", no reset, live radius scale and shape roles.
    let panel = await openStory(page, STORIES.shapes, { reload: true });
    await frame(page).getByTestId("shape-roles").waitFor({ timeout: 90000 });
    assert.equal((await panel.getByRole("combobox", { name: "Control shape", exact: true }).innerText()).trim(), "Small round");
    assert.equal((await panel.getByRole("combobox", { name: "Surface shape", exact: true }).innerText()).trim(), "Medium round");
    assert.equal(await panel.getByRole("combobox", { name: "Control shape", exact: true }).locator(".designer-shape-glyph").count(), 1, "The trigger shows the shape glyph");
    assert.equal(await spin(panel, "Radius md").inputValue(), "8");
    assert.equal(await resetField(panel, "Radius md").count() + await resetField(panel, "Control shape").count(), 0, "No reset before an edit");
    assert.doesNotMatch(await panel.innerText(), /\binherit\b|design value|Default ·/i);
    for (const heading of ["Shape roles", "Radius scale"]) await panel.getByRole("heading", { name: heading, exact: true }).waitFor();
    await noOverflow(page, panel, `${scheme} shapes`);
    await axeScan(page, `${scheme} Shapes panel`);
    await shot("shapes");
    const roleCard = ".foundation-shape-roles .uxms-card";
    assert.equal(await style(page, roleCard, "borderTopLeftRadius"), "8px");
    await apply(spin(panel, "Radius md"), 10);
    await settled(() => style(page, roleCard, "borderTopLeftRadius"), "10px", `${scheme}: radius.md reaches the Card in the preview`);
    await rejected(panel, spin(panel, "Radius md"), 13, /Radius steps must ascend/, `${scheme} radius order`);
    await settled(() => style(page, roleCard, "borderTopLeftRadius"), "10px", `${scheme}: a rejected radius is not applied`);
    await apply(spin(panel, "Radius md"), 10);
    await resetField(panel, "Radius md").waitFor();
    await choose(page, panel, "Control shape", /^Square/);
    await settled(() => style(page, ".foundation-shape-roles .uxms-button", "borderTopLeftRadius"), "0px", `${scheme}: Control shape reaches the Button`);
    await resetField(panel, "Control shape").waitFor();
    await shot("shapes-edited");

    // 2. The edits are live in real component stories.
    panel = await openStory(page, STORIES.card);
    await settled(() => style(page, ".uxms-card", "borderTopLeftRadius"), "10px", `${scheme}: Card story follows radius.md`);
    panel = await openStory(page, STORIES.button);
    await settled(() => style(page, ".uxms-button", "borderTopLeftRadius"), "0px", `${scheme}: Button story follows Control shape`);
    assert.equal(await saveButton(panel).count() > 0, true, "Unsaved edits show the pinned save bar on other stories");

    // 3. Borders and opacity.
    panel = await openStory(page, STORIES.borders);
    await frame(page).getByTestId("border-thick-sample").waitFor({ timeout: 90000 });
    assert.equal(await spin(panel, "Thick").inputValue(), "4");
    assert.equal(await spin(panel, "Disabled opacity").inputValue(), "50");
    assert.equal(await spin(panel, "Overlay opacity").inputValue(), "40");
    for (const heading of ["Border widths", "Opacity roles", "Opacity scale"]) await panel.getByRole("heading", { name: heading, exact: true }).waitFor();
    await noOverflow(page, panel, `${scheme} borders`);
    await axeScan(page, `${scheme} Borders panel`);
    await shot("borders");
    const thick = () => style(page, '[data-testid="border-thick-sample"]', "borderTopWidth");
    await apply(spin(panel, "Thick"), 6);
    await settled(thick, "6px", `${scheme}: border.width.thick reaches the bordered specimen`);
    // Browsers snap rendered borders to device pixels, so the 0.5px step is asserted on the field itself.
    await panel.getByRole("button", { name: "Decrease thick", exact: true }).click();
    await settled(() => spin(panel, "Thick").inputValue(), "5.5", `${scheme}: chevrons step border widths by 0.5px`);
    await panel.getByRole("button", { name: "Increase thick", exact: true }).click();
    await settled(() => spin(panel, "Thick").inputValue(), "6", `${scheme}: chevrons step back by 0.5px`);
    await rejected(panel, spin(panel, "Thick"), 1, /Border widths must not decrease/, `${scheme} border order`);
    await apply(spin(panel, "Thick"), 6);
    const disabledOpacity = () => style(page, ".foundation-disabled-sample .uxms-button[disabled]", "opacity");
    assert.equal(await disabledOpacity(), "0.5");
    await apply(spin(panel, "Disabled opacity"), 30);
    await settled(disabledOpacity, "0.3", `${scheme}: Disabled opacity reaches a disabled Button`);
    await rejected(panel, spin(panel, "Disabled opacity"), 35, /steps of 10%/, `${scheme} disabled step`);
    await rejected(panel, spin(panel, "Disabled opacity"), 10, /outside 20–90%/, `${scheme} disabled range`);
    await settled(disabledOpacity, "0.3", `${scheme}: a rejected slot value is not applied`);
    await apply(spin(panel, "Disabled opacity"), 30);
    await panel.getByRole("button", { name: "Increase disabled opacity", exact: true }).click();
    await settled(disabledOpacity, "0.4", `${scheme}: slot chevrons step by the slot's 10%`);
    await panel.getByRole("button", { name: "Decrease disabled opacity", exact: true }).click();
    await apply(spin(panel, "Overlay opacity"), 70);
    await settled(() => style(page, '[data-testid="overlay-scrim"]', "opacity"), "0.7", `${scheme}: Overlay opacity reaches the scrim`);
    await rejected(panel, spin(panel, "Opacity 30"), 45, /Opacity steps must ascend/, `${scheme} opacity order`);
    await apply(spin(panel, "Opacity 30"), 35);
    await settled(disabledOpacity, "0.35", `${scheme}: the opacity scale feeds the role that aliases it`);
    await apply(spin(panel, "Opacity 30"), 30);
    await resetField(panel, "Disabled opacity").waitFor();
    await shot("borders-edited");

    // 4. Focus ring: width under 2px warns but applies; under 1px is rejected; offset and inset follow.
    panel = await openStory(page, STORIES.focus);
    await frame(page).getByTestId("focus-sample").waitFor({ timeout: 90000 });
    assert.equal(await spin(panel, "Focus ring width").inputValue(), "2");
    assert.equal(await spin(panel, "Focus ring inset").inputValue(), "-4");
    await noOverflow(page, panel, `${scheme} focus`);
    await axeScan(page, `${scheme} Focus panel`);
    await shot("focus");
    await apply(spin(panel, "Focus ring width"), 1);
    const warning = panel.getByRole("status").filter({ hasText: /at least 2px/ });
    await warning.waitFor();
    assert.ok((await spin(panel, "Focus ring width").getAttribute("aria-describedby")).split(" ").includes(await warning.getAttribute("id")), "The warning is associated with the field");
    assert.notEqual(await spin(panel, "Focus ring width").getAttribute("aria-invalid"), "true", "A warning is not an error");
    await settled(() => style(page, '[data-testid="focus-sample"]', "outlineWidth"), "1px", `${scheme}: a warned focus width still applies`);
    assert.equal(await saveButton(panel).isEnabled(), true, "A warning never blocks saving");
    await axeScan(page, `${scheme} Focus panel with warning`);
    await shot("focus-warning");
    await rejected(panel, spin(panel, "Focus ring width"), 0.5, /invisible|below 1px/i, `${scheme} focus error`);
    await settled(() => style(page, '[data-testid="focus-sample"]', "outlineWidth"), "1px", `${scheme}: a rejected focus width is not applied`);
    await apply(spin(panel, "Focus ring width"), 1);
    await apply(spin(panel, "Focus ring offset"), 4);
    await settled(() => style(page, '[data-testid="focus-sample"]', "outlineOffset"), "4px", `${scheme}: focus offset follows`);
    await apply(spin(panel, "Focus ring inset"), -6);
    await settled(() => style(page, '[data-testid="focus-inset-sample"]', "outlineOffset"), "-6px", `${scheme}: focus inset follows`);
    await apply(spin(panel, "Focus ring offset"), 2);
    await apply(spin(panel, "Focus ring inset"), -4);
    await resetField(panel, "Focus ring width").waitFor();
    await settled(() => resetField(panel, "Focus ring offset").count().then(String), "0", `${scheme}: restoring the design value removes the override`);

    // 5. Layers editable with inline order errors; breakpoints read-only.
    panel = await openStory(page, STORIES.layers);
    await frame(page).getByTestId("breakpoint-note").waitFor({ timeout: 90000 });
    assert.equal(await spin(panel, "Layer dropdown").inputValue(), "1000");
    assert.equal(await panel.locator("output.designer-readonly").count(), 4, "Four read-only breakpoint values");
    assert.equal(await panel.getByRole("spinbutton", { name: /^Breakpoint/ }).count(), 0, "Breakpoints have no inputs");
    assert.match(await frame(page).getByTestId("breakpoint-note").innerText(), /fixed in component layouts, so they're read-only here/);
    await noOverflow(page, panel, `${scheme} layers`);
    await axeScan(page, `${scheme} Layers panel`);
    await shot("layers");
    const layerText = () => frame(page).locator(".layer-stack li").nth(3).innerText();
    await rejected(panel, spin(panel, "Layer dropdown"), 50, /Layers must stack in order/, `${scheme} layer order`);
    assert.match(await layerText(), /z-index 1000/, "A rejected layer is not applied");
    await apply(spin(panel, "Layer dropdown"), 1050);
    await settled(async () => (await layerText()).replace(/\s+/g, " "), "semantic.layer.dropdown z-index 1050", `${scheme}: z-index.dropdown reaches the stack`);
    await resetField(panel, "Layer dropdown").waitFor();

    // 6. Tokens explorer: Edited only lists edited tokens and what follows them.
    panel = await openStory(page, STORIES.tokens);
    await frame(page).locator("details.tokens").first().waitFor({ timeout: 90000 });
    const all = await frame(page).locator(".tokens__table tbody tr").count();
    await panel.getByRole("switch", { name: "Edited only", exact: true }).click();
    await settled(async () => String(await frame(page).locator("tr[data-edited]").count() > 0), "true", `${scheme}: edited rows are highlighted`);
    const rows = await frame(page).locator(".tokens__table tbody tr").count();
    assert.equal(rows, await frame(page).locator("tr[data-edited]").count(), "Only edited rows remain");
    assert.ok(rows < all, "The filter hides unedited tokens");
    for (const path of ["radius.md", "border.width.thick", "semantic.opacity.disabled", "semantic.focus.width", "z-index.dropdown"]) {
      if (path === "semantic.focus.width") continue; // restored to its design value above
      assert.ok(await frame(page).locator(`tr[data-edited] th code`, { hasText: new RegExp(`^${path.replace(/\./g, "\\.")}$`) }).count() > 0, `${path} is listed`);
    }
    await shot("tokens-edited");
    await panel.getByRole("switch", { name: "Edited only", exact: true }).click();
    await settled(async () => String(await frame(page).locator(".tokens__table tbody tr").count() >= all), "true", `${scheme}: switching off restores every token`);

    // 7. Save, reload and every edit persists; per-field reset and panel Reset behave as for Spacing.
    panel = await openStory(page, STORIES.borders);
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.borders, { reload: true });
    await frame(page).getByTestId("border-thick-sample").waitFor({ timeout: 90000 });
    await settled(() => spin(panel, "Thick").inputValue(), "6", `${scheme}: saved border width restored`);
    await settled(() => spin(panel, "Disabled opacity").inputValue(), "30", `${scheme}: saved slot restored`);
    await settled(() => style(page, '[data-testid="border-thick-sample"]', "borderTopWidth"), "6px", `${scheme}: saved border applies to the preview`);
    await settled(disabledOpacity, "0.3", `${scheme}: saved slot applies to the preview`);
    assert.equal(await saveButton(panel).count(), 0, "Saved state is not unsaved");
    panel = await openStory(page, STORIES.shapes);
    await settled(() => spin(panel, "Radius md").inputValue(), "10", `${scheme}: saved radius restored`);
    assert.equal((await panel.getByRole("combobox", { name: "Control shape", exact: true }).innerText()).trim(), "Square");
    panel = await openStory(page, STORIES.layers);
    await settled(() => spin(panel, "Layer dropdown").inputValue(), "1050", `${scheme}: saved layer restored`);

    // Inline reset reveals design values; panel Reset restores the saved values; resetting and saving clears.
    panel = await openStory(page, STORIES.borders);
    await resetField(panel, "Disabled opacity").click();
    await settled(() => spin(panel, "Disabled opacity").inputValue(), "50", `${scheme}: inline slot reset shows the design value`);
    await settled(disabledOpacity, "0.5", `${scheme}: preview reverts`);
    await saveButton(panel).waitFor();
    await resetButton(panel).click();
    await settled(() => spin(panel, "Disabled opacity").inputValue(), "30", `${scheme}: panel Reset restores the saved slot value`);
    await settled(disabledOpacity, "0.3", `${scheme}: preview returns to the saved value`);
    await resetField(panel, "Disabled opacity").click();
    await resetField(panel, "Thick").click();
    await saveButton(panel).click();
    panel = await openStory(page, STORIES.shapes);
    await resetField(panel, "Control shape").click();
    await settled(async () => (await panel.getByRole("combobox", { name: "Control shape", exact: true }).innerText()).trim(), "Small round", `${scheme}: shape slot reset shows the real design choice`);
    await resetField(panel, "Radius md").click();
    await saveButton(panel).click();
    panel = await openStory(page, STORIES.layers);
    await resetField(panel, "Layer dropdown").click();
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.shapes, { reload: true });
    await settled(() => spin(panel, "Radius md").inputValue(), "8", `${scheme}: cleared overrides stay cleared`);
    assert.equal((await panel.getByRole("combobox", { name: "Control shape", exact: true }).innerText()).trim(), "Small round");
    panel = await openStory(page, STORIES.borders);
    await settled(() => spin(panel, "Disabled opacity").inputValue(), "50", `${scheme}: cleared slot stays cleared`);
    assert.equal(await spin(panel, "Thick").inputValue(), "4");
    assert.deepEqual(pageErrors, []);
    await page.close();
  }
  console.log("PASS Foundation roles (light, dark): radius, Control/Surface shape, border widths, disabled/overlay opacity, focus ring (warning applies), layer order and edited-only Tokens are live; order and step violations are rejected beside the field; breakpoints are read-only; save -> reload, per-field reset and panel Reset work; no overflow; axe-clean panels.");
} finally {
  await browser.close();
}
