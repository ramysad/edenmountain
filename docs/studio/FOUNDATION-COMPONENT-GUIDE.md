# Solid foundation and component map

This guide maps the native Solid foundations to the components documented by the Solid Storybook stories.
The source tokens and component files in `solid-design-system/` are authoritative.

## Foundations

| Foundation | Source |
| --- | --- |
| Colors | `solid-design-system/tokens/color.json`; `solid-design-system/src/styles/theme.css` |
| Typography | `solid-design-system/tokens/typography.json`; `solid-design-system/src/styles/theme.css` |
| Spacing | `solid-design-system/tokens/space.json`; `solid-design-system/tokens/component-padding.json` |
| Radius | `solid-design-system/tokens/radius.json` |
| Borders | `solid-design-system/tokens/border.json` |
| Shadows | `solid-design-system/tokens/effect.json` |
| Overlays | `solid-design-system/tokens/overlay.json`; `solid-design-system/tokens/opacity.json`; `solid-design-system/tokens/z-index.json` |

## Components

| Component | Source |
| --- | --- |
| Button | `solid-design-system/src/components/button/solid-button.js` |
| Icon button | `solid-design-system/src/components/icon-button/solid-icon-button.js` |
| Button group | `solid-design-system/src/components/button-group/solid-button-group.js` |
| Input | `solid-design-system/src/components/solid-input/solid-input.js` |
| Icon | `solid-design-system/src/components/solid-icon/solid-icon.js` |
| Typography | `solid-design-system/src/components/typpography/solid-typography.js` |

Story Docs display the registered token source and foundation dependencies for each component. A
foundation dependency describes a design input; it does not claim that every CSS variable or state uses
that value.
