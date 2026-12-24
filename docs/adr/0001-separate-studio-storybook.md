# ADR 0001: Separate Storybook for the studio

Status: superseded by the integrated Studio decision below

The Solid design system uses native Lit custom elements, while Studio and Eden Mountain page prototypes use React. Mixing them in the same document risks custom-element and CSS conflicts.

Original decision: Studio received its own config at `apps/storybook-studio/.storybook`. Engine packages stayed framework-independent; only `storybook-addon-studio` depended on Storybook.

Superseding decision: `apps/storybook-studio` is the primary Storybook on port 6006. It includes the React Studio and Solid source specimens through an isolated preview document. Eden Mountain pages are composed from the shared React reference components and theme.

Note: Storybook 8.6 locates `.storybook/manager` with `require.resolve`, which does not resolve `.ts` here, so the manager entry is `manager.js`.
