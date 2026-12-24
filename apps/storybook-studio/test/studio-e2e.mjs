// End-to-end check of the UX/UI Master Studio vertical slice against the *built* Storybook
// (apps/storybook-studio/storybook-static). Build first with `npm run studio:build`; this script
// never rebuilds, so artifacts stay stable while the browser is using them.
import assert from "node:assert/strict";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const OUT = ".artifacts/studio";
const ROOT = resolve("apps/storybook-studio/storybook-static");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
// STUDIO_URL tests a running server (e.g. `npm run studio`). Otherwise the static build is served
// through request interception, which needs no listening socket.
const server = { origin: (process.env.STUDIO_URL ?? "http://studio.test").replace(/\/$/, "") };
const browser = await chromium.launch();
const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
// 1600px: the manager sidebar and addon panel leave a ~900px preview, so the md (768px) breakpoint is active.
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, reducedMotion: "reduce" });
if (!process.env.STUDIO_URL) {
  await context.route(`${server.origin}/**`, async (route) => {
    let file = resolve(ROOT, `.${decodeURIComponent(new URL(route.request().url()).pathname)}`);
    if (file !== ROOT && !file.startsWith(ROOT + sep)) return route.fulfill({ status: 403 });
    try {
      if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
      await route.fulfill({ status: 200, body: await readFile(file), contentType: TYPES[extname(file)] ?? "application/octet-stream" });
    } catch {
      await route.fulfill({ status: 404, body: "Not found" });
    }
  });
}
// Exercise every module: the panel opens in Designer/Basic mode by default.
await context.addInitScript(() => { localStorage.setItem("uxms.studio.role", "admin"); localStorage.setItem("uxms.studio.level", "advanced"); });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const step = (name) => {
  results.push(name);
  console.log("✓", name);
};

