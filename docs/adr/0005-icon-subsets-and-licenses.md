# ADR 0005: Icon subsets and licences

Status: accepted (amended: six libraries and brand icons)

Lucide (ISC), Material Symbols (Apache-2.0), Phosphor (MIT), Heroicons (MIT), Tabler (MIT) and Carbon (Apache-2.0) are normalized behind 25 semantic aliases (for example `action.add`). `npm run icons:generate` writes only the SVG paths those aliases use into `packages/icon-engine/src/generated/icon-subset.ts`, so the runtime never imports a whole icon set. Outline libraries (Lucide, Heroicons, Tabler) emulate light/bold through stroke width; filled variants are used where the library ships one. Weights a library cannot provide fall back to its default and are labelled as fallbacks in stories.

Custom brand icons are registered by administrators with `registerBrandIcon()` as `brand.*` aliases. Bodies are inner SVG markup checked for scripts, styles, links, images and event handlers, and each brand icon records its own licence. A brand glyph renders identically whichever library is selected.
