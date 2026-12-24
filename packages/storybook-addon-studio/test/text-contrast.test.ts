// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { textBackdrop, textContrast } from "../src/text-contrast.js";

afterEach(() => { document.body.innerHTML = ""; document.documentElement.style.cssText = ""; });
const white = { background: { r: 255, g: 255, b: 255, a: 1 }, large: false };

it("rates normal and large text with unrounded thresholds and translucent foregrounds", () => {
  expect(textContrast("#000", white)).toMatchObject({ ratio: 21, rating: "AAA" });
  expect(textContrast("#777", white).rating).toBe("Fail");
  expect(textContrast("#777", { ...white, large: true }).rating).toBe("AA");
  expect(textContrast("#00000040", white).rating).toBe("Fail");
  expect(textContrast("unsupported", white)).toMatchObject({ rating: "N/A", description: expect.stringContaining("Unsupported text color") });
  const luminance = (4.49999 - 1) / 20;
  const channel = (1.055 * luminance ** (1 / 2.4) - 0.055) * 255;
  expect(textContrast("#000", { background: { r: channel, g: channel, b: channel, a: 1 }, large: false }).rating).toBe("Fail");
});

it("composites ancestor surfaces, ignores measurement dots and follows actual font size and weight", () => {
  document.documentElement.style.backgroundColor = "#fff";
  document.body.innerHTML = '<div class="uxms-measurement-plot" style="background-image:linear-gradient(black,white)"><div style="background:rgba(0,0,0,.5)"><span style="font-size:20px;font-weight:700">Text</span></div></div>';
  const target = document.querySelector("span")!;
  const backdrop = textBackdrop(target);
  expect(backdrop.large).toBe(true);
  expect(backdrop.background).toEqual({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
  target.style.fontWeight = "600";
  expect(textBackdrop(target).large).toBe(false);
  target.style.fontSize = "24px";
  expect(textBackdrop(target).large).toBe(true);
  target.parentElement!.style.backgroundImage = "linear-gradient(black,white)";
  expect(textContrast("#000", textBackdrop(target))).toMatchObject({ rating: "N/A" });
});

it("rates declared expanded text while collapsed, but does not ignore real translucency", () => {
  document.documentElement.style.backgroundColor = "#fff";
  document.body.innerHTML = '<div hidden><span style="font-size:16px;opacity:0">Text</span></div>';
  const target = document.querySelector("span")!;
  expect(textBackdrop(target).background).toBeUndefined();
  expect(textContrast("#000", textBackdrop(target, true))).toMatchObject({ rating: "AAA", description: expect.stringContaining("currently collapsed") });
  target.style.opacity = "0.5";
  expect(textBackdrop(target, true).background).toBeUndefined();
});
