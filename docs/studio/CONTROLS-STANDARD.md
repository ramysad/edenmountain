# Studio Controls standard

Storybook Studio composes the Solid design system and Eden Mountain page prototypes. Reuse its existing
components, semantic tokens and Controls; do not make a parallel component or token layer for a page.

## Ownership

- Storybook owns story selection, toolbar globals, viewport and story arguments.
- The Studio addon owns configuration editing, revisions, import/export and its save/reset behavior.
- A story's Controls edit only that story's instance arguments. Use Storybook's native Reset behavior.
- The isolated native preview renders Solid source specimens; page compositions live in
  `apps/storybook-studio/stories/7-pages/EdenMountain.stories.tsx`.

## Component Controls

- Use the existing React reference components from `@uxms/components-react` for page compositions.
- Bind controls to the component's typed properties and registered token choices. Keep content and
  interaction states in story args; do not duplicate global design decisions as instance values.
- Controls must have clear labels, valid defaults and meaningful choices. Avoid opaque JSON entry when a
  typed control can represent the value.
- Preserve keyboard operation, focus visibility, semantic labels, descriptions, error states and
  accessible names. Keep related input text and controls usable in both LTR and RTL layouts.
- Keep layouts responsive and test at narrow viewports. Do not rely on hover alone to expose information
  or actions.

## Foundations

- Use registered primitives and semantic token roles; components should consume semantic tokens instead
  of hard-coded brand colors or dimensions.
- Foundation controls may expose only fields supported by the active registry/profile. Do not add a
  control when there is no corresponding source token or behavior to edit.
- Save and reset must retain the existing Studio persistence, validation and error reporting. Invalid or
  unsupported values must not silently appear to save.

## Eden Mountain pages

- Compose the design system rather than recreating its buttons, fields, cards, typography or other shared
  primitives.
- Use only Eden Mountain brand values and assets that have been supplied and approved. Where assets are
  missing, leave a neutral placeholder; do not invent a logo, photography, font or brand treatment.
- Keep page content and view-specific state within the page story. Shared foundations and Controls remain
  owned by their existing packages.

## Verification

```sh
npm run studio:typecheck
npm run studio:test
npm run studio:build
npm run studio:e2e
```

Use focused tests for the changed component or story as well. Validate the rendered interface at desktop
and mobile widths, in RTL where applicable, and with keyboard navigation.
