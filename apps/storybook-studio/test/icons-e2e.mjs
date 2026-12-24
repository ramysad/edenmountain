import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ADAPTERS, ICON_ALIASES, ICON_PACKS, resolveIcon } from "@uxms/icon-engine";
import axe from "axe-core";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const packages = { lucide: "lucide", material: "material-symbols", phosphor: "ph", heroicons: "heroicons", tabler: "tabler", carbon: "carbon" };
const catalogNames = pack => {
  const data = require(`@iconify-json/${packages[pack]}/icons.json`);
  return [...Object.keys(data.icons), ...Object.keys(data.aliases ?? {})].sort();
};

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const story = "studio-1-foundations--icons";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const labels = { light: "Light", regular: "Regular", bold: "Bold", fill: "Filled" };
const sizes = [["XS", 12], ["S", 16], ["M", 20], ["L", 24], ["XL", 32], ["2XL", 40], ["3XL", 48]];

async function chooseControl(name, option, optionName = option) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", typeof optionName === "string" ? { name: optionName, exact: true } : { name: optionName }).click();
  await page.getByRole("combobox", { name, exact: true }).getByText(option, { exact: true }).waitFor();
}

async function resetDefaults() {
  const controls = page.locator('[data-testid="designer-controls"]:visible');
  for (const name of ["Reset library", "Reset style / weight", "Reset icon alias", "Reset size", "Reset library style", "Reset library icon"]) {
    const reset = controls.getByRole("button", { name, exact: true });
    if (await reset.count()) {
      await reset.click();
      await reset.waitFor({ state: "detached" });
    }
  }
}

async function scrollToIcon(target, names, name) {
  const index = names.indexOf(name);
  assert.ok(index >= 0, `Unknown native test icon: ${name}`);
  const selector = target.locator(`[data-catalog-icon="${name}"]`);
  for (let attempt = 0; attempt < 4; attempt++) {
    await target.locator(".icon-gallery__grid").evaluate((grid, position) => {
      const style = getComputedStyle(grid);
      const columns = style.gridTemplateColumns.split(" ").length;
      const rowHeight = parseFloat(style.gridAutoRows);
      window.scrollTo(0, window.scrollY + grid.getBoundingClientRect().top + Math.floor(position / columns) * (rowHeight + 12));
    }, index);
    await selector.waitFor({ state: "attached" });
    await selector.scrollIntoViewIfNeeded();
    if (await selector.isVisible()) return selector;
  }
  assert.fail(`Native icon ${name} did not become visible`);
}

