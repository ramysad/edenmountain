# Storybook Studio guide

This repository contains an independent Solid design-system workspace and Eden Mountain page prototypes.
Use Storybook Studio to inspect the shared components, foundations and page compositions.

## Install and start

Use Node.js 22.12 or newer:

```sh
npm ci
npm run dev
```

Studio opens at `http://127.0.0.1:6006`. Its source configuration is in
`apps/storybook-studio/.storybook/`; generated Storybook output is not edited by hand.

## Navigate and preview

- **Design Systems → Solid** contains native source specimens.
- **Studio** contains React reference components, foundations and authoring tools.
- **Studio → 7 Pages → Eden Mountain** contains page prototypes composed from the shared design system.
- Use the toolbar to change supported preview settings and the viewport selector to check responsive
  behavior.
- Use each story's Controls for its instance arguments. Use Storybook's Reset to restore story defaults.

Solid native specimens render in an isolated preview document. The Eden Mountain pages are regular Studio
stories and should be built from existing React reference components and semantic tokens.

## Save and reset

The Studio panel owns configuration editing, validation, save/revisions, import/export and its reset
actions. Story Controls own only the selected story's arguments. Keep these layers separate: do not copy
global foundation values into story args, and do not replace the existing save/reset controls with custom
page buttons.

## Build and verification

```sh
npm run studio:typecheck
npm run studio:test
npm run studio:build
npm run studio:e2e
```

Run focused tests for the changed area. Verify keyboard interaction, responsive layouts, RTL where
applicable and the actual rendered Storybook interface.

See [Controls standard](CONTROLS-STANDARD.md) for authoring requirements and
[Repository structure](../REPOSITORY-STRUCTURE.md) for source ownership.
