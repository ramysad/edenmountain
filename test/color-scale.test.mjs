import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colorChannels, colorScale, nearestShade, OPACITY_STEPS, SHADE_STEPS, swatchText } from '../src/showcase/color-scale.js';
import { colorRampOverrides, foundationPalette, foundationValues, paletteSeeds } from '../src/showcase/foundations.js';
import { applyPaletteControls, paletteControlArgs, paletteControlErrors, paletteControlKey, paletteControlTypes, OPACITY_SCALE_KEY, readOpacityScale } from '../src/showcase/palette-controls.js';

test('opacity scales validate unique whole percentages and apply to every color', () => {
  assert.deepEqual(readOpacityScale(undefined), OPACITY_STEPS);
  for (const invalid of ['', '{', '[]', '[10,10]', '[-1]', '[101]', '[1.5]', '["20"]', '{}', 20]) {
    assert.throws(() => readOpacityScale(invalid));
  }
  const colors = foundationPalette('solid', foundationValues('solid', 'light', {}));
  const args = { [OPACITY_SCALE_KEY]: '[100,75,25,0]' };
  assert.deepEqual(paletteControlErrors(colors, args), []);
  assert.ok(applyPaletteControls(colors, args).every(color => JSON.stringify(color.opacitySteps) === '[100,75,25,0]'));
  assert.equal(paletteControlErrors(colors, { [OPACITY_SCALE_KEY]: '[0,0]' }).length, 1);
  assert.deepEqual(readOpacityScale(JSON.stringify(Array.from({ length: 101 }, (_, index) => index))).length, 101);
});

