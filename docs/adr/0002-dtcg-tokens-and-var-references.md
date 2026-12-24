# ADR 0002: DTCG token JSON with var() references in CSS

Status: accepted

Tokens use DTCG `$value`/`$type` JSON in primitive, semantic (base/light/dark), component, density and theme sets. The resolver records the alias chain for every token and reports missing references, cycles and type mismatches.

CSS output keeps aliases as `var(--uxms-…)` references instead of flattening them. Changing a primitive or semantic token therefore propagates to every component token that references it without recompiling component CSS. Export is deterministic (sorted, hashed).
