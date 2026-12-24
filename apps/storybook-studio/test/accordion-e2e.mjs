import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const errors = [];
const story = "studio-2-primitives-accordion--playground";

async function assertFill(page, token) {
  await page.waitForFunction(token => {
    const header = document.querySelector(".uxms-accordion__trigger");
    const probe = document.createElement("span");
    probe.style.color = getComputedStyle(header).getPropertyValue(token);
    header.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(header).backgroundColor === expected;
  }, token);
}

try {
  for (const mode of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}`);
    const header = page.locator(".uxms-accordion__trigger").first();
    await header.waitFor();
    await page.mouse.move(0, 0);
    await assertFill(page, "--uxms-component-accordion-header-bg");
    assert.deepEqual(await header.evaluate(el => ({
      header: getComputedStyle(el).backgroundColor,
      root: getComputedStyle(el.closest(".uxms-accordion")).backgroundColor,
    })), { header: "rgba(0, 0, 0, 0)", root: "rgba(0, 0, 0, 0)" });
    const rest = await header.evaluate(el => getComputedStyle(el).backgroundColor);
    await header.hover();
    await assertFill(page, "--uxms-component-accordion-bg-hover");
    const hover = await header.evaluate(el => getComputedStyle(el).backgroundColor);
    assert.notEqual(hover, rest, `${mode}: hover must be visible`);
    await page.mouse.down();
    await assertFill(page, "--uxms-component-accordion-bg-active");
    const pressed = await header.evaluate(el => getComputedStyle(el).backgroundColor);
    assert.notEqual(pressed, hover, `${mode}: press must be visible`);
    await page.mouse.up();
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await header.focus();
    await assertFill(page, "--uxms-component-accordion-bg-focus");
    assert.equal(await header.evaluate(el => getComputedStyle(el).outlineStyle), "solid");
    await page.keyboard.down("Space");
    await assertFill(page, "--uxms-component-accordion-bg-active");
    assert.equal(await header.evaluate(el => getComputedStyle(el).outlineStyle), "solid");
    await page.keyboard.up("Space");
    await assertFill(page, "--uxms-component-accordion-bg-focus");

    const second = page.locator(".uxms-accordion__trigger").nth(1);
    await second.click();
    assert.equal(await second.getAttribute("aria-expanded"), "true");
    assert.equal(await header.getAttribute("aria-expanded"), "false");
    await second.click();
    assert.equal(await second.getAttribute("aria-expanded"), "false");
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&args=multiple:!true;headingStyle:h6`);
    await header.waitFor();
    await header.click();
    await second.click();
    assert.equal(await header.getAttribute("aria-expanded"), "true");
    assert.equal(await second.getAttribute("aria-expanded"), "true");
    const labelSize = await header.evaluate(el => getComputedStyle(el).fontSize);
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode};uxmsBaselineFont:20;uxmsTypeScale:1.2;uxmsTypographyWeightH2:500&args=headingStyle:h2;openShade:none;statePreview:open`);
    await header.waitFor();
    await page.mouse.move(0, 0);
    assert.ok(parseFloat(await header.evaluate(el => getComputedStyle(el).fontSize)) > parseFloat(labelSize));
    const typography = await header.evaluate(el => {
      const css = getComputedStyle(el);
      return { size: parseFloat(css.fontSize), weight: css.fontWeight, lineHeight: parseFloat(css.lineHeight) };
    });
    assert.ok(Math.abs(typography.size - Math.round(20 * 1.2 ** 5 * 100) / 100) < 0.01);
    assert.equal(typography.weight, "500");
    assert.ok(Math.abs(typography.lineHeight - typography.size * 1.2) < 0.1);
    assert.equal(await header.evaluate(el => el.parentElement.tagName), "H3");
    assert.equal(await header.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");

    for (const size of ["sm", "md", "lg"]) {
      await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}&args=size:${size}`);
      await header.waitFor();
      const padding = await header.evaluate((el, size) => {
        const css = getComputedStyle(el);
        const panel = getComputedStyle(document.querySelector(".uxms-accordion__content"));
        return {
          headerStart: css.paddingBlockStart, headerEnd: css.paddingBlockEnd,
          panelStart: panel.paddingBlockStart, panelEnd: panel.paddingBlockEnd,
          inset: css.getPropertyValue(`--uxms-semantic-padding-inset-${size}-block`).trim(),
          squish: css.getPropertyValue(`--uxms-semantic-padding-squish-${size}-block`).trim(),
        };
      }, size);
      assert.equal(padding.headerStart, padding.inset);
      assert.equal(padding.headerEnd, padding.inset);
      assert.ok(parseFloat(padding.headerStart) > parseFloat(padding.squish), `${size}: header padding must increase`);
      assert.equal(padding.panelStart, padding.inset);
      assert.equal(padding.panelEnd, padding.inset);
      assert.ok(parseFloat(padding.panelStart) > 0, `${size}: expanded content needs top padding`);
    }

    for (const [state, suffix] of [["default", "header-bg"], ["hover", "bg-hover"], ["pressed", "bg-active"], ["focus", "bg-focus"], ["open", "bg-open"], ["disabled", null]]) {
      await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}&args=statePreview:${state}`);
      await header.waitFor();
      await page.evaluate(({ story, state }) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
        storyId: story, updatedArgs: { [`${state}Shade`]: "semantic.color.surface.inverse" },
      }), { story, state });
      await page.waitForFunction(state => {
        const root = document.querySelector(".uxms-accordion");
        const token = state === "disabled" ? "--uxms-semantic-color-disabled-bg" : `--uxms-component-accordion-${state === "default" ? "header-bg" : `bg-${state === "pressed" ? "active" : state}`}`;
        return root?.style.getPropertyValue(token).trim() !== "";
      }, state);
      await page.mouse.move(0, 0);
      await assertFill(page, suffix ? `--uxms-component-accordion-${suffix}` : "--uxms-semantic-color-disabled-bg");
      await assertFill(page, "--uxms-semantic-color-surface-inverse");
      assert.equal(await header.evaluate(el => getComputedStyle(el.querySelector("svg")).color === getComputedStyle(el).color), true);
      assert.equal(await header.isDisabled(), state === "disabled");
      assert.equal(await header.getAttribute("aria-expanded"), state === "open" ? "true" : "false");
      assert.equal(await page.locator(".uxms-accordion__panel").first().isVisible(), state === "open");
    }

    for (const width of [320, 375, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode};uxmsDir:rtl`);
      await header.waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const spacing = await header.evaluate(el => {
        const css = getComputedStyle(el);
        const content = document.querySelector(".uxms-accordion__content");
        return {
          gap: css.gap, expectedGap: css.getPropertyValue("--uxms-component-accordion-gap").trim(),
          inline: css.paddingInlineStart, expectedInline: css.getPropertyValue("--uxms-component-accordion-header-padding-x-md").trim(),
          block: css.paddingBlockStart, expectedBlock: css.getPropertyValue("--uxms-semantic-padding-inset-md-block").trim(),
          firstMargin: getComputedStyle(content.firstElementChild).marginBlockStart,
          lastMargin: getComputedStyle(content.lastElementChild).marginBlockEnd,
        };
      });
      assert.equal(spacing.gap, spacing.expectedGap);
      assert.equal(spacing.inline, spacing.expectedInline);
      assert.equal(spacing.block, spacing.expectedBlock);
      assert.equal(spacing.firstMargin, "0px");
      assert.equal(spacing.lastMargin, "0px");
    }
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${origin}/?path=/story/${story}`);
  const controls = page.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
  const density = controls.getByRole("radiogroup", { name: "Global UI Density", exact: true });
  await density.waitFor();
  const header = page.frameLocator("#storybook-preview-iframe").locator(".uxms-accordion__trigger").first();
  await header.waitFor();
  const states = controls.getByRole("radiogroup", { name: "States", exact: true });
  const defaultRadio = states.getByRole("radio", { name: "Default", exact: true });
  const radioStyle = await defaultRadio.evaluate(el => {
    const root = el.closest('[data-testid="designer-controls"]');
    const track = root.querySelector('.designer-switch[aria-checked="true"] .designer-switch-track');
    const radio = getComputedStyle(el), toggle = getComputedStyle(track);
    return { radioFill: radio.backgroundColor, toggleFill: toggle.backgroundColor, radioHeight: radio.height, toggleHeight: toggle.height };
  });
  assert.equal(radioStyle.radioFill, radioStyle.toggleFill);
  assert.equal(radioStyle.radioHeight, radioStyle.toggleHeight);
  await defaultRadio.focus();
  await page.keyboard.press("ArrowDown");
  await states.getByRole("radio", { name: "Hover", exact: true, checked: true }).waitFor();
  assert.equal(await states.locator("input:checked").count(), 1);
  await page.keyboard.press("ArrowUp");
  await states.getByRole("radio", { name: "Default", exact: true, checked: true }).waitFor();
  const radiusControl = controls.getByRole("combobox", { name: "Corner Radius", exact: true });
  const inheritedRadius = await header.evaluate(el => getComputedStyle(el.closest(".uxms-accordion")).borderTopLeftRadius);
  assert.equal(await radiusControl.locator(".designer-floating-select-value").innerText(), "Md");
  assert.equal(await radiusControl.locator(".designer-auto-value").innerText(), "Inherit");
  assert.ok((await radiusControl.getAttribute("title")).includes(inheritedRadius));
  await radiusControl.click();
  assert.equal(await page.getByRole("option", { selected: true }).locator(".designer-floating-option-label").innerText(), "Md");
  assert.equal(await page.getByRole("option", { name: /Inherit/ }).count(), 0);
  await page.getByRole("option", { name: /^Sharp\b/ }).click();
  await page.waitForFunction(() => {
    const root = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion");
    return root && getComputedStyle(root).borderRadius === "0px";
  });
  await radiusControl.filter({ hasText: "Sharp" }).waitFor();
  assert.equal(await radiusControl.locator(".designer-auto-value").count(), 0);
  await controls.getByRole("button", { name: "Reset corner radius", exact: true }).click();
  await radiusControl.locator(".designer-auto-value").waitFor();
  assert.equal(await radiusControl.locator(".designer-floating-select-value").innerText(), "Md");
  await page.waitForFunction(inheritedRadius => {
    const root = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion");
    return root && getComputedStyle(root).borderTopLeftRadius === inheritedRadius;
  }, inheritedRadius);
  await radiusControl.click();
  await page.getByRole("option", { name: /^Md\b/ }).click();
  await radiusControl.locator(".designer-auto-value").waitFor({ state: "hidden" });
  const headingStyle = controls.getByRole("combobox", { name: "Heading Style", exact: true });
  const defaultFontSize = await header.evaluate(el => getComputedStyle(el).fontSize);
  const assertDefaultSelection = async control => {
    const label = await control.locator(".designer-floating-select-value").textContent();
    await control.click();
    assert.equal(await page.getByRole("option", { selected: true }).locator(".designer-floating-option-label").textContent(), label);
    await page.keyboard.press("Escape");
  };
  assert.equal(await headingStyle.locator(".designer-floating-select-value").textContent(), `Heading · ${defaultFontSize}`);
  await assertDefaultSelection(headingStyle);
  assert.equal(await header.evaluate(el => getComputedStyle(el).fontSize), defaultFontSize);
  await assertDefaultSelection(controls.getByRole("combobox", { name: "Paragraph Style", exact: true }));
  const sizeControl = controls.getByRole("combobox", { name: "Size", exact: true });
  await sizeControl.click();
  await page.getByRole("option", { name: /^Large\b/ }).click();
  await headingStyle.filter({ hasText: "Heading · 20px" }).waitFor();
  await assertDefaultSelection(headingStyle);
  assert.equal(await controls.getByRole("combobox", { name: "Paragraph Style", exact: true }).locator(".designer-floating-select-value").textContent(), "Body · 20px");
  await assertDefaultSelection(controls.getByRole("combobox", { name: "Paragraph Style", exact: true }));
  await controls.getByRole("button", { name: "Reset size", exact: true }).click();
  await headingStyle.filter({ hasText: `Heading · ${defaultFontSize}` }).waitFor();
  await headingStyle.click();
  assert.deepEqual(await page.getByRole("option").allTextContents(), ["H1", "H2", "H3", "H4", "H5", "H6", `Heading · ${defaultFontSize}`]);
  assert.equal(await page.getByRole("option", { name: "H1", exact: true }).getAttribute("aria-selected"), "false");
  await page.getByRole("option", { name: /^H2\b/ }).click();
  await headingStyle.filter({ hasText: "H2" }).waitFor();
  assert.equal(await headingStyle.locator(".designer-auto-value").count(), 0);
  await page.waitForFunction(defaultFontSize => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && parseFloat(getComputedStyle(header).fontSize) > parseFloat(defaultFontSize);
  }, defaultFontSize);
  const paragraphStyle = controls.getByRole("combobox", { name: "Paragraph Style", exact: true });
  await paragraphStyle.click();
  assert.deepEqual(await page.getByRole("option").allTextContents(), ["Paragraph", "Body", "Small", "Tiny", "Caption"]);
  await page.getByRole("option", { name: "Small", exact: true }).click();
  await controls.getByRole("combobox", { name: "Heading Color", exact: true }).click();
  await page.locator('.designer-contrast[data-rating="AAA"]').first().waitFor();
  assert.equal(await page.locator(".designer-contrast").count(), await page.getByRole("option").count());
  const contrastBadges = await page.getByRole("option").evaluateAll(options => options.map(option => {
    const badge = option.querySelector(".designer-contrast");
    const css = getComputedStyle(badge);
    const rect = badge.getBoundingClientRect();
    const row = getComputedStyle(option);
    const inset = row.direction === "rtl" ? rect.left - option.getBoundingClientRect().left : option.getBoundingClientRect().right - rect.right;
    return { text: badge.textContent.trim(), rating: badge.dataset.rating, border: css.borderWidth, background: css.backgroundColor, inset, padding: parseFloat(row.paddingInlineEnd) };
  }));
  for (const badge of contrastBadges) {
    assert.equal(badge.text, badge.rating);
    assert.equal(badge.border, "0px");
    assert.notEqual(badge.background, "rgba(0, 0, 0, 0)");
    assert.ok(Math.abs(badge.inset - badge.padding) < 1, "Contrast badge must align with the row's trailing edge");
  }
  await page.getByRole("option", { name: /^Inverse\b/ }).click();
  const headingColor = controls.getByRole("combobox", { name: "Heading Color", exact: true });
  await headingColor.locator('xpath=self::*[@data-intent="danger"]').waitFor();
  assert.equal(await headingColor.getAttribute("aria-invalid"), "true");
  await controls.getByRole("button", { name: "Reset heading color", exact: true }).click();
  await headingColor.locator('xpath=self::*[@data-intent="danger"]').waitFor({ state: "hidden" });
  await headingColor.click();
  await page.getByRole("option", { name: /^Tertiary\b/ }).click();
  await controls.getByRole("combobox", { name: "Paragraph Color", exact: true }).click();
  await page.getByRole("option", { name: /^Secondary\b/ }).click();
  await page.waitForFunction(() => {
    const doc = document.querySelector("#storybook-preview-iframe")?.contentDocument;
    const header = doc?.querySelector(".uxms-accordion__trigger");
    const content = doc?.querySelector(".uxms-accordion__content");
    return header && content && getComputedStyle(header).color !== getComputedStyle(content).color &&
      parseFloat(getComputedStyle(content).fontSize) < 16;
  });
  await controls.getByRole("button", { name: "Reset heading color", exact: true }).click();
  const border = controls.getByRole("switch", { name: "Border", exact: true });
  const dividers = controls.getByRole("switch", { name: "Dividers", exact: true });
  assert.equal(await border.isChecked(), false);
  assert.equal(await dividers.isChecked(), true);
  assert.equal(await controls.getByRole("combobox", { name: "Border Color", exact: true }).count(), 0);
  assert.equal(await controls.getByRole("combobox", { name: "Divider Color", exact: true }).count(), 1);
  const borders = () => header.evaluate(el => ({
    outer: getComputedStyle(el.closest(".uxms-accordion")).borderTopWidth,
    divider: getComputedStyle(el.closest(".uxms-accordion").children[1]).borderTopWidth,
  }));
  assert.deepEqual(await borders(), { outer: "0px", divider: "1px" });
  await border.click();
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).waitFor();
  assert.equal(await controls.getByRole("combobox", { name: "Border Color", exact: true }).evaluate(el => Boolean(el.closest(".designer-inline-value")?.closest(".designer-field")?.querySelector('[role="switch"]'))), true);
  const dividerColor = await header.evaluate(el => getComputedStyle(el.closest(".uxms-accordion").children[1]).borderTopColor);
  const assertIntentMenus = async selectedIntent => {
    for (const name of ["Border Color", "Divider Color", "Heading Color", "Paragraph Color", "Default", "Hover", "Pressed", "Focus", "Open", "Disabled"]) {
      await controls.getByRole("combobox", { name, exact: true }).click();
      await page.getByRole("listbox").waitFor();
      const tokens = await page.getByRole("option").locator(".designer-floating-option-token").allTextContents();
      for (const other of ["accent", "neutral", "success", "warning", "danger"].filter(intent => intent !== selectedIntent)) {
        assert.ok(tokens.every(token => !token.startsWith(`semantic.color.${other}.`) &&
          token !== `semantic.color.text.${other}` && token !== `semantic.color.surface.${other}-subtle`), `${name}: unexpected ${other} under ${selectedIntent}`);
      }
      if (selectedIntent !== "system") assert.ok(tokens.some(token => token.startsWith(`semantic.color.${selectedIntent}.`)), `${name}: missing ${selectedIntent}`);
      await page.keyboard.press("Escape");
    }
  };
  await assertIntentMenus("system");
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).click();
  const strong = page.getByRole("option", { name: /^Strong\b/ });
  assert.equal((await page.getByRole("listbox").innerText()).includes("#"), false);
  assert.equal(await page.getByRole("option").evaluateAll(options => options.every(option => {
    const token = option.querySelector(".designer-floating-option-token")?.textContent;
    return !token || token.startsWith("semantic.color.border.") || token.endsWith(".border");
  })), true);
  const menuLayout = await strong.evaluate(option => {
    const label = option.querySelector(".designer-floating-option-label").getBoundingClientRect();
    const token = option.querySelector(".designer-floating-option-token").getBoundingClientRect();
    return { labelMid: label.top + label.height / 2, tokenMid: token.top + token.height / 2, labelRight: label.right, tokenLeft: token.left };
  });
  assert.ok(Math.abs(menuLayout.labelMid - menuLayout.tokenMid) < 1);
  assert.ok(menuLayout.tokenLeft > menuLayout.labelRight);
  await strong.click();
  await page.waitForFunction(dividerColor => {
    const root = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion");
    return root && getComputedStyle(root).borderTopColor !== dividerColor;
  }, dividerColor);
  assert.equal(await header.evaluate(el => getComputedStyle(el.closest(".uxms-accordion").children[1]).borderTopColor), dividerColor);
  await page.evaluate(story => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs: { borderShade: "semantic.color.accent.border" },
  }), story);
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).filter({ hasText: "Brand" }).waitFor();
  const intent = controls.getByRole("combobox", { name: "Intent", exact: true });
  assert.equal(await intent.innerText(), "System");
  await intent.click();
  await page.getByRole("option", { name: /^Success\b/ }).click();
  await intent.filter({ hasText: "Success" }).waitFor();
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).filter({ hasText: "Brand" }).waitFor();
  await assertIntentMenus("success");
  await intent.click();
  await page.getByRole("option", { name: /^Danger\b/ }).click();
  await intent.filter({ hasText: "Danger" }).waitFor();
  await assertIntentMenus("danger");
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).filter({ hasText: "Brand" }).waitFor();
  await intent.click();
  await page.getByRole("option", { name: /^Success\b/ }).click();
  await intent.filter({ hasText: "Success" }).waitFor();
  await controls.getByRole("button", { name: "Reset border color", exact: true }).click();
  await controls.getByRole("combobox", { name: "Border Color", exact: true }).filter({ hasText: "Success" }).waitFor();
  await page.waitForFunction(() => {
    const root = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion");
    return root?.style.getPropertyValue("--uxms-component-accordion-bg-open").trim() !== "";
  });
  await controls.getByRole("button", { name: "Reset intent", exact: true }).click();
  await intent.filter({ hasText: "System" }).waitFor();
  await dividers.click();
  await controls.getByRole("combobox", { name: "Divider Color", exact: true }).waitFor({ state: "hidden" });
  assert.equal(await controls.getByRole("combobox", { name: "Divider Color", exact: true }).count(), 0);
  await page.waitForFunction(() => {
    const root = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion");
    return root?.dataset.bordered === "true" && root?.dataset.divided === "false";
  });
  assert.deepEqual(await borders(), { outer: "1px", divider: "0px" });
  await border.click();
  await dividers.click();
  assert.equal(await controls.getByRole("combobox", { name: "Default", exact: true }).innerText(), "No fill");
  await controls.getByRole("combobox", { name: "Default", exact: true }).click();
  assert.equal(await page.getByRole("option").evaluateAll(options => options.every(option => {
    const token = option.querySelector(".designer-floating-option-token")?.textContent;
    return !token || token.startsWith("semantic.color.surface.") || /\.(subtle|bg|bg-hover|bg-active)$/.test(token);
  })), true);
  await page.getByRole("option", { name: /^Sunken\b/ }).click();
  await page.waitForFunction(() => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && getComputedStyle(header).backgroundColor !== "rgba(0, 0, 0, 0)";
  });
  await controls.getByRole("button", { name: "Reset default", exact: true }).click();
  await page.waitForFunction(() => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && getComputedStyle(header).backgroundColor === "rgba(0, 0, 0, 0)";
  });
  await page.evaluate(story => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs: { defaultShade: 500 },
  }), story);
  const defaultColor = controls.getByRole("combobox", { name: "Default", exact: true });
  await defaultColor.filter({ hasText: "500" }).waitFor();
  const hoverColor = controls.getByRole("combobox", { name: "Hover", exact: true });
  await hoverColor.click();
  await page.getByRole("option", { name: /^No fill\b/ }).click();
  await hoverColor.filter({ hasText: "No fill" }).waitFor();
  assert.equal(await hoverColor.innerText(), "No fill");
  assert.equal(await paragraphStyle.innerText(), "Small");
  assert.equal(await controls.getByRole("combobox", { name: "Paragraph Color", exact: true }).innerText(), "Secondary");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.reload();
  await hoverColor.filter({ hasText: "No fill" }).waitFor();
  await radiusControl.locator(".designer-auto-value").waitFor({ state: "hidden" });
  assert.equal(await radiusControl.locator(".designer-floating-select-value").innerText(), "Md");
  assert.equal(await radiusControl.locator(".designer-auto-value").count(), 0);
  await controls.getByRole("button", { name: "Reset corner radius", exact: true }).click();
  await radiusControl.locator(".designer-auto-value").waitFor();
  await assertDefaultSelection(radiusControl);
  assert.equal(await hoverColor.innerText(), "No fill");
  await defaultColor.filter({ hasText: "500" }).waitFor();
  await controls.getByRole("button", { name: "Reset default", exact: true }).click();
  await defaultColor.filter({ hasText: "No fill" }).waitFor();
  assert.equal(await paragraphStyle.innerText(), "Small");
  assert.equal(await controls.getByRole("combobox", { name: "Paragraph Color", exact: true }).innerText(), "Secondary");
  await controls.getByRole("button", { name: "Reset hover", exact: true }).click();
  await hoverColor.filter({ hasText: "No fill" }).waitFor({ state: "hidden" });
  assert.notEqual(await hoverColor.innerText(), "No fill");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  const initial = await header.evaluate(el => getComputedStyle(el).paddingInlineStart);
  await density.getByRole("radio", { name: "Compact", exact: true }).click();
  await density.getByRole("radio", { name: "Compact", exact: true, checked: true }).waitFor();
  await page.waitForFunction(initial => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && getComputedStyle(header).paddingInlineStart !== initial;
  }, initial);
  const compact = await header.evaluate(el => getComputedStyle(el).paddingInlineStart);
  assert.ok(parseFloat(compact) < parseFloat(initial));
  await density.getByRole("radio", { name: "Relaxed", exact: true }).click();
  await density.getByRole("radio", { name: "Relaxed", exact: true, checked: true }).waitFor();
  await page.waitForFunction(initial => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && parseFloat(getComputedStyle(header).paddingInlineStart) > parseFloat(initial);
  }, initial);
  await density.getByRole("radio", { name: "Default", exact: true }).click();
  await density.getByRole("radio", { name: "Default", exact: true, checked: true }).waitFor();
  await page.waitForFunction(initial => {
    const header = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-accordion__trigger");
    return header && getComputedStyle(header).paddingInlineStart === initial;
  }, initial);
  assert.deepEqual(errors, []);
  console.log("Accordion: truthful default labels and selected menu options, Auto/Inherit provenance, explicit equal-shape persistence and reset, styles, state-radio keyboard selection, all 10 intent-filtered color menus, legacy shades, No fill persistence, density, interactions and 10 RTL responsive fits passed.");
} finally {
  await browser.close();
}
