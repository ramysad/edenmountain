# Storybook organization

The Storybook keeps shared Studio components and source-owned Solid components discoverable
alongside Eden Mountain page prototypes. Eden pages should compose existing design-system parts;
they should not duplicate components or token values.

## Story levels

The Studio uses numbered levels to move from foundations to complete page compositions:

1. Foundations
2. Primitives
3. Composites
4. Complex components
5. Patterns
6. Templates
7. Pages

Keep new stories under the closest existing level and preserve the current title conventions.
Page-specific compositions belong under `apps/storybook-studio/stories/7-pages/`.
Saved reusable patterns belong under `apps/storybook-studio/stories/5-patterns/`.
The Eden Mountain hero lives there with dotted, perspective-map and elevation-line variants;
it is not currently included in the homepage composition.

## Source ownership

- Studio components and Controls belong to their packages under `packages/`.
- Solid-native components and foundations belong to `solid-design-system/`.
- Eden Mountain page stories belong to `apps/storybook-studio/stories/7-pages/`.
- The Storybook story-sort comparator belongs to `apps/storybook-studio/.storybook/main.ts`.

Use the existing design tokens, preserve responsive and RTL behavior, and avoid inventing
Eden Mountain brand assets or content that has not been supplied.
