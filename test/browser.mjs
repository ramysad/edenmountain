import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { contrastRatio } from "../src/utils/theme-tokens.js";

const server = await createServer({ configFile: false, resolve: { dedupe: ["lit", "lit-html", "lit-element"] }, server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
await server.listen();
const address = server.httpServer.address();
const origin = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const results = [];
async function check(name, run) {
  await run(); results.push({ name, status: "PASS" }); console.log(`PASS ${name}`);
}
const byId = (id) => page.locator(`#${id}`);
const control = (id) => byId(id).locator("button:not([data-solid-submitter])");
async function settled() { await page.evaluate(async () => { await Promise.all([...document.querySelectorAll("*")].filter((el) => el.updateComplete).map((el) => el.updateComplete)); }); }
try {
  await page.goto(`${origin}/test/fixtures/components.html`);
  await page.waitForFunction(() => window.ready);
  await settled();
  await check("native button names and associated input labels", async () => {
    assert.equal(await page.getByRole("button", { name: "Save changes", exact: true }).count(), 1);
    assert.equal(await page.getByRole("button", { name: "Add item", exact: true }).count(), 1);
    assert.equal(await page.getByRole("textbox", { name: "Email address", exact: true }).count(), 2);
    assert.equal(await page.getByRole("textbox", { name: "Full name *", exact: true }).count(), 1);
    await page.locator("solid-input label").click();
    assert.equal(await byId("email").locator("input").evaluate((el) => el === el.getRootNode().activeElement), true);
  });
  await check("click, Enter and Space activate exactly once; default type does not submit", async () => {
    await page.evaluate(() => { window.actions = 0; window.submits = 0; document.querySelector("#action").addEventListener("click", () => window.actions++); document.querySelector("#form").addEventListener("submit", (e) => { e.preventDefault(); window.submits++; window.lastData = [...new FormData(e.target, e.submitter)]; }); });
    await control("action").click(); await control("action").press("Enter"); await control("action").press("Space");
    assert.equal(await page.evaluate(() => window.actions), 3);
    await control("plain").click(); assert.equal(await page.evaluate(() => window.submits), 0);
    await page.keyboard.press("Tab");
    assert.notEqual(await control("plain").evaluate((el) => el === el.getRootNode().activeElement), true);
  });
  await check("disabled and loading suppress user and programmatic activation with stable geometry", async () => {
    const before = await control("action").boundingBox();
    await byId("action").evaluate((el) => { el.disabled = true; el.click(); }); await settled();
    assert.equal(await control("action").isDisabled(), true);
    await byId("action").evaluate((el) => { el.disabled = false; el.loading = true; el.click(); }); await settled();
    assert.equal(await control("action").getAttribute("aria-busy"), "true");
    const after = await control("action").boundingBox();
    assert.ok(Math.abs(before.width - after.width) <= 1 && Math.abs(before.height - after.height) <= 1);
    assert.equal(await page.evaluate(() => window.actions), 3);
    await byId("action").evaluate((el) => { el.loading = false; }); await settled();
    await byId("action").evaluate((el) => { el.addEventListener("click", () => { el.loading = true; }, { once: true }); el.click(); el.click(); });
    assert.equal(await page.evaluate(() => window.actions), 4);
    await byId("action").evaluate((el) => { el.loading = false; });
  });
  await check("required validation and real form values/submitter", async () => {
    await control("submit").click(); await page.waitForTimeout(30); assert.equal(await page.evaluate(() => window.submits), 0);
    await byId("email").locator("input").fill("alex@example.com");
    await byId("name").locator("input").fill("Alex Example");
    await control("submit").click();
    await page.waitForFunction(() => window.submits === 1);
    assert.equal(await page.evaluate(() => window.submits), 1);
    assert.deepEqual(await page.evaluate(() => window.lastData), [["email", "alex@example.com"], ["fullName", "Alex Example"], ["intent", "save"]]);
    await byId("email").locator("input").press("Enter");
    await page.waitForFunction(() => window.submits >= 2);
    assert.equal(await page.evaluate(() => window.submits), 2);
  });
  await check("external forms, cancelable click and form reset", async () => {
    await page.evaluate(() => { window.externalSubmits = 0; document.querySelector("#external").addEventListener("submit", (e) => { e.preventDefault(); window.externalSubmits++; }); document.querySelector("#submit").addEventListener("click", (e) => e.preventDefault(), { once: true }); });
    await control("submit").click(); await page.waitForTimeout(30); assert.equal(await page.evaluate(() => window.submits), 2);
    await control("external-submit").click(); await page.waitForFunction(() => window.externalSubmits === 1); assert.equal(await page.evaluate(() => window.externalSubmits), 1);
    await control("reset").click(); await page.waitForFunction(() => document.querySelector("#email").value === ""); await settled();
    assert.equal(await byId("email").locator("input").inputValue(), "");
    assert.equal(await byId("name").locator("input").inputValue(), "Initial name");
  });
  await check("disabled fieldsets affect custom inputs and buttons", async () => {
    await page.evaluate(async () => {
      const fieldset = document.createElement("fieldset"); fieldset.disabled = true; fieldset.id = "disabled-fieldset";
      fieldset.innerHTML = '<solid-input label="Unavailable field" name="blocked" value="hidden"></solid-input><solid-button id="fieldset-action">Unavailable action</solid-button>';
      document.querySelector("#form").append(fieldset);
      await Promise.all([...fieldset.children].map((el) => el.updateComplete));
    });
    assert.equal(await page.getByRole("textbox", { name: "Unavailable field" }).isDisabled(), true);
    assert.equal(await control("fieldset-action").isDisabled(), true);
    assert.equal(await page.evaluate(() => new FormData(document.querySelector("#form")).has("blocked")), false);
    await byId("disabled-fieldset").evaluate((el) => el.remove());
  });
  await check("144 variant/size/density/icon combinations render without overflow", async () => {
    await page.evaluate(async () => {
      const matrix = document.querySelector("#matrix");
      for (const variant of ["primary", "secondary", "tertiary", "ghost", "destructive", "link"]) for (const size of ["small", "medium", "large"]) for (const density of ["compact", "comfortable"]) for (const icons of ["none", "leading", "trailing", "both"]) {
        const el = document.createElement("solid-button"); el.variant = variant; el.size = size; el.density = density; el.textContent = "Action";
        if (["leading", "both"].includes(icons)) el.leadingIcon = "plus";
        if (["trailing", "both"].includes(icons)) el.trailingIcon = "check";
        matrix.append(el);
      }
      await Promise.all([...matrix.children].map((el) => el.updateComplete));
    });
    assert.equal(await page.locator("#matrix solid-button").count(), 144);
    for (const theme of ["light", "dark"]) {
      await page.evaluate((mode) => window.applyTheme(mode), theme);
      const failures = await page.locator("#matrix solid-button").evaluateAll((elements) => elements.flatMap((el) => {
        const button = el.shadowRoot.querySelector("button"), style = getComputedStyle(button);
        return button.scrollWidth > button.clientWidth + 1 || style.backgroundColor === "" || button.getBoundingClientRect().height < 24 ? [el.outerHTML] : [];
      }));
      assert.deepEqual(failures, []);
    }
    await page.locator("#matrix").evaluate((el) => el.replaceChildren());
  });
  await check("rendered contrast for all interactive variant states", async () => {
    const rgbHex = (rgb) => "#" + rgb.match(/[\d.]+/g).slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("");
    for (const theme of ["light", "dark"]) {
      await page.evaluate((mode) => window.applyTheme(mode), theme);
      for (const variant of ["primary", "secondary", "tertiary", "ghost", "destructive", "link"]) {
        await byId("action").evaluate((el, v) => { el.variant = v; }, variant); await settled();
        for (const state of ["default", "hover", "pressed"]) {
          if (state === "default") await page.mouse.move(0, 0);
          else await control("action").hover();
          if (state === "pressed") await page.mouse.down();
          await page.waitForTimeout(180);
          const values = await control("action").evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, fg: s.color, surface: getComputedStyle(document.documentElement).getPropertyValue("--bg-default").trim() }; });
          const bg = values.bg === "rgba(0, 0, 0, 0)" ? values.surface : rgbHex(values.bg);
          assert.ok(contrastRatio(bg, rgbHex(values.fg)) >= 4.5, `${theme}/${variant}/${state}: ${JSON.stringify(values)}`);
          if (state === "pressed") await page.mouse.up();
        }
      }
    }
    await page.evaluate(() => window.applyTheme());
  });
  await check("RTL, long labels, density inheritance and narrow layouts", async () => {
    await page.setViewportSize({ width: 320, height: 800 });
    await byId("action").evaluate((el) => { el.textContent = "حفظ التغييرات وإرسال الطلب للمراجعة والمتابعة"; el.dir = "rtl"; el.lang = "ar"; el.style.width = "100%"; el.leadingIcon = "check"; }); await settled();
    assert.equal(await control("action").evaluate((el) => getComputedStyle(el).direction), "rtl");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert.equal(overflow, false);
    await page.locator("main").evaluate((el) => el.dataset.density = "compact");
    const compact = await control("plain").boundingBox();
    await page.locator("main").evaluate((el) => el.dataset.density = "comfortable");
    const comfortable = await control("plain").boundingBox(); assert.ok(comfortable.height > compact.height);
    await page.setViewportSize({ width: 1280, height: 900 });
  });
  await check("reduced motion and forced-colors preserve loading/focus affordances", async () => {
    await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
    await byId("action").evaluate((el) => { el.loading = true; }); await settled();
    assert.equal(await byId("action").locator(".pending").evaluate((el) => getComputedStyle(el).animationName), "none");
    await control("action").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert.notEqual(await control("action").evaluate((el) => getComputedStyle(el).outlineStyle), "none");
    await byId("action").evaluate((el) => { el.loading = false; });
    await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "none" });
  });
  await check("library add/search/favorite/remove, persistence and dialog keyboard recovery", async () => {
    const mountHub = async () => { await page.evaluate(async () => { const hub = document.createElement("storybook-hub"); hub.id = "hub"; document.querySelector("main").append(hub); await hub.updateComplete; }); };
    await mountHub();
    const hub = byId("hub");
    await hub.getByRole("button", { name: "Add a Storybook", exact: true }).click();
    await hub.locator("#book-title").fill("Example system");
    await hub.locator("#book-url").fill("https://example.com/storybook");
    await hub.getByRole("button", { name: "Add Storybook", exact: true }).click();
    assert.equal(await hub.getByRole("heading", { name: "Example system" }).count(), 1);
    await hub.getByRole("button", { name: "Add Example system to favorites", exact: true }).click();
    await hub.getByRole("searchbox", { name: "Search Storybooks" }).fill("Example system");
    assert.equal(await hub.locator(".book-grid article").count(), 1);
    await page.reload(); await page.waitForFunction(() => window.ready); await mountHub();
    assert.equal(await byId("hub").getByRole("button", { name: "Remove Example system from favorites", exact: true }).count(), 1);
    await byId("hub").getByRole("button", { name: "Add a Storybook", exact: true }).click();
    await page.keyboard.press("Escape");
    assert.equal(await byId("hub").locator("dialog").evaluate((el) => el.open), false);
    await byId("hub").getByRole("button", { name: "Remove Example system", exact: true }).click();
    assert.equal(await byId("hub").getByRole("heading", { name: "Example system" }).count(), 0);
    await byId("hub").evaluate((el) => el.remove());
  });
  await check("axe checks on the Solid component fixture", async () => {
    const require = createRequire(import.meta.url);
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const result = await page.evaluate(async () => (await axe.run(document.querySelector("main"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) })));
    assert.deepEqual(result, []);
  });
  assert.deepEqual(errors, []);
  await mkdir(".artifacts", { recursive: true });
  await page.screenshot({ path: ".artifacts/components.png", fullPage: true });
  await writeFile(".artifacts/browser-results.json", JSON.stringify({ browser: await browser.version(), results, pageErrors: errors, limitations: ["Chromium only; manual screen-reader and real-device review remains required"] }, null, 2) + "\n");
  console.log(`\n${results.length} browser checks passed.`);
} finally { await browser.close(); await server.close(); }
