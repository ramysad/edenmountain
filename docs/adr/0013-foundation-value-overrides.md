# ADR 0013 — Foundation value overrides

## Status

Accepted.

## Context

Designers can already pick approved choices for global roles (token slots, ADR 0004). They also needed to edit the scale values underneath, such as a spacing step, a corner radius, a shadow or a duration, and see every component, template and website in the same design system follow live. Editing the semantic tokens directly would let one role drift away from its neighbours, and typing any value would break the approved-choices rule.

Studio and Eden Mountain pages compile with the shared token engine. Native Solid specimens render in an isolated preview with their own CSS variable names, so a Studio token name does nothing there.

## Decision

- **Typed literal values.** Foundation edits are stored in an optional nested `config.foundations` map keyed by token path (`{ space: { "4": 18 } }` is path `space.4`). Defaults are never stored: an absent path means "use the design value".
- **Allow-list.** `FOUNDATION_FIELDS` in `packages/token-registry/src/foundations.ts` lists every editable path with its family, type (dimension, duration, number, cubic bezier, shadow, color), unit, minimum, maximum and step. A path not on the list is rejected. Endpoints whose names promise a value (`radius.none`, `space.0`, `opacity.100` and similar) are not editable. Breakpoints are listed but read-only.
- **Validation.** `checkFoundationValue` and `validateFoundations` (`packages/validation-engine/src/foundations.ts`) check type, bounds and step, then order rules (for example spacing must ascend). Issues use the paths `foundations.<tokenPath>`.
- **Compile order.** `overrideTokenSet` (`packages/configuration-compiler/src/tokens.ts`) writes slot aliases first, then foundation literals. Invalid values are skipped there and reported by validation. In `tokenStack`, the high-contrast set is appended after the override set when contrast is `more`, so a designer override can never weaken high contrast (ADR 0012).
- **Per-profile support.** `supportedFoundations` on a design-system profile limits which families a profile exposes. Studio uses the shared allow-list; the context filters unsupported fields out of the panel, validation and compiler.
- **Native Solid.** Solid uses an explicit table, `NATIVE_FOUNDATION_TABLE` (`packages/design-system-profiles/src/native-foundations.ts`). Each row maps an allow-list path to the real source variable(s) and source token value. `FoundationField.design` carries that value, so an unedited field shows the source design value, never Studio's. Supported families derive from the table, so the profile cannot claim a family without a target.
- **No schema bump.** `foundations` is optional. Existing saved configurations load, compile and hash as before (`configurationHash` drops an undefined `foundations`).

## Consequences

- Every React component and Eden Mountain page that reads a scale token follows an edit without component code changes. Native Solid fields change only mapped variables.
- Each profile saves its foundations in its own configuration, so edits never leak between profiles.
- Bounds and order rules live in one place (the allow-list and the validation engine), not in stories.
- Adding a native foundation means adding one table row with its source value. A test compares the source values with the token files, so a wrong row is caught.
- Open work: breakpoints stay read-only because component media queries do not read breakpoint tokens. `foundationContrastIssues` (`packages/configuration-compiler/src/foundations.ts`) checks contrast regressions from color foundations, is unit-tested, but no Studio code calls it yet. Native Typography still uses Studio's style and weight list.

## Alternatives considered

- **New slot kinds.** Slots re-alias a role to an approved choice or step. Adding "free number" slots would blur that rule and give each value its own slot id and target list, where one nested map keyed by token path is simpler and needs no schema change. Slots stay for role picks.
- **Editing semantic tokens directly.** It lets two roles that share a scale step drift apart and bypasses the scale. Editing the primitive step keeps every role that aliases it consistent.
- **Mapping native values by token name.** Solid uses source variable names and units that do not necessarily match Studio tokens, so name-matching could silently write to nothing. The explicit table fails loudly when a path or source value is wrong.
