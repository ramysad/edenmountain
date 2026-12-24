import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THEMES } from "@uxms/token-registry";
import { FontRegistry, createDefaultFontRegistry, fontFaceCss, fontsForTypography, nearestWeight } from "@uxms/typography-engine";

const fonts = createDefaultFontRegistry();
const fontsDir = new URL("../fonts/", import.meta.url);

describe("self-hosted webfonts", () => {
  it.each(["inter", "manrope", "cairo", "tajawal"])("%s ships its files and OFL licence", (id) => {
    const font = fonts.require(id);
    expect(font.license.spdx).toBe("OFL-1.1");
    expect(font.source.kind).toBe("self-hosted");
    if (font.source.kind !== "self-hosted") return;
    for (const file of font.source.files) {
      expect(existsSync(fileURLToPath(new URL(file.url.replace("./fonts/", ""), fontsDir))), file.url).toBe(true);
      expect(file.unicodeRange).toMatch(/^U\+/);
    }
    expect(existsSync(fileURLToPath(new URL(`${id}-OFL.txt`, fontsDir)))).toBe(true);
  });

  it("covers Arabic with Cairo and Tajawal", () => {
    expect(fonts.list("arabic").map((f) => f.id)).toEqual(expect.arrayContaining(["cairo", "tajawal"]));
  });

  it("emits @font-face rules with variable weight ranges, subsets and swap", () => {
    const css = fontFaceCss([fonts.require("inter"), fonts.require("tajawal"), fonts.require("system-sans")]);
    expect(css).toContain('font-family: "Inter";');
    expect(css).toContain("font-weight: 100 900;");
    expect(css).toContain('src: url("./fonts/inter-latin-wght-normal.woff2") format("woff2");');
    expect(css.match(/font-family: "Tajawal"/g)).toHaveLength(10);
    expect(css).toContain("font-display: swap;");
    expect(css).not.toContain("system-ui");
    expect(fontFaceCss([fonts.require("inter")], { baseUrl: "https://cdn.example.com/f" })).toContain('url("https://cdn.example.com/f/inter-latin-wght-normal.woff2")');
  });

  it("uses the webfonts in the Corporate and Playful themes", () => {
    const ids = (theme: string) => fontsForTypography(THEMES.find((t) => t.id === theme)!.typography, fonts).map((f) => f.id);
    expect(ids("corporate")).toEqual(expect.arrayContaining(["inter", "cairo"]));
    expect(ids("playful")).toEqual(expect.arrayContaining(["manrope", "tajawal"]));
    expect(nearestWeight(fonts.require("tajawal"), 600)).toBe(500);
  });

  it("uses TrueType format for self-hosted TTF files", () => {
    const font = { ...fonts.require("inter"), source: { kind: "self-hosted" as const, files: [{ weight: [100, 900] as [number, number], style: "normal" as const, url: "./fonts/eden/Raleway.ttf" }] } };
    expect(fontFaceCss([font])).toContain('url("./fonts/eden/Raleway.ttf") format("truetype")');
  });

  it("rejects source URLs and ranges that could break out of CSS", () => {
    const base = { label: "X", family: "X", category: "sans" as const, scripts: ["latin" as const], weights: [400], fallback: ["sans-serif"], license: { spdx: "OFL-1.1" } };
    const file = { weight: 400, style: "normal" as const };
    expect(() => new FontRegistry([{ ...base, id: "a", source: { kind: "self-hosted", files: [{ ...file, url: './x.woff2") ; } body { color: red' }] } }])).toThrow(/not allowed/);
    expect(() => new FontRegistry([{ ...base, id: "b", source: { kind: "self-hosted", files: [{ ...file, url: "javascript:alert(1)" }] } }])).toThrow(/unsafe/);
    expect(() => new FontRegistry([{ ...base, id: "c", source: { kind: "self-hosted", files: [{ ...file, url: "./x.woff2", unicodeRange: "U+0000; } *{" }] } }])).toThrow(/unicode-range/);
  });
});
