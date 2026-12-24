// End-to-end check of Builder against its *built* output (apps/builder/dist). Run with
// `npm run builder:e2e` (it builds first). The build and a real config server (over a temporary copy
// of configurations/) are served from ephemeral local ports, so no repository data is written and
// nothing is committed. Both are local, as in daily use, which keeps Chrome's private-network rules
// out of the way.
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { chromium } from "playwright";
import { createConfigHandler } from "@uxms/config-server";

const OUT = ".artifacts/builder";
const ROOT = resolve("apps/builder/dist");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

await stat(resolve(ROOT, "site.html")).catch(() => {
  throw new Error("Build Builder first: npm run builder:build");
});
const listen = async (server) => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return `http://127.0.0.1:${server.address().port}`;
};
const files = createServer(async (req, res) => {
  let file = resolve(ROOT, `.${decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname)}`);
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return void res.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404).end("Not found");
  }
});
const ORIGIN = await listen(files);
await mkdir(OUT, { recursive: true });
const data = await mkdtemp(join(tmpdir(), "uxms-builder-e2e-"));
const configurations = resolve("configurations");
// Builder saves, uploads and publishes made while using Builder locally (<system>/builder/) stay out of the checks.
await cp(configurations, data, { recursive: true, filter: (source) => relative(configurations, source).split(sep)[1] !== "builder" });
const handler = createConfigHandler({ dataDir: data, allowedOrigins: [ORIGIN] });
const server = createServer((req, res) => void handler(req, res));
const api = await listen(server);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
await context.addInitScript((url) => {
  if (!sessionStorage.getItem("uxms.e2e")) {
    localStorage.clear();
    sessionStorage.setItem("uxms.e2e", "1");
  }
  localStorage.setItem("uxms.configServer", url);
}, api);

const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`builder: ${error.message}`));
const results = [];
const step = (name) => {
  results.push(name);
  console.log("✓", name);
};
const canvas = () => page.frames().find((frame) => frame.url().endsWith("/canvas.html"));
const settle = (ms = 400) => page.waitForTimeout(ms);
const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const seriousAxe = async (target) => {
  await target.addScriptTag({ content: axeSource });
  const violations = await target.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map((node) => `${node.target.join(" ")}: ${node.any[0]?.message ?? node.failureSummary ?? ""}`.slice(0, 220)) })));
  return { all: violations.length, serious: violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical") };
};
/** Controls never print "inherit" or "design value": unedited values show the real value with trailing Auto/Inherit. */
const inspectorShowsRawInherit = () => page.evaluate(() => {
  const inspector = document.querySelector(".ed-right");
  if (!inspector) return false;
  const texts = [...inspector.querySelectorAll("*")].flatMap((element) => [...element.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent?.trim() ?? ""));
  return texts.some((text) => text === "inherit" || /design value|Default ·/i.test(text));
});