const frame = () => page.frameLocator("#storybook-preview-iframe");
const nativeFrame = () => frame().frameLocator("system-showcase iframe");
const nativeDocumentFrame = () => page.frames().find((candidate) => new URL(candidate.url()).pathname.endsWith("/native-preview.html"));
const storyUrl = (id, globals = "", args = "", iframe = false) => {
  const query = new URLSearchParams(iframe ? { id, viewMode: "story" } : { path: `/story/${id}` });
  if (globals) query.set("globals", globals);
  if (args) query.set("args", args);
  return `${server.origin}/${iframe ? "iframe.html" : ""}?${query}`;
};
async function open(id, globals = "", args = "") {
  await page.goto(storyUrl(id, globals, args));
  await frame().locator(".uxms-root").first().waitFor({ timeout: 30000 });
}
async function openNative(id, globals = "", args = "") {
  await page.goto(storyUrl(id, globals, args));
  await frame().locator("system-showcase").waitFor({ timeout: 30000 });
  await nativeFrame().locator("#preview[data-sequence]").waitFor({ timeout: 30000 });
}
const inspector = () => page.getByTestId("designer-controls");
const propertyField = (label) => inspector().locator(".designer-field").filter({
  has: page.locator(".designer-label").filter({ hasText: new RegExp(`^${label}$`, "i") }),
});
/** Short choices are radios; long searchable choices use indexed select values, not token ids. */
async function choose(root, label, option) {
  const group = root.getByRole("radiogroup", { name: label, exact: true });
  if (await group.count()) {
    const radio = group.getByRole("radio", { name: option, exact: typeof option === "string" });
    // Controlled by Storybook globals/args: the checked state lands a moment after the click.
    await radio.click();
    await page.waitForFunction((element) => element.checked, await radio.elementHandle());
    return;
  }
  if (root !== page) {
    // Controls: booleans are switches; searchable/long choices are floating dropdowns (combobox trigger + options).
    const toggle = root.getByRole("switch", { name: label, exact: true });
    if (await toggle.count()) {
      const wanted = option === "On" || option === true;
      if ((await toggle.getAttribute("aria-checked")) !== String(wanted)) await toggle.click();
      await page.waitForFunction(([element, state]) => element.getAttribute("aria-checked") === state, [await toggle.elementHandle(), String(wanted)]);
      return;
    }
    const trigger = root.getByRole("combobox", { name: label, exact: true });
    if (await trigger.count()) {
      await trigger.click();
      await page.getByRole("option", { name: option }).first().click();
      return;
    }
  }
  const select = root === page ? page.getByLabel(label, { exact: true }) : propertyField(label).locator("select");
  const options = await select.locator("option").evaluateAll((nodes) => nodes.map((node) => ({ label: node.textContent, value: node.value })));
  const match = options.find((item) => typeof option === "string" ? item.label === option : option.test(item.label ?? ""));
  assert.ok(match, `${label} must expose ${option}`);
  await select.selectOption(match.value);
}
const chooseProperty = (label, option) => choose(inspector(), label, option);
async function assertChoice(label, option) {
  const group = page.getByRole("radiogroup", { name: label, exact: true });
  if (await group.count()) assert.equal(await group.getByRole("radio", { name: option }).isChecked(), true);
  else assert.match(await page.getByLabel(label, { exact: true }).locator("option:checked").textContent(), option);
}
/** Computed styles of the three slice components. */
async function sliceStyles() {
  const f = frame();
  const read = (sel, fn) => f.locator(sel).first().evaluate(fn);
  return {
    buttonBg: await read('[data-testid="slice-button"]', (el) => getComputedStyle(el).backgroundColor),
    buttonRadius: await read('[data-testid="slice-button"]', (el) => getComputedStyle(el).borderTopLeftRadius),
    inputRadius: await read(".uxms-input__control", (el) => getComputedStyle(el).borderTopLeftRadius),
    inputBorder: await read(".uxms-input__control", (el) => getComputedStyle(el).borderTopColor),
    cardBg: await read('[data-testid="slice-card"]', (el) => getComputedStyle(el).backgroundColor),
    cardRadius: await read('[data-testid="slice-card"]', (el) => getComputedStyle(el).borderTopLeftRadius),
    overlayOpacity: await read(".uxms-card__media > .uxms-media__overlay", (el) => getComputedStyle(el).opacity),
    canvasBg: await read(".uxms-canvas", (el) => getComputedStyle(el).backgroundColor),
  };
}
const STEP_OF = { token: "brand", color: "brand", typography: "brand", shape: "brand", surface: "brand", icon: "brand", motion: "brand", theme: "brand", component: "components", recipe: "components", interaction: "components", layout: "components", responsive: "components", accessibility: "check", qa: "check", release: "release" };
async function openModule(id) {
  await page.locator(`nav[aria-label="Studio modules"] button[data-step="${STEP_OF[id]}"]`).click();
  await page.locator(`nav[aria-label="Studio modules"] button[data-module="${id}"]`).click();
  await page.locator(`nav[aria-label="Studio modules"] button[data-module="${id}"][aria-current="true"]`).waitFor();
}
/** Selects a manager panel: its tab when visible, otherwise through the "Addons" overflow menu (Storybook decides by width). */
async function selectPanel(name) {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.count() && await tab.first().isVisible()) { await tab.first().click(); return; }
  // The overflow menu re-renders while Storybook finishes loading, which can detach the row mid-click: retry.
  // Rows are scoped by id: the sidebar also has a "Studio" collapse button.
  const row = page.locator('button[id^="list-item-"]').filter({ hasText: new RegExp(`^${name}$`) }).first();
  for (let attempt = 0; ; attempt++) {
    try {
      if (!(await row.isVisible())) await page.getByRole("tab", { name: "Addons", exact: true }).click();
      await row.click({ timeout: 3000 });
      return;
    } catch (error) {
      if (attempt >= 5) throw error;
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }
  }
}
async function openStudioPanel() {
  await selectPanel("Studio");
  // The panel remembers the last module per session; global token slots live in Token Studio.
  await openModule("token");
  await page.getByRole("radiogroup", { name: "Accent palette", exact: true }).waitFor();
}
/** The Studio Responsive module chooses its breakpoint with a segmented radiogroup ("md · 768px+"). */
async function selectBreakpoint(id) {
  const radio = page.getByRole("radiogroup", { name: "Breakpoint", exact: true }).getByRole("radio", { name: new RegExp(`^${id}\\b`) });
  await radio.click();
  await page.waitForFunction((element) => element.checked, await radio.elementHandle());
}
const saveState = () => page.getByTestId("uxms-save-state").textContent();

