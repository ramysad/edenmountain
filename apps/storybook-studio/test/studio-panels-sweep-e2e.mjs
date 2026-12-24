import { chromium } from "playwright";
import axe from "axe-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/*
 * Studio-wide Controls sweep: opens every Studio story (Overview, levels 1-6, Quality) in the manager and checks the
 * Controls panel (and the Content panel when the story has content args) against the inspector standard.
 *   STORYBOOK_URL        manager origin (default http://127.0.0.1:6006)
 *   UXMS_STORY_FILTER    regular expression matched against the story id
 *   UXMS_SWEEP_OUT       report folder (default os tmp / uxms-sweep)
 *   UXMS_SWEEP_AXE=all   run axe on every story instead of the representative subset
 */
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const filter = process.env.UXMS_STORY_FILTER ? new RegExp(process.env.UXMS_STORY_FILTER) : undefined;
const outDir = process.env.UXMS_SWEEP_OUT ?? join(process.env.TMPDIR ?? "/private/tmp", "uxms-sweep");
const BANNED = [/\binherit\b/i, /design value/i, /Default ·/, /\[object Object\]/, /\bundefined\b/, /\bNaN\b/];
const IGNORED_CONSOLE = /favicon|Download the React DevTools|ResizeObserver loop|net::ERR_ABORTED|\[vite\]|HMR/i;

const index = await (await fetch(`${origin}/index.json`)).json();
let stories = Object.values(index.entries).filter(entry => entry.type === "story" && entry.id.startsWith("studio-") && (!filter || filter.test(entry.id)));
const total = stories.length;
const axeAll = process.env.UXMS_SWEEP_AXE === "all";
let everyFifth = 0;
const axeIds = new Set(stories.filter(entry => {
  if (entry.id.startsWith("studio-1-foundations")) return true;
  return everyFifth++ % 5 === 0;
}).map(entry => entry.id));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
let consoleErrors = [];
// The optional config server (port 6010) is not part of a plain Storybook run; its refused health check is environmental.
page.on("console", message => {
  if (message.type() !== "error" || IGNORED_CONSOLE.test(message.text())) return;
  if (/ERR_CONNECTION_REFUSED/.test(message.text()) && /:6010\//.test(message.location().url)) return;
  consoleErrors.push(message.text().slice(0, 300));
});
page.on("pageerror", error => consoleErrors.push(`pageerror: ${error.message.slice(0, 300)}`));

/** Runs in the page: returns issue strings for the visible designer panel. */
function inspectPanel(banned) {
  const panel = [...document.querySelectorAll('[data-testid="designer-controls-panel"]')].find(element => element.offsetParent !== null);
  if (!panel) return { missing: true, issues: [] };
  const issues = [];
  const add = (type, detail) => issues.push({ type, detail });
  const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT, {
    acceptNode: node => node.parentElement?.closest(".designer-visually-hidden, script, style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  let text = "";
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const requestedInheritance = node.parentElement?.closest('[data-inherit-option] .designer-floating-select-value');
    text += ` ${requestedInheritance ? node.textContent.replace(/\binherit\b/i, "") : node.textContent}`;
  }
  for (const [source, flags] of banned) {
    const match = new RegExp(source, flags).exec(text);
    if (match) add("banned-text", `"${match[0]}" in …${text.slice(Math.max(0, match.index - 40), match.index + 40).replace(/\s+/g, " ")}…`);
  }
  const scroller = panel.querySelector(".designer-controls-scroll") ?? panel;
  if (scroller.scrollWidth > scroller.clientWidth + 1) add("horizontal-overflow", `scroll ${scroller.scrollWidth} > client ${scroller.clientWidth}`);
  if (panel.scrollWidth > panel.clientWidth + 1) add("horizontal-overflow", `panel ${panel.scrollWidth} > ${panel.clientWidth}`);
  for (const row of panel.querySelectorAll(".designer-field")) {
    const label = row.querySelector(":scope > .designer-label");
    const control = row.querySelector(".designer-editor-control > *");
    if (!label || !control) continue;
    const name = label.textContent.trim();
    const l = label.classList.contains("designer-visually-hidden") ? undefined : label.getBoundingClientRect();
    const c = control.getBoundingClientRect();
    if (!c.width) continue;
    if (/^[a-z]/.test(name)) add("raw-label", `"${name}" is a raw property key, not a human label`);
    if (l?.width && row.dataset.fullRow) {
      if (l.bottom > c.top + 0.5) add("row-layout", `${name}: full-row label overlaps its value`);
    } else if (l?.width && l.right > c.left + 0.5) add("row-layout", `${name}: label not left of its value`);
    else if (l?.width && Math.abs((l.top + l.height / 2) - (c.top + c.height / 2)) > 2 && !row.querySelector("textarea, .designer-json, .designer-editor-panel, .designer-icon-grid")) add("row-layout", `${name}: label and control on different rows`);
    if (row.scrollWidth > row.clientWidth + 1) add("row-overflow", `${name}: row ${row.scrollWidth} > ${row.clientWidth}`);
    const segments = row.querySelector(".designer-segments");
    if (segments) {
      const tops = new Set([...segments.querySelectorAll(".designer-segment")].map(segment => Math.round(segment.getBoundingClientRect().top)));
      const columns = Number(segments.dataset.columns);
      const expectedRows = columns ? Math.ceil(segments.querySelectorAll(".designer-segment").length / columns) : 1;
      if (tops.size !== expectedRows) add("segments-wrap", `${name}: ${tops.size} rows, expected ${expectedRows}`);
      for (const segment of segments.querySelectorAll(".designer-segment")) if (segment.scrollWidth > segment.clientWidth + 1) add("truncated", `${name}: segment "${segment.textContent}"`);
    }
  }
  for (const value of panel.querySelectorAll(".designer-floating-select-value")) {
    if (value.scrollWidth > value.clientWidth + 1) add("truncated", `trigger "${value.textContent}"`);
  }
  const icons = { generic: [], total: 0 };
  for (const heading of panel.querySelectorAll(".designer-category")) {
    icons.total += 1;
    if (!heading.querySelector("svg")) add("category-icon", `"${heading.textContent.trim()}" has no icon`);
    else if (heading.dataset.icon === "generic") icons.generic.push(heading.textContent.trim());
  }
  return { issues, fields: panel.querySelectorAll(".designer-field").length, categories: icons };
}

/** Selects a manager panel by name: its tab when visible, otherwise through the "Addons" overflow menu; false when absent. */
async function selectPanel(name) {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.count() && await tab.first().isVisible()) { await tab.first().click({ timeout: 8000 }); return true; }
  const addons = page.getByRole("tab", { name: "Addons", exact: true });
  if (!(await addons.count())) return false;
  await addons.first().click({ timeout: 8000 });
  const item = page.getByRole("button", { name, exact: true }).or(page.getByRole("link", { name, exact: true })).first();
  if (!(await item.waitFor({ timeout: 1500 }).then(() => true, () => false))) { await page.keyboard.press("Escape"); return false; }
  await item.click({ timeout: 8000 });
  return true;
}

/** Waits until the visible panel stops growing: field and category counts equal on two polls 300ms apart. */
async function settle() {
  let last = "";
  for (let attempt = 0; attempt < 30; attempt++) {
    const signature = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('[data-testid="designer-controls-panel"]')].find(element => element.offsetParent !== null);
      return panel ? `${panel.querySelectorAll(".designer-field").length}/${panel.querySelectorAll(".designer-category").length}/${panel.textContent.length}` : "";
    });
    if (signature && signature === last) return;
    last = signature;
    await page.waitForTimeout(300);
  }
}

