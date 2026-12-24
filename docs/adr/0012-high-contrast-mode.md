# ADR 0012 — High-contrast mode

## Status

Accepted.

## Context

The brief lists accessibility modes among the contexts tokens must resolve for. Themes met WCAG AA minimums, but people who need stronger contrast had no way to get it short of forced-colors mode.

## Decision

- A contrast level (`standard` or `more`) joins theme, mode and density in the compile target. `more` adds a per-mode token set after the theme sets: secondary and muted text, borders, input boundaries, accent text and the focus ring move to stronger ramp steps, default borders become 2px and focus rings 4px. Because it re-aliases semantic tokens, every component and registered palette follows.
- `StudioProvider` accepts `contrast="system" | "standard" | "more"` (default `system`, which uses `@media (prefers-contrast: more)`) and sets `data-uxms-contrast`. Exported CSS adds `[data-uxms-contrast="more"]` blocks and `prefers-contrast` blocks that apply unless a page pins `standard`; both contain only the declarations that change.
- Storybook gains a Contrast toolbar setting; the Studio's contrast checks and Accessibility Studio follow it.

## Consequences

Tests require every token pair to pass and secondary text and input borders to gain contrast in every theme × mode. Native Solid specimens use their source styles; the Studio contrast layer applies to the React reference components and Eden Mountain page stories.
