import assert from "node:assert/strict";
import { chromium } from "playwright";
import axe from "axe-core";
import { PNG } from "pngjs";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { BUTTON_STATE_COLOR_BINDINGS, semanticColorPresentation } from "@uxms/storybook-addon-studio";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const local = process.argv.includes("--local") ? await serveStorybook() : null;
const origin = local?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const prefix = "studio-2-primitives-button";
const preview = page.frameLocator("#storybook-preview-iframe");
const controls = page.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
const tokenContext = createDefaultStudioContext();
const buttonTokens = [...compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, tokenContext).tokens.values()]
  .filter(token => {
    const [namespace, component] = token.path.split(".");
    return namespace === "component" && component === "button";
  });

async function openStory(name) {
  await page.goto(`${origin}/?path=/story/${prefix}--playground`);
  await preview.locator(".uxms-button").waitFor();
  await controls.getByRole("radiogroup", { name: "Variant", exact: true }).waitFor();
  await choose("Variant", { primary: "Solid", secondary: "Outline", tertiary: "Ghost" }[name]);
}

async function openComparison() {
  await page.goto(`${origin}/?path=/story/studio-3-composites-button-group--playground`);
  await preview.locator(".uxms-button-group").waitFor();
}

async function assertNestedButtonControls() {
  await openComparison();
  const buttons = preview.locator(".uxms-button");
  const edit = page.getByRole("button", { name: "Edit elements", exact: true });
  await edit.waitFor();
  assert.equal(await edit.getAttribute("aria-pressed"), "false");
  const element = page.getByRole("combobox", { name: "Element", exact: true });
  await element.click();
  await page.getByRole("option", { name: "Whole component", exact: true }).click();
  await buttons.nth(1).click();
  assert.equal(await page.getByTestId("nested-element-controls").count(), 0, "Edit off keeps canvas interaction natural");
  await edit.click();
  await preview.locator('[data-uxms-editing="true"]').waitFor();
  assert.equal(await edit.getAttribute("aria-pressed"), "true");
  await buttons.nth(1).click();
  const nested = page.getByTestId("nested-element-controls");
  await nested.waitFor();
  assert.deepEqual(await nested.locator(".designer-label").allTextContents(), [
    "Intent", "Variant", "Size", "Width Behavior", "Label", "Leading icon", "Trailing icon", "Icon Only", "Corner Radius", "Disabled", "Loading", "Toggle button",
  ]);
  assert.equal(await nested.getByRole("radiogroup", { name: "Preview", exact: true }).count(), 0);
  assert.equal(await nested.getByRole("radiogroup", { name: "States", exact: true }).count(), 0);
  assert.ok(await nested.getByRole("combobox", { name: "Leading icon", exact: true }).getAttribute("aria-label"));

  await nested.getByRole("combobox", { name: "Size", exact: true }).click();
  await page.getByRole("option", { name: /^Large/ }).click();
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelectorAll(".uxms-button")[1]?.getAttribute("data-size") === "lg");
  assert.equal(await buttons.nth(0).getAttribute("data-size"), "sm", "Selected scope leaves the first sibling unchanged");
  assert.equal(await buttons.nth(1).getAttribute("data-size"), "lg");
  assert.equal(await buttons.nth(2).getAttribute("data-size"), "sm", "Selected scope leaves the last sibling unchanged");

  await page.getByRole("radio", { name: "Matching", exact: true }).click();
  await nested.getByRole("combobox", { name: "Size", exact: true }).click();
  await page.getByRole("option", { name: /^Medium/ }).click();
  await page.waitForFunction(() => [...document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelectorAll(".uxms-button") ?? []].every(button => button.getAttribute("data-size") === "md"));
  assert.equal(await buttons.count(), 3);
  assert.equal(await page.getByRole("radio", { name: "Matching", exact: true }).isChecked(), true);
  await edit.click();
  await preview.locator('[data-uxms-editing="false"]').waitFor();
  assert.equal(await edit.getAttribute("aria-pressed"), "false");
  await page.waitForFunction(() => !document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector('[data-uxms-element-selected="true"]'));
  await buttons.nth(0).click();
  assert.match(await element.innerText(), /Today/, "Edit off does not change the selected element");
  await element.click();
  await page.getByRole("option", { name: /^button 1: Previous/ }).click();
  await nested.getByRole("heading", { name: /^button 1: Previous/ }).waitFor();
  assert.equal(await edit.getAttribute("aria-pressed"), "false", "Dropdown selection does not enable canvas editing");
  await edit.focus();
  await edit.press("Space");
  await preview.locator('[data-uxms-editing="true"]').waitFor();
  await edit.press("Space");
  await preview.locator('[data-uxms-editing="false"]').waitFor();
  console.log("PASS pencil Edit mode gates canvas selection, Element is a dropdown, selected edits one instance and matching edits stay inside its composite.");
}

async function choose(name, value) {
  const dropdown = controls.getByRole("combobox", { name, exact: true });
  if (await dropdown.count()) {
    await dropdown.click();
    await page.getByRole("option").filter({ hasText: value }).first().click();
  } else await controls.getByRole("radiogroup", { name, exact: true }).getByRole("radio", { name: value, exact: true }).click();
}

async function waitForButton(attribute, value) {
  await page.waitForFunction(({ attribute, value }) => {
    const button = document.querySelector("#storybook-preview-iframe")?.contentDocument?.querySelector(".uxms-button");
    return button?.getAttribute(attribute) === value;
  }, { attribute, value });
}