const results = [];
for (const [position, story] of stories.entries()) {
  consoleErrors = [];
  const record = { id: story.id, issues: [], genericCategories: [], panels: [] };
  for (let attempt = 0; attempt < 2; attempt++) try {
    record.issues.length = 0; record.panels.length = 0; record.genericCategories.length = 0;
    await page.goto(`${origin}/?path=/story/${story.id}`);
    await selectPanel("Controls");
    await settle();
    const controls = await page.evaluate(inspectPanel, BANNED.map(rx => [rx.source, rx.flags]));
    if (controls.missing) record.issues.push({ type: "no-panel", detail: "Controls panel did not render" });
    else {
      record.panels.push({ name: "Controls", fields: controls.fields });
      record.issues.push(...controls.issues);
      record.genericCategories.push(...controls.categories.generic);
    }
    if (await selectPanel("Content")) {
      await settle();
      const content = await page.evaluate(inspectPanel, BANNED.map(rx => [rx.source, rx.flags]));
      if (!content.missing && content.fields) {
        record.panels.push({ name: "Content", fields: content.fields });
        record.issues.push(...content.issues.map(issue => ({ ...issue, detail: `[Content] ${issue.detail}` })));
      }
      await selectPanel("Controls");
    }
    if (axeAll || axeIds.has(story.id)) {
      await page.evaluate(axe.source);
      const result = await page.evaluate(() => window.axe.run('[data-testid="designer-controls-panel"]', { rules: { region: { enabled: false } } }));
      for (const violation of result.violations) record.issues.push({ type: "axe", detail: `${violation.id}: ${violation.nodes.slice(0, 2).map(node => node.target.join(" ")).join(" | ")}` });
      record.axe = true;
    }
    break;
  } catch (error) {
    // One retry absorbs a slow first paint; a second failure is a real finding.
    if (attempt === 1) record.issues.push({ type: "sweep-error", detail: String(error.message).split("\n")[0] });
    else consoleErrors = [];
  }
  for (const message of consoleErrors) record.issues.push({ type: "console-error", detail: message });
  results.push(record);
  if (record.issues.length) console.log(`✗ ${story.id}: ${record.issues.map(issue => `${issue.type} ${issue.detail}`).join(" || ").slice(0, 400)}`);
  else process.stdout.write(`. ${position + 1}/${total}\r`);
}
await browser.close();

const counts = {};
for (const record of results) for (const issue of record.issues) counts[issue.type] = (counts[issue.type] ?? 0) + 1;
const failing = results.filter(record => record.issues.length);
const generic = results.filter(record => record.genericCategories.length);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "studio-panels-sweep.json"), JSON.stringify({ origin, stories: results.length, counts, results }, null, 2));
writeFileSync(join(outDir, "studio-panels-sweep.md"), [
  `# Studio panels sweep`, ``, `${results.length} stories, ${failing.length} with issues, ${results.filter(record => record.axe).length} axe-scanned.`, ``,
  `| Issue | Count |`, `|---|---|`, ...Object.entries(counts).map(([type, count]) => `| ${type} | ${count} |`), ``,
  ...failing.flatMap(record => [`## ${record.id}`, ...record.issues.map(issue => `- ${issue.type}: ${issue.detail}`), ``]),
  `## Categories using the generic icon`, ...generic.map(record => `- ${record.id}: ${record.genericCategories.join(", ")}`), ``,
].join("\n"));
console.log(`\nSweep: ${results.length} stories, ${failing.length} with issues. Counts: ${JSON.stringify(counts)}. Generic-icon categories on ${generic.length} stories. Report: ${outDir}`);
process.exit(failing.length ? 1 : 0);