try {
  await mkdir(OUT, { recursive: true });

  // 1. Vertical slice renders; no nested controller in the canvas.
  await open("studio-overview--vertical-slice");
  assert.equal(await frame().locator(".uxms-canvas select, .uxms-canvas [type=range], .uxms-canvas nav, .uxms-canvas aside").count(), 0, "canvas must not contain a second controller");
  const corporate = await sliceStyles();
  step("Card, Button and Input render in the canvas without a nested control UI");

  // 2. Global theme switch through the toolbar updates all three components.
  await page.getByTestId("uxms-preview-as").click();
  // The radio is controlled by Storybook globals and updates a moment after the click, so click and wait.
  await page.getByRole("radiogroup", { name: "Theme", exact: true }).getByRole("radio", { name: "Luxury", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector('[data-uxms-theme="luxury"]'));
  const luxury = await sliceStyles();
  assert.notEqual(luxury.buttonBg, corporate.buttonBg, "button colour follows theme");
  assert.notEqual(luxury.cardRadius, corporate.cardRadius, "card shape follows theme");
  assert.notEqual(luxury.inputRadius, corporate.inputRadius, "input shape follows theme");
  assert.match(page.url(), /uxmsTheme:luxury/);
  step(`Toolbar theme Corporate → Luxury updated all three components (button ${corporate.buttonBg} → ${luxury.buttonBg})`);
  await page.screenshot({ path: `${OUT}/slice-luxury-desktop.png` });

  // Dark mode via toolbar global in the URL (same global the toolbar writes).
  await open("studio-overview--vertical-slice", "uxmsTheme:playful;uxmsMode:dark");
  const dark = await sliceStyles();
  assert.notEqual(dark.canvasBg, corporate.canvasBg);
  step("Playful dark mode applies to canvas and components");
  await page.screenshot({ path: `${OUT}/slice-playful-dark-desktop.png` });

  // 3. Studio panel: colour token dropdown, shape dropdown, overlay opacity slider.
  await open("studio-overview--vertical-slice");
  await openStudioPanel();
  assert.match(await saveState(), /Defaults/);
  const before = await sliceStyles();
  await choose(page, "Accent palette", /^Violet\b/i);
  await page.waitForTimeout(300);
  const violet = await sliceStyles();
  assert.notEqual(violet.buttonBg, before.buttonBg, "accent palette dropdown recolours the button");
  step(`Accent palette dropdown → violet recoloured the button (${before.buttonBg} → ${violet.buttonBg})`);

  await choose(page, "Control shape", /^Pill\b/i);
  await choose(page, "Surface shape", /^Square\b/i);
  await page.waitForTimeout(300);
  const shaped = await sliceStyles();
  assert.notEqual(shaped.buttonRadius, before.buttonRadius);
  assert.equal(shaped.buttonRadius, shaped.inputRadius, "button and input share the control shape");
  assert.equal(shaped.cardRadius, "0px");
  step(`Shape dropdowns: controls ${before.buttonRadius} → ${shaped.buttonRadius}, card ${before.cardRadius} → 0px`);

  const slider = page.locator("#uxms-slot-overlay-opacity");
  assert.equal(await slider.getAttribute("step"), "10");
  await slider.fill("70");
  await page.waitForTimeout(300);
  assert.equal((await sliceStyles()).overlayOpacity, "0.7");
  await slider.fill("20");
  await page.waitForTimeout(300);
  assert.equal((await sliceStyles()).overlayOpacity, "0.2");
  step("Overlay opacity slider moves in 10% steps (70% → 0.7, 20% → 0.2 computed opacity)");

  // Responsive overrides use token breakpoints in the Studio panel and resolve in the preview iframe.
  await openModule("responsive");
  await selectBreakpoint("md");
  const previewWidth = await frame().locator(".uxms-root").evaluate(() => window.innerWidth);
  assert.ok(previewWidth >= 768, `expected desktop preview width, got ${previewWidth}px`);
  await page.locator('input[name="uxms-responsive-component-md-button-size"][value="lg"]').check();
  await frame().locator('[data-testid="slice-button"][data-size="lg"]').waitFor();
  step(`Responsive md override changed the native Button size at ${previewWidth}px`);

  // 4. Save and reload.
  assert.match(await saveState(), /Unsaved/);
  await page.getByRole("button", { name: "Save revision" }).click();
  assert.match(await saveState(), /^Saved/);
  await page.screenshot({ path: `${OUT}/studio-panel-saved.png` });
  await page.reload();
  await frame().locator(".uxms-root").first().waitFor();
  await openStudioPanel();
  assert.match(await saveState(), /^Saved/);
  assert.match(await page.locator("header[aria-label=Configuration]").textContent(), /restored from browser storage/);
  await assertChoice("Accent palette", /^Violet\b/i);
  await openModule("responsive");
  await selectBreakpoint("md");
  assert.equal(await page.locator('input[name="uxms-responsive-component-md-button-size"][value="lg"]').isChecked(), true);
  await page.waitForTimeout(500);
  const reloaded = await sliceStyles();
  assert.equal(reloaded.buttonBg, violet.buttonBg);
  assert.equal(reloaded.overlayOpacity, "0.2");
  await frame().locator('[data-testid="slice-button"][data-size="lg"]').waitFor();
  step("Save revision → page reload restored the configuration (palette, shapes, overlay, responsive rule)");

  // 5. CSS export.
  await openModule("release");
  const css = await page.getByTestId("uxms-css-preview").textContent();
  assert.match(css, /--uxms-semantic-opacity-overlay: var\(--uxms-opacity-20\)/);
  assert.match(css, /--uxms-brand-accent-500: var\(--uxms-color-violet-500\)/);
  assert.match(css, /\[data-uxms-theme="luxury"\]\[data-uxms-mode="dark"\]/);
  step("CSS export preview contains the effective custom properties for every theme/mode");

  // 6. Native Controls own the instance layer; Reset restores the original value.
  await open("studio-2-primitives-button--playground");
  await selectPanel("Controls");
  const btn = frame().getByRole("button", { name: "Continue" });
  const initialBg = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
  await chooseProperty("Tone", /^Danger\b/i);
  await page.waitForTimeout(300);
  const dangerBg = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(dangerBg, initialBg);
  // Edited fields carry an inline reset at the trailing edge; it removes the override and reveals the design value.
  await inspector().getByRole("button", { name: "Reset tone", exact: true }).click();
  await page.waitForTimeout(300);
  assert.equal(await btn.evaluate((el) => getComputedStyle(el).backgroundColor), initialBg);
  assert.equal(await propertyField("Overlay opacity").count(), 0, "Button story must not expose card controls");
  step(`Native Tone control changed the button (${initialBg} → ${dangerBg}); Reset controls restored it`);

  // Loading keeps the name and is not natively disabled.
  await chooseProperty("Loading", "On");
  await page.waitForTimeout(200);
  assert.equal(await btn.getAttribute("aria-busy"), "true");
  step("Loading control keeps accessible name and sets aria-busy");

  // 7. Card overlay control (native range) changes the rendered overlay.
  await open("studio-2-primitives-card--playground");
  await selectPanel("Controls");
  await inspector().getByRole("spinbutton", { name: "Overlay opacity", exact: true }).fill("90");
  await page.waitForTimeout(300);
  assert.equal(await frame().locator(".uxms-card__media > .uxms-media__overlay").evaluate((el) => getComputedStyle(el).opacity), "0.9");
  step("Native Card overlay-opacity control → computed overlay opacity 0.9");

  // The Universal Card family is one component resolved through 16 registered recipes.
  await open("studio-2-primitives-card--playground", "", "scenario:recipes");
  assert.equal(await frame().locator(".uxms-card").count(), 16);
  const glassCard = frame().locator('.uxms-card[data-surface="surface.glass"]');
  const imageOverlayCard = frame().locator('.uxms-card[data-content-placement="overlay"]');
  assert.equal(await glassCard.count(), 1);
  assert.match(await glassCard.evaluate((el) => getComputedStyle(el).backdropFilter), /blur\(/);
  assert.equal(await imageOverlayCard.count(), 1);
  assert.equal(await imageOverlayCard.locator(".uxms-card__media").count(), 1);
  step("Universal Card gallery renders 16 registered recipes through one component, including glass and image overlay");

  // 8. RTL: Arabic copy, lang/dir and LTR values.
  await open("studio-2-primitives-input--playground", "uxmsDir:rtl", "scenario:directional-values-in-rtl");
  const root = frame().locator(".uxms-root").first();
  assert.equal(await root.getAttribute("dir"), "rtl");
  assert.equal(await root.getAttribute("lang"), "ar");
  assert.equal(await frame().getByLabel("البريد الإلكتروني").getAttribute("dir"), "ltr");
  step("RTL toolbar: Arabic content, lang=ar, email/url/tel stay LTR");
  await page.screenshot({ path: `${OUT}/input-rtl-desktop.png` });

  // 9. Keyboard focus is visible.
  await open("studio-2-primitives-button--playground", "", "scenario:states");
  await frame().locator(".uxms-canvas").first().click({ position: { x: 24, y: 8 } });
  await page.keyboard.press("Tab");
  const outline = await frame().locator(":focus-visible").first().evaluate((el) => getComputedStyle(el).outlineStyle);
  assert.notEqual(outline, "none");
  step(`Keyboard focus shows a visible outline (${outline})`);

  // 10. Solid source components use the same Storybook shell as Studio stories.
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openNative("design-systems-solid--overview");
  const solidOverview = nativeFrame();
  assert.equal(await solidOverview.locator("solid-button").count(), 2);
  assert.equal(await solidOverview.locator("solid-input").count(), 1);
  assert.match(await solidOverview.locator("h1").first().textContent(), /A system of possibilities/);
  assert.equal(await frame().locator("select, input[type=range], nav, aside").count(), 0, "Solid canvas must not embed a controller");
  await openStudioPanel();
  assert.match(await page.locator("header[aria-label=Configuration]").textContent(), /Solid Design System/);
  await assertChoice("Accent palette", /^Default\b/);
  const solidNativeButton = solidOverview.locator("solid-button").first();
  const solidNativeBefore = await solidNativeButton.evaluate((el) => getComputedStyle(el).getPropertyValue("--button-primary-bg-default").trim());
  await choose(page, "Accent palette", /^Violet\b/i);
  await page.waitForTimeout(350);
  const solidNativeAfter = await solidNativeButton.evaluate((el) => getComputedStyle(el).getPropertyValue("--button-primary-bg-default").trim());
  assert.notEqual(solidNativeAfter, solidNativeBefore, "Solid native tokens follow the Studio profile");
  await page.getByRole("button", { name: "Save revision" }).click();
  step(`Solid profile renders native components without nested controls and accepts Studio token edits (${solidNativeBefore} → ${solidNativeAfter})`);
  await page.screenshot({ path: `${OUT}/solid-native-overview.png` });

  const profileKeys = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("uxms.")).sort());
  assert.ok(profileKeys.includes("uxms.solid.configurations.v1"));
  assert.ok(profileKeys.includes("uxms.studio.configurations.v1"));
  step("Solid renders native components without nested controls and accepts Studio token edits");

  // 11. Native Storybook Controls own the instance layer and map to the Solid source API.
  // Authored text lives in the Content panel; choices live in Controls.
  await openNative("design-systems-solid-components-button--playground");
  await selectPanel("Content");
  const controlledSolidButton = nativeFrame().locator("solid-button").first();
  await inspector().getByRole("textbox", { name: "Label", exact: true }).fill("Publish update");
  await page.waitForTimeout(500);
  assert.equal((await controlledSolidButton.textContent()).trim(), "Publish update");
  await selectPanel("Controls");
  await chooseProperty("Button style", /^outline$/i);
  await page.waitForTimeout(500);
  assert.equal(await controlledSolidButton.getAttribute("variant"), "secondary", "Solid outline maps to its secondary source variant");
  // Inline resets remove the override; the unset field shows the design's real value, never "inherit".
  await inspector().getByRole("button", { name: "Reset button style", exact: true }).click();
  // The unedited field selects the effective design value (Solid) as a real option; there is no "design value" or "Default" text.
  const styleGroup = inspector().getByRole("radiogroup", { name: "Button style", exact: true });
  const checkedStyle = styleGroup.getByRole("radio", { checked: true });
  const checkedName = async () => (await checkedStyle.count()) ? (await checkedStyle.first().getAttribute("aria-label")) ?? (await checkedStyle.first().evaluate((node) => node.closest("label")?.textContent ?? "")) : "";
  const resetDeadline = Date.now() + 8000;
  while (!/solid/i.test(await checkedName()) && Date.now() < resetDeadline) await page.waitForTimeout(150);
  assert.match(await checkedName(), /solid/i, "Unedited Button style selects the design value");
  await page.waitForTimeout(750);
  await inspector().first().waitFor({ timeout: 15000 });
  const controlText = (await inspector().first().innerText()).replace(/\s+/g, " ");
  assert.ok(!/inherit|design value|\bDefault\b ·/i.test(controlText), "No Controls text says inherit, design value or Default");
  assert.equal(await inspector().getByRole("switch", { name: "Disabled", exact: true }).getAttribute("aria-checked"), "false", "Booleans are switches showing the design value");
  assert.equal(await inspector().getByRole("radiogroup", { name: "Disabled", exact: true }).count(), 0, "No Default / On / Off radiogroup");
  assert.equal(await controlledSolidButton.getAttribute("variant"), "primary");
  await selectPanel("Content");
  await inspector().getByRole("button", { name: "Reset label", exact: true }).click();
  await page.waitForTimeout(500);
  assert.equal((await controlledSolidButton.textContent()).trim(), "Continue");

  step("Storybook Controls update native Solid instances and Reset restores source defaults");

  // 12. Native Input controls keep authored content and behavioral state aligned with the source element.
  await openNative("design-systems-solid-components-input--playground");
  await selectPanel("Controls");
  await chooseProperty("Input type", /^url$/i);
  await chooseProperty("Status", /^error$/i);
  await chooseProperty("Read only", "On");
  // The authored status message lives in the Content panel.
  await selectPanel("Content");
  await inspector().getByRole("textbox", { name: "Status message", exact: true }).fill("Use a complete https URL.");
  await page.waitForTimeout(650);
  const controlledSolidInput = nativeFrame().locator("solid-input").first();
  const nativeInputState = await controlledSolidInput.evaluate((host) => {
    const input = host.shadowRoot?.querySelector("input");
    return { type: input?.type, readOnly: input?.readOnly, state: host.getAttribute("state"), text: host.shadowRoot?.textContent };
  });
  assert.equal(nativeInputState.type, "url");
  assert.equal(nativeInputState.readOnly, true);
  assert.equal(nativeInputState.state, "readonly");
  assert.match(nativeInputState.text ?? "", /Use a complete https URL/);
  step("Native Input controls propagate type and authored message; read-only state correctly takes precedence over status");

  // 13. Responsive layers are resolved from the actual native preview width.
  await page.setViewportSize({ width: 1600, height: 1000 });
  await openNative("design-systems-solid-components-button--playground");
  await openStudioPanel();
  await openModule("component");
  await page.locator("#uxms-component").selectOption("button");
  await page.locator('input[name="uxms-component-button-size"][value="sm"]').check();
  await openModule("responsive");
  await selectBreakpoint("md");
  await page.locator('input[name="uxms-responsive-component-md-button-size"][value="lg"]').check();
  const responsiveSolidButton = nativeFrame().locator("solid-button").first();
  await responsiveSolidButton.locator("button").waitFor();
  await page.waitForTimeout(500);
  assert.equal(await responsiveSolidButton.getAttribute("size"), "large");
  await page.setViewportSize({ width: 700, height: 900 });
  await page.waitForTimeout(500);
  assert.equal(await responsiveSolidButton.getAttribute("size"), "small");
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.waitForTimeout(500);
  assert.equal(await responsiveSolidButton.getAttribute("size"), "large");
  step("Native responsive rules switch between base and md values as the Storybook preview crosses 768px");

  // 14. Every checked-in Solid source token remains inspectable in the shared presentation shell.
  await openNative("design-systems-solid-foundations--source-inventory");
  assert.equal(await nativeFrame().locator(".source-token-table tbody tr").count(), 206);
  assert.match(await nativeFrame().locator(".source-token-total").textContent(), /^206 source tokens shown/);
  step("The Solid source inventory exposes all 206 foundation tokens");

  // A reproducible accessibility scan covers the native frame and its open shadow roots.
  await openNative("design-systems-solid-components-input--playground", "", "example:accessibility");
  const accessibilityFrame = nativeDocumentFrame();
  assert.ok(accessibilityFrame, "native accessibility frame should exist");
  await accessibilityFrame.addScriptTag({ content: axeSource });
  const violations = await accessibilityFrame.evaluate(async () => (await globalThis.axe.run(document)).violations.map(({ id, nodes }) => ({ id, nodes: nodes.length })));
  assert.deepEqual(violations, []);
  step("axe reports no violations for the native Solid Input accessibility specimen");

  // 17. Narrow viewport: no horizontal overflow.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [id, scenario] of [
    ["studio-overview--vertical-slice", ""],
    ["studio-2-primitives-button--playground", "tones"],
    ["studio-2-primitives-input--playground", "states"],
    ["studio-1-foundations--typography", ""],
    ["studio-2-primitives-card--playground", "overlay-opacity-steps"],
    ["studio-2-primitives-card--playground", "recipes"],
  ]) {
    await page.goto(storyUrl(id, "", scenario ? `scenario:${scenario}` : "", true));
    await page.locator(".uxms-root").first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `${id}/${scenario} overflows horizontally by ${overflow}px at 390px`);
    await page.screenshot({ path: `${OUT}/${id}${scenario ? `-${scenario}` : ""}-mobile.png`, fullPage: true });
  }
  step("No horizontal overflow at 390px for slice, tones, input states, typography, overlay steps and Card recipes");

  await openNative("design-systems-solid--overview");
  assert.ok(await nativeFrame().locator("solid-button").count() > 0);
  const outerOverflow = await frame().locator("body").evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const innerOverflow = await nativeFrame().locator("body").evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(outerOverflow <= 0, `Solid outer canvas overflows by ${outerOverflow}px at 390px`);
  assert.ok(innerOverflow <= 0, `Solid native preview overflows by ${innerOverflow}px at 390px`);
  await page.screenshot({ path: `${OUT}/design-systems-solid--overview-mobile.png`, fullPage: true });
  step("Solid native showcase stays within the 390px Storybook canvas");

  assert.deepEqual(errors, [], "no page errors");
  console.log(`\n${results.length} studio checks passed. Screenshots in ${OUT}/`);
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` }).catch(() => {});
  console.error("Page errors:", errors);
  throw error;
} finally {
  await browser.close();
}
