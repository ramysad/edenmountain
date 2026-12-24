import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

// Field fills (Input, Select, Textarea, Number input): sunken at rest, Status re-points them at the intent's subtle
// role, and the States category previews each state with a radio before its fill swatch. Borders are subtle at rest,
// follow Status, and have their own per-state rows.
const local = process.argv.includes("--local") ? await serveStorybook() : null;
const origin = local?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const artifacts = ".artifacts/field-states";
mkdirSync(artifacts, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const ctx = createDefaultStudioContext();
const rgb = hex => `rgb(${[1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const FIELDS = [
  { id: "input", story: "studio-2-primitives-input", paint: ".uxms-input__control", native: ".uxms-input__field", readOnly: true, glow: ".uxms-input__frame" },
  { id: "select", story: "studio-2-primitives-select", paint: ".uxms-select__field", native: ".uxms-select__field", readOnly: false },
  { id: "textarea", story: "studio-2-primitives-textarea", paint: ".uxms-textarea__field", native: ".uxms-textarea__field", readOnly: true },
  { id: "number-input", story: "studio-2-primitives-number-input", paint: ".uxms-number-input__control", native: ".uxms-number-input__field", readOnly: true, glow: ".uxms-number-input__frame" },
];

let checks = 0;
try {
  for (const field of FIELDS) for (const mode of ["light", "dark"]) for (const direction of ["ltr", "rtl"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, colorScheme: mode });
    page.on("pageerror", error => errors.push(`${field.id}: ${error.message}`));
    page.on("console", message => { if (message.type() === "error" && /React does not recognize|Unknown prop|Invalid DOM property/.test(message.text())) errors.push(`${field.id}: ${message.text()}`); });
    const where = `${field.id} ${mode}/${direction}`;
    try {
      console.log(where);
      await page.goto(`${origin}/?path=/story/${field.story}--playground&globals=uxmsMode:${mode};uxmsDir:${direction}`);
      const panel = page.locator('[data-testid="designer-controls-panel"] [data-testid="designer-controls"]:visible').first();
      const preview = page.frameLocator("#storybook-preview-iframe");
      const paint = preview.locator(field.paint).first();
      const native = preview.locator(field.native).first();
      const states = panel.getByRole("radiogroup", { name: "States", exact: true });
      await panel.getByRole("combobox", { name: "Hover", exact: true }).waitFor({ timeout: 30000 });
      await paint.waitFor();
      const resolved = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, ctx);
      const color = path => rgb(resolvedCssValue(resolved, path).slice(0, 7));
      const background = (target = paint) => target.evaluate(element => getComputedStyle(element).backgroundColor);
      const waitBackground = async (expected, message, target = paint) => {
        for (let tries = 0; await background(target) !== expected; tries += 1) {
          assert.ok(tries < 60, `${where}: ${message} (${await background(target)} ≠ ${expected})`);
          await page.waitForTimeout(100);
        }
      };
      const border = () => paint.evaluate(element => getComputedStyle(element).borderTopColor);
      const waitBorder = async (expected, message) => {
        for (let tries = 0; await border() !== expected; tries += 1) {
          assert.ok(tries < 60, `${where}: ${message} (${await border()} ≠ ${expected})`);
          await page.waitForTimeout(100);
        }
      };

      // Generic selectors are replaced by the radio + swatch rows.
      assert.equal(await panel.getByRole("combobox", { name: "Preview state", exact: true }).count(), 0, `${where}: no generic Preview state`);
      for (const name of ["Disabled", "Read only"]) assert.equal(await panel.getByRole("switch", { name, exact: true }).count(), 0, `${where}: no ${name} switch`);
      const expected = ["Default", "Hover", "Focus", ...(field.readOnly ? ["Read only"] : []), "Disabled"];
      assert.equal(await states.getByRole("radio").count(), expected.length, `${where}: state rows`);
      for (const name of expected) await states.getByRole("radio", { name, exact: true }).waitFor();
      assert.equal(await states.getByRole("radio", { checked: true }).getAttribute("value"), "default");
      assert.match(await panel.getByRole("combobox", { name: "Default", exact: true }).innerText(), /^\s*Sunken\b/, `${where}: compiled default fill`);

      // Resting fill is sunken, darker than the page and raised surfaces.
      await waitBackground(color("semantic.color.surface.sunken"), "resting fill is sunken");
      // Borders: one row per state, and the resting border is the subtle field border.
      for (const name of expected) await panel.getByRole("combobox", { name: `${name} border`, exact: true }).waitFor();
      await waitBorder(color("semantic.color.border.field"), "resting border is the subtle field border");

      if (field.id === "number-input") {
        const stepper = preview.locator(".uxms-number-input__stepper").first();
        const frame = preview.locator(field.glow).first();
        assert.equal(await frame.locator("button").count(), 0, `${where}: focus glow surrounds only the digits`);
        const geometry = await stepper.evaluate(row => {
          const field = row.querySelector(".uxms-number-input__control");
          const steps = [...row.querySelectorAll(".uxms-number-input__step")];
          const bounds = field.getBoundingClientRect();
          return {
            radius: getComputedStyle(field).borderTopLeftRadius,
            steps: steps.map(step => {
              const rect = step.getBoundingClientRect();
              return { outside: rect.right <= bounds.left || rect.left >= bounds.right, width: rect.width, height: rect.height, border: getComputedStyle(step).borderTopWidth };
            }),
          };
        });
        assert.ok(parseFloat(geometry.radius) > 0, `${where}: the digit field owns the rounded corners`);
        for (const step of geometry.steps) {
          assert.ok(step.outside, `${where}: step buttons sit outside the field's border box`);
          assert.equal(step.width, step.height, `${where}: step targets stay square`);
          assert.equal(step.border, "0px", `${where}: step buttons have no dividing border`);
        }
        for (const button of await stepper.getByRole("button").all()) {
          await waitBackground("rgba(0, 0, 0, 0)", "step button is transparent at rest", button);
          await button.hover();
          await waitBackground(color("component.number-input.stepper-bg-hover"), "step button highlights on hover", button);
          await waitBackground(color("semantic.color.surface.sunken"), "hovering a step does not paint the digit field");
          await page.mouse.move(0, 0);
          await waitBackground("rgba(0, 0, 0, 0)", "step highlight clears on leave", button);
        }
        const initial = Number(await native.inputValue());
        await stepper.getByRole("button", { name: "Increase", exact: true }).click();
        assert.equal(Number(await native.inputValue()), initial + 1, `${where}: ghost Increase still steps`);
        await stepper.getByRole("button", { name: "Decrease", exact: true }).click();
        assert.equal(Number(await native.inputValue()), initial, `${where}: ghost Decrease still steps`);
        await page.mouse.move(0, 0);
      }

      // Status is the field's intent: Error fills with the subtle Danger role, and the menus follow it.
      await panel.getByRole("combobox", { name: "Status", exact: true }).click();
      await page.getByRole("option", { name: /^Error/ }).click();
      await waitBackground(color("semantic.color.danger.subtle"), "error fill is danger subtle");
      await waitBorder(color("semantic.color.danger.border"), "error border is danger border");
      await panel.getByRole("combobox", { name: "Default", exact: true }).filter({ hasText: /Danger subtle/ }).waitFor();

      if (mode === "light" && direction === "ltr") {
        const setState = async (name, value) => {
          await states.getByRole("radio", { name, exact: true }).click();
          await states.locator(`input[value="${value}"]:checked`).waitFor();
        };
        await setState("Hover", "hover");
        await preview.locator(`${field.native}[data-preview-state="hover"]`).waitFor();
        await setState("Focus", "focus");
        await preview.locator(`${field.native}[data-preview-state="focus"]`).waitFor();
        const outline = await paint.evaluate(element => { const style = getComputedStyle(element); return style.outlineStyle !== "none" || style.boxShadow !== "none"; });
        assert.ok(outline, `${where}: focus preview shows the focus stroke`);
        if (field.readOnly) {
          await setState("Read only", "readOnly");
          await preview.locator(`${field.native}[readonly]`).waitFor();
        }
        await setState("Disabled", "disabled");
        await preview.locator(`${field.native}:disabled`).waitFor();
        if (field.id === "number-input") {
          for (const button of await preview.locator(".uxms-number-input__step").all()) {
            assert.equal(await button.isDisabled(), true, `${where}: disabled field disables its external steps`);
            await button.hover();
            await waitBackground("rgba(0, 0, 0, 0)", "disabled step stays transparent on hover", button);
          }
          await page.mouse.move(0, 0);
        }
        await setState("Default", "default");
        await preview.locator(`${field.native}:not([data-preview-state]):not(:disabled)`).waitFor();

        // A chosen fill overrides the compiled one and reset restores it.
        await panel.getByRole("combobox", { name: "Default", exact: true }).click();
        const option = page.getByRole("option").filter({ hasText: "semantic.color.danger.bg-hover" });
        await option.click();
        await waitBackground(color("semantic.color.danger.bg-hover"), "chosen fill applies");
        await panel.getByRole("button", { name: "Reset default", exact: true }).click();
        await waitBackground(color("semantic.color.danger.subtle"), "reset restores the status fill");

        // Hover previews the subtle-hover fill of the status intent.
        await setState("Hover", "hover");
        await waitBackground(color("semantic.color.danger.subtle-hover"), "hover fill is danger subtle hover");
        await setState("Default", "default");

        // A chosen border overrides the status border and reset restores it.
        await panel.getByRole("combobox", { name: "Default border", exact: true }).click();
        await page.getByRole("option").filter({ hasText: "semantic.color.danger.border-subtle" }).click();
        await waitBorder(color("semantic.color.danger.border-subtle"), "chosen border applies");
        await panel.getByRole("button", { name: "Reset default border", exact: true }).click();
        await waitBorder(color("semantic.color.danger.border"), "reset restores the status border");

        // None hides the border without changing the field's size; Focus offers None too.
        const box = () => paint.evaluate(element => element.getBoundingClientRect().height);
        const height = await box();
        await panel.getByRole("combobox", { name: "Default border", exact: true }).click();
        await page.getByRole("option", { name: /^None/ }).click();
        await waitBorder("rgba(0, 0, 0, 0)", "None makes the border transparent");
        assert.equal(await box(), height, `${where}: None keeps the field height`);
        await panel.getByRole("button", { name: "Reset default border", exact: true }).click();
        await waitBorder(color("semantic.color.danger.border"), "reset restores the border after None");
        await panel.getByRole("combobox", { name: "Focus border", exact: true }).click();
        await page.getByRole("option", { name: /^None/ }).waitFor();
        await page.keyboard.press("Escape");

        // Input and Number input: the glow has its own row; None removes it, and with no focus border either a warning appears.
        const glowRow = panel.getByRole("combobox", { name: "Focus glow", exact: true });
        if (!field.glow) assert.equal(await glowRow.count(), 0, `${where}: no Focus glow row`);
        else {
          const frame = preview.locator(field.glow).first();
          const filter = () => frame.evaluate(element => getComputedStyle(element).filter);
          const clear = value => /(rgba\(0, 0, 0, 0\)|\/ 0\))/.test(value) && !/(rgba\((?!0, 0, 0, 0\))|\/ 0\.\d)/.test(value);
          await setState("Focus", "focus");
          assert.ok(!clear(await filter()), `${where}: default glow is visible`);
          await glowRow.click();
          await page.getByRole("option", { name: /^None/ }).click();
          for (let tries = 0; !clear(await filter()); tries += 1) {
            assert.ok(tries < 60, `${where}: glow None makes the glow transparent (${await filter()})`);
            await page.waitForTimeout(100);
          }
          const warning = panel.getByText(/Focus is hard to see/);
          assert.equal(await warning.count(), 0, `${where}: no warning while the focus border is strong`);
          await panel.getByRole("combobox", { name: "Focus border", exact: true }).click();
          await page.getByRole("option", { name: /^None/ }).click();
          await warning.waitFor();
          await panel.getByRole("button", { name: "Reset focus border", exact: true }).click();
          await panel.getByRole("button", { name: "Reset focus glow", exact: true }).click();
          await warning.waitFor({ state: "detached" });
          assert.ok(!clear(await filter()), `${where}: reset restores the glow`);
          await setState("Default", "default");
        }

        // Input icons take the placeholder color while empty and darken to primary once a value is typed; a floating
        // label keeps them secondary.
        if (field.id === "input") {
          const icon = preview.locator(".uxms-input__icon").first();
          if (await icon.count()) {
            const iconColor = () => icon.evaluate(element => getComputedStyle(element).color);
            const tokenColor = name => paint.evaluate((element, name) => {
              const probe = document.createElement("span");
              probe.style.color = `var(${name})`;
              element.append(probe);
              const value = getComputedStyle(probe).color;
              probe.remove();
              return value;
            }, name);
            await native.fill("");
            assert.equal(await iconColor(), await tokenColor("--uxms-component-input-placeholder"), `${where}: empty icon matches the placeholder`);
            await native.fill("Value");
            assert.equal(await iconColor(), await tokenColor("--uxms-component-input-icon-filled"), `${where}: filled icon darkens`);
            assert.notEqual(await iconColor(), await tokenColor("--uxms-component-input-placeholder"), `${where}: filled icon differs from the placeholder`);
            await native.fill("");
            await preview.locator(".uxms-input").first().evaluate(element => element.setAttribute("data-label-style", "floating"));
            assert.equal(await iconColor(), await tokenColor("--uxms-component-input-helper"), `${where}: floating icon stays secondary`);
            await preview.locator(".uxms-input").first().evaluate(element => element.removeAttribute("data-label-style"));
          }
        }
      }

      for (const width of [320, 375, 390, 768, 1440]) {
        await panel.evaluate((root, width) => { root.style.width = `${width}px`; }, width);
        const problems = await panel.evaluate(root => [...root.querySelectorAll(".designer-field, .designer-segment")]
          .filter(element => element.scrollWidth > element.clientWidth + 1).map(element => `Overflow: ${element.textContent}`));
        assert.deepEqual(problems, [], `${where} ${width}`);
        checks++;
      }
      await panel.evaluate(root => { root.style.width = ""; });
      await page.screenshot({ path: `${artifacts}/${field.id}-${mode}-${direction}.png` });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  await local?.close();
}
assert.deepEqual(errors, []);
console.log(`Field states: ${FIELDS.length} Playgrounds, light/dark, LTR/RTL; ${checks} panel fits.`);
