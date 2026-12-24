# ADR 0007: Luminance-normalized colour ramps

Status: accepted

Palette ramps (50–950) are normalized by relative luminance so that each step has comparable contrast across hues. Semantic roles can then swap palettes (for example accent blue → violet) without breaking contrast. A unit test compiles every theme × mode × accent palette × neutral palette combination (including the theme defaults) and checks the default foreground/background pairs against WCAG 2.2 AA ratios (4.5:1 text, 3:1 non-text). This is a computed check, not a substitute for visual review.
