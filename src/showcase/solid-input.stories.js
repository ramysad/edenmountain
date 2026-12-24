import { showcaseMeta, specimenParameters } from './showcase-story.js';

const meta = showcaseMeta('solid', 'Design Systems/Solid/Components/Input');
const view = (variant) => ({ parameters: specimenParameters('solid', { section: 'Components', component: 'Input', ...(variant ? { variant } : {}) }) });
export default { ...meta, title: 'Design Systems/Solid/Components/Input', id: 'design-systems-solid-components-input', args: { ...meta.args, component: 'Input' }, parameters: { ...meta.parameters, ...specimenParameters('solid', { section: 'Components', component: 'Input' }) } };

export const Playground = {};
export const States = view('field-states');
export const SizesAndPadding = { name: 'Sizes & padding', ...view('field-sizes') };
export const Icons = view('field-icons');
export const Direction = { name: 'RTL direction', ...view('direction') };
export const Accessibility = { name: 'Label & message associations', ...view('accessibility') };
