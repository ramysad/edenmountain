# ADR 0003: Layer precedence and provenance

Status: accepted

Effective component properties resolve in this order, last wins: `default → global → theme → component → recipe → instance`. Global and theme-global layers apply only to properties marked inheritable. `undefined` or `inherit` means no opinion, so reset-to-inherit is removing the value. Every effective value carries the full chain, which the Studio panel displays as provenance.

Storybook ownership: toolbar = theme/mode/density/direction/motion; Studio panel = global, component and recipe layers; native Controls = instance layer.
