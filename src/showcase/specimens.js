import { html } from 'lit';
import { html as staticHtml, unsafeStatic } from 'lit/static-html.js';
import { foundationPalette, foundationTokens, foundationValues, solidColors } from './foundations.js';
import './color-palette.js';
import { applyPaletteControls } from './palette-controls.js';
import { scaleRatioLabel } from './typography-scale.js';
import './typography-specimen.css';
import './typography-token.js';

export const foundationPages = ['Colors', 'Typography', 'Spacing', 'Radius', 'Borders', 'Shadows', 'Overlays', 'Source tokens'];
const titleCase = value => value.replace(/^--/, '').replaceAll('-', ' ').replace(/\b\w/g, c => c.toUpperCase());
const descriptions = {
  Colors: 'A complete palette, from the lightest tint to the deepest shade. Every role belongs to the same visual language.',
  Typography: 'Expressive and informative voices. A measured hierarchy, across English and Arabic.',
  Spacing: 'A shared rhythm for the spaces between things. Small details and generous layouts use the same scale.',
  Radius: 'A study in shape. Corners bring a consistent character to surfaces and controls.',
  Borders: 'Quiet structure, clear boundaries. A considered set of strokes and styles.',
  Shadows: 'Depth with restraint. Elevation distinguishes a surface without competing with its content.',
  Overlays: 'Layers of color and light. Surfaces, scrims and gradients share the system’s palette.',
  'Source tokens': 'The complete source inventory, grouped by its native token category. Counts and values come directly from the checked-in system files.',
};
const heading = (category, description) => html`<header class="specimen-heading"><span class="eyebrow">Foundations / ${category}</span><h1>${category}<span class="editorial-dot">.</span></h1><p>${description || descriptions[category]}</p></header>`;
const label = token => html`<div class="specimen-caption"><strong><typography-token token=${token.name}>${titleCase(token.category === 'Shadows' ? token.path.slice(-2).join('-') : token.path.at(-1))}</typography-token></strong><span>${token.value}</span></div>`;

function solidSemanticRoles(theme, resolved = {}) {
  const groups = Object.entries(solidColors.semantic?.[theme] || {}).map(([context, categories]) => [context, Object.entries(categories).flatMap(([category, roles]) =>
    typeof roles === 'object' ? Object.keys(roles).map(role => `--${context}-${category}-${role}`) : [`--${context}-${category}`])]);
  return html`<section class="palette-family"><div class="section-heading"><h2>Semantic roles</h2><span class="specimen-number">${theme} theme / ${groups.reduce((sum, [, names]) => sum + names.length, 0)} roles</span></div>
    <div class="semantic-book">${groups.map(([context, names]) => html`<div class="semantic-row"><h3>${titleCase(context)}</h3><div class="semantic-roles">${names.map(name => html`<article><div class="role-paint checker"><span style=${`background:${resolved[name]}`}></span></div><typography-token token=${name}>${titleCase(name.replace(`--${context}-`, ''))}</typography-token><span>${resolved[name] || ''}</span></article>`)}</div></div>`)}</div></section>`;
}

