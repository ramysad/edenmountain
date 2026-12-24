// The Storybook keeps source-owned Solid stories and Eden Mountain page prototypes in the same Studio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STORY_ROOT = 'apps/storybook-studio/stories';

function storyFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return storyFiles(path);
    return /\.stories\.tsx?$/.test(name) ? [path] : [];
  });
}

const files = storyFiles(STORY_ROOT).map((path) => {
  const source = readFileSync(path, 'utf8');
  return { path, source, title: source.match(/\btitle:\s*"([^"]+)"/)?.[1] };
});

test('only Solid is registered as a source design system', () => {
  const designSystems = files.filter(({ title }) => title?.startsWith('Design Systems/'));
  const systems = [...new Set(designSystems.map(({ title }) => title.split('/')[1]))];
  assert.deepEqual(systems, ['Solid']);
  const root = designSystems.find(({ title }) => title === 'Design Systems/Solid');
  assert.ok(root, 'Solid needs a root Overview story');
  assert.match(root.source, /export const Overview\b/);
});

test('Eden Mountain prototypes are grouped under the Studio Pages level', () => {
  const pages = files.filter(({ title }) => title?.startsWith('Studio/7 Pages/Eden Mountain'));
  assert.ok(pages.length > 0, 'Eden Mountain page stories should exist under Studio/7 Pages');
  assert.ok(pages.every(({ path }) => path.startsWith(`${STORY_ROOT}/7-pages/`)));
});

test('the Storybook comparator retains the canonical Studio levels', () => {
  const main = readFileSync('apps/storybook-studio/.storybook/main.ts', 'utf8');
  const levels = JSON.parse(`[${main.match(/const studioLevels = \[([^\]]*)\]/)[1]}]`);
  assert.deepEqual(levels.slice(0, 8), [
    'Overview', '1 Foundations', '2 Primitives', '3 Composites',
    '4 Complex components', '5 Patterns', '6 Templates', '7 Pages',
  ]);
});
