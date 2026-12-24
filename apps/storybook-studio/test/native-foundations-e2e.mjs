import assert from "node:assert/strict";
import { chromium } from "playwright";

// The Studio foundation inspector edits Solid's real CSS variables live in the isolated native preview,
// saves changes across reload, and Reset returns to the source value. Run against dev Storybook (STORYBOOK_URL).
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.NATIVE_FOUNDATIONS_SHOTS;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

async function open(id) {
  await page.goto(`${origin}/?path=/story/${id}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => [...document.querySelectorAll("iframe")].some((frame) => frame.contentWindow?.frames?.length >= 0), null, { timeout: 90000 });
  return panel;
}
const nativeDocument = () => page.frames().find((frame) => frame.url().includes("native-preview.html"));
async function nativeVar(name) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const doc = nativeDocument();
    if (doc) {
      try {
        const value = await doc.evaluate((variable) => document.documentElement.style.getPropertyValue(variable) || getComputedStyle(document.documentElement).getPropertyValue(variable), name);
        if (value) return value.trim();
      } catch { /* the preview is navigating */ }
    }
    await page.waitForTimeout(150);
  }
  throw new Error(`The native preview never exposed ${name}`);
}
async function settled(name, expected, context) {
  const deadline = Date.now() + 20000;
  let last;
  while (Date.now() < deadline) {
    last = await nativeVar(name).catch(() => undefined);
    if (last === expected) return;
    await page.waitForTimeout(150);
  }
  assert.equal(last, expected, context);
}
const field = (panel, name) => panel.getByRole("spinbutton", { name, exact: true });
const save = (panel) => panel.getByRole("button", { name: "Save changes", exact: true });

try {
  // 1. Solid Spacing: real design values from the source tokens, only mapped fields, nothing "inherit".
  let panel = await open("design-systems-solid-foundations--spacing");
  assert.equal(await field(panel, "Space 4").inputValue(), "16");
  assert.equal(await field(panel, "Space 5").inputValue(), "20");
  assert.equal(await panel.getByRole("button", { name: "Reset space 4", exact: true }).count(), 0, "No reset before an edit");
  assert.doesNotMatch(await panel.innerText(), /\binherit\b|design value|Default ·/i);
  assert.equal(await panel.getByRole("spinbutton", { name: /Control size|Icon size/ }).count(), 0, "Sizes have no Solid variable and are hidden");
  await settled("--space-4", "16px", "Solid source --space-4");
  if (shots) await page.screenshot({ path: `${shots}/solid-spacing-before.png` });

  // 2. An edit reaches the Solid variable and its alias live.
  await field(panel, "Space 4").fill("18");
  await field(panel, "Space 4").press("Enter");
  await settled("--space-4", "18px", "Solid --space-4 follows the edit");
  await settled("--space-2x", "18px", "Solid --space-2x alias follows the edit");
  await panel.getByRole("button", { name: "Reset space 4", exact: true }).waitFor();
  if (shots) await page.screenshot({ path: `${shots}/solid-spacing-after.png` });

  // 3. Save, reload: the edit persists.
  await save(panel).click();
  await save(panel).waitFor({ state: "detached" });
  panel = await open("design-systems-solid-foundations--spacing");
  assert.equal(await field(panel, "Space 4").inputValue(), "18");
  await settled("--space-4", "18px", "Solid edit survives reload");

  // 4. Radius: live edit, then Reset returns to the source value.
  panel = await open("design-systems-solid-foundations--radius");
  assert.equal(await panel.getByRole("spinbutton", { name: "Radius xs", exact: true }).count(), 0, "Radius xs has no Solid variable");
  await field(panel, "Radius md").fill("10");
  await field(panel, "Radius md").press("Enter");
  await settled("--radius-md", "10px", "Solid --radius-md follows the edit");
  await panel.getByRole("button", { name: "Reset radius md", exact: true }).click();
  await settled("--radius-md", "8px", "Reset restores the Solid source radius");

  // 5. Solid shadow editor, borders and focus ring.
  panel = await open("design-systems-solid-foundations--borders");
  await panel.getByRole("heading", { name: "Focus ring", exact: true }).waitFor();
  await field(panel, "Focus ring width").fill("3");
  await field(panel, "Focus ring width").press("Enter");
  await settled("--focus-ring-width", "3px", "Solid focus ring width");
  await panel.getByRole("button", { name: "Reset focus ring width", exact: true }).click();

  // 6. Solid edits saved in step 3 are still there; Reset the field and save to leave a clean state.
  panel = await open("design-systems-solid-foundations--spacing");
  await panel.getByRole("button", { name: "Reset space 4", exact: true }).click();
  await settled("--space-4", "16px", "Reset returns to the source value");
  await save(panel).click();
  await save(panel).waitFor({ state: "detached" });

  // 7. Overlays have no mapped foundation: Controls stay empty instead of showing dead fields.
  panel = await page.goto(`${origin}/?path=/story/design-systems-solid-foundations--overlays`).then(() => page.locator("body"));
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('[data-testid="designer-controls-panel"]:visible .designer-field').count(), 0, "Overlays has no editable native foundation");
  assert.deepEqual(errors, [], "No page errors");
  console.log("native foundations e2e passed");
} finally {
  await browser.close();
}
