# Token sources

The token registry and its source JSON files live in `packages/token-registry/src/tokens/`. Update those
source files and the registry together; do not hand-edit compiled package output or Storybook builds.

## Eden Mountain theme

`theme.eden-mountain.tokens.json` defines Eden Mountain's theme values. It is registered by the token
registry and selected by the Eden Mountain page stories. Use only approved values from supplied brand
guidelines and assets. Do not invent brand colors, fonts, logos or imagery when a source value or asset is
not available.

## Shared foundations

The registry defines shared primitives, semantic roles, component tokens, density and contrast sets.
Components should consume semantic tokens rather than hard-coded brand values. The Studio controls edit
only approved fields and preserve the existing configuration save/reset behavior.

## Validation

After changing token sources, rebuild packages and run the focused registry tests:

```sh
npm run build:packages
npm run studio:test:unit -- packages/token-registry/test
```

The Storybook Studio and token-registry tests provide the authoritative validation of theme registration,
token resolution and supported foundation controls.
