import test from 'node:test';
import assert from 'node:assert/strict';
import { systems, normalizeSettings } from '../src/showcase/systems.js';
import { storyConfiguration, storyControlNames, normalizeSeed, brandFonts, specimenParameters } from '../src/showcase/story-controls.js';
import { COMPONENT_FOUNDATIONS, FOUNDATION_GUIDES, componentStoryDocumentation, foundationStoryDocumentation } from '../src/showcase/foundation-documentation.js';
import { readFileSync } from 'node:fs';
import { nativeSnippet } from '../src/showcase/snippets.js';
import { foundationTokens, foundationValues, paletteSeeds, colorRampOverrides, sanitizeOverrides } from '../src/showcase/foundations.js';

test('Storybook owns settings and each page exposes only relevant controls', () => {
  assert.equal(new Set(systems.map(system => system.storyId)).size,systems.length);
  assert.deepEqual(systems.map(system => system.id), ['solid']);
  const config=storyConfiguration('solid',{fontInformative:'Georgia, serif',component:'Input'},{theme:'dark',direction:'rtl',baseSize:'18'},{section:'Components',component:'Button'});
  assert.equal(config.settings.theme,'dark');assert.equal(config.settings.locale,'ar');assert.equal(config.settings.baseSize,'18');
  assert.equal(config.settings.fontInformative,'Georgia, serif');assert.equal(config.settings.component,'Button');
});
test('every Solid foundation and registered component story has a documentation reference', () => {
  const guide = readFileSync(new URL('../docs/studio/FOUNDATION-COMPONENT-GUIDE.md', import.meta.url), 'utf8');
  for (const system of systems) {
    for (const category of Object.keys(FOUNDATION_GUIDES[system.id])) {
      const parameters = specimenParameters(system.id, { section: 'Foundations', category });
      assert.match(parameters.docs.description.story, /Token source:/);
      assert.ok(guide.includes(category), `${system.id}/${category} missing from the Markdown guide`);
    }
    for (const component of system.nativeComponents) {
      const parameters = specimenParameters(system.id, { section: 'Components', component });
      assert.match(parameters.docs.description.story, /Foundation dependencies:/, `${system.id}/${component}`);
      assert.ok(guide.includes(component), `${system.id}/${component} missing from the Markdown guide`);
    }
  }
});
test('settings and editable tokens reject unrecognized values and CSS injection', () => {
  assert.equal(normalizeSettings({theme:'unknown',leading:'false'}).theme, 'light');
  assert.equal(normalizeSettings({label:'x'.repeat(500)}).label.length,180);
  assert.deepEqual(sanitizeOverrides('solid', {'--unknown':'red','--radius-md':'1px; color:red','--brand-1-600':'#12345'}), {});
  assert.deepEqual(sanitizeOverrides('solid', {'--radius-md':'12px','--brand-1-600':'#123456'}), {'--radius-md':'12px','--brand-1-600':'#123456'});
});
test('source aliases resolve again after a primitive edit', () => {
  assert.ok(foundationTokens('solid').length > 100);
  const changed = foundationValues('solid', {'--brand-1-600':'#123456'});
  assert.equal(changed['--brand-1-600'],'#123456');
  assert.ok(Object.values(changed).every(value => !value.includes('[object Object]')));
});

test('palette seeds regenerate their own ramp and propagate semantic aliases', () => {
  const family = paletteSeeds('solid').find(family => family.prefix === '--brand-1');
  const overrides = colorRampOverrides(family, '#345678');
  assert.equal(overrides[family.anchor.name], '#345678');
  assert.equal(foundationValues('solid', overrides)[family.anchor.name], '#345678');
  assert.ok(Object.keys(overrides).every(name=>name.startsWith(family.prefix+'-')));
  assert.deepEqual(colorRampOverrides(family, 'url(bad)'), {});
});

test('Solid color controls accept HEX, RGB and HSL without altering an unchanged source ramp', () => {
  assert.equal(normalizeSeed('#369'),'#336699');
  assert.equal(normalizeSeed('rgb(51, 102, 153)'),'#336699');
  assert.equal(normalizeSeed('hsl(210, 50%, 40%)'),'#336699');
  assert.equal(normalizeSeed('url(bad)'),null);
  assert.deepEqual(storyConfiguration('solid',{palette_brand_1:'rgb(59, 130, 246)'}).overrides,{});
});

test('component variants expose only the controls they do not already demonstrate', () => {
  const states=storyControlNames('solid',{section:'Components',component:'Button',variant:'states'});
  assert.ok(!states.includes('state'));assert.ok(states.includes('label'));
  assert.ok(!storyControlNames('solid',{section:'Components',component:'Button',variant:'sizes'}).includes('size'));
  const direction=storyControlNames('solid',{section:'Components',component:'Input',variant:'direction'});
  assert.ok(direction.includes('size'));
  assert.ok(!storyControlNames('solid',{section:'Components',component:'Input'}).includes('appearance'));
  assert.ok(!storyControlNames('solid',{section:'Foundations',category:'Typography'}).some(key=>['label','appearance','size'].includes(key)));
});

test('brand fonts are the visible defaults and only an edited font overrides the toolbar preset', () => {
  const brand=brandFonts('solid');
  assert.match(brand.fontExpressive,/Playfair Display/);assert.match(brand.fontArabicExpressive,/Amiri/);
  assert.equal(storyConfiguration('solid',{...brand},{fontFamily:'serif'}).settings.fontExpressive,'');
  assert.equal(storyConfiguration('solid',{...brand,fontExpressive:'Georgia, serif'},{fontFamily:'serif'}).settings.fontExpressive,'Georgia, serif');
});

test('unsupported contexts fall back to brand and globals own canvas and radius', () => {
  const config=storyConfiguration('solid',{context:'unknown'},{canvas:'ink',radius:'pill'},{section:'Components',component:'Button'});
  assert.equal(config.settings.context,'brand');assert.equal(config.settings.canvas,'ink');assert.equal(config.settings.radius,'pill');
  assert.equal(storyConfiguration('solid',{context:'danger'}).settings.context,'danger');
});

test('docs source shows native markup for the selected system', () => {
  const settings=storyConfiguration('solid',{label:'Save <draft>',leading:true,leadingIcon:'plus'},{},{section:'Components',component:'Button'}).settings;
  const button=nativeSnippet('solid',settings,{section:'Components',component:'Button'});
  assert.match(button,/^<solid-button/);assert.match(button,/leading-icon="plus"/);assert.match(button,/Save &lt;draft>/);
  const input=nativeSnippet('solid',{...settings,fieldState:'error'},{section:'Components',component:'Input'});
  assert.match(input,/^<solid-input/);assert.match(input,/state="error"/);
  assert.match(nativeSnippet('solid',settings,{section:'Foundations',category:'Colors'}),/preview-only/);
});