async function assertInspectorRefinements() {
  let fits = 0;
  for (const mode of ["light", "dark"]) for (const direction of ["ltr", "rtl"]) {
    const inspector = await browser.newPage({ viewport: { width: 1440, height: 1200 }, colorScheme: mode });
    inspector.on("pageerror", error => errors.push(error.message));
    try {
      await inspector.goto(`${origin}/?path=/story/${prefix}--playground&globals=uxmsMode:${mode};uxmsDir:${direction}`);
      const panel = inspector.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
      const preview = inspector.frameLocator("#storybook-preview-iframe");
      const button = preview.locator(".uxms-button");
      const stateControls = panel.getByRole("radiogroup", { name: "States", exact: true });
      await panel.getByRole("combobox", { name: "Hover", exact: true }).waitFor({ timeout: 30000 });
      assert.equal(await stateControls.count(), 1);
      assert.equal(await panel.getByRole("radiogroup", { name: "Preview", exact: true }).count(), 0);
      assert.equal(await stateControls.getByRole("radio", { checked: true }).getAttribute("value"), "default");
      const resolved = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, tokenContext);
      for (const [state, binding] of Object.entries(BUTTON_STATE_COLOR_BINDINGS)) {
        const name = state[0].toUpperCase() + state.slice(1);
        const presentation = semanticColorPresentation(binding, resolved, { intent: "default" });
        const label = presentation.control.labels[presentation.studioDefaultValue];
        assert.match(await panel.getByRole("combobox", { name, exact: true }).innerText(), new RegExp(`^\\s*${label}\\b`), `${mode}/${direction}/${state}: compiled default selected`);
      }
      await panel.getByRole("switch", { name: "Leading Icon", exact: true }).click();
      await panel.getByRole("combobox", { name: "Leading Icon Selector", exact: true }).waitFor();
      await panel.getByRole("switch", { name: "Trailing Icon", exact: true }).click();
      await panel.getByRole("combobox", { name: "Trailing Icon Selector", exact: true }).waitFor();
      for (const width of [320, 375, 390, 768, 1440]) {
        await panel.evaluate((root, width) => { root.style.width = `${width}px`; }, width);
        const issues = await panel.evaluate(root => {
          const problems = [...root.querySelectorAll(".designer-field, .designer-segment")]
            .filter(field => field.scrollWidth > field.clientWidth + 1).map(field => `Overflow: ${field.textContent}`);
          const width = root.querySelector('[role="radiogroup"][aria-label="Width Behavior"]');
          const label = width.closest(".designer-field").querySelector(".designer-label");
          const center = element => { const box = element.getBoundingClientRect(); return box.y + box.height / 2; };
          if (Math.abs(center(width) - center(label)) > 1) problems.push("Width label is not on the value row");
          if (getComputedStyle(label).textOverflow !== "ellipsis") problems.push("Width label does not truncate");
          for (const name of ["Leading", "Trailing"]) {
            const toggle = root.querySelector(`[role="switch"][aria-label="${name} Icon"]`);
            const selector = root.querySelector(`[role="combobox"][aria-label="${name} Icon Selector"]`);
            if (toggle.closest(".designer-field") !== selector.closest(".designer-field") || Math.abs(center(toggle) - center(selector)) > 1)
              problems.push(`${name} icon is not on its toggle row`);
            if ([...root.querySelectorAll(".designer-label")].some(label => label.textContent === `${name} Icon Selector`))
              problems.push(`${name} selector has a duplicate visible label`);
          }
          for (const radio of root.querySelectorAll(".designer-state-radio")) {
            const field = radio.closest(".designer-field");
            const input = field.querySelector('[role="combobox"]');
            const r = radio.getBoundingClientRect();
            const i = input.getBoundingClientRect();
            if (Math.abs(center(radio) - center(input)) > 1) problems.push(`${radio.value} radio is not beside its input`);
            if (getComputedStyle(root).direction === "rtl" ? r.left < i.right : r.right > i.left)
              problems.push(`${radio.value} radio is not before its input`);
          }
          return problems;
        });
        assert.deepEqual(issues, [], `${mode}/${direction}/${width}`);
        fits++;
      }
      await panel.evaluate(root => { root.style.width = ""; });
      const leading = panel.getByRole("combobox", { name: "Leading Icon Selector", exact: true });
      const initialWidth = (await leading.boundingBox()).width;
      await leading.click();
      await inspector.getByRole("searchbox", { name: "Find Leading Icon Selector", exact: true }).fill("alarm-clock");
      const option = inspector.getByRole("option", { name: "Alarm Clock lucide:alarm-clock", exact: true });
      const alignment = await option.evaluate(option => {
        const icon = option.querySelector(".uxms-icon").getBoundingClientRect();
        const label = option.querySelector(".designer-floating-option-label").getBoundingClientRect();
        return Math.abs(icon.y + icon.height / 2 - label.y - label.height / 2);
      });
      assert.ok(alignment < 1, `${mode}/${direction}: dropdown glyph aligns with label, not token description`);
      await option.click();
      await panel.getByRole("button", { name: "Reset leading icon selector", exact: true }).waitFor();
      assert.equal((await leading.boundingBox()).width, initialWidth, "Icon reset does not resize its selector");
      await panel.getByRole("button", { name: "Reset leading icon selector", exact: true }).click();
      await panel.getByRole("button", { name: "Reset leading icon selector", exact: true }).waitFor({ state: "detached" });
      assert.equal(await leading.evaluate(element => element === document.activeElement), false);
      if (mode === "light" && direction === "ltr") {
        const setState = async state => {
          await stateControls.getByRole("radio", { name: state, exact: true }).click();
          await stateControls.locator(`input[value="${state.toLowerCase()}"]:checked`).waitFor();
          await inspector.waitForFunction(state => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").getAttribute("data-preview-state") === (state === "default" ? null : state), state.toLowerCase());
        };
        const selectShade = async (state, token) => {
          await panel.getByRole("combobox", { name: state, exact: true }).click();
          const option = inspector.getByRole("option").filter({ hasText: token });
          const color = await option.locator(".designer-floating-option-swatch").evaluate(swatch => getComputedStyle(swatch).backgroundColor);
          await option.click();
          await inspector.waitForFunction(color => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button")).backgroundColor === color, color);
        };
        const defaultRadio = stateControls.getByRole("radio", { name: "Default", exact: true });
        await defaultRadio.focus();
        await inspector.keyboard.press("ArrowDown");
        await inspector.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").dataset.previewState === "hover");
        await stateControls.locator('input[value="hover"]:checked').waitFor();
        assert.equal(await stateControls.getByRole("radio", { name: "Hover", exact: true }).isChecked(), true);
        for (const state of ["Default", "Hover", "Pressed", "Focus", "Disabled", "Loading"]) {
          await setState(state);
          const trigger = panel.getByRole("combobox", { name: state, exact: true });
          const original = await trigger.innerText();
          await selectShade(state, /^\s*Raised\b/.test(original) ? "semantic.color.surface.sunken" : "semantic.color.surface.raised");
          await panel.getByRole("button", { name: `Reset ${state.toLowerCase()}`, exact: true }).click();
          for (let tries = 0; await trigger.innerText() !== original; tries += 1) {
            assert.ok(tries < 50, `${state}: reset reveals ${original}`);
            await inspector.waitForTimeout(100);
          }
          assert.equal(await stateControls.getByRole("radio", { name: state, exact: true }).isChecked(), true, "Shade reset preserves selected preview");
        }
        await setState("Hover");
        await selectShade("Hover", "semantic.color.surface.raised");
        await inspector.getByRole("button", { name: "Save changes", exact: true }).click();
        await inspector.reload();
        await panel.getByRole("combobox", { name: "Hover", exact: true }).filter({ hasText: /^\s*Raised\b/ }).waitFor({ timeout: 30000 });
        await button.waitFor();
        await inspector.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").dataset.previewState === "hover");
        await stateControls.locator('input[value="hover"]:checked').waitFor();
        assert.equal(await stateControls.getByRole("radio", { name: "Hover", exact: true }).isChecked(), true, "Reload restores selected radio");
        assert.equal(await button.evaluate(button => button.style.getPropertyValue("--uxms-component-button-tone-bg-hover")), resolvedCssValue(resolved, "semantic.color.surface.raised"));
        await selectShade("Hover", "semantic.color.surface.sunken");
        await inspector.getByRole("button", { name: "Reset", exact: true }).click();
        await panel.getByRole("combobox", { name: "Hover", exact: true }).filter({ hasText: /^\s*Raised\b/ }).waitFor();
        await panel.getByRole("button", { name: "Reset hover", exact: true }).click();
        await panel.getByRole("button", { name: "Reset hover", exact: true }).waitFor({ state: "detached" });
      }
      await panel.screenshot({ path: `.artifacts/button-structure/states-${mode}-${direction}.png` });
      console.log(`PASS refined inspector ${mode}/${direction}: inline fields, defaults, glyph alignment and stable reset.`);
    } finally { await inspector.close(); }
  }
  console.log(`PASS ${fits} responsive inspector fits, all six state shade edits/resets and shade save/reload/discard.`);
}

async function assertArchitectedContract() {
  for (const mode of ["light", "dark"]) {
    for (const direction of ["ltr", "rtl"]) {
      const inspector = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: mode });
      inspector.setDefaultTimeout(10000);
      try {
        await inspector.goto(`${origin}/?path=/story/${prefix}--playground&globals=uxmsMode:${mode};uxmsDir:${direction}`);
        const panel = inspector.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
        const button = inspector.frameLocator("#storybook-preview-iframe").locator(".uxms-button");
        await panel.getByRole("radiogroup", { name: "States", exact: true }).waitFor({ timeout: 30000 });
        assert.deepEqual(await panel.locator(".designer-label").allTextContents(),
          ["Intent", "Variant", "Size", "Width Behavior", "Label", "Leading Icon", "Trailing Icon", "Icon Only", "Corner Radius", "Default", "Hover", "Pressed", "Focus", "Disabled", "Loading"]);
        for (const width of [320, 375, 390, 768, 1600]) {
          await panel.evaluate((root, width) => { root.style.width = `${width}px`; }, width);
          const issues = await panel.evaluate(root => [...root.querySelectorAll(".designer-field, .designer-segment")]
            .filter(field => field.scrollWidth > field.clientWidth + 1).map(field => field.textContent));
          assert.deepEqual(issues, [], `${mode}/${direction}/${width}: inspector overflow or truncated segments`);
        }
        await panel.evaluate(root => { root.style.width = ""; });
        console.log(`Checking ${mode}/${direction}: inspector fits passed.`);
        const select = async (field, label) => {
          await panel.getByRole("combobox", { name: field, exact: true }).click();
          await inspector.getByRole("option").filter({ hasText: label }).first().click();
        };
        const state = async name => {
          const states = panel.getByRole("radiogroup", { name: "States", exact: true });
          await states.getByRole("radio", { name, exact: true }).click();
          await states.locator(`input[value="${name.toLowerCase()}"]:checked`).waitFor();
          await inspector.waitForFunction(name => document.querySelector("#storybook-preview-iframe").contentDocument
            .querySelector(".uxms-button").getAttribute("data-preview-state") === (name === "Default" ? null : name.toLowerCase()), name);
        };
        const waitForColor = color => inspector.waitForFunction(color => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument
          .querySelector(".uxms-button")).backgroundColor === color, color);
        for (const intent of ["Brand", "Neutral", "Danger"]) {
          await select("Intent", intent);
          for (const variant of ["Solid", "Outline", "Ghost"]) {
            await panel.getByRole("radiogroup", { name: "Variant" }).getByRole("radio", { name: variant, exact: true }).click();
            const stateColors = {};
            for (const name of ["Hover", "Pressed"]) {
              await state(name);
              const colors = await button.evaluate((button, name) => {
                const token = `--uxms-component-button-tone-bg-${name === "Hover" ? "hover" : "active"}`;
                const probe = document.createElement("span");
                probe.style.position = "absolute";
                document.body.append(probe);
                const appearance = button.dataset.appearance;
                const fill = getComputedStyle(button).getPropertyValue(token);
                const alpha = getComputedStyle(button).getPropertyValue("--uxms-opacity-10");
                probe.style.backgroundColor = appearance === "solid" ? fill
                  : `color-mix(in srgb, ${fill} calc(${alpha} * 100%), transparent)`;
                probe.style.color = fill;
                const result = { actual: getComputedStyle(button).backgroundColor, expected: getComputedStyle(probe).backgroundColor,
                  border: getComputedStyle(button).borderColor, scale: getComputedStyle(probe).color };
                probe.remove();
                return result;
              }, name);
              await inspector.waitForTimeout(250);
              assert.equal(await button.evaluate(button => getComputedStyle(button).backgroundColor), colors.expected, `${intent}/${variant}/${name}: compiled state color`);
              if (variant === "Outline") assert.equal(await button.evaluate(button => getComputedStyle(button).borderColor), colors.scale);
              stateColors[name] = colors.expected;
            }
            await state("Default");
            await button.hover();
            await waitForColor(stateColors.Hover);
            await inspector.mouse.down();
            await waitForColor(stateColors.Pressed);
            await inspector.mouse.up();
            await waitForColor(stateColors.Hover);
            assert.equal(await button.getAttribute("data-preview-state"), null, "Default stays interactive during real pointer interaction");
            await panel.getByRole("radiogroup", { name: "Variant", exact: true }).hover();
          }
        }
        await select("Intent", "Brand");
        await panel.getByRole("radiogroup", { name: "Variant" }).getByRole("radio", { name: "Solid", exact: true }).click();
        await state("Default");
        for (const [size, height] of [["Small", 32], ["Medium", 40], ["Large", 48]]) {
          await select("Size", size);
          await inspector.waitForFunction(height => document.querySelector("#storybook-preview-iframe").contentDocument
            .querySelector(".uxms-button").getBoundingClientRect().height === height, height, { timeout: 10000 });
        }
        await panel.getByRole("switch", { name: "Leading Icon", exact: true }).click();
        const leading = panel.getByRole("combobox", { name: "Leading Icon Selector", exact: true });
        await leading.click();
        await inspector.getByRole("searchbox", { name: "Find Leading Icon Selector", exact: true }).fill("alarm-clock");
        await inspector.getByRole("option", { name: "Alarm Clock lucide:alarm-clock", exact: true }).click();
        await button.locator('[data-icon="lucide:alarm-clock"][data-icon-pack="lucide"]').waitFor();
        await panel.getByRole("switch", { name: "Trailing Icon", exact: true }).click();
        await button.locator('[data-icon="lucide:arrow-right"]').waitFor();
        for (const withIcons of [true, false]) {
          if (!withIcons) {
            await panel.getByRole("switch", { name: "Leading Icon", exact: true }).click();
            await panel.getByRole("switch", { name: "Trailing Icon", exact: true }).click();
          }
          await state("Default");
          const width = await button.evaluate(button => button.getBoundingClientRect().width);
          await state("Loading");
          const loading = await button.evaluate(button => ({
            width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height, busy: button.getAttribute("aria-busy"),
            labelOpacity: getComputedStyle(button.querySelector(".uxms-button__label")).opacity,
            spinner: Boolean(button.querySelector(".uxms-button__spinner")),
          }));
          assert.equal(loading.width, width, `${mode}/${direction}: loading width must be exact`);
          assert.equal(loading.height, 48, `${mode}/${direction}: Large target stays 48px with or without icons`);
          assert.deepEqual([loading.busy, loading.labelOpacity, loading.spinner], ["true", "0", true]);
        }
        await state("Disabled");
        assert.equal(await button.isDisabled(), true);
        await state("Focus");
        assert.notEqual(await button.evaluate(button => getComputedStyle(button).outlineStyle), "none");
        await state("Default");
        assert.equal(await button.isDisabled(), false);
        assert.equal(await button.getAttribute("aria-busy"), null);
        await button.evaluate(button => {
          button.dataset.testActivations = "0";
          button.addEventListener("click", () => { button.dataset.testActivations = String(Number(button.dataset.testActivations) + 1); });
        });
        await button.focus();
        await inspector.keyboard.press("Enter");
        await inspector.keyboard.press("Space");
        assert.equal(await button.getAttribute("data-test-activations"), "2", "Default supports native Enter and Space activation");
        assert.equal(await button.evaluate(button => button.matches(":focus-visible")), true);
        assert.notEqual(await button.evaluate(button => getComputedStyle(button).outlineStyle), "none", "Default shows real keyboard focus");
        await panel.getByRole("switch", { name: "Icon Only", exact: true }).click();
        await panel.getByRole("radiogroup", { name: "Width Behavior" }).getByRole("radio", { name: "Fill Container", exact: true }).click();
        await inspector.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").hasAttribute("data-icon-only"));
        const square = await button.evaluate(button => ({
          width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height,
          radius: getComputedStyle(button).borderTopLeftRadius,
        }));
        assert.deepEqual(square, { width: 48, height: 48, radius: "50%" });
        await select("Corner Radius", "Md");
        await inspector.waitForFunction(() => !document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").hasAttribute("data-radius-inherited"));
        assert.equal(await button.evaluate(button => new Set(["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"].map(side => getComputedStyle(button)[side])).size), 1);
        await panel.getByRole("button", { name: "Reset corner radius", exact: true }).click();
        await inspector.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").hasAttribute("data-radius-inherited"));
        await panel.getByRole("button", { name: "Reset corner radius", exact: true }).waitFor({ state: "detached" });
        assert.equal(await panel.getByRole("button", { name: "Reset corner radius", exact: true }).count(), 0);
        console.log(`PASS ${mode}/${direction}: ordered inspector, interaction colors, target sizes, loading and icon-only radius.`);
      } finally { await inspector.close(); }
    }
  }
  const persistence = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  try {
    await persistence.goto(`${origin}/?path=/story/${prefix}--playground&args=statePreview:none`);
    const panel = persistence.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
    const states = panel.getByRole("radiogroup", { name: "States", exact: true });
    const button = persistence.frameLocator("#storybook-preview-iframe").locator(".uxms-button");
    await states.locator('input[value="default"]:checked').waitFor();
    assert.equal(await button.getAttribute("data-preview-state"), null, "Legacy No state opens interactive Default");
    assert.equal(await states.getByRole("radio", { name: "No state", exact: true }).count(), 0);
    const label = panel.getByRole("textbox", { name: "Label", exact: true });
    await label.fill("Saved architected action");
    await panel.getByRole("radiogroup", { name: "States", exact: true }).getByRole("radio", { name: "Loading", exact: true }).click();
    await panel.getByRole("radiogroup", { name: "States", exact: true }).locator('input[value="loading"]:checked').waitFor();
    await persistence.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").getAttribute("aria-busy") === "true", null, { timeout: 10000 });
    await persistence.getByRole("button", { name: "Save changes", exact: true }).click();
    await persistence.reload();
    const saved = persistence.frameLocator("#storybook-preview-iframe").getByRole("button", { name: "Saved architected action", exact: true });
    await saved.waitFor();
    await persistence.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").getAttribute("aria-busy") === "true", null, { timeout: 10000 });
    assert.equal(await saved.getAttribute("aria-busy"), "true");
    await label.fill("Unsaved action");
    await persistence.getByRole("button", { name: "Reset", exact: true }).click();
    await saved.waitFor();
    await panel.getByRole("button", { name: "Reset label", exact: true }).click();
    await persistence.frameLocator("#storybook-preview-iframe").getByRole("button", { name: "Continue", exact: true }).waitFor();
    await states.getByRole("radio", { name: "Default", exact: true }).click();
    await persistence.waitForFunction(() => !document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").hasAttribute("data-preview-state"));
    await persistence.getByRole("button", { name: "Save changes", exact: true }).click();
    await persistence.reload();
    await states.locator('input[value="default"]:checked').waitFor();
    assert.equal(await button.getAttribute("data-preview-state"), null, "Reload restores interactive Default");
    await states.getByRole("radio", { name: "Disabled", exact: true }).click();
    await persistence.waitForFunction(() => document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").disabled);
    await persistence.getByRole("button", { name: "Reset", exact: true }).click();
    await states.locator('input[value="default"]:checked').waitFor();
    await persistence.waitForFunction(() => !document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-button").hasAttribute("data-preview-state"));
    assert.equal(await button.isDisabled(), false, "Panel Reset restores saved interactive Default");
  } finally { await persistence.close(); }
  console.log("PASS exact ordered Button schema, 20 inspector fits, Lucide selectors, 32/40/48px heights, loading width stability, interactive Default pointer/keyboard behavior, legacy state compatibility, persistence, deterministic named states and inherited square geometry.");
}

function titleLockup(header) {
  const title = getComputedStyle(header.querySelector("h1"));
  const eyebrow = getComputedStyle(header.querySelector(".showcase-eyebrow"));
  const dot = getComputedStyle(header.querySelector(".showcase-dot"));
  return {
    title: [title.fontFamily, title.fontSize, title.fontWeight, title.letterSpacing, title.lineHeight],
    eyebrow: [eyebrow.fontFamily, eyebrow.fontSize, eyebrow.fontWeight, eyebrow.letterSpacing],
    dot: [dot.fontFamily, dot.fontSize, dot.fontWeight],
  };
}

function tokenChipStyle(chip) {
  const style = getComputedStyle(chip);
  return [style.backgroundColor, style.color, style.borderRadius, style.padding, style.font];
}

async function assertDocsLayout(target, width) {
  assert.equal(await target.locator(".component-docs-preview .uxms-measurement-ruler").count(), 0, "Docs windows start without measurement chrome until Grid or Measure is toggled");
  const layout = await target.locator(".component-documentation").evaluate(root => {
    const region = root.querySelector('[role="region"][aria-label="Button variant comparison"]');
    const title = root.querySelector(".showcase-hero h1");
    const chip = root.querySelector(".foundation-token-count");
    const topline = root.querySelector(".showcase-hero__topline");
    return {
      regionWidth: region.getBoundingClientRect().width,
      tableWidth: region.querySelector("table").getBoundingClientRect().width,
      titleSize: getComputedStyle(title).fontSize,
      dotSize: getComputedStyle(title.querySelector(".showcase-dot")).fontSize,
      chipText: chip.textContent,
      chipRightOffset: chip.getBoundingClientRect().right - topline.getBoundingClientRect().right,
      windows: [...root.querySelectorAll(".component-docs-preview")].map(win => win.getAttribute("aria-label")),
      gridColumns: getComputedStyle(root.querySelector(".component-docs-preview-grid")).gridTemplateColumns.split(" ").length,
      firstAfterTitle: root.querySelector(".button-docs-title").nextElementSibling?.classList.contains("component-docs-preview"),
      previews: [...root.querySelectorAll(".component-docs-preview__canvas")].map(area => {
        const box = area.getBoundingClientRect();
        const button = area.querySelector(".uxms-button").getBoundingClientRect();
        return { dx: button.x + button.width / 2 - box.x - box.width / 2, dy: button.y + button.height / 2 - box.y - box.height / 2 };
      }),
    };
  });
  assert.equal(layout.dotSize, layout.titleSize, "Accent dot must inherit the title typography");
  assert.deepEqual(layout.windows, ["Default preview", "Small preview", "Medium preview", "Large preview", "Primary preview", "Secondary preview", "Tertiary preview"],
    "One default preview, then one window per size and per variant");
  assert.equal(layout.gridColumns, width >= 768 ? 3 : 1, `Docs ${width}: size and variant windows form a three-column grid that stacks on mobile`);
  assert.ok(layout.firstAfterTitle, "The default preview sits directly below the title lockup");
  assert.equal(layout.chipText, `${buttonTokens.length} tokens`, "Count only the resolved tokens owned by Button");
  assert.ok(Math.abs(layout.chipRightOffset) < 1, `Docs ${width}: token chip must align to the header's trailing edge`);
  if (width >= 768) assert.ok(Math.abs(layout.tableWidth - layout.regionWidth) < 1, "Usage table must fill the document width");
  for (const { dx, dy } of layout.previews) {
    assert.ok(Math.abs(dx) < 1, `Docs ${width}: horizontal center offset ${dx}`);
    assert.ok(Math.abs(dy) < 1, `Docs ${width}: vertical center offset ${dy}`);
  }
}

async function assertMeasurement(target, label) {
  const frame = target.locator('.uxms-measurement-canvas[data-active="true"]');
  await frame.waitFor();
  await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const geometry = await frame.evaluate(root => {
    const plot = root.querySelector(".uxms-measurement-plot");
    const area = plot.getBoundingClientRect();
    const button = root.querySelector(".uxms-button").getBoundingClientRect();
    const horizontal = root.querySelector('[data-axis="x"]').getBoundingClientRect();
    const vertical = root.querySelector('[data-axis="y"]').getBoundingClientRect();
    const xTicks = [...root.querySelectorAll(".uxms-measurement-ruler--x g[data-coordinate]")].map(tick => ({
      coordinate: Number(tick.dataset.coordinate),
      position: Number(tick.querySelector("line").getAttribute("x1")),
    }));
    return {
      dx: button.x + button.width / 2 - area.x - area.width / 2,
      dy: button.y + button.height / 2 - area.y - area.height / 2,
      xStart: horizontal.x - button.x, xEnd: horizontal.right - button.right,
      yStart: vertical.y - button.y, yEnd: vertical.bottom - button.bottom,
      zeroX: Number(root.querySelector('[data-origin="x"]').getAttribute("x1")) - button.x + area.x,
      zeroY: Number(root.querySelector('[data-origin="y"]').getAttribute("y1")) - button.y + area.y,
      xTicks,
      gridX: parseFloat(plot.style.getPropertyValue("--uxms-measurement-origin-x")) - button.x + area.x,
      gridY: parseFloat(plot.style.getPropertyValue("--uxms-measurement-origin-y")) - button.y + area.y,
      widthLabel: root.querySelector('[data-dimension="x"]')?.textContent,
      heightLabel: root.querySelector('[data-dimension="y"]')?.textContent,
      width: button.width,
      height: button.height,
      padding: [...root.querySelectorAll(".uxms-measurement-ruler [data-spacing='padding']")].map(range => {
        const side = range.dataset.side;
        const style = getComputedStyle(root.querySelector(".uxms-button"));
        return { actual: Number(range.dataset.size), expected: parseFloat(style.getPropertyValue(`padding-${side}`)) };
      }),
      overlaps: ["x", "y"].flatMap(axis => {
        const bands = [...root.querySelectorAll(`[data-axis="${axis}"] rect`)].map(rect => ({
          kind: rect.dataset.kind, start: Number(rect.getAttribute(axis)),
          size: Number(rect.getAttribute(axis === "x" ? "width" : "height")),
        }));
        return bands.filter(band => band.kind === "component").flatMap(blue =>
          bands.filter(band => band.kind === "padding").map(green =>
            Math.max(0, Math.min(blue.start + blue.size, green.start + green.size) - Math.max(blue.start, green.start))));
      }),
    };
  });
  assert.equal(geometry.widthLabel, String(Math.round(geometry.width * 100) / 100), `${label}: horizontal size label`);
  assert.equal(geometry.heightLabel, String(Math.round(geometry.height * 100) / 100), `${label}: vertical size label`);
  assert.ok(geometry.padding.every(value => value.actual === value.expected), `${label}: ruler padding must be the component's computed padding`);
  assert.ok(geometry.overlaps.every(value => value < 0.001), `${label}: blue and green bands must be disjoint`);
  for (const field of ["dx", "dy", "xStart", "xEnd", "yStart", "yEnd", "zeroX", "zeroY", "gridX", "gridY"]) {
    assert.ok(Math.abs(geometry[field]) < 1, `${label}: ${field} offset ${geometry[field]}px`);
  }
  assert.ok(geometry.xTicks.some(tick => tick.coordinate < 0), `${label}: negative coordinates must precede zero`);
  for (let index = 1; index < geometry.xTicks.length; index++) {
    assert.equal(geometry.xTicks[index].position - geometry.xTicks[index - 1].position, 8, `${label}: actual ruler tick spacing`);
  }
}

async function setAnnotations(target, enabled, tool) {
  if (tool) {
    if (await target.locator(".uxms-measurement-annotations").isVisible() !== enabled) await tool.click();
  } else {
    await target.locator(".uxms-measurement-canvas").evaluate((_, enabled) => {
      window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateGlobals", { globals: { measureEnabled: enabled } });
    }, enabled);
  }
  await target.locator(".uxms-measurement-annotations").waitFor({ state: enabled ? "visible" : "detached" });
}

async function setGrid(target, enabled) {
  await target.locator(".uxms-measurement-canvas").evaluate((_, enabled) => {
    window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateGlobals", { globals: { backgrounds: { grid: enabled } } });
  }, enabled);
  await target.locator(`.uxms-measurement-canvas[data-grid="${enabled ? "on" : "off"}"]`).waitFor();
}

async function assertAnnotations(target, label) {
  const root = target.locator(".uxms-measurement-canvas");
  await root.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const offsets = await root.evaluate(root => {
    const button = root.querySelector(".uxms-button");
    const style = getComputedStyle(button);
    const values = [];
    for (const side of ["top", "right", "bottom", "left"]) {
      const padding = parseFloat(style.getPropertyValue(`padding-${side}`));
      const range = root.querySelector(`[data-annotation="padding-${side}"]`);
      if (padding === 0) {
        if (range) throw new Error(`Zero ${side} padding must not create a region`);
      } else {
        if (!range) throw new Error(`Missing ${side} padding`);
        values.push(Number(range.getAttribute(side === "left" || side === "right" ? "width" : "height")) - padding);
      }
    }
    return values;
  });
  assert.ok(offsets.every(value => Math.abs(value) < 1), `${label}: annotations must follow the actual component box model: ${offsets}`);
  assert.equal(await root.locator('[data-annotation="component"], .uxms-measurement-component-box').count(), 0, `${label}: no added component outline`);
  const dimensions = await root.evaluate(root => {
    const component = root.querySelector(".uxms-button");
    const box = component.getBoundingClientRect();
    const plot = root.querySelector(".uxms-measurement-plot").getBoundingClientRect();
    const style = getComputedStyle(component);
    const labels = [...root.querySelectorAll("[data-annotation-label]")].map(label => label.getBoundingClientRect());
    const overlaps = labels.flatMap((a, index) => labels.slice(index + 1).map(b =>
      a.x < b.right - 0.1 && a.right > b.x + 0.1 && a.y < b.bottom - 0.1 && a.bottom > b.y + 0.1));
    const spans = [...root.querySelectorAll("[data-annotation-dimension]")].map(group => {
      const id = group.dataset.annotationDimension;
      const expected = id === "width" ? box.width : id === "height" ? box.height : parseFloat(style.getPropertyValue(id));
      const horizontal = id === "width" || id.endsWith("left") || id.endsWith("right");
      const line = group.querySelector(".uxms-measurement-dimension-line");
      const start = line.getPointAtLength(8);
      const end = line.getPointAtLength(8 + expected);
      return (horizontal ? end.x - start.x : end.y - start.y) - expected;
    });
    return {
      overlaps,
      outside: labels.every(label => label.bottom <= box.y + 0.1 || label.right <= box.x + 0.1
        || label.x >= box.right - 0.1 || label.y >= box.bottom - 0.1),
      horizontalFit: labels.every(label => label.x >= plot.x - 0.1 && label.right <= plot.right + 0.1),
      paddingCount: root.querySelectorAll("[data-padding-value]").length,
      expectedPaddingCount: ["top", "right", "bottom", "left"].filter(side => parseFloat(style.getPropertyValue(`padding-${side}`)) > 0).length,
      spans,
    };
  });
  assert.ok(dimensions.outside && dimensions.horizontalFit, `${label}: labels must remain outside the component and fit the plot`);
  assert.ok(dimensions.overlaps.every(value => !value), `${label}: dimension labels must not overlap`);
  assert.equal(dimensions.paddingCount, dimensions.expectedPaddingCount, `${label}: include tiny padding measurements`);
  assert.ok(dimensions.spans.every(value => Math.abs(value) < 0.1), `${label}: true projected spans must not expand to fit labels: ${dimensions.spans}`);
  assert.equal(await target.locator("canvas").count(), 0, `${label}: stock Measure must not highlight preview wrappers`);
}

async function assertPreviewBlend(canvas, selector, label) {
  const root = canvas.locator(".uxms-measurement-canvas");
  const region = root.locator(selector);
  const box = await region.boundingBox();
  const clip = { x: Math.floor(box.x + box.width / 2), y: Math.floor(box.y) + 3, width: 1, height: 1 };
  const foreground = await region.evaluate(element => {
    const context = document.createElement("canvas").getContext("2d");
    const style = getComputedStyle(element);
    context.fillStyle = style.fill;
    context.fillRect(0, 0, 1, 1);
    return { pixel: [...context.getImageData(0, 0, 1, 1).data], opacity: style.fillOpacity, stroke: style.stroke };
  });
  assert.equal(foreground.opacity, "0.5", `${label}: preview fill opacity`);
  assert.equal(foreground.stroke, "none", `${label}: no highlight-region outline`);
  const border = () => canvas.locator(".uxms-button").evaluate(button => {
    const style = getComputedStyle(button);
    return ["Top", "Right", "Bottom", "Left"].map(side => [style[`border${side}Width`], style[`border${side}Style`], style[`border${side}Color`]]);
  });
  const rulerPaint = () => root.locator(".uxms-measurement-ruler [data-spacing]").evaluateAll(elements =>
    elements.map(element => { const style = getComputedStyle(element); return [style.fill, style.fillOpacity]; }));
  const beforeBorder = await border();
  const beforeRulers = await rulerPaint();
  const overlay = PNG.sync.read(await canvas.screenshot({ clip })).data;
  await setAnnotations(canvas, false);
  const underlying = PNG.sync.read(await canvas.screenshot({ clip })).data;
  assert.deepEqual(await border(), beforeBorder, `${label}: the authored component border must not change`);
  assert.deepEqual(await rulerPaint(), beforeRulers, `${label}: ruler treatments must not change with annotation fills`);
  for (let channel = 0; channel < 3; channel++) {
    const expected = (underlying[channel] + foreground.pixel[channel]) / 2;
    assert.ok(Math.abs(overlay[channel] - expected) <= 1, `${label}: actual 50% blend channel ${channel}: ${overlay[channel]} versus ${expected}`);
  }
  await setAnnotations(canvas, true);
  assert.deepEqual(await border(), beforeBorder);
  const opacities = await root.evaluate(root => [
    getComputedStyle(root.querySelector(".uxms-measurement-annotations")).opacity,
    ...[...root.querySelectorAll(".uxms-measurement-dimension-line")].flatMap(element => {
      const style = getComputedStyle(element);
      return [style.opacity, style.strokeOpacity];
    }),
    ...[...root.querySelectorAll("[data-annotation-label]")].map(element => getComputedStyle(element).opacity),
  ]);
  assert.ok(opacities.every(opacity => opacity === "1"), `${label}: do not fade exterior measurements or the whole overlay`);
}

async function assertGridLayout(target, enabled, label) {
  const root = target.locator(".uxms-measurement-canvas");
  await target.locator(`.uxms-measurement-canvas[data-grid="${enabled ? "on" : "off"}"]`).waitFor();
  await root.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await root.locator(".uxms-measurement-ruler").count(), enabled ? 2 : 0, `${label}: ruler visibility`);
  assert.equal(await root.locator(".uxms-measurement-corner").count(), enabled ? 1 : 0, `${label}: corner visibility`);
  const offsets = await root.evaluate((root, enabled) => {
    const frame = root.getBoundingClientRect();
    const plot = root.querySelector(".uxms-measurement-plot").getBoundingClientRect();
    const button = root.querySelector(".uxms-button").getBoundingClientRect();
    const strip = enabled ? 28 : 0;
    return [plot.x - frame.x - strip, plot.y - frame.y - strip,
      plot.width - frame.width + strip, plot.height - frame.height + strip,
      button.x + button.width / 2 - plot.x - plot.width / 2,
      button.y + button.height / 2 - plot.y - plot.height / 2];
  }, enabled);
  assert.ok(offsets.every(value => Math.abs(value) < 1), `${label}: reclaim strips and recenter without scaling: ${offsets}`);
}

async function assertInspectorInteractions(canvas, mode) {
  const root = canvas.locator(".uxms-measurement-canvas");
  assert.equal(await root.locator(".uxms-measurement-tools").count(), 0, `${mode}: no floating canvas tools`);
  assert.equal(await root.getByRole("button").count(), 1, `${mode}: only the authored button belongs in the preview`);
  await canvas.locator(".uxms-button").focus();

  const paint = await root.evaluate(root => {
    const context = document.createElement("canvas").getContext("2d");
    const alpha = selector => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(root.querySelector(selector)).stroke;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[3];
    };
    const padding = root.querySelector('[data-annotation="padding-left"]');
    const probe = document.createElement("span");
    probe.style.color = "var(--uxms-semantic-color-success-text)";
    root.append(probe);
    const result = {
      minor: alpha(".uxms-measurement-tick:not(.uxms-measurement-tick--major)"),
      major: alpha(".uxms-measurement-tick--major"),
      padding: getComputedStyle(padding).fill,
      expectedPadding: getComputedStyle(probe).color,
      paddingOpacity: getComputedStyle(padding).fillOpacity,
      rulerOpacity: getComputedStyle(root.querySelector('.uxms-measurement-ruler [data-spacing="padding"]')).fillOpacity,
    };
    probe.remove();
    return result;
  });
  assert.ok(paint.major > paint.minor && paint.major <= 102 && paint.major - paint.minor <= 38,
    `${mode}: major ticks must stay light and only subtly stronger than minor ticks`);
  assert.equal(paint.padding, paint.expectedPadding, `${mode}: padding uses the semantic green highlight`);
  assert.equal(paint.paddingOpacity, "0.5");
  assert.equal(paint.rulerOpacity, "1", `${mode}: ruler bands must not inherit preview fill opacity`);
  await assertPreviewBlend(canvas, '[data-annotation="padding-left"]', `${mode} padding`);
  await canvas.locator(".uxms-button").focus();
  const annotationState = await root.locator(".uxms-measurement-annotations").isVisible();
  for (const [id, kind, expectedRegion] of [
    ["x-padding-left", "padding", '[data-annotation="padding-left"]'],
    ["x-content", "component", null],
    ["y-content", "component", null],
  ]) {
    const range = root.locator(`[data-inspect-range="${id}"]`);
    await range.hover();
    const guides = root.locator(`[data-guide="${id}"]`);
    await guides.waitFor();
    assert.equal(await guides.getAttribute("data-kind"), kind);
    const geometry = await guides.evaluate((guide, expectedRegion) => {
      const rect = guide.querySelector("rect").getBoundingClientRect();
      const root = guide.parentElement;
      const box = root.querySelector(".uxms-button").getBoundingClientRect();
      const expected = expectedRegion ? root.querySelector(expectedRegion).getBoundingClientRect() : box;
      return {
        offsets: [rect.x - expected.x, rect.y - expected.y, rect.width - expected.width, rect.height - expected.height],
        dashed: getComputedStyle(guide.querySelector("path")).strokeDasharray !== "none",
        transparent: getComputedStyle(guide).pointerEvents === "none",
        focused: root.querySelector(".uxms-button") === document.activeElement,
      };
    }, expectedRegion);
    assert.ok(geometry.offsets.every(value => Math.abs(value) < 1), `${mode} ${id}: guides connect to actual regions`);
    assert.ok(geometry.dashed && geometry.transparent && geometry.focused, `${mode} ${id}: dashed, pointer-transparent and focus-preserving`);
    assert.equal(await root.locator(".uxms-measurement-annotations").isVisible(), annotationState);
    await canvas.mouse.move(80, 80);
    await guides.waitFor({ state: "detached" });
  }
  await setGrid(canvas, false);
  await assertGridLayout(canvas, false, `${mode} Grid off`);
  await assertAnnotations(canvas, `${mode} annotations without grid/rulers`);
  await assertPreviewBlend(canvas, '[data-annotation="padding-left"]', `${mode} padding without grid/rulers`);
  await setGrid(canvas, true);
  await assertGridLayout(canvas, true, `${mode} Grid restored`);
}

