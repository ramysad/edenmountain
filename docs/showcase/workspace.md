# Storybook specimens

Storybook owns navigation, toolbar globals, viewport selection, story arguments and Controls. The Studio
addon owns configuration editing, revisions and export. The canvas renders only the selected specimen;
configuration controls stay in the Storybook manager.

## Browse

Under **Design Systems**, Solid provides its native Overview, Patterns, Review, Foundations and Components
stories. The Eden Mountain pages are grouped under **Studio → 7 Pages → Eden Mountain** and compose
shared React reference components with the Eden Mountain theme. Missing logos, photos and licensed fonts
remain placeholders until approved assets are supplied.

## Controls

The toolbar controls theme, mode, density, direction/language and motion. The Studio panel controls
approved token slots, global and component properties, recipes, responsive overrides, compositions,
revisions and exports. The Controls panel edits one story's instance arguments and uses Storybook's
native Reset behavior.

Solid-native preview stories render in an isolated document so their custom elements and CSS do not
collide with the Storybook manager. Changes affect the preview only; they do not modify source token files.

## Source boundaries

- `packages/design-system-profiles` declares Solid's native capabilities, token bridge and property mappings.
- `apps/storybook-studio/stories/native-showcase.tsx` maps toolbar globals, Studio configuration and native Controls.
- `src/components/system-showcase/system-showcase.js` transports preview state without navigation or editing UI.
- `apps/storybook-studio/native-preview.html` and `src/showcase/preview.js` render Solid source specimens in isolation.
- `src/showcase/specimens.js` renders foundation specimens; `src/showcase/snippets.js` renders native example markup.
- `src/showcase/foundations.js` reads source tokens, validates edits and resolves aliases.
- Eden Mountain page compositions are owned by `apps/storybook-studio/stories/7-pages/EdenMountain.stories.tsx`.

Preview messages validate origin and sending window. Sequence numbers prevent stale acknowledgements
from replacing newer state.

## Verification

```sh
npm run studio:typecheck
npm run studio:test
npm run studio:build
npm run studio:e2e
npm run studio:catalog
```

The e2e suite checks the manager, toolbar, Controls, Studio addon, native previews, responsive rules,
reset behavior and accessibility. `studio:catalog` renders each built Solid native story. Chromium is
the automated browser; screen-reader and cross-browser review remain separate checks.
