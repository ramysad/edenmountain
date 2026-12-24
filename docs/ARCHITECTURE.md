# Architecture

This repository is an independent Solid design-system workspace with Eden Mountain page prototypes in
Storybook Studio. The design system's source components, foundations and token registry remain separate
from the page compositions; the pages consume shared React reference components and Studio controls.

## Applications

- `apps/storybook-studio` is the primary Storybook interface on port 6006. It includes Solid source
  specimens, React reference components, Studio controls and Eden Mountain page stories.
- `apps/react-demo` demonstrates the exported React component package independently of Storybook.
- `apps/builder` provides visual authoring for compositions using the shared component, token,
  composition and validation engines.

## Source ownership

- `solid-design-system/` owns Solid's native components, styles, assets and source tokens.
- `packages/token-registry` owns shared primitives, semantic and component tokens, built-in Studio
  themes, and Eden Mountain's theme token file.
- `packages/design-system-profiles` bridges Studio settings to the native Solid APIs.
- `packages/components-react` owns the React reference components used in Studio and Builder.
- `packages/storybook-addon-studio` owns Studio controls, theme/global controls, and configuration
  editing.
- `apps/storybook-studio/stories/7-pages/EdenMountain.stories.tsx` owns the Eden Mountain page
  compositions; generated Storybook output is not edited by hand.
- `packages/configuration-compiler`, `packages/token-resolver`, and the registry/engine packages
  compile, resolve and validate authored design-system configuration.

The dependency graph is workspace-local; the Eden Mountain page stories do not import from the original
Solid or Kolak projects.

## Verification

```sh
npm run studio:typecheck
npm run studio:test
npm run studio:build
```

For folder ownership and entry points, see [Repository structure](REPOSITORY-STRUCTURE.md).