try {
  await page.goto(`${origin}/?path=/story/${story}`);
  const library = page.getByRole("combobox", { name: "Library", exact: true });
  await library.waitFor();
  const preview = page.frameLocator("#storybook-preview-iframe");
  const selected = preview.locator(".icon-gallery__preview svg.uxms-icon");
  const weights = page.getByRole("radiogroup", { name: "Style / weight", exact: true });
  await library.click();
  assert.deepEqual(await page.getByRole("option").allTextContents(), ICON_PACKS.map(pack => ADAPTERS[pack].label));
  await library.press("Escape");
  for (const pack of ICON_PACKS) {
    await chooseControl("Library", ADAPTERS[pack].label);
    await preview.locator(`.icon-gallery[data-icon-library="${pack}"]`).waitFor();
    await page.waitForFunction(count => document.querySelector('[role="radiogroup"][aria-label="Style / weight"]')?.querySelectorAll('input[type="radio"]').length === count, ADAPTERS[pack].weights.length);
    assert.equal(await weights.count(), 1);
    // Short visible labels (L / R / B / F) with full names as accessible names (d1515e4 "short label, detail on hover").
    assert.deepEqual(await weights.getByRole("radio").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label"))), ADAPTERS[pack].weights.map(weight => labels[weight]));
    assert.deepEqual(await weights.getByRole("radio").evaluateAll(nodes => nodes.map(node => node.parentElement.textContent)), ADAPTERS[pack].weights.map(weight => labels[weight][0]));
    await preview.locator(".icon-gallery__grid").waitFor();
    const names = catalogNames(pack);
    assert.equal(await preview.locator(".icon-gallery__grid").getAttribute("data-catalog-total"), String(names.length));
    assert.ok(await preview.locator(".icon-gallery__grid li").count() < 200, "Only nearby rows should mount");
    const last = await scrollToIcon(preview, names, names.at(-1));
    assert.equal(await last.getAttribute("aria-posinset"), String(names.length));
    assert.equal(await last.getAttribute("aria-setsize"), String(names.length));
    await preview.locator(".icon-gallery").evaluate(() => window.scrollTo(0, 0));
    console.log(`PASS ${pack}: all ${catalogNames(pack).length} installed glyphs and aliases listed.`);
    for (const weight of ADAPTERS[pack].weights) {
      await weights.getByRole("radio", { name: labels[weight], exact: true }).click();
      await page.waitForFunction(({ pack, actualWeight }) => {
        const svg = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".icon-gallery__preview svg");
        return svg?.getAttribute("data-icon-pack") === pack && svg?.getAttribute("data-icon-weight") === actualWeight;
      }, { pack, actualWeight: resolveIcon("object.star", pack, weight).weight });
      await page.waitForFunction(expected => {
        const nodes = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelectorAll(".icon-gallery svg.uxms-icon");
        return nodes?.length && [...nodes].every(node => node.getAttribute("data-icon-pack") === expected);
      }, pack);
    }
  }
  await chooseControl("Library", "Lucide");
  await weights.getByRole("radio", { name: "Regular", exact: true }).focus();
  await weights.getByRole("radio", { name: "Regular", exact: true }).press("ArrowRight");
  assert.equal(await weights.getByRole("radio", { name: "Bold", exact: true }).isChecked(), true);
  for (const [label, pixels] of sizes) {
    // Short trigger label ("XS") with the full name and pixels as the option description (d1515e4).
    await chooseControl("Size", label, new RegExp(`^${label}\\b.*· ${pixels}px$`));
    await page.waitForFunction(expected => {
      const svg = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".icon-gallery__preview svg");
      return svg?.getBoundingClientRect().width === expected && svg?.getBoundingClientRect().height === expected;
    }, pixels);
  }
  assert.deepEqual(await preview.locator(".icon-gallery__sizes svg.uxms-icon").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width)), sizes.map(([, pixels]) => pixels));
  await chooseControl("Library", "Phosphor");
  await weights.getByRole("radio", { name: "Filled", exact: true }).click();
  // The trigger shows the glyph and short name; the option keeps "Heart · object.heart" (d1515e4).
  await chooseControl("Icon alias", "Heart", "Heart · object.heart");
  await page.getByRole("button", { name: "Save content", exact: true }).click();
  await page.getByRole("button", { name: "Content saved", exact: true }).waitFor();
  await page.reload();
  await preview.locator('.icon-gallery__preview svg[data-icon="object.heart"][data-icon-pack="phosphor"][data-icon-weight="fill"]').waitFor();
  assert.equal(await selected.evaluate(svg => svg.getBoundingClientRect().width), 48);
  await resetDefaults();
  await preview.locator('.icon-gallery__preview svg[data-icon="object.star"][data-icon-pack="lucide"][data-icon-weight="regular"]').waitFor();
  assert.equal(await selected.evaluate(svg => svg.getBoundingClientRect().width), 20);
  console.log("PASS library dropdown, supported weights, keyboard selection, seven exact sizes, save/reload and reset.");
  await chooseControl("Library", "Phosphor");
  await chooseControl("Library style", "Duotone");
  await preview.locator(".icon-gallery__heading").getByText(/Library icons/).waitFor();
  await page.waitForFunction(() => {
    const document = window.document.querySelector("#storybook-preview-iframe")?.contentDocument;
    return document?.querySelector(".icon-gallery__grid li")?.getAttribute("data-catalog-icon")?.endsWith("-duotone");
  });
  const duotone = catalogNames("phosphor").filter(name => name.endsWith("-duotone"));
  assert.equal(await preview.locator(".icon-gallery__grid").getAttribute("data-catalog-total"), String(duotone.length));
  assert.ok((await preview.locator(".icon-gallery__grid li").evaluateAll(nodes => nodes.map(node => node.getAttribute("data-catalog-icon")))).every(name => name.endsWith("-duotone")));
  const nativeCard = await scrollToIcon(preview, duotone, "acorn-duotone");
  await nativeCard.getByRole("button", { name: "Preview ph:acorn-duotone" }).click();
  await preview.locator('.icon-gallery__preview svg[data-icon="ph:acorn-duotone"]').waitFor();
  await page.getByRole("button", { name: "Save content", exact: true }).click();
  await page.getByRole("button", { name: "Content saved", exact: true }).waitFor();
  await page.reload();
  await preview.locator('.icon-gallery__preview svg[data-icon="ph:acorn-duotone"]').waitFor();
  await resetDefaults();
  await preview.locator('.icon-gallery[data-icon-library="lucide"]').waitFor();
  console.log("PASS full native style filtering and catalog-icon selection persisted after reload.");

  const frame = await browser.newPage();
  await frame.goto(`${origin}/iframe.html?id=${story}&viewMode=story`);
  await frame.locator(".icon-gallery__grid li").first().waitFor();
  const cardStyle = await frame.locator(".icon-gallery__grid li").first().evaluate(element => {
    const style = getComputedStyle(element);
    return { border: style.borderTopWidth, radius: style.borderRadius, minHeight: style.minHeight, padding: style.padding, shadow: style.boxShadow };
  });
  assert.deepEqual(cardStyle, {
    border: "0px", radius: "8px", minHeight: "160px", padding: "20px 12px", shadow: "rgba(0, 0, 0, 0.08) 0px 4px 12px 0px",
  });
  await scrollToIcon(frame, catalogNames("lucide"), "external-link");
  await frame.locator('[data-catalog-icon="external-link"] typography-token').waitFor();
  const compactLayout = await frame.locator(".icon-gallery__grid").evaluate(grid => {
    const card = grid.querySelector('[data-catalog-icon="external-link"]');
    const label = card.querySelector(".icon-gallery__label").getBoundingClientRect();
    const supporting = card.querySelector("small").getBoundingClientRect();
    return { gap: getComputedStyle(grid).gap, columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length, supportingGap: supporting.top - label.bottom };
  });
  assert.equal(compactLayout.gap, "12px");
  assert.ok(compactLayout.columns >= 8, "Desktop should retain the previous compact card widths");
  assert.equal(compactLayout.supportingGap, 4, "Supporting text should sit 4px below its alias");
  const cardGeometry = await frame.locator('.icon-gallery__grid li[data-catalog-icon="external-link"]').evaluateAll(cards => cards.map(card => {
    const bounds = card.getBoundingClientRect();
    const caption = card.querySelector(".icon-gallery__caption").getBoundingClientRect();
    const icon = card.querySelector(".uxms-icon").getBoundingClientRect();
    return { height: bounds.height, bottomPadding: bounds.bottom - caption.bottom, iconGap: caption.top - icon.bottom, rowGap: getComputedStyle(card).rowGap };
  }));
  for (const card of cardGeometry) {
    assert.ok(card.height >= 160);
    assert.equal(card.bottomPadding, 20, "Caption must stay anchored above 20px bottom padding");
    assert.equal(card.rowGap, "16px");
    assert.ok(card.iconGap >= 16, "Icon must have at least 16px separation from its caption");
  }
  await frame.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await scrollToIcon(frame, catalogNames("lucide"), "plus");
  const aliasLabel = frame.locator('.icon-gallery__grid typography-token[token="lucide:plus"]');
  const trigger = aliasLabel.locator(".trigger");
  const popover = aliasLabel.getByRole("dialog", { name: "Token name" });
  await trigger.hover();
  await frame.waitForTimeout(300);
  assert.equal(await popover.isVisible(), false, "Token popover must not open immediately on hover");
  await frame.mouse.move(0, 0);
  await frame.waitForTimeout(1000);
  assert.equal(await popover.isVisible(), false, "Leaving the label must cancel delayed hover");
  await trigger.hover();
  await popover.waitFor();
  await aliasLabel.getByRole("button", { name: "Copy token name" }).click();
  assert.equal(await frame.evaluate(() => navigator.clipboard.readText()), "lucide:plus");
  assert.equal(await aliasLabel.locator(".copy").getAttribute("class"), "copy copied");
  assert.equal(await aliasLabel.getByRole("status").textContent(), "Copied");
  await trigger.press("Escape");
  assert.equal(await popover.isVisible(), false);
  await frame.mouse.move(0, 0);
  await trigger.blur();
  await trigger.focus();
  await popover.waitFor();
  await trigger.press("Escape");
  const sizeLabel = frame.locator('.icon-gallery__sizes typography-token[token="size.icon.xl"]');
  await sizeLabel.locator(".trigger").click();
  await sizeLabel.getByRole("button", { name: "Copy token name" }).click();
  assert.equal(await frame.evaluate(() => navigator.clipboard.readText()), "size.icon.xl");
  await sizeLabel.locator(".trigger").press("Escape");
  await scrollToIcon(frame, catalogNames("lucide"), "plus");
  const labelStyle = await aliasLabel.evaluate(element => {
    const style = getComputedStyle(element);
    return { size: style.fontSize, weight: style.fontWeight };
  });
  assert.deepEqual(labelStyle, { size: "12px", weight: "500" });
  console.log("PASS foundation label styles, delayed/cancelled hover, keyboard/tap, alias and size clipboard copy, success feedback and Escape.");
  for (const width of [320, 375, 390, 768, 1440]) for (const direction of ["ltr", "rtl"]) {
    await frame.setViewportSize({ width, height: 1000 });
    await frame.locator(".uxms-canvas").evaluate((element, dir) => { element.dir = dir; }, direction);
    const layout = await frame.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      overflowing: [...document.querySelectorAll(".icon-gallery, .icon-gallery li")].filter(element => element.scrollWidth > element.clientWidth + 1).length,
      mirrored: getComputedStyle(document.querySelector('.icon-gallery__preview svg')).transform,
    }));
    assert.ok(layout.scroll <= layout.width + 1, `${width}/${direction}: document overflow`);
    assert.equal(layout.overflowing, 0, `${width}/${direction}: gallery overflow`);
    const last = await scrollToIcon(frame, catalogNames("lucide"), catalogNames("lucide").at(-1));
    const lastLabel = last.locator("typography-token");
    await lastLabel.waitFor();
    await lastLabel.locator(".trigger").blur();
    await lastLabel.locator(".trigger").focus();
    await lastLabel.getByRole("dialog").waitFor();
    const bounds = await lastLabel.locator(".popover").boundingBox();
    assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1, `${width}/${direction}: token popover overflow`);
    await lastLabel.locator(".trigger").press("Escape");
  }
  const backgrounds = [];
  for (const mode of ["light", "dark"]) {
    await frame.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}`);
    await frame.locator(`.uxms-canvas[data-uxms-mode="${mode}"] .icon-gallery`).waitFor();
    backgrounds.push(await frame.locator(".uxms-canvas").evaluate(element => getComputedStyle(element).backgroundColor));
    await frame.addScriptTag({ content: axe.source });
    const violations = await frame.evaluate(async () => {
      const results = await window.axe.run(".icon-gallery", { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } });
      return results.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.html).join(", ")}`);
    });
    assert.deepEqual(violations, [], `${mode} accessibility`);
  }
  assert.notEqual(backgrounds[0], backgrounds[1], "Appearance must change the rendered theme, not only its data attribute");
  console.log("PASS 320/375/390/768/1440px LTR/RTL geometry and light/dark axe checks.");
} finally {
  await browser.close();
}