export function foundationSpecimen(system, current) {
  const category = foundationPages.includes(current.category) ? current.category : 'Colors';
  const all = foundationTokens(system.id);
  const values = foundationValues(system.id, current.overrides);
  const tokens = all.filter(token => token.category === category).map(token => ({...token, value:values[token.name]}));
  if (category === 'Source tokens') {
    const grouped = new Map();
    for (const token of all.map(token => ({...token, value:values[token.name]}))) {
      if (!grouped.has(token.category)) grouped.set(token.category, []);
      grouped.get(token.category).push(token);
    }
    const groups = [...grouped];
    return html`${heading(category)}<div class="source-token-book">${groups.map(([name, entries], index) => html`
      <section class="source-token-group">
        <div class="section-heading"><h2>${name}</h2><span class="specimen-number">${String(index + 1).padStart(2, '0')} / ${entries.length} tokens</span></div>
        <div class="source-token-scroll" role="region" aria-label=${`${name} source tokens`} tabindex="0"><table class="source-token-table"><thead><tr><th scope="col">Token</th><th scope="col">Value</th><th scope="col">Type</th></tr></thead><tbody>${entries.map(token => html`<tr><th scope="row"><code>${token.name}</code></th><td><span class=${token.kind === 'color' ? 'source-token-value source-token-value--color' : 'source-token-value'} style=${token.kind === 'color' ? `--token-paint:${token.value}` : ''}>${token.value}</span></td><td>${token.kind}</td></tr>`)}</tbody></table></div>
      </section>`)}<p class="source-token-total">${all.length} source tokens shown.</p></div>`;
  }
  if (category === 'Colors') {
    const roles = tokens.filter(token => !/^\d+$/.test(token.path.at(-1)));
    return html`${heading(category)}<div class="palette-book">
      <foundation-color-palette .colors=${applyPaletteControls(foundationPalette(system.id, values), current.paletteArgs || {})}></foundation-color-palette>
      <details><summary>Source color bindings</summary>
        ${roles.length ? html`<section class="palette-family"><div class="section-heading"><h2>Alpha bases</h2><span class="specimen-number">${roles.length} colors</span></div><div class="role-grid">${roles.map(token=>html`<article><div class="role-paint checker"><span style=${`background:var(${token.name},${token.value})`}></span></div>${label(token)}</article>`)}</div></section>` : ''}
        ${solidSemanticRoles(current.settings.theme, current.semantic)}
      </details>
    </div>`;
  }
  if (category === 'Typography') {
    const root = getComputedStyle(document.documentElement);
    const family = name => root.getPropertyValue(name).trim() || values[name];
    const informative = family('--specimen-informative-en') || 'system-ui, sans-serif';
    const expressive = family('--specimen-expressive-en') || informative;
    const arInfo = family('--specimen-informative-ar') || family('--font-family-arabic') || informative;
    const arExpressive = family('--specimen-expressive-ar') || arInfo;
    const declared = name => all.some(token => token.name === name);
    const override = key => Boolean(current.settings[key]) || current.settings.font !== 'brand';
    const source = (token, fallback, key) => override(key) ? 'Preview override' : declared(token) ? token : `Inherits ${fallback}`;
    const voices = [
      ['Expressive',expressive,'Aa',false,source('--font-family-expressive','--font-family-informative','fontExpressive')],
      ['Informative',informative,'Aa',false,source('--font-family-informative','system-ui','fontInformative')],
      ['Expressive',arExpressive,'أب',true,source('--font-family-ar-expressive',declared('--font-family-ar-informative')?'--font-family-ar-informative':'--font-family-arabic','fontArabicExpressive')],
      ['Informative',arInfo,'أب',true,source(declared('--font-family-ar-informative')?'--font-family-ar-informative':'--font-family-arabic','--font-family-informative','fontArabicInformative')],
    ];
    const variants = system.id === 'solid'
      ? ['display-2xl', 'display-xl', 'display-lg', 'display-md', 'display-sm', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'body', 'small', 'tiny', 'caption', 'label', 'code']
      : ['display', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'body', 'small', 'eyebrow'];
    const tagName = `${system.id}-typography`;
    const tag = unsafeStatic(tagName);
    const lang = current.settings.locale === 'ar' ? 'ar' : 'en';
    const sample = lang === 'ar' ? 'نص حكيم له سر قاطع وذو شأن عظيم' : 'The quick brown fox jumps over the lazy dog';
    const paragraph = lang === 'ar' ? 'تساعد الطباعة الواضحة على قراءة المحتوى وفهمه. يجمع نظام التصميم بين التسلسل البصري والإيقاع المتوازن لتقديم تجربة قراءة مريحة.' : 'Clear typography brings structure and rhythm to every page. A considered hierarchy helps readers find what matters, understand the content and move confidently through the experience.';
    // Measure the real custom element so metadata stays aligned with its source-owned styles.
    const styles = variants.map(variant => {
      const probe = document.createElement(tagName);
      probe.setAttribute('variant', variant);
      probe.lang = lang;
      probe.style.cssText = 'position:absolute;visibility:hidden';
      document.body.append(probe);
      const computed = getComputedStyle(probe);
      probe.style.fontSize = `${Math.round(parseFloat(computed.fontSize))}px`;
      const sizeToken = system.id === 'solid'
        ? `--font-size-${({ body: 'p', caption: 'small', label: 'small', code: 'small' })[variant] || variant}`
        : ({ display: '--font-size-step-6', h1: '--font-size-step-5', h2: '--font-size-step-4', h3: '--font-size-step-3', h4: '--font-size-step-2', h5: '--font-size-step-1' })[variant];
      const selectedWeight = current.settings.fontWeights?.[variant] ?? (variant === 'display' ? current.settings.fontWeights?.['display-2xl'] : undefined);
      const weight = Number.isInteger(selectedWeight) && selectedWeight >= 100 && selectedWeight <= 1000 ? String(selectedWeight) : computed.fontWeight;
      const result = { variant, token: sizeToken || `${tagName}[variant="${variant}"]`, size: computed.fontSize, weight, leading: computed.lineHeight, family: computed.fontFamily };
      probe.remove();
      return result;
    });
    const base = styles.find(style => style.variant === (system.id === 'solid' ? 'p' : 'body'));
    const ratio = current.settings.ratio === 'brand' ? (system.id === 'solid' ? family('--font-ratio-active') : 'Source-defined steps') : current.settings.ratio;
    return html`<article class="typography-specimen" aria-label="Typography">
      ${heading(category)}
      <h2 class="type-section-title">Typefaces</h2>
      <div class="typeface-cards">${voices.filter(([, , ,arabic]) => arabic === (lang === 'ar')).map(([name,font,letters,ar,origin]) => html`<figure class="typeface-card">
        <div class="typeface-card__face"><span class="typeface-card__letters" lang=${ar?'ar':'en'} dir=${ar?'rtl':'ltr'} style=${`font-family:${font}`}>${letters}</span><span class="typeface-card__name">${font.split(',')[0].replaceAll('"','').replaceAll("'",'')}</span></div>
        <figcaption><typography-token token=${origin}>${name}</typography-token></figcaption>
      </figure>`)}</div>
      <h2 class="type-section-title">Typescale</h2>
      <dl class="type-scale-facts"><div><dt>Base size</dt><dd>${base.size}</dd></div><div><dt>Scale ratio</dt><dd>${scaleRatioLabel(ratio)}</dd></div><div><dt>Body line height</dt><dd>${base.leading}</dd></div></dl>
      ${styles.map(style => html`<section class="type-style-row" aria-label=${titleCase(style.variant)}>
        <div class="type-style-meta"><h3><typography-token token=${style.token}>${titleCase(style.variant === 'p' ? 'paragraph' : style.variant)}</typography-token></h3><span>${style.family.split(',')[0].replaceAll('"','').replaceAll("'",'')}</span><span>${style.size}</span><span>Weight ${style.weight}</span><span>Line height ${style.leading}</span></div>
        <div class="type-style-sample">${staticHtml`<${tag} variant=${style.variant} style=${`font-size:${style.size};font-weight:${style.weight}`} lang=${lang} dir=${lang === 'ar' ? 'rtl' : 'ltr'}>${style.variant === 'code' ? 'const scale = baseline * ratio;' : ['p','body'].includes(style.variant) ? paragraph : sample}</${tag}>`}</div>
      </section>`)}
    </article>`;
  }
  if (category === 'Spacing') {
    const numeric = tokens.filter(token => /^\d+$/.test(token.path.at(-1)) || token.path.at(-1) === 'unit');
    const aliases = tokens.filter(token => !numeric.includes(token));
    const rows = list => list.map(token=>html`<article class="spacing-row"><typography-token token=${token.name}>${titleCase(token.path.at(-1))}</typography-token><div class="spacing-track"><div style=${`width:var(${token.name},${token.value})`}></div></div><span>${token.value}</span></article>`);
    return html`${heading(category)}<section class="spacing-book"><div class="section-heading"><h2>Scale</h2><span class="specimen-number">${numeric.length} steps</span></div>${rows(numeric)}</section>
      ${aliases.length ? html`<section class="spacing-book"><div class="section-heading"><h2>Multiples</h2><span class="specimen-number">${aliases.length} aliases</span></div>${rows(aliases)}</section>` : ''}`;
  }
  return html`${heading(category)}<div class="object-grid">${tokens.map(token=>html`<article class="object-card">
    <div class="object-stage ${category==='Overlays'?'overlay-stage':''}">
      ${category==='Radius' ? html`<div class="shape-sample" style=${`border-radius:var(${token.name},${token.value})`}></div>`
      : category==='Borders' ? html`<div class="stroke-sample" style=${token.path.includes('width')?`border-width:var(${token.name},${token.value})`:`border-style:var(${token.name},${token.value})`}></div>`
      : category==='Shadows' && token.path.includes('blur') ? html`<div class="blur-art"><span></span><span></span></div><div class="blur-sample" style=${`backdrop-filter:blur(var(${token.name},${token.value}));-webkit-backdrop-filter:blur(var(${token.name},${token.value}))`}>Blur</div>`
      : category==='Shadows' ? html`<div class="shadow-sample" style=${`box-shadow:var(${token.name},${token.value})`}></div>`
      : html`<div class="overlay-art"><span></span><span></span></div><div class="overlay-paint" style=${`background:var(${token.name},${token.value})`}></div>`}
    </div>${label(token)}</article>`)}</div>`;
}

