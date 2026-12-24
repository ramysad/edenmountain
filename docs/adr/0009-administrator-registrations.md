# ADR 0009 — Administrator registrations live in the configuration

## Status

Accepted.

## Context

Registries accepted new palettes, shapes, fonts and icons only through code. Administrators need to extend the approved vocabulary from the Studio, and those additions must be validated, versioned and portable with the configuration that uses them.

## Decision

- `StudioConfiguration.registry` holds administrator registrations: primitive tokens under `color`, `radius` or `geometry`, choices, fonts and `brand.*` icons.
- `extendValidationContext` / `extendStudioContext` apply them on top of the built-in registries without mutating those registries. Built-in tokens, choices, fonts and icons can never be redefined; each rejected entry is reported as a `registry:*` validation error and skipped.
- Palettes are registered from one base colour: an 11-step ramp is generated in OKLab with the base at 600, so designers still pick a palette, never a raw value.
- Shapes register a radius, a corner shorthand or a clip path and receive the four geometry roles from ADR 0008.
- The Studio panel's registry administration requires the administrator role; the store rejects designer actors and any entry that fails validation without changing the draft. Roles are a workflow guard in this local tool, not access control.
- Registrations are part of the configuration hash, saved with revisions, kept by "Reset all to inherit" and included in JSON export. Compilation and CSS export extend the context from the configuration they compile.

## Consequences

A configuration that uses a registered value must carry its registration. Brand icons render through a document-wide registry that the Studio profile keeps in sync with its current draft.
