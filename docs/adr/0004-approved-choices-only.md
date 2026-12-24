# ADR 0004: Approved choices only

Status: accepted

Designers select from registries: palettes, shapes, elevations, borders, spacing, overlays, tones, fonts and icon aliases. There are no free colour pickers or HEX inputs; percentage properties use 0–100 sliders with step 10. Validation rejects values that are not registered or not in the step set, and flags illegal combinations (for example a linked card with action buttons).

Administrators extend registries in code: `ChoiceRegistry.register(choice, actor)` throws a permission error unless `actor.role` is `admin`, and validates referenced token paths. Component and recipe registries also expose `register`. An admin UI is not implemented, and the role check is an API guard, not authentication.
