# ADR 0008 — Registered shape geometry

## Status

Accepted.

## Context

Shape choices could only alias a single `radius.*` dimension, so silhouettes such as circles, cut corners, notches, polygons and organic or asymmetric corners were impossible without hard-coded component CSS. DTCG has no type for a multi-value border radius or a clip path.

## Decision

- Add two studio extension token types: `cornerRadius` (a dimension or a `border-radius` shorthand) and `clipPath` (`none`, `circle()`, `ellipse()`, `inset()` or `polygon()`). A `cornerRadius` token may alias a `dimension` token, so radius scale edits keep propagating.
- Every shape choice maps four roles: `radius` (closest single radius), `corners`, `clip` and `focusOffset`. The global shape slots and component `shape` bindings re-alias all four, so switching between radius and clipped shapes never leaves stale values.
- Clipped shapes are tagged `clipped` and use an inset focus offset so focus rings stay visible inside the silhouette.
- Component rules flag combinations the geometry cannot support (circle on labelled buttons or inputs, clipped cards with elevation).
- Native source systems receive the closest `radius` and report the geometry as approximated.

## Consequences

Tooling that exports to other formats must handle or skip the two extension types. Clipped silhouettes crop box shadows and outer borders by design.
