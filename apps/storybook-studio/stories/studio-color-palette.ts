import type { compileTheme } from "@uxms/configuration-compiler";
import { NEAR_BLACK, OFF_WHITE, foundationValueAt, type FoundationOverrides } from "@uxms/token-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import { STUDIO_PALETTE_SEEDS as SEEDS } from "@uxms/validation-engine";
import { paletteControlKey, paletteControlTypes, paletteTokenPrefix, type PaletteColor } from "../../../src/showcase/palette-controls.js";
import { STUDIO_SHADE_STEPS } from "../../../src/showcase/color-scale.js";

/** Shade steps the Color page shows: the eleven tokens the compiler emits (`brand.accent.50` ... `.950`). */
export { STUDIO_SHADE_STEPS };

/**
 * Seed colours are foundations (`studioToken`), not story args: the Studio store owns the value, every component
 * follows it, and an unedited seed shows the theme's design value. Labels stay story args.
 */
const seedBinding = (token: string | undefined) => (token ? { studioDefaultToken: token, studioToken: token } : {});

export const studioColorArgTypes = { ...Object.fromEntries(
  Object.entries(paletteControlTypes(SEEDS.map(seed => ({ ...seed, value: "" })))).map(([key, type]) =>
    [key, { ...type, ...seedBinding(SEEDS.find(seed => paletteControlKey({ ...seed, value: "" }) === key)?.token) }]),
), color_gradients: { name: "Gradient", control: "text" as const, table: { category: "Gradient" }, studioGradients: true } };

export function studioPalette(result: ReturnType<typeof compileTheme>, foundations?: FoundationOverrides): PaletteColor[] {
  return [
    ...SEEDS.map(seed => {
      // An edited seed shows the picked colour; its compiled `.500` is only the nearest scale step.
      const picked = foundationValueAt(foundations, seed.token);
      const value = typeof picked === "string" && /^#[\da-f]{6}$/i.test(picked) ? picked.toLowerCase() : resolvedCssValue(result, seed.token);
      if (!value) throw new Error(`Missing Studio palette seed: ${seed.token}`);
      return { ...seed, value };
    }),
    // Studio never uses pure black or white: the basic colours are the near-black and off-white anchors.
    { category: "Basic colors", name: "Black", value: NEAR_BLACK },
    { category: "Basic colors", name: "White", value: OFF_WHITE },
  ];
}

/**
 * Gives every colour the compiled shades components receive: a ramp seed shows its `<prefix>.50` ... `.950` tokens
 * as compiled for the current draft (an edited seed compiles to `anchoredShade` steps, an unedited one to the
 * theme's own ramp), so no swatch can differ from the token it names. Colors without a ramp (Focus, added brand
 * colors) show calculated steps from their value.
 */
export function withStudioShades(colors: PaletteColor[], result: ReturnType<typeof compileTheme>): PaletteColor[] {
  return colors.map(color => {
    if (color.category === "Basic colors") return color;
    const prefix = color.token && /\.500$/.test(color.token) ? paletteTokenPrefix(color) : undefined;
    const shades = prefix ? Object.fromEntries(STUDIO_SHADE_STEPS.flatMap(step => {
      const value = resolvedCssValue(result, `${prefix}.${step}`);
      return value && /^#[\da-f]{6}$/i.test(value) ? [[step, value]] : [];
    })) : undefined;
    return { ...color, shadeSteps: STUDIO_SHADE_STEPS, ...(shades && Object.keys(shades).length ? { shades } : {}) };
  });
}
