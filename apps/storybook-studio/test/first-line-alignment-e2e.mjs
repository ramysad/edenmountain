// Leading controls and icons centre on the first line of their label, not on the wrapped label block,
// and stay no taller than that line (CONTROLS-STANDARD "Leading icon and control alignment").
import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const LONG = "Send me a weekly summary of every comment and mention and status change across my projects";

const cases = [
  ...["sm", "md", "lg"].map(size => ({
    name: `checkbox ${size}`,
    story: "studio-2-primitives-checkbox--playground",
    args: `label:${encodeURIComponent(LONG)};size:${size};selected:!true`,
    lead: ".uxms-checkbox__box",
    text: ".uxms-checkbox__label",
  })),
  {
    name: "disclosure",
    story: "studio-2-primitives-disclosure--playground",
    args: `label:${encodeURIComponent(LONG)}`,
    lead: ".uxms-disclosure__chevron",
    text: ".uxms-disclosure__label",
  },
  {
    name: "breadcrumb separator",
    story: "studio-2-primitives-breadcrumb--playground",
    args: "",
    lead: ".uxms-breadcrumb__item:nth-child(2) .uxms-breadcrumb__separator",
    text: ".uxms-breadcrumb__item:nth-child(2) .uxms-breadcrumb__link",
    minLines: 1,
  },
  ...["sm", "md", "lg"].map(size => ({
    name: `context menu item icon ${size}`,
    story: "studio-2-primitives-context-menu--playground",
    args: `open:!true;size:${size}`,
    lead: ".uxms-menu__item .uxms-menu__icon",
    text: ".uxms-menu__item .uxms-menu__label",
    minLines: 1,
  })),
  {
    name: "list item icon (label + description)",
    story: "studio-2-primitives-listitem--playground",
    args: `label:${encodeURIComponent(LONG)}`,
    lead: ".uxms-list-item__icon svg",
    text: ".uxms-list-item__label",
  },
  {
    name: "action panel icon (larger foundation type)",
    story: "studio-4-complex-components-action-panel--playground",
    args: "",
    globals: "uxmsBaselineFont:20",
    lead: ".uxms-action-panel__action-icon",
    text: ".uxms-action-panel__action-label",
    iconToken: "--uxms-size-icon-md",
    minLines: 1,
  },
];

/** Centre of the first rendered line of `text`, from the first character's line box. */
async function measure(page, lead, text, iconToken) {
  return page.evaluate(({ lead, text, iconToken }) => {
    const leadElement = document.querySelector(lead);
    const leadBox = leadElement.getBoundingClientRect();
    const label = document.querySelector(text);
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode();
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 1);
    const first = range.getClientRects()[0];
    const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
    const lines = Math.round(label.getBoundingClientRect().height / lineHeight);
    return { leadCenter: leadBox.top + leadBox.height / 2, leadHeight: leadBox.height, lineCenter: first.top + first.height / 2, lineHeight, lines,
      tokenSize: iconToken ? parseFloat(getComputedStyle(leadElement).getPropertyValue(iconToken)) : undefined };
  }, { lead, text, iconToken });
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
  for (const { name, story, args, globals = "", lead, text, iconToken, minLines = 2 } of cases) {
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&args=${args}&globals=${globals}`);
    await page.locator(lead).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const m = await measure(page, lead, text, iconToken);
    assert.ok(m.lines >= minLines, `${name}: the label wraps at 320px (got ${m.lines} line)`);
    assert.ok(Math.abs(m.leadCenter - m.lineCenter) <= 1, `${name}: centred on the first line (lead ${m.leadCenter.toFixed(1)} vs line ${m.lineCenter.toFixed(1)})`);
    assert.ok(m.leadHeight <= m.lineHeight + 0.5, `${name}: ${m.leadHeight}px lead fits the ${m.lineHeight}px line`);
    if (iconToken) assert.ok(Math.abs(m.leadHeight - m.tokenSize) <= 0.5, `${name}: ${m.leadHeight}px icon follows its ${m.tokenSize}px foundation`);
    console.log(`ok ${name}: Δ${(m.leadCenter - m.lineCenter).toFixed(2)}px, ${m.leadHeight}px in ${m.lineHeight}px line, ${m.lines} lines`);
  }
} finally {
  await browser.close();
}