export const specimenStyles = `
  .specimen-heading{padding:1rem 0 2.6rem;display:grid;gap:1rem;border-bottom:1px solid var(--preview-line);margin-bottom:2.5rem}
  .specimen-heading h1{font:var(--specimen-heading-weight,400) clamp(2.8rem,7vw,4.5rem)/1.08 var(--specimen-expressive-en,Georgia,serif);letter-spacing:var(--specimen-heading-tracking,-.04em)}:lang(ar) .specimen-heading h1,.specimen-heading h1:lang(ar){font-family:var(--specimen-expressive-ar)}
  .specimen-heading p{font-size:.9rem;color:var(--preview-muted);max-width:48ch;line-height:1.75}.editorial-dot{color:var(--color-context-text)}
  .section-heading{display:flex;justify-content:space-between;gap:1rem;align-items:baseline;margin-bottom:1.25rem}.section-heading h2{font-size:.95rem;font-weight:600}.specimen-number{font:.62rem/1.5 ui-monospace,monospace;color:var(--preview-muted)}
  .palette-book{display:grid;gap:2.75rem}.palette-family{min-width:0}.ramp-scroll{overflow-x:auto;padding-bottom:.75rem;max-width:100%}.ramp{display:grid;grid-template-columns:repeat(var(--steps),minmax(50px,1fr));gap:3px}.color-step{display:grid;gap:.45rem;min-width:0}.color-paint{height:100px;position:relative}.color-paint span,.role-paint span{position:absolute;inset:0;box-shadow:inset 0 0 0 1px rgb(15 23 42/.1)}.color-step strong{font-size:.66rem;font-weight:600}.color-step code{font: .54rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}.checker{background-color:#fff;background-image:conic-gradient(#e5e7eb 25%,transparent 0 50%,#e5e7eb 0 75%,transparent 0);background-size:12px 12px}.role-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:1.5rem}.role-paint{position:relative;height:90px;margin-bottom:.85rem}
  .font-voices{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--preview-line)}.font-voice{min-width:0;padding:1rem;border-inline-end:1px solid var(--preview-line);display:flex;flex-direction:column;gap:1rem;background:var(--preview-surface)}.font-voice:last-child{border:0}.font-voice .eyebrow{font-size:.51rem;letter-spacing:.08em}.font-voice p{font-size:clamp(3rem,7vw,5.5rem);font-weight:400;line-height:1.4;margin:.75rem 0}.font-name{font-size:.72rem;font-weight:600;overflow-wrap:anywhere;margin-top:auto}.font-source{font:.58rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}.semantic-book{display:grid;gap:1.5rem}.semantic-row{display:grid;grid-template-columns:110px minmax(0,1fr);gap:1.5rem;border-top:1px solid var(--preview-line);padding-top:1.25rem}.semantic-row h3{font-size:.72rem;font-weight:600}.semantic-roles{display:grid;grid-template-columns:repeat(auto-fill,minmax(7.5rem,1fr));gap:1rem}.semantic-roles .role-paint{height:48px;margin-bottom:.5rem}.semantic-roles code,.semantic-roles span{display:block;font:.56rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}.semantic-roles code{color:var(--preview-text)}.scale-heading{margin-top:3rem}.type-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:1.5rem;padding:1.75rem 0;border-top:1px solid var(--preview-line);align-items:start}.type-meta{display:grid;gap:.4rem}.type-meta strong{font-size:.7rem;font-weight:500}.type-meta code{font:.58rem/1.5 ui-monospace,monospace;overflow-wrap:anywhere;color:var(--preview-muted)}.type-sample{line-height:1.25;overflow-wrap:anywhere}.type-sample p+p{margin-top:.4em}
  .spacing-book{max-width:52rem}.spacing-book+.spacing-book{margin-top:2.5rem}.spacing-row{display:grid;grid-template-columns:minmax(95px,130px) minmax(0,1fr) 64px;gap:1rem;align-items:center;border-top:1px solid var(--preview-line);padding:1rem 0}.spacing-row code,.spacing-row>span{font:.63rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}.spacing-row>span{text-align:end}.spacing-track{height:24px;border-inline-start:1px solid var(--preview-line);background:repeating-linear-gradient(90deg,transparent 0 15px,var(--preview-line) 15px 16px)}.spacing-track>div{height:24px;background:var(--color-context-base);max-width:100%;min-width:0}
  .object-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:1.75rem}.object-card{min-width:0}.object-stage{height:160px;display:grid;place-items:center;position:relative;background:var(--preview-surface);border:1px solid var(--preview-line);margin-bottom:1rem;overflow:hidden}.shape-sample{width:100px;height:70px;background:var(--preview-canvas);border:1px solid var(--color-context-text)}.stroke-sample{width:110px;height:70px;border:2px solid var(--color-context-text)}.shadow-sample{width:100px;height:70px;background:var(--preview-surface);border-radius:8px}.specimen-caption{display:grid;gap:.3rem;position:relative;z-index:1;background:var(--preview-canvas)}.specimen-caption strong{font-size:.72rem;font-weight:500}.specimen-caption code,.specimen-caption>span{font:.59rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}.overlay-stage{background:var(--preview-canvas)}.overlay-art{position:absolute;inset:0;overflow:hidden;contain:paint;clip-path:inset(0)}.overlay-art span:first-child{position:absolute;inset:25% 15% -20% -10%;background:var(--color-context-base);border-radius:50%;transform:rotate(-20deg)}.overlay-art span+span{position:absolute;width:60%;height:110%;top:-20%;right:-10%;border:1px solid var(--color-context-text);border-radius:50%}.overlay-paint{position:absolute;inset:0}.blur-art{position:absolute;inset:0;background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--color-context-base) 45%,transparent) 0 2px,transparent 2px 14px)}.blur-art span{position:absolute;width:70px;height:70px;border-radius:50%;background:var(--color-context-text);top:20%;left:18%}.blur-art span+span{left:auto;right:16%;top:45%;background:var(--preview-canvas);border:1px solid var(--color-context-text)}.blur-sample{position:relative;width:62%;height:62%;display:grid;place-items:center;font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:var(--preview-text);background:color-mix(in srgb,var(--preview-surface) 35%,transparent);border:1px solid var(--preview-line)}
  .source-token-book{display:grid;grid-template-columns:minmax(0,1fr);gap:3rem}.source-token-scroll{max-width:100%;overflow-x:auto}.source-token-table{width:100%;min-width:38rem;border-collapse:collapse;font-size:.72rem}.source-token-table th,.source-token-table td{padding:.75rem;border-top:1px solid var(--preview-line);text-align:start;vertical-align:top}.source-token-table thead th{border-top:0;color:var(--preview-muted);font-size:.58rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase}.source-token-table tbody th{width:45%;font-weight:400}.source-token-table code{font:.62rem/1.5 ui-monospace,monospace;overflow-wrap:anywhere}.source-token-table td{color:var(--preview-muted);overflow-wrap:anywhere}.source-token-value--color::before{content:"";display:inline-block;inline-size:1rem;block-size:1rem;margin-inline-end:.5rem;vertical-align:-.2rem;background:var(--token-paint);border:1px solid var(--preview-line)}.source-token-total{padding-top:1rem;border-top:1px solid var(--preview-line);color:var(--preview-muted);font:.65rem/1.5 ui-monospace,monospace}
  @media(max-width:650px){.font-voices{grid-template-columns:repeat(2,minmax(0,1fr))}.font-voice:nth-child(2){border-inline-end:0}.font-voice:nth-child(-n+2){border-bottom:1px solid var(--preview-line)}.type-row{grid-template-columns:1fr;gap:1rem}.color-paint{height:80px}.spacing-row{grid-template-columns:90px minmax(0,1fr) 45px;gap:.5rem}.specimen-heading{padding-bottom:2rem;margin-bottom:2rem}.specimen-heading h1{font-size:2.8rem}.semantic-row{grid-template-columns:1fr;gap:.75rem}}
`;
