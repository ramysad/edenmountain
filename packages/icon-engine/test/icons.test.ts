import { describe, expect, it } from "vitest";
import { ADAPTERS, ICON_ALIASES, ICON_LICENSES, ICON_PACKS, LUCIDE_ICON_OPTIONS, IconPermissionError, hasIconAlias, iconSvg, listBrandIcons, registerBrandIcon, resolveIcon, searchIcons, unregisterBrandIcon, validateBrandIcon } from "@uxms/icon-engine";

describe("icon engine", () => {
  it("resolves full native Lucide choices independently of the selected semantic pack", () => {
    expect(LUCIDE_ICON_OPTIONS).toContainEqual({ value: "lucide:alarm-clock", label: "Alarm Clock" });
    const icon = resolveIcon("lucide:alarm-clock", "material", "bold")!;
    expect(icon).toMatchObject({ pack: "lucide", name: "alarm-clock", label: "Alarm Clock" });
    expect(icon.body).toContain('stroke-width="2.5"');
    expect(hasIconAlias("lucide:alarm-clock")).toBe(true);
    for (const invalid of ["lucide:not-an-icon", "lucide:__proto__", "lucide:constructor"]) {
      expect(hasIconAlias(invalid)).toBe(false);
      expect(resolveIcon(invalid)).toBeUndefined();
    }
  });

  it("every alias resolves in every pack", () => {
    for (const alias of ICON_ALIASES) for (const pack of ICON_PACKS) expect(resolveIcon(alias.alias, pack), `${alias.alias}/${pack}`).toBeDefined();
  });

  it("falls back to supported weights", () => {
    expect(ADAPTERS.lucide.weights).not.toContain("fill");
    expect(resolveIcon("action.add", "lucide", "fill")!.weight).toBe("regular");
    expect(resolveIcon("action.add", "lucide", "bold")!.body).toContain('stroke-width="2.5"');
    expect(resolveIcon("object.star", "material", "fill")!.weight).toBe("fill");
  });

  it("produces sanitized SVG with no scripts or event handlers", () => {
    for (const alias of ICON_ALIASES) {
      for (const pack of ICON_PACKS) {
        const svg = iconSvg(resolveIcon(alias.alias, pack)!);
        expect(svg).not.toMatch(/<script|on[a-z]+=|javascript:|<foreignObject/i);
      }
    }
  });

  it("documents licenses and supports search", () => {
    expect(ICON_LICENSES.lucide.spdx).toBe("ISC");
    expect(ICON_LICENSES.material.spdx).toBe("Apache-2.0");
    expect(ICON_LICENSES.phosphor.spdx).toBe("MIT");
    expect(hasIconAlias("action.add")).toBe(true);
    expect(hasIconAlias("action.nope")).toBe(false);
    expect(searchIcons("mail").map((a) => a.alias)).toContain("object.mail");
  });
});

describe("additional libraries and brand icons", () => {
  const admin = { id: "ada", role: "admin" as const };
  const designer = { id: "dee", role: "designer" as const };
  const body = '<path fill="currentColor" d="M2 2h20v20H2z"/>';

  it("records licences for Heroicons, Tabler and Carbon", () => {
    expect(ICON_LICENSES.heroicons.spdx).toBe("MIT");
    expect(ICON_LICENSES.tabler.spdx).toBe("MIT");
    expect(ICON_LICENSES.carbon.spdx).toBe("Apache-2.0");
  });

  it("emulates stroke weights and uses filled variants when available", () => {
    expect(resolveIcon("action.add", "heroicons", "bold")!.body).toContain('stroke-width="2.25"');
    expect(resolveIcon("object.star", "heroicons", "fill")!.name).toBe("star-solid");
    expect(resolveIcon("action.add", "tabler", "light")!.body).toContain('stroke-width="1.5"');
    expect(resolveIcon("object.heart", "tabler", "fill")!.weight).toBe("fill");
    expect(resolveIcon("object.star", "carbon", "fill")!.name).toBe("star-filled");
    expect(resolveIcon("action.add", "carbon", "bold")!.weightSupported).toBe(false);
  });

  it("only lets administrators register sanitized brand icons", () => {
    const def = { alias: "brand.mark", label: "Brand mark", body, width: 24, height: 24, license: "Proprietary" };
    expect(() => registerBrandIcon(def, designer)).toThrow(IconPermissionError);
    expect(validateBrandIcon({ ...def, body: '<path onload="x()"/>' })).toContainEqual(expect.stringMatching(/scripts/));
    expect(validateBrandIcon({ ...def, body: '<image href="https://x"/>' })).not.toEqual([]);
    expect(validateBrandIcon({ ...def, alias: "action.mark" })).toContainEqual(expect.stringMatching(/brand\.name/));
    registerBrandIcon(def, admin);
    try {
      expect(hasIconAlias("brand.mark")).toBe(true);
      for (const pack of ICON_PACKS) expect(resolveIcon("brand.mark", pack)!.body).toBe(body);
      expect(searchIcons("brand mark").map((a) => a.alias)).toContain("brand.mark");
      expect(listBrandIcons()).toHaveLength(1);
      expect(() => registerBrandIcon(def, admin)).toThrow(/already registered/);
    } finally {
      unregisterBrandIcon("brand.mark", admin);
    }
    expect(hasIconAlias("brand.mark")).toBe(false);
  });
});
