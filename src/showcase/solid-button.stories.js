import { showcaseMeta, specimenParameters } from './showcase-story.js';

const meta = showcaseMeta('solid', 'Design Systems/Solid/Components/Button');
const view = (variant) => ({ parameters: specimenParameters('solid', { section: 'Components', component: 'Button', ...(variant ? { variant } : {}) }) });
export default { ...meta, title: 'Design Systems/Solid/Components/Button', id: 'design-systems-solid-components-button', args: { ...meta.args, component: 'Button' }, parameters: { ...meta.parameters, ...specimenParameters('solid', { section: 'Components', component: 'Button' }) } };

export const Primary = { name: 'Filled', args: { appearance: 'filled', state: 'default' } };
export const Secondary = { name: 'Outlined', args: { appearance: 'outlined', state: 'default' } };
export const Ghost = { args: { appearance: 'ghost', state: 'default' } };
export const Appearances = view('appearances');
export const Sizes = view('sizes');
export const Padding = { name: 'Padding', ...view('padding') };
export const Contexts = view('contexts');
export const Icons = { ...view('icons'), args: { trailing: true } };
export const States = { name: 'Interaction states', ...view('states') };
export const Disabled = { args: { appearance: 'filled', state: 'disabled' } };
export const Loading = { args: { appearance: 'filled', state: 'loading' } };
export const Content = { name: 'Long label & RTL', ...view('content') };
