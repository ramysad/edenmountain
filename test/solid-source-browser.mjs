// Browser checks for the Solid source components in solid-design-system/, which the Studio renders.
// test/browser.mjs covers the public library in src/; this file covers the copy people see in the Studio.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { createRequire } from "node:module";

const server = await createServer({ configFile: false, resolve: { dedupe: ["lit", "lit-html", "lit-element"] }, server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 900 }, reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
let passed = 0;
async function check(name, run) {
  await run();
  passed++;
  console.log(`PASS ${name}`);
}
const inner = (id) => page.locator(`#${id} button`);

try {
  await page.goto(`${origin}/test/fixtures/solid-source.html`);
  await page.waitForFunction(() => window.ready);
  await page.evaluate(async () => {
    await Promise.all([...document.querySelectorAll("*")].filter((el) => el.updateComplete).map((el) => el.updateComplete));
  });

  await check("buttons, icon button, group and inputs expose accessible names", async () => {
    assert.equal(await page.getByRole("button", { name: "Save changes", exact: true }).count(), 1);
    assert.equal(await page.getByRole("button", { name: "Add to favourites", exact: true }).count(), 1);
    assert.equal(await page.getByRole("group", { name: "Document actions", exact: true }).count(), 1);
    assert.equal(await page.getByRole("textbox", { name: "Email address", exact: true }).count(), 1);
  });

  await check("click, Enter and Space each activate the button exactly once", async () => {
    await page.evaluate(() => { window.actions = 0; document.querySelector("#action").addEventListener("click", () => window.actions++); });
    await inner("action").click();
    await inner("action").press("Enter");
    await inner("action").press("Space");
    assert.equal(await page.evaluate(() => window.actions), 3);
  });

  await check("disabled and loading buttons never reach click listeners", async () => {
    await page.evaluate(() => {
      window.blocked = 0;
      for (const id of ["disabled", "loading"]) document.querySelector(`#${id}`).addEventListener("click", () => window.blocked++);
      document.addEventListener("click", (event) => { if (event.target.closest?.("#disabled, #loading")) window.blocked++; });
      for (const id of ["disabled", "loading"]) document.querySelector(`#${id}`).shadowRoot.querySelector("button").click();
    });
    assert.equal(await page.evaluate(() => window.blocked), 0);
    assert.equal(await inner("disabled").isDisabled(), true);
    assert.equal(await inner("loading").getAttribute("aria-busy"), "true");
    assert.equal(await page.getByRole("button", { name: "Saving", exact: true }).count(), 1, "loading keeps its accessible name");
  });

  await check("typing updates the value and emits solid-input-change", async () => {
    await page.evaluate(() => { window.changes = []; document.querySelector("#email").addEventListener("solid-input-change", (event) => window.changes.push(event.detail.value)); });
    await page.getByRole("textbox", { name: "Email address", exact: true }).fill("ada@example.com");
    assert.equal(await page.locator("#email").evaluate((el) => el.value), "ada@example.com");
    assert.equal(await page.evaluate(() => window.changes.at(-1)), "ada@example.com");
  });

  await check("help text is linked and the error state sets aria-invalid", async () => {
    const email = page.getByRole("textbox", { name: "Email address", exact: true });
    assert.equal(await email.getAttribute("aria-invalid"), "false");
    const description = await email.evaluate((input) => input.getRootNode().getElementById(input.getAttribute("aria-describedby"))?.textContent.trim());
    assert.equal(description, "Use your work email address.");
    assert.equal(await page.getByRole("textbox", { name: "Postcode", exact: true }).getAttribute("aria-invalid"), "true");
  });

  await check("keyboard focus is visible", async () => {
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const host = document.activeElement;
      const button = host?.shadowRoot?.activeElement;
      const style = button && getComputedStyle(button);
      return { host: host?.id, outline: style?.outlineStyle, width: parseFloat(style?.outlineWidth ?? "0") };
    });
    assert.equal(focus.host, "action");
    assert.notEqual(focus.outline, "none");
    assert.ok(focus.width >= 2, `focus outline is ${focus.width}px`);
  });

  // Colors come from the Studio's runtime theme, which this bare fixture does not load. Contrast for
  // these components is checked in the themed Studio by `npm run test:storybook` (light, dark, 375px).
  await check("axe finds no WCAG A/AA violations (contrast checked in the themed Studio)", async () => {
    const require = createRequire(import.meta.url);
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const violations = await page.evaluate(async () => (await axe.run(document.querySelector("main"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] }, rules: { "color-contrast": { enabled: false } } })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) })));
    assert.deepEqual(violations, []);
  });

  assert.deepEqual(errors, []);
  console.log(`\n${passed} Solid source browser checks passed.`);
} finally {
  await browser.close();
  await server.close();
}
