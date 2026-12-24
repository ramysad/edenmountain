# Repository structure

This repository is an independent Solid Studio copy with Eden Mountain page prototypes.
The canonical interface is the Storybook app under `apps/storybook-studio/`.

## Entry points

| Command | Port | Purpose | Configuration |
| --- | ---: | --- | --- |
| `npm run dev` | 6006 | Canonical Studio Storybook | `apps/storybook-studio/.storybook/` |
| `npm run builder` | 6030 | Standalone page composition Builder | `apps/builder/vite.config.ts` |

Use the Storybook on port 6006 for Studio Controls, Solid components and Eden Mountain pages.
Do not edit generated Storybook output.

## Source ownership

| Path | Owns |
| --- | --- |
| `apps/storybook-studio/` | Storybook configuration, Studio stories, isolated native preview and browser tests |
| `apps/storybook-studio/stories/7-pages/` | Eden Mountain page prototypes composed from Studio components |
| `apps/builder/` | Builder UI and app-specific models/tests |
| `packages/` | Shared TypeScript engines, token registries, React reference components and addon |
| `solid-design-system/` | Solid foundation tokens, styles, native components and source stories |
| `src/showcase/` | Solid foundation specimens and the isolated-preview renderer used by Studio |
| `src/components/` | Root public Solid/Lit components and the Storybook hub |
| `tokens/` | Root foundation token sources |
| `test/` and `packages/*/test/` | Root, engine and component test suites |

## Generated and local-only outputs

- Package `dist/` folders and `storybook-static/` are generated outputs; update their source and rebuild.
- Token CSS and JSON under `build/` are generated from source token files.
- `custom-elements.json` is a generated component manifest.
- `.artifacts/` contains local QA reports and screenshots.
- `node_modules/` contains dependencies.

## Change-management rules

1. Change the source-owning package; do not copy it into Storybook for a one-off version.
2. Keep page compositions in the Storybook app and reusable components in their source packages.
3. Keep generated output paired with its source changes; never hand-edit generated files.
4. Before moving a file, check its importers, Storybook globs, exports, build scripts and documentation links.
5. Preserve accessibility, responsive layouts, RTL, keyboard interaction, and Studio save/reset behavior.
