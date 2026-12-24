import { OPACITY_STEPS, colorScale } from './color-scale.js';

export const paletteControlKey = color => `color_${color.category === 'Brand colors' ? 'brand' : 'system'}_${color.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
const editable = colors => colors.filter(color => ['Brand colors', 'System colors'].includes(color.category));
export const BRAND_COLLECTION_KEY = 'color_brand_collection';
export const OPACITY_SCALE_KEY = 'color_opacity_scale';

export function readOpacityScale(value) {
  if (value !== undefined && typeof value !== 'string') throw new Error('Opacity scale: steps must be serialized JSON.');
  const steps = value === undefined ? [...OPACITY_STEPS] : JSON.parse(value);
  if (!Array.isArray(steps) || steps.length === 0 || steps.some(step => !Number.isInteger(step) || step < 0 || step > 100)
    || new Set(steps).size !== steps.length) throw new Error('Opacity scale: keep at least one unique whole percentage from 0 to 100.');
  return steps;
}

export function readBrandCollection(value, brandKeys) {
  if (value !== undefined && typeof value !== 'string') throw new Error('Brand colors: collection must be serialized JSON.');
  const collection = value === undefined ? { added: [], removed: [] } : JSON.parse(value);
  if (!collection || !Array.isArray(collection.added) || !Array.isArray(collection.removed)) throw new Error('Brand colors: invalid collection.');
  const ids = new Set();
  for (const color of collection.added) {
    if (!color || typeof color.id !== 'string' || !/^[a-z0-9-]+$/.test(color.id) || ids.has(color.id)
      || typeof color.name !== 'string' || !color.name.trim() || color.name.length > 80
      || typeof color.value !== 'string' || !/^#[\da-f]{6}$/i.test(color.value)) throw new Error('Brand colors: each added color needs a unique ID, a label of 1 to 80 characters and a six-digit HEX value.');
    ids.add(color.id);
  }
  if (new Set(collection.removed).size !== collection.removed.length || collection.removed.some(key => !brandKeys.includes(key))) throw new Error('Brand colors: invalid deleted color.');
  if (brandKeys.length - collection.removed.length + collection.added.length < 1) throw new Error('Keep at least one brand color.');
  return collection;
}

export function paletteTokenPrefix(color) {
  return color.token?.replace(/[-.]\d+$/, '') || color.previewTokenPrefix || `preview.${color.category === 'System colors' ? 'system' : 'basic'}.${color.name.toLowerCase().replaceAll(' ', '-')}`;
}

export function paletteControlArgs(colors) {
  return { [OPACITY_SCALE_KEY]: JSON.stringify(OPACITY_STEPS), [BRAND_COLLECTION_KEY]: JSON.stringify({ added: [], removed: [] }), ...Object.fromEntries(editable(colors).flatMap(color => [
    [paletteControlKey(color), color.value.slice(0, 7)],
    [`${paletteControlKey(color)}_label`, color.name],
  ])) };
}

export function paletteControlTypes(colors) {
  return { [OPACITY_SCALE_KEY]: {
    name: 'Opacity scale', control: 'text', studioOpacityScale: true, table: { category: 'Opacity scale' },
  }, [BRAND_COLLECTION_KEY]: {
    name: 'Brand color collection', control: 'text', studioColorCollection: true, table: { category: 'Brand colors' },
  }, ...Object.fromEntries(editable(colors).flatMap(color => [[paletteControlKey(color), {
    name: color.name,
    control: 'color',
    studioColorLabelKey: `${paletteControlKey(color)}_label`,
    table: { category: color.category },
    description: `${color.token || color.name} · Main color for calculated shades and opacity previews.`,
  }], [`${paletteControlKey(color)}_label`, {
    name: `${color.name} label`,
    control: 'text',
    studioColorLabel: true,
    table: { category: color.category },
  }]])) };
}

export function paletteControlErrors(colors, args) {
  const errors = [];
  try { readOpacityScale(args[OPACITY_SCALE_KEY]); }
  catch (error) { errors.push(`Invalid opacity scale: ${error.message}`); }
  try { readBrandCollection(args[BRAND_COLLECTION_KEY], colors.filter(color => color.category === 'Brand colors').map(paletteControlKey)); }
  catch (error) { errors.push(`Invalid brand color collection: ${error.message}`); }
  return [...errors, ...editable(colors).flatMap(color => {
    const value = args[paletteControlKey(color)];
    const label = args[`${paletteControlKey(color)}_label`];
    return [
      ...(value !== undefined && (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) ? [`${color.name}: enter an opaque six-digit HEX color.`] : []),
      ...(label !== undefined && (typeof label !== 'string' || !label.trim() || label.length > 80) ? [`${color.name}: enter a label of 1 to 80 characters.`] : []),
    ];
  })];
}

export function applyPaletteControls(colors, args) {
  const opacitySteps = readOpacityScale(args[OPACITY_SCALE_KEY]);
  const collection = readBrandCollection(args[BRAND_COLLECTION_KEY], colors.filter(color => color.category === 'Brand colors').map(paletteControlKey));
  const applied = colors.filter(color => color.category !== 'Brand colors' || !collection.removed.includes(paletteControlKey(color))).map(color => {
    if (!['Brand colors', 'System colors'].includes(color.category)) return color;
    const value = args[paletteControlKey(color)];
    const label = args[`${paletteControlKey(color)}_label`];
    return { ...color,
      ...(!color.token ? { previewTokenPrefix: paletteTokenPrefix(color) } : {}),
      ...(typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? { value, shades: undefined } : {}),
      ...(typeof label === 'string' && label.trim() && label.length <= 80 ? { name: label } : {}),
    };
  });
  const added = collection.added.map(color => ({ category: 'Brand colors', name: color.name, value: color.value, previewTokenPrefix: `preview.brand.${color.id}` }));
  const lastBrand = applied.findLastIndex(color => color.category === 'Brand colors');
  applied.splice(lastBrand + 1, 0, ...added);
  return JSON.stringify(opacitySteps) === JSON.stringify(OPACITY_STEPS) ? applied : applied.map(color => ({ ...color, opacitySteps }));
}

export function paletteGradientSources(colors, seeds, args, shadeSteps) {
  return colors.flatMap(color => {
    const original = seeds.find(seed => paletteTokenPrefix(seed) === paletteTokenPrefix(color));
    const basic = color.category === 'Basic colors';
    const id = basic ? `basic-${color.name.toLowerCase()}` : original ? paletteControlKey(original) : `brand-${color.previewTokenPrefix.slice('preview.brand.'.length)}`;
    const key = original ? paletteControlKey(original) : undefined;
    const token = key && args[key] === undefined ? original.token : undefined;
    const main = { id, label: `${color.name} · Main`, group: color.category, value: color.value, seed: color.value, ...(token ? { token } : {}) };
    return basic ? [main] : [main, ...colorScale(color.value, color.anchor || 500, shadeSteps).map(shade => ({
      ...main, id: `${id}.shade-${shade.step}`, label: `${color.name} · ${shade.step}`, value: shade.value, shade: shade.step, anchor: color.anchor || 500,
    }))];
  });
}
