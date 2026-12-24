import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createThemeVariables, contrastRatio } from "../src/utils/theme-tokens.js";
import { generateThemeCSS, resolveTokenReference } from "../src/utils/theme-parser.js";

test("every theme and enabled filled state has a readable paired foreground", () => {
  for (const theme of ["light", "dark"]) {
    const vars = createThemeVariables({ theme });
    for (const variant of ["primary", "secondary", "destructive"]) for (const state of ["default", "hover", "pressed"]) {
      const prefix = `--action-${variant}-`;
      assert.ok(contrastRatio(vars[`${prefix}bg-${state}`], vars[`${prefix}fg-${state}`]) >= 4.5, `${theme}/${variant}/${state}`);
    }
  }
});

test("custom seeds, neutral canvases and focus roles resolve without missing colors", () => {
  for (const canvas of ["default", "white", "warm", "ink"]) for (const theme of ["light", "dark"]) {
    const vars = createThemeVariables({ theme, canvas, primary: "#777777", secondary: "#fefefe" });
    for (const variant of ["primary", "secondary"]) assert.ok(contrastRatio(vars[`--action-${variant}-bg-default`], vars[`--action-${variant}-fg-default`]) >= 4.5);
    assert.ok(contrastRatio(vars["--color-intent-focus"], vars["--bg-default"]) >= 3);
    assert.ok(contrastRatio(vars["--color-text-base"], vars["--bg-default"]) >= 4.5);
  }
  assert.throws(() => createThemeVariables({ primary: "red" }), /six-digit/);
});

test("recursive token aliases accept zero and wrappers, reject cycles and missing values", () => {
  const data = { primitive: { zero: 0, blue: { $type: "color", $value: "#2563eb" }, alias: "{primitive.blue}" }, semantic: { light: { action: { default: "{primitive.alias}" }, number: "{primitive.zero}" } } };
  assert.deepEqual(generateThemeCSS(data), { "--action-default": "#2563eb", "--number": "0" });
  assert.throws(() => generateThemeCSS(data, "missing"), /not found/);
  assert.throws(() => resolveTokenReference({ a: "{b}", b: "{a}" }, "{a}"), /cycle/);
  assert.throws(() => resolveTokenReference({}, "{missing}"), /Missing token/);
});

test("built foundations include actual palette exports and portable typed values", async () => {
  const css = await readFile(new URL("../build/css/variables.css", import.meta.url), "utf8");
  assert.match(css, /--primitive-solid-brand-1-600: #2563eb/);
  assert.match(css, /--icon-size-md: 20px/);
  const themes = await readFile(new URL("../build/css/themes.css", import.meta.url), "utf8");
  for (const role of ["--color-brand-primary-600", "--action-primary-bg-pressed", "--action-destructive-fg-hover"]) assert.ok(themes.includes(role));
  const dtcg = JSON.parse(await readFile(new URL("../build/tokens/foundations.tokens.json", import.meta.url), "utf8"));
  assert.equal(dtcg.primitive.solid["brand-1"][600].$type, "color");
  assert.deepEqual(dtcg.radius.md.$value, { value: 8, unit: "px" });
});
