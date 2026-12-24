# ADR 0011 — Visual regression and cross-browser checks

## Status

Accepted.

## Context

Automated checks ran in Chromium only and nothing caught unintended visual changes, so a token or CSS regression could ship unnoticed and Firefox/WebKit behaviour was untested.

## Decision

- `scripts/visual-regression.mjs` (`npm run test:visual`) screenshots every Studio component, foundation, pattern and overview story in two scenarios (Corporate light, Luxury dark) at 1280 px with reduced motion, animations disabled, fonts loaded and the caret hidden, then compares each capture with `test/visual-baselines/<platform>-<browser>/<story>--<scenario>.png` using pixelmatch (colour threshold 0.1, up to 0.2% differing pixels). Changed captures and diff images go to `.artifacts/visual/`.
- Baselines are separate per platform and browser because font rasterisation differs. Missing baselines are written and reported as "new" (a failure only with `--strict`); `npm run test:visual:update` or the workflow's `update-baselines` input rewrites them.
- `scripts/verify-storybook.mjs` honours `UXMS_BROWSER=chromium|firefox|webkit`. CI runs the render, axe and overflow sweep and the visual comparison in Firefox and WebKit as well as Chromium.

## Consequences

Baselines must be generated in the environment that compares them (CI's Linux runners), downloaded from the workflow artifact and committed. Intentional visual changes require updating baselines in the same change.
