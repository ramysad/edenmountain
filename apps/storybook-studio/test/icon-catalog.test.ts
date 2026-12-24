import { createRequire } from "node:module";
import { expect, it } from "vitest";
import { ICON_PACKS } from "@uxms/icon-engine";
import { CATALOG_STYLES, createIconCatalog, loadIconCatalog } from "../stories/icon-catalog.js";

const require = createRequire(import.meta.url);
const packages = { lucide: "lucide", material: "material-symbols", phosphor: "ph", heroicons: "heroicons", tabler: "tabler", carbon: "carbon" };

it.each(ICON_PACKS)("includes every installed %s glyph and alias, with no truncation", async pack => {
  const data = require(`@iconify-json/${packages[pack]}/icons.json`);
  const names = [...Object.keys(data.icons), ...Object.keys(data.aliases ?? {})].sort();
  const catalog = await loadIconCatalog(pack);
  expect(catalog.icons.map(icon => icon.name)).toEqual(names);
  expect(catalog.byName.size).toBe(names.length);
  expect(names.length).toBeGreaterThan(1000);
  for (const icon of catalog.icons) {
    expect(icon.body).toBeTruthy();
    expect(CATALOG_STYLES[pack][icon.style], icon.name).toBeTruthy();
    expect(icon.token).toBe(`${data.prefix}:${icon.name}`);
    const alias = data.aliases?.[icon.name];
    if (alias) expect(icon.body).toBe(catalog.byName.get(alias.parent)?.body);
  }
  expect(await loadIconCatalog(pack)).toBe(catalog);
});

it("keeps all Phosphor weights and Material shapes discoverable", async () => {
  const phosphor = await loadIconCatalog("phosphor");
  expect(new Set(phosphor.icons.map(icon => icon.style))).toEqual(new Set(["regular", "thin", "light", "bold", "fill", "duotone"]));
  const material = await loadIconCatalog("material");
  expect(new Set(material.icons.map(icon => icon.style))).toEqual(new Set(["regular", "fill", "outline-rounded", "rounded", "outline-sharp", "sharp"]));
});

it("rejects unsafe SVG, broken aliases and unsupported alias transformations", () => {
  expect(() => createIconCatalog("lucide", { prefix: "test", icons: { bad: { body: '<path onload="bad()"/>' } } })).toThrow("Unsafe SVG");
  expect(() => createIconCatalog("lucide", { prefix: "test", icons: { bad: { body: '<use href="https://example.test/icon.svg#mark"/>' } } })).toThrow("Unsafe SVG");
  expect(() => createIconCatalog("lucide", { prefix: "test", icons: {}, aliases: { missing: { parent: "nope" } } })).toThrow("Missing icon");
  expect(() => createIconCatalog("lucide", { prefix: "test", icons: {}, aliases: { cycle: { parent: "cycle" } } })).toThrow("Cyclic icon");
});
