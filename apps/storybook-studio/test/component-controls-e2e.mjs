import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";

/*
 * Component Playgrounds share the refined inspector: label left / value right at every panel width down to 320px,
 * one-row segments, real design values (never "inherit", "design value" or "Default ·"), swatch and shape triggers,
 * switches for booleans, inline reset only after an edit, save/reload, light and dark managers and no overflow.
 */
const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const WIDTHS = [320, 375, 440, 600];
const STORIES = {
  switch: "studio-2-primitives-switch--playground",
  alert: "studio-3-composites-alert--playground",
  button: "studio-2-primitives-button--playground",
  tabs: "studio-2-primitives-tabs--playground",
  table: "studio-4-complex-components-data-table--playground",
  spacing: "studio-1-foundations--spacing-and-sizes",
  stack: "studio-2-primitives-stack--playground",
  inline: "studio-2-primitives-inline--playground",
  tooltip: "studio-2-primitives-tooltip--playground",
};
/** Figma-style icon controls are checked at the narrowest, a common and a very wide panel. */
const ICON_WIDTHS = [320, 440, 1600];
const BANNED = /\binherit\b|design value|Default ·/i;
const browser = await chromium.launch();
const passed = [];

async function open(page, story, globals = "") {
  await page.goto(`${origin}/?path=/story/${story}${globals ? `&globals=${globals}` : ""}`);
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 30000 });
  return { panel, controls: panel.getByTestId("designer-controls").first() };
}

/** Text a sighted user can read: everything except visually hidden accessible descriptions. */
function visibleText(root) {
  return root.evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement?.closest(".designer-visually-hidden") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    let text = "";
    while (walker.nextNode()) {
      const node = walker.currentNode;
      text += ` ${node.parentElement?.closest('[data-inherit-option] .designer-auto-value') ? node.textContent.replace(/\binherit\b/i, "") : node.textContent}`;
    }
    return text;
  });
}

/** Geometry of every field row: label beside value, one-row segments, untruncated triggers, no overflow. */
async function assertLayout(controls, context) {
  const report = await controls.evaluate(root => {
    const problems = [];
    if (root.scrollWidth > root.clientWidth + 1) problems.push(`panel overflows (${root.scrollWidth} > ${root.clientWidth})`);
    for (const row of root.querySelectorAll(".designer-field")) {
      const label = row.querySelector(":scope > .designer-label");
      const control = row.querySelector(".designer-editor-control > *");
      if (!label || !control) continue;
      const name = label.textContent;
      const l = label.getBoundingClientRect();
      const c = control.getBoundingClientRect();
      if (row.dataset.fullRow) {
        if (l.bottom > c.top + 0.5) problems.push(`${name}: full-row label overlaps its value`);
      } else {
        if (l.right > c.left + 0.5) problems.push(`${name}: label is not left of its value`);
        if (Math.abs((l.top + l.height / 2) - (c.top + c.height / 2)) > 2) problems.push(`${name}: label and value are not on one row`);
      }
      if (row.scrollWidth > row.clientWidth + 1) problems.push(`${name}: row overflows`);
      const segments = row.querySelector(".designer-segments");
      if (segments) {
        const tops = new Set([...segments.querySelectorAll(".designer-segment")].map(segment => Math.round(segment.getBoundingClientRect().top)));
        const columns = Number(segments.dataset.columns);
        const expectedRows = columns ? Math.ceil(segments.querySelectorAll(".designer-segment").length / columns) : 1;
        if (tops.size !== expectedRows) problems.push(`${name}: segments occupy ${tops.size} rows, expected ${expectedRows}`);
        for (const segment of segments.querySelectorAll(".designer-segment")) {
          if (segment.scrollWidth > segment.clientWidth + 1) problems.push(`${name}: segment "${segment.textContent}" is truncated`);
        }
        if (!columns && Math.round(segments.getBoundingClientRect().height) !== 40) problems.push(`${name}: segments are ${segments.getBoundingClientRect().height}px high`);
      }
      const value = row.querySelector(".designer-floating-select-value");
      if (value && value.scrollWidth > value.clientWidth + 1 && row.querySelector(".designer-shape-glyph, .designer-floating-option-swatch")) problems.push(`${name}: trigger "${value.textContent}" is truncated`);
    }
    return problems;
  });
  assert.deepEqual(report, [], `${context}: ${report.join("; ")}`);
}

