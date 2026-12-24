import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";
import { mkdirSync } from "node:fs";

// Live foundation editing: Studio/1 Foundations/Spacing and sizes drives every Studio story, saves and reloads, rejects
// order violations beside the field, and never touches another design system's store.
const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const shots = process.env.FOUNDATIONS_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const STORIES = {
  spacing: "studio-1-foundations--spacing-and-sizes",
  icons: "studio-1-foundations--icons",
  button: "studio-2-primitives-button--playground",
  shell: "studio-6-templates-app-shell--playground",
  solid: "design-systems-solid-foundations--colors",
};
const browser = await chromium.launch();

async function openStory(page, id, { reload = false } = {}) {
  if (reload) await page.goto(`${origin}/?path=/story/${id}`);
  else {
    await page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, `/?path=/story/${id}`);
  }
  const panel = page.locator('[data-testid="designer-controls-panel"]:visible');
  await panel.locator(".designer-field").first().waitFor({ timeout: 90000 });
  return panel;
}

const frame = page => page.frameLocator("#storybook-preview-iframe");
const samplePadding = page => frame(page).getByTestId("space-4-sample").evaluate(element => getComputedStyle(element).paddingLeft);
const buttonPadding = page => frame(page).locator(".uxms-button").first().evaluate(element => getComputedStyle(element).paddingLeft);
/** Some template buttons are icon-only (no padding), so templates are checked for any button on the edited step. */
const anyButtonPadding = (page, expected) => frame(page).locator(".uxms-button").evaluateAll((buttons, expected) => {
  const values = buttons.map(button => {
    const css = getComputedStyle(button);
    return `${Math.max(parseFloat(css.paddingInlineStart), parseFloat(css.paddingInlineEnd))}px`;
  });
  return values.includes(expected) ? expected : values.join(",");
}, expected);
async function settled(read, expected, context, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { last = await read(); if (last === expected) return; } catch { /* the preview is still rendering */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(last, expected, context);
}

async function axeScan(page, selector, context) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(selector => window.axe.run(selector, { rules: { region: { enabled: false } } }), selector);
  assert.deepEqual(result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target.join(" ")) })), [], `${context}: axe violations`);
}

