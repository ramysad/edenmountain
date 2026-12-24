import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { relativeLuminance, wcagContrast } from "@uxms/token-registry";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const story = "studio-2-primitives-avatar--playground";
const shots = process.env.AVATAR_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function avatarColors(page) {
  return page.locator(".uxms-avatar__frame").evaluate(frame => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Color sampling requires a 2D canvas.");
    const hex = color => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
      if (alpha !== 255) throw new Error(`Expected an opaque color, received ${color}.`);
      return `#${[r, g, b].map(value => value.toString(16).padStart(2, "0")).join("")}`;
    };
    const style = getComputedStyle(frame);
    const icon = frame.querySelector("svg");
    const initials = frame.querySelector(".uxms-avatar__initials");
    return {
      bg: hex(style.backgroundColor),
      fg: hex(style.color),
      page: hex(getComputedStyle(frame.closest(".uxms-root")).backgroundColor),
      ...(icon ? {
        svgBg: hex(getComputedStyle(icon.querySelector("rect")).fill),
        svgFg: hex(getComputedStyle(icon.querySelector("g")).fill),
      } : {}),
      ...(initials ? { text: hex(getComputedStyle(initials).color) } : {}),
    };
  });
}

async function setArgs(page, updatedArgs) {
  await page.evaluate(({ story, updatedArgs }) => window.__STORYBOOK_ADDONS_CHANNEL__.emit("updateStoryArgs", {
    storyId: story, updatedArgs,
  }), { story, updatedArgs });
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const mode of ["light", "dark"]) {
    await page.goto(`${origin}/iframe.html?id=${story}&viewMode=story&globals=uxmsMode:${mode}&args=avatarVariant:icon`);
    await page.locator(".uxms-avatar svg").waitFor();
    for (const tone of ["accent", "neutral", "danger", "success", "warning"]) {
      const label = `${mode}/${tone}`;
      await setArgs(page, { tone: `tone.${tone}`, avatarVariant: "icon" });
      await page.locator(".uxms-avatar svg").waitFor();
      await page.waitForFunction(tone => {
        const frame = document.querySelector(".uxms-avatar__frame");
        const probe = document.createElement("span");
        probe.style.color = `var(--uxms-semantic-color-${tone}-text)`;
        frame.append(probe);
        const expected = getComputedStyle(probe).color;
        probe.remove();
        return getComputedStyle(frame).color === expected;
      }, tone);
      const icon = await avatarColors(page);
      assert.equal(icon.svgBg, icon.bg, `${label}: SVG and frame backgrounds match`);
      assert.equal(icon.svgFg, icon.fg, `${label}: silhouette uses the intent foreground`);
      const [fg, bg, surface] = [icon.fg, icon.bg, icon.page].map(relativeLuminance);
      assert.ok(mode === "light" ? fg < bg && bg < surface : surface < bg && bg < fg,
        `${label}: the avatar tint sits between the icon and the page in lightness: ${JSON.stringify(icon)}`);
      assert.ok(wcagContrast(icon.bg, icon.fg) >= 4.5, `${label}: readable foreground`);
      assert.ok(wcagContrast(icon.bg, icon.page) >= 1.2, `${label}: tint remains distinct from the page`);
      if (shots && tone === "accent") await page.screenshot({ path: join(shots, `avatar-tint-${mode}.png`) });
      await setArgs(page, { avatarVariant: "initials" });
      await page.locator(".uxms-avatar__initials").waitFor();
      const initials = await avatarColors(page);
      assert.equal(initials.bg, icon.bg, `${label}: initials share the silhouette's tint`);
      assert.equal(initials.text, icon.fg, `${label}: initials share the silhouette's foreground`);
    }
  }
  await page.emulateMedia({ forcedColors: "active" });
  await setArgs(page, { avatarVariant: "icon" });
  await page.locator(".uxms-avatar svg").waitFor();
  const forced = await avatarColors(page);
  assert.ok(wcagContrast(forced.svgBg, forced.svgFg) >= 4.5, "Forced-colors silhouette remains readable");
  assert.deepEqual(errors, [], "No page errors");
  console.log("Avatar tint: five intents in light/dark, rendered icon/tint/page hierarchy, 4.5:1 foreground contrast, initials parity and forced colors passed.");
} finally {
  await browser.close();
}