async function assertRenderedDots(target) {
  const plot = target.locator(".uxms-measurement-plot");
  const png = PNG.sync.read(await plot.screenshot());
  const { x, y } = await plot.evaluate(element => ({
    x: parseFloat(element.style.getPropertyValue("--uxms-measurement-origin-x")),
    y: parseFloat(element.style.getPropertyValue("--uxms-measurement-origin-y")),
  }));
  const majorX = Math.round(x - 64 * Math.floor((x - 32) / 64));
  const majorY = Math.round(y - 64 * Math.floor((y - 32) / 64));
  const pixel = (px, py) => [...png.data.subarray((py * png.width + px) * 4, (py * png.width + px) * 4 + 3)];
  const difference = (a, b) => a.reduce((sum, value, index) => sum + Math.abs(value - b[index]), 0);
  const background = pixel(majorX + 4, majorY + 4);
  const dotStrength = (px, py) => Math.max(...[-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => difference(pixel(px + dx, py + dy), background))));
  const minor = dotStrength(majorX + 8, majorY);
  const major = dotStrength(majorX, majorY);
  assert.ok(minor > 3, "The rendered 8px minor dot must differ from the canvas background");
  assert.ok(major > minor, "The rendered 64px intersection must be darker than minor dots");
  for (let step = 1; step < 8; step++) {
    assert.ok(Math.abs(dotStrength(majorX + step * 8, majorY) - minor) < 4, `Minor dots must repeat every 8px (${step})`);
  }
  assert.ok(Math.abs(dotStrength(majorX + 64, majorY) - major) < 4, "Major dots must repeat every 64px horizontally");
  assert.ok(Math.abs(dotStrength(majorX, majorY + 64) - major) < 4, "Major dots must repeat every 64px vertically");
  assert.ok(Math.abs(dotStrength(majorX + 8, majorY + 8) - minor) < 4, "Only 64x64 intersections receive major dots");
}

