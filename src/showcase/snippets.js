import { getSystem } from './systems.js';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const attrs = list => list.filter(Boolean).map(item => `\n  ${item}`).join('');

/** Native markup for the docs "Show code" panel; mirrors what the isolated preview renders. */
export function nativeSnippet(id, settings, view = {}) {
  const system = getSystem(id);
  if (view.section === 'Foundations') return `/* ${system.title} / ${view.category}\n   Specimens read tokens from ${system.source}/tokens. Control edits are preview-only. */`;
  if (view.section !== 'Components') return `<!-- ${system.title} ${view.section || 'Overview'}: composed from ${system.nativeComponents.join(', ')}. -->`;
  const s = settings;
  if (view.component === 'Input') {
    const helper = { error: 'Enter a valid email address.', warning: 'Check this address before continuing.', success: 'Email address verified.' }[s.fieldState] || s.helperText;
    const helpAttr = `helperText="${escape(helper)}"`;
    return `<${system.inputTag}${attrs([`label="${escape(s.fieldLabel)}"`, 'type="email"', 'placeholder="name@example.com"', `size="${s.size}"`, `padding="${s.padding}"`,
      s.fieldState !== 'default' && !['disabled', 'readonly'].includes(s.fieldState) && `state="${s.fieldState}"`, helpAttr,
      s.leading && 'leadingIcon="envelope"', s.fieldState === 'disabled' && 'disabled', s.fieldState === 'readonly' && 'readonly'])}\n></${system.inputTag}>`;
  }
  if (view.component === 'Icon') return `<${system.iconTag} name="${escape(s.leadingIcon)}" size="lg" weight="${s.iconWeight}" aria-hidden="true"></${system.iconTag}>`;
  if (view.component !== 'Button') return `<!-- ${system.title} native ${view.component} example -->`;
  return `<${system.buttonTag}${attrs([`variant="${system.appearances[s.appearance]}"`, `size="${s.size}"`, `padding="${s.padding}"`,
    s.leading && `leading-icon="${escape(s.leadingIcon)}"`, s.trailing && `trailing-icon="${escape(s.trailingIcon)}"`, `icon-weight="${s.iconWeight}"`,
    s.state !== 'default' && s.state])}\n>${escape(s.label)}</${system.buttonTag}>`;
}