async function assertAtWidths(controls, context, widths = WIDTHS) {
  for (const width of widths) {
    await controls.evaluate((root, width) => { root.style.width = `${width}px`; root.style.maxWidth = "none"; }, width);
    await assertLayout(controls, `${context} @ ${width}px`);
  }
  await controls.evaluate(root => { root.style.removeProperty("width"); root.style.removeProperty("max-width"); });
  await assertLayout(controls, `${context} @ natural width`);
}

/** Args round-trip through the preview before the manager re-renders, so wait for the trigger text. */
async function triggerText(locator, text) {
  await locator.filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) }).waitFor({ timeout: 10000 });
  return text;
}

async function choose(controls, name, option) {
  const trigger = controls.getByRole("combobox", { name, exact: true });
  await trigger.click();
  await controls.page().getByRole("option", { name: option }).click();
  return trigger;
}

async function axeScan(page, selector, context) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(async selector => window.axe.run(selector, { rules: { region: { enabled: false } } }), selector);
  assert.deepEqual(result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(" ")) })), [], `${context}: axe violations`);
}

try {
  for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: scheme });

    // Switch: swatch tone, token-only shape, short-label size segments, switches, edit → reset → save → reload.
    let { panel, controls } = await open(page, STORIES.switch);
    const surface = await panel.evaluate(element => getComputedStyle(element).getPropertyValue("--studio-surface").trim());
    assert.equal(surface, scheme === "dark" ? "#172033" : "#f7f9ff", `${scheme} manager theme reaches the panel`);
    const tone = controls.getByRole("combobox", { name: "Tone", exact: true });
    assert.equal((await tone.innerText()).trim(), "Accent");
    assert.equal(await tone.locator(".designer-floating-option-swatch").count(), 1, "Tone trigger shows its swatch");
    assert.match(await tone.getAttribute("title"), /^Accent · semantic\.color\.accent\.bg · #/);
    const shape = controls.getByRole("combobox", { name: "Shape", exact: true });
    assert.equal(await shape.locator(".designer-floating-select-value").innerText(), "Pill");
    assert.equal(await shape.locator(".designer-auto-value").innerText(), "Auto");
    assert.equal(await shape.getAttribute("title"), "Design value · component.switch.radius · 9999px");
    assert.equal(await shape.locator(".designer-shape-glyph").count(), 1);
    assert.equal(await controls.getByRole("radiogroup", { name: "Size", exact: true }).getByRole("radio", { name: "Medium", exact: true }).isChecked(), true);
    assert.equal(await controls.getByRole("switch", { name: "Selected", exact: true }).getAttribute("aria-checked"), "false");
    assert.equal(await controls.getByRole("switch", { name: "Disabled", exact: true }).count(), 1);
    assert.equal(await controls.getByRole("textbox", { name: "Label", exact: true }).count(), 0, "Content fields belong to the Content panel");
    assert.doesNotMatch(await visibleText(panel), BANNED);
    assert.equal(await controls.locator(".designer-field > .designer-hint").count(), 0, "Designers see no hint paragraphs");
    await assertAtWidths(controls, `${scheme} Switch`);
    await shape.click();
    const shapeSearch = page.getByRole("searchbox", { name: "Find Shape", exact: true });
    await shapeSearch.fill("clip");
    assert.ok(await page.getByRole("option").count() >= 3, "Shape search matches token names");
    assert.equal(await page.getByRole("option").first().locator(".designer-shape-glyph").count(), 1);
    await shapeSearch.press("Escape");
    assert.equal(await shape.evaluate(element => element === document.activeElement), true, "Escape restores trigger focus");
    await choose(controls, "Tone", /^Danger/);
    await triggerText(tone, "Danger");
    const resetTone = controls.getByRole("button", { name: "Reset tone", exact: true });
    await resetTone.waitFor();
    await resetTone.click();
    await resetTone.waitFor({ state: "detached" });
    await triggerText(tone, "Accent");
    await controls.getByRole("radiogroup", { name: "Size", exact: true }).getByRole("radio", { name: "Large", exact: true }).click();
    await controls.getByRole("button", { name: "Reset size", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Save changes", exact: true }).click();
    await panel.getByRole("button", { name: "Save changes", exact: true }).waitFor({ state: "detached" });
    ({ panel, controls } = await open(page, STORIES.switch));
    await page.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-label="Size"] input[aria-label="Large"]')?.checked === true, undefined, { timeout: 15000 });
    await controls.getByRole("button", { name: "Reset size", exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-label="Size"] input[aria-label="Medium"]')?.checked === true);
    await panel.getByRole("button", { name: "Save changes", exact: true }).click();
    await panel.getByRole("button", { name: "Save changes", exact: true }).waitFor({ state: "detached" });
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Switch panel`);

    // Content panel: schema content fields appear there (and only there), with a real height.
    await page.getByRole("tab", { name: "Addons" }).click();
    await page.getByRole("button", { name: "Content", exact: true }).or(page.getByRole("link", { name: "Content", exact: true })).first().click();
    const content = page.locator('[data-testid="designer-controls-panel"]:visible');
    await content.getByRole("textbox", { name: "Label", exact: true }).waitFor();
    assert.equal(await content.getByRole("textbox", { name: "Description", exact: true }).count(), 1);
    assert.ok((await content.boundingBox()).height > 200, "The Content panel fills the addon area");
    assert.equal(await content.getByRole("combobox", { name: "Tone", exact: true }).count(), 0);
    await page.getByRole("tab", { name: "Addons" }).click();
    await page.getByRole("button", { name: "Controls", exact: true }).or(page.getByRole("link", { name: "Controls", exact: true })).first().click();

    // Alert: one-row segments, long enum as dropdown, icon pack/weight dropdowns.
    ({ panel, controls } = await open(page, STORIES.alert));
    assert.equal(await controls.getByRole("radiogroup", { name: "Message style", exact: true }).getByRole("radio", { name: "Subtle", exact: true }).isChecked(), true);
    assert.equal((await controls.getByRole("combobox", { name: "Message status", exact: true }).innerText()).trim(), "Info");
    assert.equal((await controls.getByRole("combobox", { name: "Shape", exact: true }).innerText()).trim(), "Medium round · 8px");
    assert.equal(await controls.getByRole("switch", { name: "Dismissible", exact: true }).count(), 1);
    assert.doesNotMatch(await visibleText(panel), BANNED);
    await assertAtWidths(controls, `${scheme} Alert`);

    // Button: component style segments, icon alias selector with glyphs and in-menu search.
    ({ panel, controls } = await open(page, STORIES.button));
    assert.equal(await controls.getByRole("radiogroup", { name: "Variant", exact: true }).getByRole("radio", { name: "Solid", exact: true }).isChecked(), true);
    await controls.getByRole("switch", { name: "Leading Icon", exact: true }).click();
    const leading = controls.getByRole("combobox", { name: "Leading Icon Selector", exact: true });
    assert.equal((await leading.innerText()).trim(), "Plus");
    await leading.click();
    await page.getByRole("searchbox", { name: "Find Leading Icon Selector", exact: true }).fill("star");
    const star = page.getByRole("option", { name: /^Star/ }).first();
    assert.equal(await star.locator(".uxms-icon").count(), 1, "Icon options show their glyph");
    await star.click();
    await leading.locator(".uxms-icon").waitFor();
    await controls.getByRole("button", { name: "Reset leading icon selector", exact: true }).click();
    await triggerText(leading, "Plus");
    assert.doesNotMatch(await visibleText(panel), BANNED);
    await assertAtWidths(controls, `${scheme} Button`);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Button panel`);

    // Tabs and Data table: segments, switches, dropdowns and the numeric step input.
    ({ panel, controls } = await open(page, STORIES.tabs));
    assert.equal(await controls.getByRole("radiogroup", { name: "Tab style", exact: true }).getByRole("radio", { name: "Line", exact: true }).isChecked(), true);
    assert.equal(await controls.getByRole("switch", { name: "Adaptive", exact: true }).getAttribute("aria-checked"), "true");
    assert.doesNotMatch(await visibleText(panel), BANNED);
    await assertAtWidths(controls, `${scheme} Tabs`);
    ({ panel, controls } = await open(page, STORIES.table));
    assert.equal(await controls.getByRole("switch", { name: "Sticky header", exact: true }).getAttribute("aria-checked"), "true");
    assert.equal(await controls.getByRole("radiogroup", { name: "Row density", exact: true }).getByRole("radio", { name: "Comfortable", exact: true }).isChecked(), true);
    assert.equal(await controls.getByRole("spinbutton", { name: "Rows per page", exact: true }).count(), 1);
    assert.doesNotMatch(await visibleText(panel), BANNED);
    await assertAtWidths(controls, `${scheme} Data table`);

    // Spacing foundation: token-bound numeric rows show the design value with a px unit (see foundations-e2e.mjs for editing).
    ({ panel, controls } = await open(page, STORIES.spacing));
    assert.equal(await controls.getByRole("spinbutton", { name: "Space 4", exact: true }).inputValue(), "16");
    assert.equal(await controls.getByRole("spinbutton", { name: "Medium height", exact: true }).inputValue(), "40");
    await assertAtWidths(controls, `${scheme} Spacing`);
    for (const [name, glyph] of [["Space 4", "gap"], ["Small height", "size"]]) {
      assert.equal(await controls.getByRole("spinbutton", { name, exact: true }).locator("xpath=..").locator(`svg[data-glyph="${glyph}"]`).count(), 1, `${name} has its leading ${glyph} glyph`);
    }

    // Figma-style icon controls: Stack (align + gap), Inline (axis-aware align/justify/wrap), Button (hug/fill), Tooltip (placement).
    const preview = page.frameLocator("#storybook-preview-iframe");
    const glyphIds = locator => locator.locator("svg.designer-glyph").evaluateAll(svgs => svgs.map(svg => svg.getAttribute("data-glyph")));
    const checkedName = group => group.evaluate(element => element.querySelector("input:checked")?.getAttribute("aria-label"));
    ({ panel, controls } = await open(page, STORIES.stack));
    let align = controls.getByRole("radiogroup", { name: "Align", exact: true });
    assert.deepEqual(await glyphIds(align), ["align-x-start", "align-x-center", "align-x-end", "align-x-stretch"]);
    assert.equal(await checkedName(align), "Stretch width", "the design default is selected");
    for (const name of ["Align left", "Align horizontal center", "Align right", "Stretch width"]) {
      const radio = align.getByRole("radio", { name, exact: true });
      assert.equal(await radio.locator("xpath=..").getAttribute("title"), name, `${name} is also the tooltip`);
      assert.equal((await radio.locator("xpath=..").innerText()).trim(), "", `${name} shows an icon, not text`);
    }
    assert.doesNotMatch(await visibleText(panel), BANNED);
    await assertAtWidths(controls, `${scheme} Stack icons`, ICON_WIDTHS);
    // Glyph non-text contrast against the segment surface, and the selected glyph against the selected fill.
    const contrast = await align.evaluate(group => {
      const channels = text => text.match(/[\d.]+/g).map(Number);
      const over = (top, bottom) => { const a = top[3] ?? 1; return [0, 1, 2].map(i => top[i] * a + bottom[i] * (1 - a)); };
      const luminance = rgb => { const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
      const surface = getComputedStyle(group).getPropertyValue("--studio-surface").trim() || getComputedStyle(group.closest(".designer-controls-panel") ?? document.body).getPropertyValue("--studio-surface").trim();
      const surfaceRgb = surface.startsWith("#") ? [1, 3, 5].map(i => parseInt(surface.slice(i, i + 2), 16)) : channels(surface);
      const segmentBackground = over(channels(getComputedStyle(group).backgroundColor), surfaceRgb);
      const idle = group.querySelector(".designer-segment:not(:has(input:checked)) svg");
      const selected = group.querySelector(".designer-segment:has(input:checked)");
      return {
        idle: ratio(channels(getComputedStyle(idle).color), segmentBackground),
        selected: ratio(channels(getComputedStyle(selected.querySelector("svg")).color), channels(getComputedStyle(selected).backgroundColor)),
      };
    });
    assert.ok(contrast.idle >= 3, `${scheme}: idle glyph contrast ${contrast.idle.toFixed(2)}:1 is at least 3:1`);
    assert.ok(contrast.selected >= 3, `${scheme}: selected glyph contrast ${contrast.selected.toFixed(2)}:1 is at least 3:1`);
    // Forced colors: the selected icon segment keeps a distinct system-color fill.
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await align.evaluate(group => {
      const idle = getComputedStyle(group.querySelector(".designer-segment:not(:has(input:checked))"));
      const selected = getComputedStyle(group.querySelector(".designer-segment:has(input:checked)"));
      return { idleBackground: idle.backgroundColor, selectedBackground: selected.backgroundColor, selectedColor: selected.color };
    });
    await page.emulateMedia({ forcedColors: "none" });
    assert.notEqual(forced.selectedBackground, forced.idleBackground, `${scheme}: selected icon segment is visible in forced colors`);
    assert.notEqual(forced.selectedColor, forced.selectedBackground, `${scheme}: selected glyph differs from its fill in forced colors`);
    // Keyboard: native radio arrows move the selection and the focused segment shows a ring.
    await align.getByRole("radio", { name: "Align left", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    await align.locator('input[aria-label="Align horizontal center"]:checked').waitFor({ state: "attached", timeout: 10000 });
    assert.equal(await align.getByRole("radio", { name: "Align horizontal center", exact: true }).locator("xpath=..").evaluate(label => getComputedStyle(label).outlineStyle), "solid", "focused segment has a visible ring");
    await controls.getByRole("button", { name: "Reset align", exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-stack") && getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack")).alignItems === "center");
    await controls.getByRole("button", { name: "Reset align", exact: true }).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack")).alignItems === "stretch");
    // Gap: px first then the token; chevrons and arrow keys step through approved tokens and the canvas follows.
    const gap = controls.getByRole("combobox", { name: "Gap", exact: true });
    assert.equal(await gap.locator('svg[data-glyph="gap"]').count(), 1);
    const gapPx = async () => Number((await gap.textContent()).trim().split(" · ")[0]);
    const stackGap = () => preview.locator(".uxms-stack").first().evaluate(element => parseFloat(getComputedStyle(element).rowGap));
    assert.match((await gap.textContent()).trim(), /^\d+ · inset\.md$/);
    assert.match((await gap.innerText()).trim(), /^\d+ · inset\.md$/, "the token is visible at the default panel width");
    const designGap = await gapPx();
    assert.equal(await stackGap(), designGap, "the canvas shows the design gap");
    await controls.getByRole("button", { name: "Increase gap", exact: true }).click();
    await gap.filter({ hasText: /inset\.lg$/ }).waitFor();
    await page.waitForFunction(px => parseFloat(getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack")).rowGap) === px, await gapPx());
    assert.ok(await gapPx() > designGap);
    await gap.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await gap.filter({ hasText: /inset\.sm$/ }).waitFor();
    await page.waitForFunction(px => parseFloat(getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack")).rowGap) === px, await gapPx());
    await gap.click();
    assert.ok(await page.getByRole("option").count() >= 5, "the dropdown still opens for picking");
    await page.keyboard.press("Escape");
    await controls.getByRole("button", { name: "Reset gap", exact: true }).click();
    await gap.filter({ hasText: /inset\.md$/ }).waitFor();
    await page.waitForFunction(px => parseFloat(getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack")).rowGap) === px, designGap);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Stack panel`);

    ({ panel, controls } = await open(page, STORIES.inline));
    assert.deepEqual(await glyphIds(controls.getByRole("radiogroup", { name: "Align", exact: true })), ["align-y-start", "align-y-center", "align-y-end", "align-y-stretch"], "a row aligns on the vertical axis");
    const justify = controls.getByRole("radiogroup", { name: "Justify", exact: true });
    assert.deepEqual(await glyphIds(justify), ["justify-x-start", "justify-x-center", "justify-x-end", "justify-x-between"]);
    assert.deepEqual(await glyphIds(controls.getByRole("radiogroup", { name: "Wrap", exact: true })), ["wrap-off", "wrap-on"]);
    assert.equal(await checkedName(controls.getByRole("radiogroup", { name: "Wrap", exact: true })), "Wrap");
    assert.equal(await controls.getByRole("switch").count(), 0, "booleans with icons are not switches");
    await justify.getByRole("radio", { name: "Space between", exact: true }).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-inline")).justifyContent === "space-between");
    await controls.getByRole("radiogroup", { name: "Wrap", exact: true }).getByRole("radio", { name: "No wrap", exact: true }).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-inline")).flexWrap === "nowrap");
    await assertAtWidths(controls, `${scheme} Inline icons`, ICON_WIDTHS);
    await controls.getByRole("button", { name: "Reset justify", exact: true }).click();
    await controls.getByRole("button", { name: "Reset wrap", exact: true }).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-inline")).flexWrap === "wrap");

    ({ panel, controls } = await open(page, STORIES.button));
    const fill = controls.getByRole("radiogroup", { name: "Width Behavior", exact: true });
    assert.deepEqual(await glyphIds(fill), []);
    assert.equal(await checkedName(fill), "Hug Content");
    const buttonWidth = () => preview.locator(".uxms-button").first().evaluate(element => element.getBoundingClientRect().width);
    const hugWidth = await buttonWidth();
    await fill.getByRole("radio", { name: "Fill Container", exact: true }).click();
    await page.waitForFunction(width => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").getBoundingClientRect().width > width + 40, hugWidth);
    await controls.getByRole("button", { name: "Reset width behavior", exact: true }).click();
    await page.waitForFunction(width => Math.abs(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").getBoundingClientRect().width - width) < 1, hugWidth);

    ({ panel, controls } = await open(page, STORIES.tooltip));
    const placement = controls.getByRole("radiogroup", { name: "Placement", exact: true });
    assert.deepEqual(await glyphIds(placement), ["place-top", "place-bottom", "place-start", "place-end"]);
    for (const name of ["Place above", "Place below", "Place at start", "Place at end"]) assert.equal(await placement.getByRole("radio", { name, exact: true }).count(), 1);
    await assertAtWidths(controls, `${scheme} Tooltip icons`, ICON_WIDTHS);

    // Right-to-left: start/end glyphs mirror (and swap their physical names); neutral glyphs do not.
    ({ panel, controls } = await open(page, STORIES.stack, "uxmsDir:rtl"));
    align = controls.getByRole("radiogroup", { name: "Align", exact: true });
    const transforms = await align.locator("svg.designer-glyph").evaluateAll(svgs => svgs.map(svg => [svg.getAttribute("data-glyph"), getComputedStyle(svg).transform]));
    const mirrored = transform => /^matrix\(-1,/.test(transform);
    assert.deepEqual(transforms.map(([glyph, transform]) => [glyph, mirrored(transform)]), [["align-x-start", true], ["align-x-center", false], ["align-x-end", true], ["align-x-stretch", false]]);
    assert.equal(await align.getByRole("radio", { name: "Align right", exact: true }).count(), 1, "start is physically right in RTL");
    await align.getByRole("radio", { name: "Align right", exact: true }).click();
    await page.waitForFunction(() => { const stack = document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-stack"); const card = stack.firstElementChild.getBoundingClientRect(); return getComputedStyle(stack).direction === "rtl" && getComputedStyle(stack).alignItems.endsWith("start") && Math.abs(card.right - stack.getBoundingClientRect().right) < 1; });
    await assertAtWidths(controls, `${scheme} Stack icons RTL`, ICON_WIDTHS);
    await page.close();
    passed.push(scheme);
  }
  console.log(`PASS Component Controls (${passed.join(", ")}): one-row label/value fields at ${WIDTHS.join("/")}px and natural width, one-row segments, swatch tone and token-only shape triggers, icon glyph search, switches, Figma-style icon segments (align, justify, wrap, hug/fill, placement) at 320/440/1600px with 3:1 glyph contrast, forced-colors fill, RTL mirroring and gap stepping that moves the canvas, real design values, edit → reset → save → reload, Content panel isolation and axe-clean panels.`);
} finally {
  await browser.close();
}