async function noHorizontalOverflow(page, panel, context) {
  assert.equal(await panel.evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: panel scrolls sideways`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, `${context}: manager overflows`);
  assert.equal(await frame(page).locator("html").evaluate(root => root.scrollWidth <= root.clientWidth + 1), true, `${context}: preview overflows`);
}

const space4 = panel => panel.getByRole("spinbutton", { name: "Space 4 multiplier", exact: true });
const saveButton = panel => panel.getByRole("button", { name: "Save changes", exact: true });
const resetButton = panel => panel.getByRole("button", { name: "Reset", exact: true });
const fieldReset = panel => panel.getByRole("button", { name: "Reset space 4", exact: true });

try {
  for (const scheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: scheme });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    // 1. The unedited scale shows design values; nothing is "inherit"; no reset; layout and a11y hold.
    let panel = await openStory(page, STORIES.spacing, { reload: true });
    await frame(page).getByTestId("space-4-sample").waitFor({ timeout: 90000 });
    const preview = frame(page);
    const gapRows = preview.getByTestId("semantic-gap-scale").locator("tbody tr");
    assert.equal(await gapRows.count(), 7, "The preview lists all Inline and Stack semantic gap tokens");
    for (const token of ["inline.xs", "inline.sm", "inline.md", "stack.xs", "stack.sm", "stack.md", "stack.lg"]) {
      await preview.getByTestId("semantic-gap-scale").getByText(`semantic.gap.${token}`, { exact: true }).waitFor();
    }
    const containedGaps = await preview.getByTestId("gap-containment-example").locator(".foundation-spacing-sample").evaluate(element => {
      const style = getComputedStyle(element);
      return { row: style.rowGap, column: style.columnGap, padding: style.paddingTop };
    });
    assert.deepEqual(containedGaps, { row: "8px", column: "8px", padding: "12px" }, "Both axis gaps downgrade below the parent padding");
    const exampleItems = await preview.getByTestId("gap-containment-example").locator(".foundation-gap-example__item").evaluateAll(elements => elements.map(element => {
      const style = getComputedStyle(element);
      return { display: style.display, height: style.height, background: style.backgroundColor };
    }));
    assert.equal(exampleItems.length, 4);
    assert.ok(exampleItems.every(item => item.display === "flex" && Number.parseFloat(item.height) > 10), "Gap examples render as readable tiles, not accent bars");
    assert.ok(exampleItems.every(item => item.background !== "rgb(0, 100, 255)"), "Items do not use the accent bar styling");
    await preview.getByTestId("gap-containment-result").getByText(/Applied: Stack SM 8px · Inline SM 8px/).waitFor();
    const buttonIconGap = await preview.getByTestId("padding-optical-specimens").locator("button").first().evaluate(element => getComputedStyle(element).columnGap);
    assert.equal(buttonIconGap, "4px", "Button icon-to-label spacing uses Inline XS");
    assert.equal(await space4(panel).inputValue(), "4");
    assert.equal(await panel.getByLabel("Space 4 value").innerText(), "16px");
    assert.equal(await fieldReset(panel).count(), 0, "No reset before an edit");
    assert.equal(await saveButton(panel).count(), 0, "Nothing unsaved before an edit");
    assert.doesNotMatch(await panel.innerText(), /\binherit\b|design value|Default ·/i);
    assert.equal(await samplePadding(page), "16px");
    for (const heading of ["Spacing scale", "Spaces"]) await panel.getByRole("heading", { name: heading, exact: true }).waitFor();
    for (const heading of ["Control sizes", "Icon sizes"]) assert.equal(await panel.getByRole("heading", { name: heading, exact: true }).count(), 0);
    const description = await space4(panel).evaluate(input => input.getAttribute("aria-describedby").split(" ").map(id => document.getElementById(id)?.textContent).join(" "));
    assert.match(description, /space\.4: 4 × 4px/);
    await noHorizontalOverflow(page, panel, `${scheme} before`);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Spacing panel`);
    if (shots) await page.screenshot({ path: `${shots}/spacing-${scheme}-before.png` });

    // 2. Typing is a draft; Enter applies live to the Spacing preview.
    await space4(panel).fill("1");
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.equal(await samplePadding(page), "16px", "A half-typed value never reaches the preview");
    await space4(panel).fill("17");
    await space4(panel).press("Enter");
    await settled(() => samplePadding(page), "68px", `${scheme}: Spacing preview follows`);
    await fieldReset(panel).waitFor();
    await saveButton(panel).waitFor();
    await noHorizontalOverflow(page, panel, `${scheme} edited`);
    if (shots) await page.screenshot({ path: `${shots}/spacing-${scheme}-after.png` });

    // 3. Duplicate multipliers are rejected beside the field; the typed draft stays.
    await space4(panel).fill("2");
    await space4(panel).press("Enter");
    const alert = panel.getByRole("alert").filter({ hasText: /must be unique/ });
    await alert.waitFor();
    assert.equal(await space4(panel).getAttribute("aria-invalid"), "true");
    assert.ok((await space4(panel).getAttribute("aria-describedby")).split(" ").includes(await alert.getAttribute("id")), "The error is associated with the field");
    assert.equal(await space4(panel).inputValue(), "2", "The typed draft stays visible");
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.equal(await samplePadding(page), "68px", "The rejected value is not applied");
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Spacing panel with error`);
    await space4(panel).fill("17");
    await space4(panel).press("Enter");
    await alert.waitFor({ state: "detached" });
    await panel.getByRole("button", { name: "Increase space 4 multiplier", exact: true }).click();
    await settled(() => samplePadding(page), "72px", `${scheme}: chevron steps by one multiplier`);
    await panel.getByRole("button", { name: "Decrease space 4 multiplier", exact: true }).click();
    await settled(() => samplePadding(page), "68px", `${scheme}: chevron steps back`);
    await panel.getByRole("button", { name: "+ Add space", exact: true }).click();
    await panel.getByRole("spinbutton", { name: "Space 31 multiplier", exact: true }).waitFor();

    // 4. The edit is live in a primitive and a template, unsaved.
    panel = await openStory(page, STORIES.button);
    await settled(() => buttonPadding(page), "64px", `${scheme}: Button Playground follows the nearest valid Squish pair`);
    assert.equal(await saveButton(panel).count() > 0, true, "Unsaved foundations show the pinned save bar on other stories");
    if (shots) await page.screenshot({ path: `${shots}/button-${scheme}-after.png` });
    panel = await openStory(page, STORIES.shell);
    await settled(() => anyButtonPadding(page, "64px"), "64px", `${scheme}: App shell template follows the governed padding`);

    // 5. Another design system's store is untouched.
    panel = await openStory(page, STORIES.solid);
    assert.equal(await saveButton(panel).count(), 0, "Solid has nothing unsaved");

    // 6. Save, reload, and the value survives in panel and preview.
    panel = await openStory(page, STORIES.spacing);
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.spacing, { reload: true });
    await settled(() => space4(panel).inputValue(), "17", `${scheme}: saved multiplier restored in the panel`);
    await settled(() => samplePadding(page), "68px", `${scheme}: saved value restored in the preview`);
    await panel.getByRole("spinbutton", { name: "Space 31 multiplier", exact: true }).waitFor();
    await fieldReset(panel).waitFor();
    assert.equal(await saveButton(panel).count(), 0, "Saved state is not unsaved");

    // 7. Inline reset reveals the design value; panel Reset restores the saved value; resetting and saving clears it.
    await fieldReset(panel).click();
    await settled(() => space4(panel).inputValue(), "4", `${scheme}: inline reset shows the design value`);
    await settled(() => samplePadding(page), "16px", `${scheme}: preview reverts`);
    await saveButton(panel).waitFor();
    await resetButton(panel).click();
    await settled(() => space4(panel).inputValue(), "17", `${scheme}: panel Reset restores the saved value`);
    await settled(() => samplePadding(page), "68px", `${scheme}: preview returns to the saved value`);
    await fieldReset(panel).click();
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.spacing, { reload: true });
    await settled(() => space4(panel).inputValue(), "4", `${scheme}: cleared override stays cleared`);
    assert.equal(await fieldReset(panel).count(), 0);

    // Icon sizes are real aliases, not copied pixel values.
    panel = await openStory(page, STORIES.icons);
    const iconWidth = () => frame(page).locator(".icon-gallery__preview .uxms-icon").evaluate(element => getComputedStyle(element).width);
    const iconSize = () => panel.getByRole("combobox", { name: "Icon MD", exact: true });
    await iconSize().click();
    await panel.getByRole("option", { name: /^spacing-sm/ }).click();
    await settled(iconWidth, "16px", `${scheme}: semantic icon size reaches the preview`);
    await panel.getByRole("button", { name: "Increase icon md", exact: true }).click();
    await settled(iconWidth, "24px", `${scheme}: icon chevron selects the next spacing token`);
    await saveButton(panel).click();
    await saveButton(panel).waitFor({ state: "detached" });
    panel = await openStory(page, STORIES.icons, { reload: true });
    await settled(iconWidth, "24px", `${scheme}: icon alias survives reload`);
    await iconSize().click();
    await page.keyboard.press("Escape");
    assert.equal(await iconSize().evaluate(element => element === document.activeElement), true, "Escape restores selector focus");
    panel = await openStory(page, STORIES.spacing);
    await panel.getByRole("radio", { name: "8px", exact: true }).click();
    await settled(() => panel.getByLabel("Space 6 value").innerText(), "48px", `${scheme}: base-unit edit reaches the spacing scale`);
    panel = await openStory(page, STORIES.icons);
    await settled(iconWidth, "48px", `${scheme}: icon alias follows later base-unit changes`);
    await resetButton(panel).click();
    await settled(iconWidth, "24px", `${scheme}: panel reset restores saved spacing and icon alias`);
    await axeScan(page, '[data-testid="designer-controls-panel"]', `${scheme} Icons panel`);
    if (shots) await page.screenshot({ path: `${shots}/icons-${scheme}.png` });
    assert.deepEqual(pageErrors, []);
    await page.close();

    for (const width of [320, 375, 390, 768, 1600]) {
      for (const rtl of [false, true]) {
        const responsive = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: scheme });
        for (const story of [STORIES.spacing, STORIES.icons]) {
          await responsive.goto(`${origin}/?path=/story/${story}${rtl ? "&globals=uxmsDir:rtl" : ""}`);
          if (width < 600) await responsive.locator('button[title="Open addon panel"]').first().click();
          const controls = responsive.locator('[data-testid="designer-controls-panel"]:visible');
          await controls.locator(".designer-field").first().waitFor();
          const metrics = await controls.evaluate(root => {
            const scroller = root.querySelector(".designer-controls-scroll");
            const labelSize = getComputedStyle(root.querySelector(".designer-label")).fontSize;
            return {
              labelSize,
              overflow: scroller.scrollWidth - scroller.clientWidth,
              rows: [...root.querySelectorAll(".designer-space-row")].map(row => row.scrollWidth - row.clientWidth),
              text: [...root.querySelectorAll(".designer-space-row")].map(row => {
                const label = row.querySelector("label");
                const value = row.querySelector("output");
                const semantic = row.querySelector(".designer-space-semantic");
                const range = document.createRange();
                range.selectNodeContents(semantic);
                const textBox = range.getBoundingClientRect();
                const valueBox = value.getBoundingClientRect();
                const semanticBox = semantic.getBoundingClientRect();
                const rtl = getComputedStyle(row).direction === "rtl";
                return {
                  sizes: [label, value, semantic].map(element => getComputedStyle(element).fontSize),
                  sameLine: Math.abs(textBox.top - valueBox.top) < 4,
                  gap: rtl ? valueBox.left - textBox.right : textBox.left - valueBox.right,
                  trailingGap: rtl ? textBox.left - semanticBox.left : semanticBox.right - textBox.right,
                };
              }),
              digits: [...root.querySelectorAll(".designer-space-row input")].map(input => {
                const css = getComputedStyle(input);
                return input.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
              }),
            };
          });
          assert.ok(metrics.overflow <= 1, `${story} ${scheme} ${width}px RTL=${rtl}: panel overflow ${metrics.overflow}`);
          assert.ok(metrics.rows.every(overflow => overflow <= 1), `${story}: spacing rows overflow`);
          assert.ok(metrics.text.every(row => row.sizes.every(size => size === metrics.labelSize)), `${story}: spacing text differs from standard inspector labels`);
          assert.ok(metrics.text.every(row => !row.sameLine || row.gap >= 23.5), `${story}: semantic names need a 24px gap after values`);
          assert.ok(metrics.text.every(row => Math.abs(row.trailingGap - 8) <= 1), `${story}: semantic names need an 8px trailing inset`);
          assert.ok(metrics.digits.every(space => space >= 21), `${story}: multiplier digits are clipped (${metrics.digits})`);
          for (const heading of ["Multiplier", "Value", "Semantic scale"]) assert.equal(await controls.getByText(heading, { exact: true }).count(), 0, `${story}: unwanted column heading ${heading}`);
          if (story === STORIES.spacing) {
            const canvas = frame(responsive);
            await canvas.getByTestId("padding-archetypes").waitFor();
            assert.equal(await canvas.getByTestId("padding-archetypes").locator("tbody tr").count(), 10);
            const readPadding = elements => elements.map(element => {
              const css = getComputedStyle(element);
              return { block: parseFloat(css.paddingBlockStart), start: parseFloat(css.paddingInlineStart), end: parseFloat(css.paddingInlineEnd), left: parseFloat(css.paddingLeft), right: parseFloat(css.paddingRight) };
            });
            const textPadding = await canvas.getByTestId("spacing-specimens").locator("button").evaluateAll(readPadding);
            assert.ok(textPadding.every(p => p.block > 0 && p.start === p.end && p.start / p.block >= 1.5 && p.start / p.block <= 2), `${scheme} ${width}px: text Button padding is not Squish`);
            const optical = await canvas.getByTestId("padding-optical-specimens").locator("button, .uxms-input__control").evaluateAll(readPadding);
            assert.equal(optical.length, 4);
            const [leading, trailing, both, input] = optical;
            assert.equal(leading.end - leading.start, 4, "Leading icon side is one primitive step smaller");
            assert.equal(trailing.start - trailing.end, 4, "Trailing icon side is one primitive step smaller");
            assert.equal(both.start, leading.start, "Dual icons reduce both sides");
            assert.equal(both.end, leading.start, "Dual icons remain symmetric");
            assert.equal(input.end - input.start, 4, "Input leading icon uses the same optical offset");
            assert.ok(optical.every(p => p.left === (rtl ? p.end : p.start) && p.right === (rtl ? p.start : p.end)), "Optical padding mirrors physically in RTL");
          }
          if (width !== 768) await noHorizontalOverflow(responsive, controls, `${story} ${scheme} ${width}px RTL=${rtl}`);
          if (shots) await responsive.screenshot({ path: `${shots}/${story}-${scheme}-${width}${rtl ? "-rtl" : ""}.png` });
        }
        await responsive.close();
      }
    }
    for (const rtl of [false, true]) {
      const geometry = await browser.newPage({ viewport: { width: 390, height: 1000 }, colorScheme: scheme });
      try {
        for (const [story, selector, archetype] of [
          ["studio-2-primitives-button--playground", ".uxms-button", "squish"],
          ["studio-2-primitives-badge--playground", ".uxms-badge", "squish"],
          ["studio-2-primitives-input--playground", ".uxms-input__control", "squish"],
          ["studio-2-primitives-card--playground", ".uxms-card__content", "inset"],
          ["studio-2-primitives-listitem--playground", ".uxms-list-item__row", "stretch"],
          ["studio-2-primitives-menu--playground", ".uxms-menu__item", "stretch"],
          ["studio-2-primitives-table--playground", ".uxms-simple-table td", "stretch"],
          ["studio-4-complex-components-data-table--playground", ".uxms-table__table td", "stretch"],
          ["studio-3-composites-emptystate--playground", ".uxms-empty-state", "inset"],
          ["studio-4-complex-components-dialog--playground", ".uxms-dialog__surface", "inset"],
        ]) {
          await geometry.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${scheme};uxmsDir:${rtl ? "rtl" : "ltr"}`);
          if (story === "studio-4-complex-components-dialog--playground") await geometry.getByRole("button", { name: "Review and publish" }).click();
          const target = geometry.locator(selector).first();
          await target.waitFor();
          await geometry.evaluate(() => document.fonts.ready);
          const { padding, leading, trailing } = await target.evaluate(element => {
            const css = getComputedStyle(element);
            const host = element.closest(".uxms-input, .uxms-button");
            return {
              padding: { top: parseFloat(css.paddingTop), bottom: parseFloat(css.paddingBottom), start: parseFloat(css.paddingInlineStart), end: parseFloat(css.paddingInlineEnd) },
              leading: Boolean(host?.hasAttribute("data-icon-start")),
              trailing: Boolean(host?.hasAttribute("data-icon-end")),
            };
          });
          const context = `${story} ${scheme} RTL=${rtl}: ${JSON.stringify(padding)}`;
          assert.ok(Object.values(padding).every(value => Number.isFinite(value) && value > 0), context);
          assert.equal(padding.top, padding.bottom, context);
          if (archetype === "squish") {
            const ratio = Math.max(padding.start, padding.end) / padding.top;
            assert.ok(ratio >= 1.5 && ratio <= 2, context);
            if (leading !== trailing) assert.equal(leading ? padding.end - padding.start : padding.start - padding.end, 4, context);
            else assert.equal(padding.start, padding.end, context);
          } else {
            assert.equal(padding.start, padding.end, context);
            if (archetype === "inset") assert.equal(padding.top, padding.start, context);
            else assert.ok(padding.top > padding.start, context);
          }
          assert.equal(await geometry.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${context}: document overflow`);
          if (shots && !rtl) await target.screenshot({ path: `${shots}/padding-${story}-${scheme}.png` });
        }
      } finally { await geometry.close(); }
    }
  }
  console.log("PASS Foundations (light, dark): multiplier/add-space and icon-alias save/reload/reset, live primitives/templates, invalid drafts, keyboard focus, per-system isolation, axe-clean panels, 40 responsive LTR/RTL audits at 320/375/390/768/1600px, and 40 structural-padding component checks at 390px.");
} finally {
  await browser.close();
  await server?.close();
}
