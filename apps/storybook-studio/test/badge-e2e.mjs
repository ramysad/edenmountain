import assert from "node:assert/strict";
import { chromium } from "playwright";
import { wcagContrast } from "@uxms/token-registry";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const story = "studio-2-primitives-badge--playground";
const asHex = color => {
  const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!channels || channels.length !== 3) throw new Error(`Cannot parse rendered color ${color}.`);
  return `#${channels.map(value => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
};

async function setArgs(page, updatedArgs) {
  await page.evaluate(({ story, updatedArgs }) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs,
  }), { story, updatedArgs });
}

async function renderedColors(page) {
  return page.locator(".uxms-badge").evaluate(badge => {
    const root = badge.closest(".uxms-root");
    if (!root) throw new Error("Badge preview has no Studio surface.");
    const color = (property, value) => {
      const probe = document.createElement("span");
      probe.style[property] = value;
      root.append(probe);
      const resolved = getComputedStyle(probe)[property];
      probe.remove();
      return resolved;
    };
    const badgeStyle = getComputedStyle(badge);
    return {
      border: badgeStyle.borderTopColor,
      fill: badgeStyle.backgroundColor,
      text: badgeStyle.color,
      surfaces: ["surface-page", "surface-raised", "surface-sunken", "accent-subtle"].map(surface => color("backgroundColor", `var(--uxms-semantic-color-${surface})`)),
    };
  });
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story`);
  await page.locator(".uxms-badge").waitFor();

  for (const [size, height] of [["sm", 20], ["md", 24], ["lg", 28]]) {
    await setArgs(page, { size, count: 0 });
    await page.waitForFunction(height => Math.abs(document.querySelector(".uxms-badge").getBoundingClientRect().height - height) < 0.01, height);
    const metrics = await page.locator(".uxms-badge").evaluate(badge => {
      const style = getComputedStyle(badge);
      return { height: badge.getBoundingClientRect().height, paddingBlock: style.paddingBlockStart, fontSize: style.fontSize };
    });
    assert.equal(metrics.height, height, `${size} height follows the foundation box`);
    assert.equal(metrics.paddingBlock, "0px", `${size} has no vertical padding`);
  }

  for (const mode of ["light", "dark"]) {
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}`);
    await page.locator(".uxms-badge").waitFor();
    for (const tone of ["system", "accent", "neutral", "success", "warning", "danger"]) {
      const fills = {};
      for (const badgeVariant of ["subtle", "solid", "outline"]) {
        for (const badgeBorder of ["inherit", "none", "subtle", "default", "strong"]) {
          await setArgs(page, { tone: tone === "system" ? "inherit" : `tone.${tone}`, badgeVariant, badgeBorder, count: 0 });
          await page.waitForFunction(({ tone, badgeVariant, badgeBorder }) => {
            const badge = document.querySelector(".uxms-badge");
            const style = badge?.getAttribute("style") ?? "";
            const intent = tone === "system" ? !/semantic-color-(accent|neutral|success|warning|danger)-/.test(style) : style.includes(`semantic-color-${tone}-`);
            return badge?.dataset.variant === badgeVariant && (badge.dataset.border ?? "inherit") === badgeBorder && intent;
          }, { tone, badgeVariant, badgeBorder });
          const colors = await renderedColors(page);
          const defaultBorderless = badgeBorder === "inherit" && badgeVariant === "subtle";
          const explicitlyBorderless = badgeBorder === "none";
          if (defaultBorderless || explicitlyBorderless) {
            assert.equal(colors.border, "rgba(0, 0, 0, 0)", `${mode}/${tone}/${badgeVariant}/${badgeBorder} has no edge`);
          } else {
            for (const [index, surface] of colors.surfaces.entries()) {
              assert.ok(wcagContrast(asHex(colors.border), asHex(surface)) >= 3, `${mode}/${tone}/${badgeVariant}/${badgeBorder} edge is visible on host ${index}`);
            }
          }
          if (badgeBorder !== "inherit") continue;
          fills[badgeVariant] = colors.fill;
          if (badgeVariant !== "outline") {
            assert.ok(wcagContrast(asHex(colors.text), asHex(colors.fill)) >= 4.5, `${mode}/${tone}/${badgeVariant} text is readable on its fill`);
          }
          if (badgeVariant === "subtle") {
            for (const [index, surface] of colors.surfaces.entries()) assert.notEqual(colors.fill, surface, `${mode}/${tone} Subtle fill stands apart from host ${index}`);
          }
        }
      }
      assert.equal(fills.outline, "rgba(0, 0, 0, 0)", `${mode}/${tone} Outline stays unfilled`);
      assert.notEqual(fills.subtle, fills.outline, `${mode}/${tone} Subtle and Outline differ`);
    }
  }

  await setArgs(page, { tone: "inherit", badgeVariant: "subtle", badgeBorder: "inherit", size: "sm", count: 120, max: 9, label: "unread messages", shape: "shape.md" });
  await page.getByText("9+", { exact: true }).waitFor();
  const count = await page.locator(".uxms-badge").evaluate(badge => ({
    radius: getComputedStyle(badge).borderRadius,
    text: badge.textContent,
    hidden: badge.querySelector(".uxms-visually-hidden")?.textContent,
  }));
  assert.equal(count.radius, "8px");
  assert.match(count.text, /9\+/);
  assert.match(count.hidden, /120 unread messages/);

  await page.locator(".uxms-root").evaluate(root => { root.setAttribute("dir", "rtl"); });
  await page.setViewportSize({ width: 320, height: 800 });
  await setArgs(page, { count: 0, label: "A deliberately long Badge label that may wrap on narrow screens" });
  await page.locator(".uxms-badge").waitFor();
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    canvas: document.querySelector(".uxms-root").scrollWidth - document.querySelector(".uxms-root").clientWidth,
  }));
  assert.ok(overflow.document <= 0 && overflow.canvas <= 0, `No RTL narrow overflow: ${JSON.stringify(overflow)}`);

  await page.emulateMedia({ forcedColors: "active" });
  const forcedBorder = await page.locator(".uxms-badge").evaluate(badge => getComputedStyle(badge).borderTopColor);
  assert.notEqual(forcedBorder, "rgba(0, 0, 0, 0)", "Forced-colors Badge keeps a visible border");
  assert.deepEqual(errors, [], "No page errors");

  const inspector = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  inspector.on("pageerror", error => errors.push(error.message));
  await inspector.goto(`${origin}/?path=/story/${story}`);
  const panel = inspector.locator('[data-testid="designer-controls-panel"]:visible');
  const controls = panel;
  await controls.locator(".designer-field").first().waitFor();
  assert.equal(await panel.getByText("Example", { exact: true }).count(), 0, "One Playground has no fixture selector");
  const intent = panel.getByRole("combobox", { name: "Intent", exact: true });
  assert.match(await intent.textContent(), /^System/, "System is the default Intent");
  const border = panel.getByRole("combobox", { name: "Border", exact: true });
  assert.match(await border.textContent(), /^None/, "Subtle has no border until one is chosen");
  await panel.getByRole("radio", { name: "Outline", exact: true }).click();
  await inspector.waitForFunction(() => /^Default/.test(document.querySelector('[aria-label="Border"]')?.textContent ?? ""));
  await panel.getByRole("radio", { name: "Subtle", exact: true }).click();
  await intent.click();
  await inspector.getByRole("option", { name: /^Brand/ }).click();
  await panel.getByRole("button", { name: "Reset intent" }).waitFor();
  await intent.click();
  await inspector.getByRole("option", { name: /^System/ }).click();
  await panel.getByRole("button", { name: "Reset intent" }).waitFor({ state: "detached" });
  assert.match(await intent.textContent(), /^System/, "Choosing System removes the Intent override");
  assert.equal(await panel.getByRole("combobox", { name: "Size", exact: true }).count(), 1);
  await panel.getByRole("textbox", { name: "Label", exact: true }).fill("unread messages");
  const countInput = panel.getByRole("spinbutton", { name: "Count", exact: true });
  assert.equal(await countInput.evaluate(input => input.closest(".designer-field").querySelectorAll('input[type="range"]').length), 0, "Count is a typed number without a slider");
  const maximum = panel.getByRole("spinbutton", { name: "Maximum", exact: true });
  assert.equal(await maximum.count(), 1, "Maximum is visible before a count is entered");
  await countInput.fill("120");
  await panel.locator('[data-glyph="count"]').waitFor();
  await panel.locator('[data-glyph="max"]').waitFor();
  const paired = await countInput.evaluate(input => input.closest(".designer-field") === document.querySelector('input[aria-label="Maximum"]')?.closest(".designer-field"));
  assert.equal(paired, true, "Count and Maximum use the paired row");
  assert.equal(await maximum.inputValue(), "99", "Maximum starts at its source default");
  await maximum.fill("9");
  await inspector.frameLocator("#storybook-preview-iframe").getByText("9+", { exact: true }).waitFor();
  assert.equal(await inspector.frameLocator("#storybook-preview-iframe").getByText("120 unread messages", { exact: true }).count(), 1);

  const preview = inspector.frameLocator("#storybook-preview-iframe");
  await preview.locator("body").evaluate((body, story) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs: { size: "sm", count: 1, max: 99, shape: "shape.pill" },
  }), story);
  const compactBadge = preview.locator(".uxms-badge");
  await compactBadge.waitFor();
  const box = await compactBadge.evaluate(badge => {
    const rect = badge.getBoundingClientRect();
    return { width: rect.width, height: rect.height, padding: getComputedStyle(badge).paddingInlineStart };
  });
  assert.equal(box.width, box.height, "A one-digit count is circular at the inherited Pill radius");
  assert.equal(box.height, 20, "Count size retains the Small foundation height");
  assert.equal(box.padding, "0px", "Count geometry removes inline padding");
  await preview.locator("body").evaluate((body, story) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs: { count: 0 },
  }), story);
  await inspector.waitForFunction(() => getComputedStyle(document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-badge")).paddingInlineStart === "8px");
  const densityBox = (padding, height) => inspector.waitForFunction(([padding, height]) => {
    const badge = document.querySelector("#storybook-preview-iframe").contentDocument.querySelector(".uxms-badge");
    return getComputedStyle(badge).paddingInlineStart === padding && Math.abs(badge.getBoundingClientRect().height - height) < 0.01;
  }, [padding, height]);
  const densityReset = panel.getByRole("button", { name: "Reset ui density", exact: true });
  await panel.getByRole("radio", { name: "Compact", exact: true }).click();
  await densityBox("4px", 16);
  await panel.getByRole("radio", { name: "Relaxed", exact: true }).click();
  await densityBox("12px", 24);
  assert.equal(await densityReset.evaluate(button => Boolean(button.closest(".designer-category-header"))), true, "Density reset faces the UI density heading");
  assert.equal(await panel.locator('.designer-field .designer-reset[aria-label="Reset ui density"]').count(), 0, "Density reset is not inside the segment row");
  await densityReset.click();
  await densityBox("8px", 20);
  await densityReset.waitFor({ state: "detached" });

  for (const width of [320, 375, 390, 768, 1440]) {
    await inspector.setViewportSize({ width, height: 900 });
    const responsivePanel = inspector.locator('[data-testid="designer-controls-panel"]:visible').first();
    if (width < 600 && await responsivePanel.count() === 0) {
      await inspector.locator('button[title="Open addon panel"]').first().click();
    }
    await responsivePanel.locator(".designer-field").first().waitFor();
    const fit = await responsivePanel.evaluate(root => ({
      overflow: root.scrollWidth - root.clientWidth,
      rowOverflow: [...root.querySelectorAll(".designer-field")].filter(row => row.scrollWidth > row.clientWidth + 1).map(row => row.querySelector(".designer-label")?.textContent),
    }));
    assert.ok(fit.overflow <= 1 && fit.rowOverflow.length === 0, `Badge controls fit at ${width}px: ${JSON.stringify(fit)}`);
  }
  assert.deepEqual(errors, [], "No page errors");
  console.log("Badge: 20/24/28px sizes, vertical and horizontal density, header density reset, visible Maximum, System default, every intent/variant/border edge on four hosts in light/dark, borderless Subtle default, distinct Subtle and Outline fills, custom cap, shape, RTL narrow fit, forced colors and responsive Controls passed.");
} finally {
  await browser.close();
}