try {
  const nestedOnly = process.argv.includes("--nested");
  if (nestedOnly) await assertNestedButtonControls();
  else if (process.argv.includes("--inspector")) await assertInspectorRefinements();
  else await assertArchitectedContract();
  if (!nestedOnly && !process.argv.includes("--contract") && !process.argv.includes("--inspector")) {
  const response = await page.request.get(`${origin}/index.json`);
  assert.equal(response.status(), 200);
  const entries = Object.values((await response.json()).entries).filter(entry => entry.title === "Studio/2 Primitives/Button");
  assert.deepEqual(entries.map(entry => entry.name), ["Docs", "Playground"]);
  assert.equal(entries[0].type, "docs");
  await page.goto(`${origin}/?path=/docs/${prefix}--docs`);
  await preview.getByRole("heading", { name: "Anatomy", exact: true }).waitFor();
  await preview.locator(".uxms-button").nth(2).waitFor();
  assert.deepEqual(await page.locator(`a[href*="/docs/${prefix}--"], a[href*="/story/${prefix}--"]`).allTextContents(),
    ["Docs", "Playground"]);
  for (const heading of ["Variants and usage", "Intent, size and content", "Interaction and states", "Accessibility",
    "API and defaults", "Code examples", "Tokens, theming and compatibility", "Responsive and RTL"]) {
    assert.equal(await preview.getByRole("heading", { name: heading, exact: true }).count(), 1);
  }
  assert.deepEqual(await preview.locator(".uxms-button").evaluateAll(nodes => nodes.map(node => node.getAttribute("data-appearance"))),
    ["solid", "outline", "ghost"]);
  assert.ok((await preview.locator(".component-docs-preview__canvas").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height)))
    .every(height => height <= 400), "Documentation windows keep the shared Docs preview height, not an entire viewport each");
  assert.equal(await preview.locator(".showcase-eyebrow").textContent(), "Level 2 · Primitives");
  const reference = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await reference.goto(`${origin}/iframe.html?id=studio-1-foundations--color&viewMode=story`);
  await reference.locator(".showcase-hero h1").waitFor();
  assert.deepEqual(await preview.locator(".showcase-hero").evaluate(titleLockup), await reference.locator(".showcase-hero").evaluate(titleLockup));
  assert.deepEqual(await preview.locator(".foundation-token-count").evaluate(tokenChipStyle),
    await reference.locator(".foundation-token-count").evaluate(tokenChipStyle));
  await reference.close();
  await assertDocsLayout(preview, 1440);
  console.log(`PASS Docs-first index/sidebar, Foundations title lockup and token chip (${buttonTokens.length} owned tokens), full-width usage table and centered comparisons.`);

  for (const [name, appearance] of [["primary", "solid"], ["secondary", "outline"], ["tertiary", "ghost"]]) {
    await openStory(name);
    await waitForButton("data-appearance", appearance);
    await assertMeasurement(preview, name);
    assert.equal(await controls.getByRole("radiogroup", { name: "Variant", exact: true }).count(), 1);
    await choose("Intent", "Danger");
    await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument
      ?.querySelector(".uxms-button")?.style.getPropertyValue("--uxms-component-button-tone-bg").includes("danger"));
    await choose("Size", "Small");
    await waitForButton("data-size", "sm");
    await assertMeasurement(preview, `${name} small`);
    await waitForButton("data-appearance", appearance);
    await controls.getByRole("button", { name: "Reset intent", exact: true }).click();
    await controls.getByRole("button", { name: "Reset size", exact: true }).click();
    await waitForButton("data-size", "md");
    await assertMeasurement(preview, `${name} reset size`);
    await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument
      ?.querySelector(".uxms-button")?.style.getPropertyValue("--uxms-component-button-tone-bg").includes("accent"));
  }
  console.log("PASS Playground variants, independent destructive intent/size and per-field resets.");

  await openStory("primary");
  await controls.getByRole("textbox", { name: "Label", exact: true }).fill("Saved primary action");
  const save = page.getByRole("button", { name: "Save changes", exact: true });
  await save.click();
  await page.reload();
  await preview.getByRole("button", { name: "Saved primary action", exact: true }).waitFor();
  await waitForButton("data-appearance", "solid");
  await controls.getByRole("textbox", { name: "Label", exact: true }).fill("Unsaved action");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await preview.getByRole("button", { name: "Saved primary action", exact: true }).waitFor();
  await controls.getByRole("button", { name: "Reset label", exact: true }).click();
  await preview.getByRole("button", { name: "Continue", exact: true }).waitFor();
  await save.click();
  await openStory("secondary");
  await preview.getByRole("button", { name: "Continue", exact: true }).waitFor();
  await waitForButton("data-appearance", "outline");
  console.log("PASS save/reload, panel discard, label reset and Playground variant changes.");

  const contentSave = page.getByTestId("uxms-save-content");
  const dirtyBeforeViews = await contentSave.isDisabled();
  const grid = page.getByRole("button", { name: "Apply a grid to the preview", exact: true });
  const annotations = page.getByRole("button", { name: "Enable measure", exact: true });
  assert.equal(await grid.count(), 1, "Reuse the single native toolbar Grid button");
  assert.equal(await annotations.count(), 1, "Reuse the single native toolbar Measure button");
  assert.equal(await preview.locator(".uxms-measurement-tools").count(), 0);
  assert.equal(await preview.getByRole("group", { name: "Canvas view" }).count(), 0);
  assert.equal(await grid.textContent(), "", "Toolbar Grid is icon-only");
  assert.equal(await annotations.textContent(), "", "Toolbar Measure is icon-only");
  const gridBox = await grid.boundingBox();
  const annotationsBox = await annotations.boundingBox();
  const previewBox = await page.locator("#storybook-preview-iframe").boundingBox();
  assert.equal(gridBox.y, annotationsBox.y, "Controls share the native horizontal toolbar");
  assert.ok(gridBox.y + gridBox.height <= previewBox.y, "Grid is above the preview");
  assert.ok(annotationsBox.y + annotationsBox.height <= previewBox.y, "Measure is above the preview");
  await preview.locator('.uxms-measurement-canvas[data-grid="on"]').waitFor();
  await preview.locator("body").evaluate(() => {
    const channel = window.__STORYBOOK_ADDONS_CHANNEL__;
    channel.on("globalsUpdated", ({ globals }) => { window.uxmsTestGlobals = globals; });
    channel.emit("updateGlobals", { globals: {} });
  });
  await page.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentWindow
    ?.uxmsTestGlobals?.backgrounds?.grid === true);
  assert.equal(await preview.locator("#addon-backgrounds-grid").count(), 0, "Do not draw a second native background grid under the measured canvas");
  assert.equal(await preview.locator(".uxms-measurement-annotations").count(), 0);
  const activeColor = await grid.evaluate(button => getComputedStyle(button).color);
  await grid.focus();
  await grid.press("Space");
  assert.equal(await grid.evaluate(element => element === document.activeElement), true);
  await assertGridLayout(preview, false, "Manager Grid off");
  assert.equal(await preview.locator(".uxms-measurement-plot").evaluate(element => getComputedStyle(element).backgroundImage), "none");
  assert.notEqual(await grid.evaluate(button => getComputedStyle(button).color), activeColor, "Native Grid active styling follows the actual canvas");
  await annotations.focus();
  await annotations.press("Space");
  await preview.locator(".uxms-measurement-annotations").waitFor();
  assert.equal(await annotations.evaluate(element => element === document.activeElement), true, "Global updates must retain toggle focus");
  await assertAnnotations(preview, "Manager Annotations");
  const measureTool = annotations;
  await measureTool.click();
  await preview.locator(".uxms-measurement-annotations").waitFor({ state: "detached" });
  await measureTool.click();
  await assertAnnotations(preview, "Manager Measure");
  for (const location of [
    preview.locator(".uxms-measurement-plot"),
    preview.locator(".uxms-button__label"),
  ]) {
    const box = await location.boundingBox();
    await page.mouse.move(box.x + 4, box.y + 4);
    await assertAnnotations(preview, "Measure target after pointer movement");
  }
  assert.equal(await contentSave.isDisabled(), dirtyBeforeViews, "Canvas preferences must not edit design content");
  await page.waitForFunction(() => localStorage.getItem("uxms.canvas.annotations") === "on");
  await page.reload();
  await preview.locator(".uxms-measurement-annotations").waitFor();
  await preview.locator('.uxms-measurement-canvas[data-grid="off"]').waitFor();
  const sibling = await page.context().newPage();
  await sibling.goto(`${origin}/?path=/story/${prefix}--playground&args=variant:primary`);
  const siblingPreview = sibling.frameLocator("#storybook-preview-iframe");
  await siblingPreview.locator(".uxms-measurement-annotations").waitFor();
  await siblingPreview.locator('.uxms-measurement-canvas[data-grid="off"]').waitFor();
  const isolated = await page.context().newPage();
  await isolated.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=variant:primary`);
  await isolated.locator('.uxms-measurement-canvas[data-grid="off"]').waitFor();
  await isolated.locator(".uxms-measurement-annotations").waitFor();
  assert.equal(await isolated.locator(".uxms-measurement-tools").count(), 0, "Isolated canvas inherits preferences without floating controls");
  await grid.click();
  await sibling.waitForFunction(() => document.querySelector("#storybook-preview-iframe")?.contentDocument
    ?.querySelector(".uxms-measurement-canvas")?.getAttribute("data-grid") === "on");
  await assertGridLayout(preview, true, "Manager Grid restored");
  await assertGridLayout(isolated, true, "Isolated canvas follows manager Grid");
  await sibling.getByRole("button", { name: "Enable measure", exact: true }).click();
  await preview.locator(".uxms-measurement-annotations").waitFor({ state: "detached" });
  await isolated.locator(".uxms-measurement-annotations").waitFor({ state: "detached" });
  await isolated.close();
  await sibling.close();
  await setAnnotations(preview, true, measureTool);
  await openComparison();
  await preview.locator("canvas").waitFor();
  await preview.locator("#addon-backgrounds-grid").waitFor({ state: "detached" });
  await grid.click();
  await preview.locator("#addon-backgrounds-grid").waitFor({ state: "attached" });
  assert.equal(await page.evaluate(() => localStorage.getItem("uxms.canvas.grid")), "on", "Native comparison Grid must not overwrite the canvas preference");
  await openStory("primary");
  await assertAnnotations(preview, "Return from native comparison measurement");
  await grid.click();
  await assertGridLayout(preview, false, "Canvas Grid off after native comparison");
  await openComparison();
  await preview.locator("#addon-backgrounds-grid").waitFor({ state: "attached" });
  assert.equal(await page.evaluate(() => localStorage.getItem("uxms.canvas.grid")), "off", "Restore an enabled native grid without changing the saved canvas preference");
  await grid.click();
  await preview.locator("#addon-backgrounds-grid").waitFor({ state: "detached" });
  await openStory("primary");
  await preview.locator('.uxms-measurement-canvas[data-active="true"][data-grid="off"]').waitFor();
  await grid.click();
  await assertGridLayout(preview, true, "Canvas Grid restored after native comparison");
  await page.locator(`a[href*="/docs/${prefix}--docs"]`).click();
  await preview.getByRole("heading", { name: "Anatomy", exact: true }).waitFor();
  await preview.locator("#addon-backgrounds-grid").waitFor({ state: "detached" });
  assert.equal(await preview.locator(".uxms-measurement-canvas[data-active=\"true\"]").count(), 0, "Docs windows must not inherit the canvas measurement state");
  await page.locator(`a[href*="/story/${prefix}--playground"]`).click();
  await assertGridLayout(preview, true, "Canvas Grid restored after Docs");
  await setAnnotations(preview, false, measureTool);
  console.log("PASS component-locked Measure, independent Grid/Annotations, reload/tab persistence, unchanged content state and native comparison fallback.");

  const canvas = await browser.newPage();
  canvas.on("pageerror", error => errors.push(error.message));
  for (const mode of ["light", "dark"]) {
    for (const width of [320, 375, 390, 768, 1440]) {
      await canvas.setViewportSize({ width, height: 1000 });
      for (const name of ["primary", "secondary", "tertiary"]) {
        await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&globals=uxmsMode:${mode};uxmsDir:rtl&args=variant:${name};label:This%20is%20a%20long%20translated%20action%20label%20that%20must%20stay%20on%20one%20line;fullWidth:true`);
        await canvas.locator(".uxms-button").waitFor();
        await canvas.evaluate(() => document.fonts.ready);
        assert.equal(await canvas.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${name} ${mode} ${width}: overflow`);
        assert.equal(await canvas.locator(".uxms-root").getAttribute("dir"), "rtl");
        assert.equal(await canvas.locator(".uxms-button").evaluate(element => getComputedStyle(element).direction), "rtl");
        // Buttons never wrap: a long label stays on one line and truncates inside the button.
        const line = await canvas.locator(".uxms-button__label").evaluate(label => {
          const style = getComputedStyle(label);
          return { lines: Math.round(label.getBoundingClientRect().height / parseFloat(style.lineHeight)), whiteSpace: style.whiteSpace, inside: label.getBoundingClientRect().width <= label.closest(".uxms-button").getBoundingClientRect().width };
        });
        assert.deepEqual(line, { lines: 1, whiteSpace: "nowrap", inside: true }, `${name} ${mode} ${width}: single-line label`);
        await assertMeasurement(canvas, `${name} ${mode} ${width}`);
        await setAnnotations(canvas, true);
        await assertAnnotations(canvas, `${name} ${mode} ${width}`);
      }
      await canvas.goto(`${origin}/iframe.html?id=${prefix}--docs&viewMode=docs&globals=uxmsMode:${mode}`);
      await canvas.getByRole("heading", { name: "Accessibility", exact: true }).waitFor();
      await canvas.evaluate(() => document.fonts.ready);
      assert.equal(await canvas.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Docs ${mode} ${width}: overflow`);
      await assertDocsLayout(canvas, width);
      if (width === 320) {
        const reference = canvas.getByRole("region", { name: "Button variant comparison", exact: true });
        await reference.focus();
        await reference.press("ArrowRight");
        await canvas.waitForFunction(() => document.querySelector('.component-docs-reference[aria-label="Button variant comparison"]').scrollLeft > 0);
      }
      if (width === 1440) {
        await canvas.addScriptTag({ content: axe.source });
        const findings = await canvas.evaluate(async () => {
          const result = await axe.run(document.querySelector(".sbdocs-content"), {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
          });
          return result.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) }));
        });
        assert.deepEqual(findings, [], `Docs ${mode}: accessibility findings`);
      }
    }
  }
  await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=variant:primary`);
  await assertMeasurement(canvas, "Default Primary");
  await assertRenderedDots(canvas);
  for (const mode of ["dark", "light"]) {
    await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=variant:primary&globals=uxmsMode:${mode}`);
    await assertMeasurement(canvas, `${mode} grid`);
    await assertRenderedDots(canvas);
    await setAnnotations(canvas, true);
    await assertAnnotations(canvas, `${mode} annotations`);
    const colors = await canvas.locator(".uxms-measurement-canvas").evaluate(root => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      root.append(probe);
      const resolved = token => { probe.style.color = `var(${token})`; return getComputedStyle(probe).color; };
      const result = {
        tick: getComputedStyle(root.querySelector(".uxms-measurement-ruler g text")).fill,
        expectedTick: resolved("--uxms-semantic-color-text-muted"),
        size: getComputedStyle(root.querySelector('[data-dimension="x"]')).fill,
        expectedSize: resolved("--uxms-semantic-color-accent-text"),
        padding: getComputedStyle(root.querySelector(".uxms-measurement-padding-label")).fill,
        expectedPadding: resolved("--uxms-semantic-color-success-text"),
      };
      probe.remove();
      return result;
    });
    assert.equal(colors.tick, colors.expectedTick);
    assert.equal(colors.size, colors.expectedSize);
    assert.equal(colors.padding, colors.expectedPadding);
    await assertInspectorInteractions(canvas, mode);
    await canvas.addScriptTag({ content: axe.source });
    const findings = await canvas.evaluate(async () => (await axe.run(document.querySelector(".uxms-canvas"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
    })).violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) })));
    assert.deepEqual(findings, [], `Measurement ${mode}: accessibility findings`);
  }
  await setAnnotations(canvas, false);
  await setGrid(canvas, false);
  await canvas.waitForFunction(() => localStorage.getItem("uxms.canvas.annotations") === "off" && localStorage.getItem("uxms.canvas.grid") === "off");
  await canvas.reload();
  await canvas.locator('.uxms-measurement-canvas[data-active="true"][data-grid="off"]').waitFor();
  assert.equal(await canvas.locator(".uxms-measurement-annotations").count(), 0);
  assert.equal(await canvas.locator(".uxms-measurement-tools").count(), 0);
  await setGrid(canvas, true);
  await canvas.setViewportSize({ width: 375, height: 1000 });
  await canvas.locator(".uxms-button").evaluate(button => {
    button.style.padding = "4px 20px 6px 12.5px";
    button.style.borderWidth = "1px";
    button.style.margin = "2px 7px 0px -3px";
    button.style.minInlineSize = "200px";
    button.style.minBlockSize = "64px";
  });
  await setAnnotations(canvas, true);
  await assertAnnotations(canvas, "Asymmetric fractional padding and signed numeric margins");
  await assertPreviewBlend(canvas, '[data-annotation="margin-right"]', "Numeric margin highlight");
  const margins = await canvas.locator(".uxms-measurement-canvas").evaluate(root => ({
    left: root.querySelector('[data-spacing="margin"][data-side="left"]').getAttribute("data-size"),
    right: root.querySelector('[data-annotation="margin-right"]').getAttribute("width"),
    text: root.querySelector(".uxms-measurement-legend").textContent,
    leftPadding: root.querySelector('[data-annotation="padding-left"]').getAttribute("width"),
  }));
  assert.equal(margins.left, "-3");
  assert.equal(margins.right, "7");
  assert.equal(margins.leftPadding, "12.5");
  assert.match(margins.text, /left -3 px/);
  assert.match(margins.text, /left 12.5 px/);
  assert.equal(await canvas.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await canvas.locator(".uxms-button").evaluate(button => { button.style.padding = "0.5px 16px 1px 0.25px"; });
  await assertAnnotations(canvas, "Tiny fractional padding remains accurate with exterior labels");
  await canvas.locator(".uxms-measurement-annotations").evaluate(svg => { svg.style.fontSize = "20px"; });
  await assertAnnotations(canvas, "Annotation label font changes repack lanes without resizing the component");
  for (const args of ["", "iconOnly:true", "label:A long translated action;trailingIcon:true"]) {
    await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=${args}`);
    await canvas.locator(".uxms-button").first().waitFor();
    await assertMeasurement(canvas, `Playground ${args || "default"}`);
  }
  await canvas.setViewportSize({ width: 320, height: 1000 });
  await canvas.emulateMedia({ forcedColors: "active", reducedMotion: "reduce", colorScheme: "dark" });
  await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=variant:primary&globals=uxmsMode:dark;uxmsDir:rtl;uxmsContrast:more;uxmsMotion:reduce`);
  await assertMeasurement(canvas, "Forced colors, reduced motion, high contrast, RTL 320");
  await setAnnotations(canvas, true);
  await assertAnnotations(canvas, "Forced-colors annotations");
  assert.equal(await canvas.locator(".uxms-measurement-plot").evaluate(element => getComputedStyle(element).backgroundImage), "none");
  assert.equal(await canvas.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await canvas.emulateMedia({ forcedColors: "none", reducedMotion: "no-preference", colorScheme: "light" });
  await canvas.setViewportSize({ width: 1440, height: 1000 });
  await canvas.goto(`${origin}/iframe.html?id=${prefix}--playground&viewMode=story&args=variant:primary`);
  const button = canvas.getByRole("button", { name: "Continue", exact: true });
  await button.waitFor();
  await button.focus();
  assert.equal(await button.evaluate(element => element.matches(":focus-visible")), true);
  assert.notEqual(await button.evaluate(element => getComputedStyle(element).outlineStyle), "none");
  await button.press("Enter");
  await button.press("Space");
  await button.evaluate(element => {
    element.style.minInlineSize = "1800px";
    element.style.minBlockSize = "1300px";
  });
  const scrollRegion = canvas.getByRole("region", { name: "Component preview", exact: true });
  await canvas.waitForFunction(() => document.querySelector(".uxms-measurement-plot")?.getAttribute("tabindex") === "0");
  assert.equal(await button.evaluate(element => element === document.activeElement), true, "Layout updates must not steal component focus");
  assert.equal(await canvas.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, "Oversized component stays in the plot, without document overflow");
  const overflow = await scrollRegion.evaluate(element => ({ width: element.scrollWidth - element.clientWidth, height: element.scrollHeight - element.clientHeight }));
  assert.ok(overflow.width > 0 && overflow.height > 0, "Both dimensions remain scrollable rather than clipped or scaled");
  await scrollRegion.focus();
  await scrollRegion.press("ArrowRight");
  await canvas.waitForFunction(() => document.querySelector(".uxms-measurement-plot").scrollLeft > 0);
  await scrollRegion.press("ArrowDown");
  await canvas.waitForFunction(() => document.querySelector(".uxms-measurement-plot").scrollTop > 0);
  await scrollRegion.evaluate(async element => {
    // Native keyboard scrolling animates; compare endpoints after it settles.
    let previousLeft = element.scrollLeft;
    let previousTop = element.scrollTop;
    let stableFrames = 0;
    for (let frame = 0; frame < 120; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      stableFrames = element.scrollLeft === previousLeft && element.scrollTop === previousTop ? stableFrames + 1 : 0;
      if (stableFrames === 4) return;
      previousLeft = element.scrollLeft;
      previousTop = element.scrollTop;
    }
    throw new Error("Keyboard scrolling did not settle within 120 animation frames");
  });
  const projected = await canvas.locator(".uxms-measurement-canvas").evaluate(async root => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const box = root.querySelector(".uxms-button").getBoundingClientRect();
    const x = root.querySelector('[data-axis="x"]').getBoundingClientRect();
    const y = root.querySelector('[data-axis="y"]').getBoundingClientRect();
    return [x.x - box.x, x.width - box.width, y.y - box.y, y.height - box.height];
  });
  assert.ok(projected.every(offset => Math.abs(offset) < 1), `Scrolled ranges must track actual border-box endpoints: ${projected}`);
  await canvas.close();
  assert.deepEqual(errors, []);
  console.log("PASS exact rendered 8/64px dots, centering/local origin/ruler ranges, resize/reset, Playground eligibility, Docs/measurement accessibility, RTL 320/375/390/768/1440px, forced colors/reduced motion, keyboard scrolling/focus and no runtime errors.");
  }
} finally {
  await browser.close();
  await local?.close();
}
