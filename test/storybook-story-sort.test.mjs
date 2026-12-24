import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync('apps/storybook-studio/.storybook/main.ts', 'utf8');
const comparator = source.match(/storySorts: \[\n\s*(?:\/\/[^\n]*\n\s*)?(\(a = [\s\S]*?\n {4}\}),\n {2}\],/)?.[1];
assert.ok(comparator, 'Storybook has a self-contained storySort function');
const sort = runInNewContext(`(${comparator})`);

test('stories within a folder use alphabetical names, not export order', () => {
  const stories = ['Typography', 'Color', 'Borders and opacity', 'Icons'].map(name => ({ title: 'Studio/1 Foundations', name }));
  assert.deepEqual(stories.sort(sort).map(story => story.name), ['Borders and opacity', 'Color', 'Icons', 'Typography']);
});

test('Button documentation precedes Playground and priority stories', () => {
  const stories = ['Tertiary', 'Primary', 'Secondary', 'Playground', 'Docs']
    .map(name => ({ title: 'Studio/2 Primitives/Button', name }));
  assert.deepEqual(stories.sort(sort).map(story => story.name), ['Docs', 'Playground', 'Primary', 'Secondary', 'Tertiary']);
});

test('every component lists Playground before its named variants', () => {
  const stories = ['Subtle', 'Outline', 'Playground', 'Solid'].map(name => ({ title: 'Studio/2 Primitives/Badge', name }));
  assert.deepEqual(stories.sort(sort).map(story => story.name), ['Playground', 'Outline', 'Solid', 'Subtle']);
});

test('nested destinations and variants sort alphabetically', () => {
  const stories = ['Zebra', 'Accordion', 'Button'].map(name => ({ title: `Studio/2 Primitives/${name}`, name: 'Playground' }));
  assert.deepEqual(stories.sort(sort).map(story => story.title.split('/').at(-1)), ['Accordion', 'Button', 'Zebra']);
  const variants = ['Mobile', 'Desktop', 'Arabic desktop'].map(name => ({ title: 'Studio/7 Pages/Eden Mountain', name }));
  assert.deepEqual(variants.sort(sort).map(story => story.name), ['Arabic desktop', 'Desktop', 'Mobile']);
});

test('main sections and Studio levels retain their curated order', () => {
  assert.ok(sort({ title: 'Studio/1 Foundations', name: 'Typography' }, { title: 'Studio/2 Primitives/Accordion', name: 'Playground' }) < 0);
  assert.ok(sort({ title: 'Design Systems/Solid/Foundations', name: 'Colors' }, { title: 'Design Systems/Solid/Components/Button', name: 'Playground' }) < 0);
});

test('primitive groups keep their curated order and Archive comes last', () => {
  const groups = ['Utility', 'Display', 'Actions', 'Form text', 'Form controls'].map(group => ({ title: `Studio/2 Primitives/${group}/X`, name: 'Playground' }));
  assert.deepEqual(groups.sort(sort).map(story => story.title.split('/')[2]), ['Actions', 'Form controls', 'Form text', 'Display', 'Utility']);
  const composites = ['Lists and navigation', 'Overlays and behaviour', 'Feedback', 'Display', 'Form controls', 'Actions']
    .map(group => ({ title: `Studio/3 Composites/${group}/X`, name: 'Playground' }));
  assert.deepEqual(composites.sort(sort).map(story => story.title.split('/')[2]),
    ['Actions', 'Form controls', 'Display', 'Feedback', 'Overlays and behaviour', 'Lists and navigation']);
  assert.ok(sort({ title: 'Studio/Quality', name: 'Coverage' }, { title: 'Studio/Archive/Layout/Stack', name: 'Playground' }) < 0);
  assert.ok(sort({ title: 'Studio/7 Pages/Home', name: 'Playground' }, { title: 'Studio/Archive/Layout/Stack', name: 'Playground' }) < 0);
});

test('complex groups keep their task order, with alphabetical components and Docs first', () => {
  const groups = ['Lists and navigation', 'Overlays and behaviour', 'Data and content', 'Date and time', 'Forms and workflows', 'Actions']
    .map(group => ({ title: `Studio/4 Complex components/${group}/X`, name: 'Playground' }));
  assert.deepEqual(groups.sort(sort).map(story => story.title.split('/')[2]),
    ['Actions', 'Forms and workflows', 'Date and time', 'Data and content', 'Overlays and behaviour', 'Lists and navigation']);
  const stories = [
    { title: 'Studio/4 Complex components/Actions/Toolbar', name: 'Playground' },
    { title: 'Studio/4 Complex components/Actions/Action panel', name: 'Playground' },
    { title: 'Studio/4 Complex components/Actions/Action panel', name: 'Docs' },
  ];
  assert.deepEqual(stories.sort(sort).map(story => [story.title.split('/').at(-1), story.name]),
    [['Action panel', 'Docs'], ['Action panel', 'Playground'], ['Toolbar', 'Playground']]);
});
