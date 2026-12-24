# ADR 0006: System font stacks and self-hosted webfonts

Status: accepted (amended: self-hosted OFL webfonts)

The typography registry ships platform font stacks (Latin sans/serif/rounded/mono, Arabic sans/naskh) and four self-hosted OFL-1.1 webfonts: Inter and Manrope (Latin, variable), Cairo (Arabic + Latin, variable) and Tajawal (Arabic + Latin, static 400/500/700/800). `npm run fonts:generate` copies only the Latin and Arabic `woff2` subsets and their licences from the installed `@fontsource` packages into `packages/typography-engine/fonts/`.

`fontFaceCss()` emits `@font-face` rules with `unicode-range` and `font-display: swap`, so a page downloads only the scripts it renders. `StudioProvider` injects the rules for the active theme, and `exportCss()` includes them for exported themes. Files are referenced as `./fonts/*` relative to the page; applications copy the `fonts` directory or pass `fontBaseUrl`. Corporate uses Inter + Cairo and Playful uses Manrope + Tajawal; Luxury keeps system serif and naskh stacks. Rendering of system stacks still differs by operating system.

## Amendment: role styles, scale and fluid type

Configurations may set, per role, an approved letter spacing (tight, normal, wide, wider), line height (tight, snug, normal, relaxed) and text transform, an approved base size (14–18px) and ratio (1.125–1.5), and fluid sizes. Fluid sizes use the `fluidDimension` studio extension type (min, max and a 360–1280px viewport range) rendered as `clamp()`; only steps from `lg` upward are fluid, shrinking to 80% on small screens. `text-transform` uses the `textTransform` extension type. Components read these through `semantic.font.role.<role>.*` tokens.