const luminance = hex => colorChannels(hex).map(channel => channel / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('calculated palettes are OKLCH scales: eleven darkening shades, one main step, equal contrast per step', () => {
  for (const [seed, anchor] of [['#0a82dcff', 500], ['#1f405e', 600], ['#ffcc00', 500]]) {
    const shades = colorScale(seed, anchor);
    assert.deepEqual(shades.map(shade => shade.step), SHADE_STEPS);
    // The dot marks the step perceptually closest to the picked colour, not a fixed anchor.
    const main = shades.filter(shade => shade.main);
    assert.equal(main.length, 1);
    assert.equal(main[0].step, nearestShade(seed, shades));
    assert.ok(shades.every(shade => /^#[\da-f]{6}$/.test(shade.value)));
    // Pure black and white are never emitted; the darkest step keeps the seed's hue.
    assert.ok(shades.every(shade => shade.value !== '#000000' && shade.value !== '#ffffff'));
    const lum = shades.map(shade => luminance(shade.value));
    lum.slice(1).forEach((value, index) => assert.ok(value < lum[index], `${seed} ${shades[index + 1].step}`));
  }
  // The same step has the same contrast in every family (within 8-bit rounding).
  for (const step of SHADE_STEPS) {
    const ratios = ['#0a82dc', '#e4575c', '#299959', '#c3740c', '#7b879c'].map(seed => contrast(colorScale(seed, 500, [step])[0].value, '#ffffff'));
    assert.ok((Math.max(...ratios) - Math.min(...ratios)) / Math.min(...ratios) < 0.01, `step ${step}`);
  }
});

test('the dot marks the shade closest to the picked colour, including compiled or exact anchors', () => {
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  assert.equal(colorScale('#1a6bce', 500, steps).find(shade => shade.main).step, 600);
  assert.equal(colorScale('#123456', 500, steps).find(shade => shade.main).step, 900);
  assert.equal(nearestShade('#123456', [{ step: 500, value: '#123456' }, { step: 900, value: '#1b3046' }]), 500);
});

test('invalid seed and anchor values surface errors', () => {
  for (const value of ['red', '#xyzxyz', '#abc', '', 'rgb(0 0 0)']) {
    assert.throws(() => colorScale(value), TypeError);
  }
  for (const anchor of [0, 550, 1000]) assert.throws(() => colorScale('#112233', anchor), RangeError);
});

test('opacity steps and swatch foregrounds remain readable with the near-black and off-white anchors', () => {
  assert.deepEqual(OPACITY_STEPS, [100, 80, 60, 40, 20, 10]);
  assert.equal(swatchText('#000000'), '#fafafa');
  assert.equal(swatchText('#ffffff'), '#121212');
  assert.equal(swatchText('#000000', 10), '#121212');
  // A mid-tone swatch where both anchors give under 4.5:1 gets a slightly stronger label, never pure black or white.
  assert.equal(swatchText('#8b5cf6'), '#0a0a0a');
  for (const color of ['#8b5cf6', '#0e7490', '#3b82f6', '#22c55e', '#e4575c']) assert.ok(!['#000000', '#ffffff'].includes(swatchText(color)));
});

test('Solid catalog classifies brand, system and basic colors and honors overrides', () => {
  const family = paletteSeeds('solid')[0];
  const overrides = colorRampOverrides(family, '#123456');
  const colors = foundationPalette('solid', foundationValues('solid', overrides));
  const brand = colors.filter(color => color.category === 'Brand colors');
  assert.equal(brand.length, 3);
  assert.equal(brand[0].value, '#123456');
  assert.deepEqual(colors.filter(color => color.category === 'System colors').map(color => color.name),
    ['Slate', 'Neutral', 'Success', 'Warning', 'Danger', 'Focus']);
  assert.deepEqual(colors.filter(color => color.category === 'Basic colors').map(color => color.value),
    ['#000000', '#ffffff']);
  const anchor = Number(family.anchor.path.at(-1));
  for (const token of family.tokens) {
    const step = Number(token.path.at(-1));
    assert.equal(overrides[token.name], step === anchor ? '#123456' : colorScale('#123456', anchor).find(shade => shade.step === step).value);
  }
  const edited = foundationPalette('solid', foundationValues('solid', { '--alpha-black-base': '#112233' }));
  assert.equal(edited.find(color => color.name === 'Black').value, '#112233');
});

test('palette controls expose only brand/system seeds and validate edits', () => {
  const colors = foundationPalette('solid', foundationValues('solid'));
  const args = paletteControlArgs(colors);
  const types = paletteControlTypes(colors);
  assert.equal(Object.keys(args).length, 20);
  assert.equal(Object.values(types).filter(type => type.control === 'color' && type.table.category === 'Brand colors').length, 3);
  assert.equal(Object.values(types).filter(type => type.control === 'color' && type.table.category === 'System colors').length, 6);
  assert.ok(Object.values(types).every(type => ['color', 'text'].includes(type.control)));
  const key = paletteControlKey(colors[0]);
  const edits = { [key]: '#123456' };
  assert.deepEqual(paletteControlErrors(colors, edits), []);
  const applied = applyPaletteControls(colors, edits);
  assert.equal(applied[0].value, '#123456');
  assert.deepEqual(applied.slice(1), colors.slice(1));
  assert.notEqual(colors[0].value, '#123456');
  const renamed = applyPaletteControls(colors, { [key]: '#123456', [`${key}_label`]: 'Ocean blue' });
  assert.equal(renamed[0].name, 'Ocean blue');
  assert.equal(renamed[0].token, colors[0].token);
  assert.equal(types[key].studioColorLabelKey, `${key}_label`);
  assert.equal(types[`${key}_label`].studioColorLabel, true);
  for (const invalid of ['', ' ', 'x'.repeat(81), 123]) {
    assert.equal(paletteControlErrors(colors, { [`${key}_label`]: invalid }).length, 1);
  }
  assert.equal(applyPaletteControls(colors, { color_system_black: '#123456' }).find(color => color.name === 'Black').value, '#000000');
  for (const invalid of ['red', '#123', '#12345680', '#xyzxyz', null, 123]) {
    assert.equal(paletteControlErrors(colors, { [key]: invalid }).length, 1);
  }
});

test('brand collections add, edit and remove colors without changing system or basic colors', () => {
  const colors = foundationPalette('solid', foundationValues('solid'));
  const brand = colors.filter(color => color.category === 'Brand colors');
  const added = { id: 'custom-blue', name: 'Custom blue', value: '#123456' };
  const args = { color_brand_collection: JSON.stringify({ added: [added], removed: brand.map(paletteControlKey) }) };
  assert.deepEqual(paletteControlErrors(colors, args), []);
  const applied = applyPaletteControls(colors, args);
  assert.deepEqual(applied[0], { category: 'Brand colors', name: 'Custom blue', value: '#123456', previewTokenPrefix: 'preview.brand.custom-blue' });
  assert.deepEqual(applied.slice(1).map(color => [color.name, color.value]), colors.filter(color => color.category !== 'Brand colors').map(color => [color.name, color.value]));
  for (const collection of [
    { added: [], removed: brand.map(paletteControlKey) },
    { added: [added, added], removed: [] },
    { added: [{ ...added, value: 'red' }], removed: [] },
    { added: [], removed: ['color_system_slate'] },
    { added: [{ ...added, name: '' }], removed: [] },
  ]) assert.equal(paletteControlErrors(colors, { color_brand_collection: JSON.stringify(collection) }).length, 1);
  assert.equal(paletteControlErrors(colors, { color_brand_collection: '{' }).length, 1);
  assert.equal(paletteControlErrors(colors, { color_brand_collection: {} }).length, 1);
});