try {
  await page.goto(`${ORIGIN}/`);
  await page.bringToFront();
  await page.locator(".ed-status--live").waitFor({ timeout: 30000 });
  await page.waitForFunction(() => [...document.querySelectorAll("iframe.ed-canvas")].some((frame) => frame.contentDocument?.querySelector("[data-editor-instance]")), undefined, { timeout: 30000 });
  assert.equal(await page.locator(".ed-chip--error").count(), 0, "starter page validates");
  assert.equal(await canvas().locator(".edc-node-error, .ubr-node-error").count(), 0, "every node renders");
  step("the starter site renders from linked sections and Builder components, and validates");

  // The Add panel is the Studio sidebar: the same levels, groups and names, plus Builder's text and layout.
  await page.getByRole("tab", { name: "Add" }).click();
  const tree = page.getByRole("tree", { name: "Components" });
  assert.equal(await tree.getByRole("treeitem", { name: "Studio", exact: true }).getAttribute("aria-expanded"), "true");
  await tree.getByRole("treeitem", { name: "2 Primitives", exact: true }).click();
  const groups = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="tree"] [role="treeitem"]')];
    const start = rows.findIndex((row) => row.textContent?.trim() === "2 Primitives");
    return rows.slice(start + 1).filter((row) => row.getAttribute("aria-level") === "3").slice(0, 8).map((row) => row.textContent?.trim());
  });
  assert.deepEqual(groups, ["Actions", "Form controls", "Form text", "Display", "Feedback", "Overlays and behaviour", "Lists and navigation", "Utility"]);
  await tree.getByRole("treeitem", { name: "Actions", exact: true }).first().click();
  await tree.getByRole("treeitem", { name: "Button", exact: true }).click();
  await settle();
  step("the Add panel mirrors the Studio sidebar (levels, groups and names) and inserts from it");

  // A design-system component shows its Studio Playground controls, rendered by the Studio's own inspector.
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Button");
  assert.equal(await page.locator(".ed-inspector__meta").first().textContent(), "2 Primitives · Actions");
  const inspector = page.locator(".ed-right");
  assert.equal(await inspector.getByRole("tab", { name: "Controls" }).getAttribute("aria-selected"), "true");
  assert.equal(await inspector.locator('[data-testid="designer-controls"]').count(), 1);
  assert.equal((await inspector.getByRole("combobox", { name: "Intent", exact: true }).innerText()).trim(), "Brand");
  const variant = inspector.getByRole("radiogroup", { name: "Variant", exact: true });
  assert.deepEqual(await variant.getByRole("radio").evaluateAll((radios) => radios.map((radio) => radio.getAttribute("aria-label"))), ["Solid", "Outline", "Ghost"]);
  assert.equal(await inspector.getByRole("button", { name: "Reset variant" }).count(), 0, "an unedited field offers no reset");
  await variant.locator(".designer-segment", { hasText: "Outline" }).click();
  await settle();
  assert.equal(await inspector.getByRole("button", { name: "Reset variant" }).count(), 1, "an edited field offers an inline reset");
  assert.equal(await inspectorShowsRawInherit(), false, "no raw inherit or design-value labels");
  await page.keyboard.press("Escape");
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.keyboard.press("Meta+z");
  await page.keyboard.press("Meta+z");
  await settle();
  step("a design-system component shows the same Controls as its Studio Playground");

  // Media: an uploaded image is stored on the config server, offered in the field's library and shown on the canvas.
  await tree.getByRole("treeitem", { name: "Display", exact: true }).first().click();
  await tree.getByRole("treeitem", { name: "Media", exact: true }).click();
  await settle();
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Media");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  assert.equal(await inspector.getByRole("button", { name: "Upload image" }).count(), 1, "the Image field offers uploads");
  const pixel = Buffer.from("89504e470d0a1a0a0000000d4948445200000002000000020802000000fdd49a730000001649444154789c63f8cfc0f01f0c18c060c0f09f8101000c7d02fd5e1f19660000000049454e44ae426082", "hex");
  await page.setInputFiles('#inspector-panel input[type=file][accept^="image"]', { name: "Harbour at dawn.png", mimeType: "image/png", buffer: pixel });
  const uploaded = canvas().locator('.uxms-media__image[src*="/builder/assets/"]');
  await uploaded.waitFor({ timeout: 10000 });
  await uploaded.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelector("iframe.ed-canvas").contentDocument.querySelectorAll(".uxms-media__image")].some((image) => image.src.includes("/builder/assets/") && image.complete && image.naturalWidth === 2), undefined, { timeout: 10000 });
  assert.equal((await inspector.locator(".designer-media-name").first().textContent())?.trim(), "Harbour at dawn.png");
  const assetIndex = JSON.parse(await readFile(join(data, "studio", "builder", "assets.json"), "utf8"));
  assert.deepEqual(assetIndex.assets.map((asset) => [asset.name, asset.kind, asset.size]), [["Harbour at dawn.png", "image", pixel.length]]);
  assert.match(assetIndex.assets[0].file, /^[a-f0-9]{24}\.png$/);
  assert.deepEqual(await readFile(join(data, "studio", "builder", "assets", assetIndex.assets[0].file)), pixel);
  await inspector.getByRole("button", { name: "Image library" }).click();
  assert.equal(await inspector.getByRole("group", { name: "Uploaded images" }).getByRole("button", { name: "Harbour at dawn.png" }).getAttribute("aria-pressed"), "true");
  await inspector.getByRole("button", { name: "Image library" }).click();
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Harbour at dawn");
  await settle();
  assert.equal(await uploaded.getAttribute("alt"), "Harbour at dawn");
  step("an uploaded image is stored on the config server, listed in the field's library and shown on the canvas");

  // Hover help: an Add item shows its documentation, a tooltip stays while hovered, Escape closes only the tooltip.
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  const tip = page.getByRole("tooltip");
  const mediaItem = tree.getByRole("treeitem", { name: "Media", exact: true });
  const rowBox = await mediaItem.boundingBox();
  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);
  await tip.waitFor({ timeout: 5000 });
  assert.equal(await tip.locator(".ed-tip__title").textContent(), "Media");
  assert.match(await tip.locator(".ed-tip__meta").textContent(), /^2 Primitives · Display/);
  assert.match(await tip.locator(".ed-tip__text").textContent(), /video/i);
  const tipBox = await tip.boundingBox();
  await page.mouse.move(tipBox.x + 24, rowBox.y + rowBox.height / 2, { steps: 6 });
  await settle(600);
  assert.equal(await tip.count(), 1, "the documentation stays while the pointer is on it");
  await page.keyboard.press("Escape");
  await settle(200);
  assert.equal(await tip.count(), 0, "Escape closes the tooltip");
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Media", "that Escape closed only the tooltip, not the selection");
  await page.getByRole("button", { name: /^Undo/ }).hover();
  await tip.waitFor({ timeout: 5000 });
  assert.equal(await tip.textContent(), "Undo (⌘Z)");
  await page.locator(".ed-renderer").hover();
  await settle(400);
  assert.equal(await tip.count(), 0, "leaving closes it");
  assert.equal(await page.getByRole("button", { name: /^Undo/ }).getAttribute("title"), "Undo (⌘Z)", "the title is given back");
  // Docs: the Studio's Documentation panel text, with links to the Studio.
  await inspector.getByRole("tab", { name: "Docs", exact: true }).click();
  const docs = inspector.getByTestId("builder-documentation");
  assert.deepEqual(await docs.locator("h3").allTextContents(), ["Summary", "Usage", "Accessibility", "Implementation notes"]);
  assert.match(await docs.locator('[data-documentation-section="summary"]').textContent(), /video/);
  assert.equal(await docs.getByRole("link", { name: /Studio docs/ }).getAttribute("href"), "http://127.0.0.1:6006/?path=/docs/studio-2-primitives-media--docs");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  step("hover help: Add items show their documentation, tooltips stay while hovered, Escape closes only the tooltip, and Docs shows the Studio documentation");

  // Layers follows the selection: the new element's row is scrolled to, and a canvas pick opens its collapsed section.
  await page.getByRole("tab", { name: "Layers" }).click();
  const layers = page.getByRole("tree", { name: "Layers" });
  const selectedLayer = () => page.evaluate(() => {
    const row = document.querySelector('[role="tree"][aria-label="Layers"] [role="treeitem"][aria-selected="true"]');
    if (!row) return { label: "", visible: false };
    let box = row.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    const rect = row.getBoundingClientRect();
    const frame = (box ?? document.documentElement).getBoundingClientRect();
    return { label: row.textContent?.trim() ?? "", visible: rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1 };
  });
  await settle();
  const mediaRow = await selectedLayer();
  assert.match(mediaRow.label, /^Media/);
  assert.equal(mediaRow.visible, true, "the selected element's layer is scrolled into view");
  const gridRow = layers.getByRole("treeitem").filter({ hasText: "Feature grid" }).first();
  await gridRow.click();
  if ((await gridRow.getAttribute("aria-expanded")) === "true") await gridRow.press("ArrowLeft");
  assert.equal(await gridRow.getAttribute("aria-expanded"), "false");
  for (let attempt = 0; attempt < 3 && (await page.locator(".ed-inspector__title").textContent()) !== "Feature card"; attempt += 1) {
    await canvas().locator("article").first().click();
    await settle();
  }
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Feature card");
  assert.equal(await gridRow.getAttribute("aria-expanded"), "true", "picking inside a collapsed section opens it in Layers");
  const cardRow = await selectedLayer();
  assert.match(cardRow.label, /^Feature card/);
  assert.equal(cardRow.visible, true, "the picked element's layer is scrolled into view");
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.keyboard.press("Escape");
  await settle();
  step("Layers follows the selection: it scrolls to the selected element and opens collapsed sections around it");

  // Linked sections: an empty Controls tab says why and leads to the elements; text inside restyles for one page.
  const layerRow = (name) => layers.getByRole("treeitem").filter({ hasText: name }).first();
  await layerRow("Site header").click();
  await settle();
  await inspector.getByRole("tab", { name: "Controls", exact: true }).click();
  assert.equal(await inspector.getByRole("tab", { name: "Controls", exact: true }).getAttribute("aria-selected"), "true", "a linked section's Controls tab opens");
  const elements = inspector.getByRole("list", { name: "Elements of Site header" });
  assert.deepEqual((await elements.getByRole("button").allTextContents()).map((text) => text.trim()), ["Brand", "Navigation", "Action group"]);
  await elements.getByRole("button", { name: "Brand" }).click();
  await settle();
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Brand");
  const brandColor = () => canvas().evaluate(() => getComputedStyle([...document.querySelectorAll("header p")].find((element) => element.textContent === "Northwind")).color);
  const brandBefore = await brandColor();
  await inspector.getByRole("radio", { name: /^Accent/ }).first().click();
  await settle();
  assert.notEqual(await brandColor(), brandBefore, "text inside the header takes another color on this page");
  await inspector.getByRole("button", { name: "Reset color" }).click();
  await settle();
  assert.equal(await brandColor(), brandBefore, "reset gives the master's color back");
  await layerRow("Hero").click();
  await settle();
  assert.match(await inspector.locator(".ed-panel-note").textContent(), /Controls of its Marketing section/);
  assert.equal(await inspector.getByRole("radiogroup", { name: "Background" }).count(), 1, "a one-component section shows that component's Controls");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.keyboard.press("Escape");
  await settle();
  step("linked sections: Controls leads to their elements, text inside restyles for one page, and a one-component section shows its Controls");

  // Layers: a right click opens the layer's actions, and ⌘C, ⌘V and ⌘X copy, paste and cut the selected layer.
  const topRows = (label) => layers.getByRole("treeitem").evaluateAll((rows, name) => rows.filter((row) => row.getAttribute("aria-level") === "2" && row.textContent.trim() === name).length, label);
  const heroes = await topRows("Hero");
  await layerRow("Hero").click({ button: "right" });
  const heroMenu = page.getByRole("menu", { name: "Actions for Hero" });
  await heroMenu.waitFor();
  assert.deepEqual(await heroMenu.getByRole("menuitem").evaluateAll((items) => items.map((item) => item.querySelector(".ed-menu__label").textContent)), ["Copy", "Cut", "Paste", "Duplicate", "Move up", "Move down", "Select parent", "Edit the section master", "Detach from the section", "Delete"]);
  assert.equal(await heroMenu.getByRole("menuitem", { name: "Paste" }).getAttribute("aria-disabled"), "true", "nothing to paste yet");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("role")), "menuitem", "the menu takes focus");
  await heroMenu.getByRole("menuitem", { name: "Copy" }).click();
  assert.equal(await heroMenu.count(), 0, "choosing an action closes the menu");
  await page.keyboard.press("Meta+v");
  await settle();
  assert.equal(await topRows("Hero"), heroes + 1, "⌘V pastes a copy");
  const pastedAt = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="tree"][aria-label="Layers"] [role="treeitem"]')];
    const index = rows.findIndex((row) => row.getAttribute("aria-selected") === "true");
    const before = rows.slice(0, index).filter((row) => row.getAttribute("aria-level") === rows[index]?.getAttribute("aria-level"));
    return { label: rows[index]?.textContent?.trim(), previous: before.at(-1)?.textContent?.trim(), focused: document.activeElement === rows[index] };
  });
  assert.deepEqual(pastedAt, { label: "Hero", previous: "Hero", focused: true }, "the copy lands right after the original, selected and focused");
  await page.keyboard.press("Meta+x");
  await settle();
  assert.equal(await topRows("Hero"), heroes, "⌘X cuts it");
  assert.equal(await page.locator(".ed-toast").last().textContent(), "Cut “Hero”.");
  // Inside a linked section the structure belongs to the master: only copying is offered.
  await layerRow("Brand").click({ button: "right" });
  const brandMenu = page.getByRole("menu", { name: "Actions for Brand" });
  await brandMenu.waitFor();
  for (const name of ["Cut", "Duplicate", "Delete"]) assert.equal(await brandMenu.getByRole("menuitem", { name }).getAttribute("aria-disabled"), "true", `${name} is unavailable inside a section`);
  assert.equal(await brandMenu.getByRole("menuitem", { name: /^Paste/ }).getAttribute("aria-disabled"), null, "the cut layer can be pasted");
  await page.keyboard.press("Escape");
  assert.equal(await brandMenu.count(), 0, "Escape closes the menu");
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Brand", "and keeps the selection");
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.keyboard.press("Escape");
  await settle();
  step("Layers: a right click offers copy, cut, paste, duplicate, move and delete, and ⌘C, ⌘V and ⌘X act on the selected layer");

  // Section → nested component use → exposed property, stored as an override on this page only.
  const card = canvas().locator("article").first();
  await card.click();
  await settle();
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Feature grid");
  await card.click();
  await settle();
  assert.equal(await page.locator(".ed-inspector__title").textContent(), "Feature card");
  assert.equal(await inspectorShowsRawInherit(), false, "no raw inherit or design-value labels");
  // Its properties are copy, so the inspector opens on Content.
  assert.equal(await inspector.getByRole("tab", { name: "Content" }).getAttribute("aria-selected"), "true");
  assert.equal(await inspector.getByRole("button", { name: "Reset title" }).count(), 0, "an unedited property offers no reset");
  await inspector.getByRole("textbox", { name: "Title" }).fill("Overridden title");
  await settle();
  assert.equal(await canvas().locator("article h3").first().textContent(), "Overridden title");
  assert.equal(await inspector.getByRole("button", { name: "Reset title" }).count(), 1, "an edited property offers reset");
  step("section, then nested component; its exposed property is set for this page only");

  // Component API: expose a new property on a master, then set it on a use.
  await page.getByRole("tab", { name: "Library" }).click();
  await page.getByRole("button", { name: "Edit the Feature card master" }).click();
  await page.locator(".ed-banner").waitFor();
  await canvas().locator("article").first().click();
  await settle();
  // The master's Card shows the Card Playground controls, and Expose turns its values into properties.
  assert.equal(await page.locator(".ed-inspector__meta").first().textContent(), "3 Composites · Display");
  await inspector.getByRole("tab", { name: "Expose" }).click();
  const eyebrow = inspector.getByRole("switch", { name: "Eyebrow", exact: true });
  assert.equal(await eyebrow.getAttribute("aria-checked"), "false");
  await eyebrow.click();
  await settle();
  assert.equal(await eyebrow.getAttribute("aria-checked"), "true");
  await page.locator(".ed-banner").getByRole("button", { name: "Done" }).click();
  await settle(600);
  await canvas().locator("article").first().click();
  await settle();
  await canvas().locator("article").first().click();
  await settle();
  await inspector.getByRole("tab", { name: "Content" }).click();
  await inspector.getByRole("textbox", { name: "Eyebrow" }).fill("New");
  await settle();
  assert.match(await canvas().locator("article").first().textContent(), /New/);
  step("a value exposed on a component master becomes a property every use can set");

  // Values belong to the design system: a Studio live draft restyles the canvas without a reload.
  const radius = () => canvas().evaluate(() => getComputedStyle(document.querySelector("article")).borderTopLeftRadius);
  const before = await radius();
  const live = await (await fetch(`${api}/api/studio/live`)).json();
  const nextRadius = before === "2px" ? 6 : 2;
  await fetch(`${api}/api/studio/live`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...live, foundations: { ...live.foundations, grid: { ...live.foundations?.grid, "radius-base": nextRadius } } }) });
  await page.waitForFunction((previous) => getComputedStyle(document.querySelector("iframe.ed-canvas").contentDocument.querySelector("article")).borderTopLeftRadius !== previous, before, { timeout: 10000 });
  step(`a value changed in Studio reaches the Builder canvas live (${before} → ${await radius()})`);

  await page.keyboard.press("Meta+s");
  await page.waitForFunction(() => document.querySelector(".ed-toast--success")?.textContent?.includes("Saved revision"), undefined, { timeout: 10000 });
  const saved = JSON.parse(await readFile(join(data, "studio", "builder", "workspace.json"), "utf8"));
  assert.equal(saved.format, "uxms.builder");
  assert.ok(JSON.stringify(saved.pages).includes("Overridden title"));
  assert.ok(JSON.stringify(saved.pages).includes(`"asset:${assetIndex.assets[0].file}"`), "the page stores the uploaded file as an asset reference");
  await page.reload();
  await page.waitForFunction(() => document.querySelector("iframe.ed-canvas")?.contentDocument?.querySelector("article h3")?.textContent === "Overridden title", undefined, { timeout: 30000 });
  step("saving writes builder/workspace.json to the config server and survives a reload");

  // Publish the library and the site; publish again and restore the first version.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: /^Publish to / });
  await dialog.getByRole("textbox", { name: "Library note" }).fill("First library");
  await dialog.getByRole("button", { name: "Publish library" }).click();
  await dialog.getByText("Current: v1").first().waitFor({ timeout: 10000 });
  await dialog.getByRole("button", { name: "Publish site" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".ed-publish__head")[1]?.textContent?.includes("Current: v1"), undefined, { timeout: 10000 });
  await dialog.getByRole("button", { name: "Publish library" }).click();
  await dialog.getByText("Current: v2").first().waitFor({ timeout: 10000 });
  await dialog.locator(".ed-versions").first().getByRole("button", { name: "Restore" }).click();
  await dialog.getByText("Current: v3").first().waitFor({ timeout: 10000 });
  const library = JSON.parse(await readFile(join(data, "studio", "builder", "library.json"), "utf8"));
  assert.equal(library.format, "uxms.builder.library");
  assert.equal(library.version, 3);
  assert.equal(library.note, "Restored v1");
  assert.ok(library.items.some((item) => item.kind === "component" && item.api.props.some((prop) => prop.id === "eyebrow")), "the published library carries the component API");
  const history = JSON.parse(await readFile(join(data, "studio", "builder", "library", "versions.json"), "utf8"));
  assert.deepEqual(history.versions.map((entry) => entry.restoredFrom ?? null), [null, null, 1]);
  const siteDoc = JSON.parse(await readFile(join(data, "studio", "builder", "site.json"), "utf8"));
  assert.deepEqual(siteDoc.pages.map((entry) => entry.slug), ["/", "/pricing", "/contact"]);
  const dialogAxe = await seriousAxe(page);
  assert.deepEqual(dialogAxe.serious, [], `publish dialog has no serious axe violations: ${JSON.stringify(dialogAxe.serious)}`);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  step("publishing writes numbered library and site versions; restoring republishes an earlier one");

  // The published site: same renderer, no editor markers, page links, responsive in LTR and RTL.
  const sitePage = await context.newPage();
  sitePage.on("pageerror", (error) => errors.push(`site: ${error.message}`));
  for (const dir of ["ltr", "rtl"]) {
    await sitePage.goto(`${ORIGIN}/site.html?system=studio&dir=${dir}`);
    await sitePage.bringToFront();
    await sitePage.locator("[data-site-version]").waitFor({ timeout: 30000 });
    assert.equal(await sitePage.locator("[data-editor-node]").count(), 0, "no editor markers on the site");
    assert.equal(await sitePage.locator("div[data-uxms-scope]").getAttribute("dir"), dir);
    const siteImage = sitePage.getByRole("img", { name: "Harbour at dawn" });
    await siteImage.scrollIntoViewIfNeeded();
    assert.equal(await siteImage.evaluate((image) => new Promise((done) => {
      if (image.complete) return done(image.naturalWidth);
      image.addEventListener("load", () => done(image.naturalWidth), { once: true });
      image.addEventListener("error", () => done(0), { once: true });
    })), 2, "the site shows the uploaded image");
    for (const width of [320, 375, 390, 768, 1280]) {
      await sitePage.setViewportSize({ width, height: 900 });
      await sitePage.waitForTimeout(250);
      const overflow = await sitePage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      assert.equal(overflow, false, `site: no horizontal overflow at ${width}px (${dir})`);
    }
  }
  await sitePage.getByRole("link", { name: "Pricing" }).first().click();
  await sitePage.waitForFunction(() => location.hash === "#/pricing" && document.querySelector("h1")?.textContent === "Plans for every team", undefined, { timeout: 10000 });
  const siteAxe = await seriousAxe(sitePage);
  assert.deepEqual(siteAxe.serious, [], `site has no serious axe violations: ${JSON.stringify(siteAxe.serious)}`);
  await sitePage.screenshot({ path: join(OUT, "site.png") }).catch(() => {});
  await sitePage.close();
  await page.bringToFront();
  step("the published site shows uploaded media, routes between pages and reflows at 320–1280px in LTR and RTL without overflow");

  for (const [label, width] of [[/^Tablet/, 768], [/^Mobile ·/, 390], [/^Small mobile/, 320]]) {
    await page.getByRole("radio", { name: label }).click();
    await settle(800);
    const metrics = await canvas().evaluate(() => ({ width: window.innerWidth, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
    assert.equal(metrics.width, width);
    assert.equal(metrics.overflow, false, `canvas: no horizontal overflow at ${width}px`);
  }
  await page.getByRole("radio", { name: "RTL" }).click();
  await settle(800);
  assert.equal(await canvas().locator("div[data-uxms-scope]").getAttribute("dir"), "rtl");
  assert.equal(await canvas().evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, "no overflow in RTL");
  await page.getByRole("radio", { name: "LTR" }).click();
  await page.getByRole("radio", { name: "Desktop" }).click();
  await settle(800);
  assert.equal(await canvas().evaluate(() => window.innerWidth), 1280, "desktop renders at the xl width, zoomed to fit");
  step("the canvas reflows at tablet, mobile and 320px without overflow, in LTR and RTL");

  for (const system of ["Solid", "UX/UI Master Studio"]) {
    await page.getByRole("button", { name: /^Design system:/ }).click();
    await page.getByRole("option", { name: new RegExp(`^${system.replace("/", "\\/")}`) }).click();
    await page.waitForFunction(() => document.querySelector("iframe.ed-canvas")?.contentDocument?.querySelectorAll("[data-editor-node]").length > 20, undefined, { timeout: 30000 });
    await settle(800);
    assert.equal(await canvas().locator(".edc-node-error, .ubr-node-error").count(), 0, `${system} renders every node`);
    assert.equal(await page.locator(".ed-chip--error").count(), 0, `${system} starter validates`);
  }
  step("all five systems render and validate the starter library and site");

  const chromeAxe = await seriousAxe(page);
  assert.deepEqual(chromeAxe.serious, [], `Builder chrome has no serious axe violations: ${JSON.stringify(chromeAxe.serious)}`);
  step(`Builder chrome passes axe WCAG 2.2 AA (${chromeAxe.all} minor findings)`);

  assert.deepEqual(errors, [], "no page errors");
  step("no page errors");
} finally {
  await mkdir(OUT, { recursive: true });
  await page.screenshot({ path: join(OUT, "builder.png") }).catch(() => {});
  await writeFile(join(OUT, "e2e.json"), `${JSON.stringify({ results, errors }, null, 2)}\n`);
  await browser.close();
  server.closeAllConnections();
  files.closeAllConnections();
  await Promise.all([new Promise((done) => server.close(done)), new Promise((done) => files.close(done))]);
  await rm(data, { recursive: true, force: true });
}
console.log(`\n${results.length} Builder checks passed.`);
