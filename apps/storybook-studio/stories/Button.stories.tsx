import type { Meta, StoryObj } from "@storybook/react";
import { useContext, useMemo, type TableHTMLAttributes } from "react";
import { Button, useStudioRuntime, type ButtonProps } from "@uxms/components-react";
import { BUTTON_STATE_COLOR_BINDINGS, buttonControlArgTypes, semanticColorValue, type ButtonPreviewState } from "@uxms/storybook-addon-studio";
import { compileTheme, readablePaletteForeground } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { ArgTypes, DocsContext, Markdown, Source, useOf } from "@storybook/addon-docs/blocks";
import { withStudio } from "@uxms/storybook-addon-studio/preview";
import { ComponentTokenCount, ShowcaseHeader, catalogEyebrow } from "./showcase.js";
import { DocsMeasuredPreview, DocsPreviewWindow, StudioDocsContainer } from "./docs-preview.js";
import { copyFor, schemaArgTypes, storyGlobals, studio } from "./support.js";
import { RelatedComponents } from "./related-components.js";

type ButtonPlaygroundArgs = ButtonProps & Partial<Record<`${ButtonPreviewState}Shade`, string | number>> & {
  leadingIcon?: boolean;
  trailingIcon?: boolean;
  statePreview?: ButtonPreviewState | "none";
};
const controls = buttonControlArgTypes(studio);
const meta: Meta<ButtonPlaygroundArgs> = {
  includeStories: ["Playground"],
  tags: ["autodocs"],
  title: "Studio/2 Primitives/Actions/Button",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-button",
  component: Button,
  parameters: {
    uxms: { component: "button", measurementCanvas: { target: ".uxms-button" } },
    docs: { page: ButtonDocumentation, container: StudioDocsContainer },
  },
  argTypes: {
    ...Object.fromEntries(Object.keys(schemaArgTypes("button")).map(key => [key, { control: false, table: { disable: true } }])),
    ...controls,
  },
  args: { variant: "primary", intent: "default", size: "md", fullWidth: false, label: "Continue", leadingIcon: false, trailingIcon: false, iconOnly: false, iconPack: "lucide", iconWeight: "regular", statePreview: "default" },
};
export default meta;
type Story = StoryObj<ButtonPlaygroundArgs>;

/** Demonstration only: buttons do not submit or persist anything. */
const demo = { onClick: () => undefined };

export const Playground: Story = {
  render: (args, { globals }) => <ButtonPlaygroundPreview args={args} globals={globals} />,
};

function ButtonPlaygroundPreview({ args, globals }: { args: ButtonPlaygroundArgs; globals: Record<string, unknown> }) {
  const runtime = useStudioRuntime();
  const copy = copyFor(globals);
  const { leadingIcon, trailingIcon, statePreview: selectedState = "default", iconStart, iconEnd,
    defaultShade, hoverShade, pressedShade, focusShade, disabledShade, loadingShade, ...button } = args;
  const statePreview = selectedState === "none" ? "default" : selectedState;
  const interactive = statePreview === "default";
  const shade = { default: defaultShade, hover: hoverShade, pressed: pressedShade, focus: focusShade, disabled: disabledShade, loading: loadingShade }[statePreview];
  const shadeStyle = useMemo(() => {
    const style: Record<string, string> = {};
    if (shade === undefined) return style;
    const resolved = compileTheme({ themeId: runtime.themeId, mode: runtime.mode, density: runtime.density,
      contrast: runtime.contrast === "more" ? "more" : "standard" }, runtime.configuration, runtime.context);
    const background = semanticColorValue(shade, BUTTON_STATE_COLOR_BINDINGS[statePreview], resolved, { intent: args.intent });
    const tone = args.intent === "destructive" ? "danger" : args.intent === "neutral" ? "neutral" : "accent";
    const foreground = readablePaletteForeground(background, resolvedCssValue(resolved, `semantic.color.${statePreview === "disabled" ? "disabled" : tone}.fg`));
    if (statePreview === "disabled") {
      style["--uxms-semantic-color-disabled-bg"] = background;
      style["--uxms-semantic-color-disabled-fg"] = foreground;
      style["--uxms-semantic-color-disabled-border"] = background;
    } else {
      const suffix = statePreview === "hover" ? "-hover" : statePreview === "pressed" ? "-active" : "";
      style[`--uxms-component-button-tone-bg${suffix}`] = background;
      style[`--uxms-component-button-tone-fg${suffix}`] = foreground;
      if (!suffix) {
        style["--uxms-component-button-tone-border"] = background;
        style["--uxms-component-button-tone-text"] = background;
      }
    }
    return style;
  }, [shade, statePreview, args.intent, runtime.themeId, runtime.mode, runtime.density, runtime.contrast, runtime.configuration, runtime.context]);
  const label = args.label === "Continue" ? copy.continue : args.label;
  return <Button {...button} {...demo} style={{ ...button.style, ...shadeStyle }} label={label}
      iconStart={leadingIcon || args.iconOnly ? iconStart ?? "lucide:plus" : "none"}
      iconEnd={trailingIcon && !args.iconOnly ? iconEnd ?? "lucide:arrow-right" : "none"}
      iconPack="lucide" iconWeight="regular"
      ariaLabel={args.iconOnly ? label || copy.continue : args.ariaLabel}
      disabled={interactive ? button.disabled : statePreview === "disabled"}
      loading={interactive ? button.loading : statePreview === "loading"}
      data-preview-state={interactive ? undefined : statePreview} />;
}

const IMPORT = `import { Button } from "@uxms/components-react";\n\n`;
const SIZE_PREVIEWS = [
  { size: "sm", label: "Small", description: "32px" },
  { size: "md", label: "Medium", description: "40px · default" },
  { size: "lg", label: "Large", description: "48px" },
] as const;
const VARIANT_PREVIEWS = [
  { variant: "primary", label: "Primary", description: "Solid" },
  { variant: "secondary", label: "Secondary", description: "Outline" },
  { variant: "tertiary", label: "Tertiary", description: "Ghost" },
] as const;

/** One Docs window: the Playground renderer with fixed args, its caption, measurement toggles and code. */
function ButtonPreview({ label, description, code, args }: { label: string; description: string; code: string; args: Partial<ButtonPlaygroundArgs> }) {
  const docs = useContext(DocsContext);
  const { story } = useOf(Playground, ["story"]);
  const context = docs.getStoryContext(story);
  return <DocsPreviewWindow label={label} description={description} code={code}>
    {view => withStudio(
      () => <DocsMeasuredPreview target=".uxms-button" direction={storyGlobals(context.globals).dir} view={view}>
        <ButtonPlaygroundPreview args={{ ...meta.args, ...args }} globals={context.globals} />
      </DocsMeasuredPreview>,
      { globals: context.globals, parameters: context.parameters, viewMode: "docs", args: {} },
    )}
  </DocsPreviewWindow>;
}

function ButtonReferenceTable(props: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="component-docs-reference" role="region" aria-label={props["aria-label"]} tabIndex={0}>
    <table {...props} />
  </div>;
}

function ButtonDocumentation() {
  return <div className="component-documentation">
    <div className="button-docs-title">
      <div className="showcase-page foundation-specimen">
        <ShowcaseHeader eyebrow={catalogEyebrow(meta.title)} title="Button"
          headerMeta={<ComponentTokenCount componentId="button" />}
          description="Use a Button to trigger an action, such as submitting a form, saving changes or opening a dialog. Use a Link for navigation to another destination." />
      </div>
    </div>
    <ButtonPreview label="Default" description="Primary · Brand · Medium 40px" args={{}}
      code={`${IMPORT}<Button label="Continue" />`} />
    <Markdown>{`
## Anatomy

A Button contains a visible action label, optional leading or trailing decorative icons, and a hit area with a keyboard focus indicator. Loading adds a spinner without removing the accessible name. Icon-only buttons need an explicit accessible label.

## Sizes and foundations

Size sets a fixed height from the control foundations, independently of density; nothing is hard-coded.
`}</Markdown>
    <div className="component-docs-preview-grid">
      {SIZE_PREVIEWS.map(({ size, label, description }) => <ButtonPreview key={size} label={label} description={description}
        args={{ size, label }} code={`${IMPORT}<Button size="${size}" label="${label}" />`} />)}
    </div>
    <Markdown options={{ overrides: { table: { component: ButtonReferenceTable, props: { "aria-label": "Button size foundations" } } } }}>{`
| Size | Height | Inline padding | Inline padding beside an icon | Block padding (up to) | Label type |
| --- | --- | --- | --- | --- | --- |
| Small | semantic.size.control.sm (32px) | padding.squish-sm.inline-end (12px) | squish-icon-leading-sm (8px) | padding.squish-sm.block (8px) | font.size.sm |
| Medium (default) | semantic.size.control.md (40px) | padding.squish-md.inline-end (16px) | squish-icon-leading (12px) | padding.squish-md.block (8px) | font.size.md |
| Large | semantic.size.control.lg (48px) | padding.squish-lg.inline-end (24px) | squish-icon-leading-lg (20px) | padding.squish-lg.block (12px) | font.size.lg |

Pixel values are the Default theme values at the 4px base. Block padding shrinks only as far as needed to keep the fixed height around the label line box; buttons never wrap: a label too long for its container stays on one line and truncates with an ellipsis, keeping the full text as the accessible name. The icon–label gap is gap.inline.xs (4px); the label uses the label family, label role weight and the tight line-height. Icon-only buttons are square at the same heights.
`}</Markdown>
    <Markdown>{`
## Variants and usage

Variants communicate **priority**, not intent, size or state. All variants use the same component and token system.
`}</Markdown>
    <div className="component-docs-preview-grid">
      {VARIANT_PREVIEWS.map(({ variant, label, description }) => <ButtonPreview key={variant} label={label} description={description}
        args={{ variant, label }} code={`${IMPORT}<Button variant="${variant}" label="${label}" />`} />)}
    </div>
    <Markdown options={{ overrides: { table: { component: ButtonReferenceTable, props: { "aria-label": "Button variant comparison" } } } }}>{`
| Variant | Priority | Treatment | Use for | Avoid |
| --- | --- | --- | --- | --- |
| Solid (Primary) | Highest | Solid | The main action in a task or action group | Several competing primary actions in the same group |
| Outline (Secondary) | Medium | Outline | An alternative or supporting action | Giving every action equal emphasis |
| Ghost (Tertiary) | Lowest | Ghost | Quiet, supplementary actions | The only discoverable route to a critical action |

Prefer one Primary per action group; this is a design recommendation, not a WCAG requirement. Soft is not included in this release.
`}</Markdown>
    <Markdown options={{ overrides: { table: { component: ButtonReferenceTable, props: { "aria-label": "Button state reference" } } } }}>{`
## Intent, size and content

**Brand**, **Neutral** and **Danger** select the base scale independently of the variant. Their API values remain default, neutral and destructive. Label the consequence explicitly ("Delete file", not "OK"); color alone must not communicate danger. Require confirmation or provide undo when appropriate to the consequence.

Medium is the default size; Large supplies a 48px touch target (see Sizes and foundations). Width Behavior chooses Hug Content or Fill Container.

Write concise verb-led labels. Leading icons reinforce an action; trailing icons can indicate direction. Do not use icons as the only explanation. Icon-only buttons must have a meaningful accessible name; a tooltip is supplemental.

## Interaction and states

| State | Behavior |
| --- | --- |
| Default | Ready for activation |
| Hover | Pointer feedback; no meaning available only on hover |
| Pressed | Feedback during activation, not a persistent selection |
| Focus-visible | Visible keyboard focus, distinct from hover |
| Disabled | Native disabled button; not focusable or activatable |
| Loading | Spinner, aria-busy and aria-disabled; retains focus/name and blocks repeat activation |
| Selected | Only for toggle buttons; exposed through aria-pressed |

The States category starts at Default, which allows normal hover, press and keyboard focus without a forced visual state. There is no separate No state choice; older saved No state selections behave as Default. Default, Hover, Pressed, Focus, Disabled and Loading color selectors each have a radio; the other five radios select deterministic previews. Each selector offers filtered semantic swatches: surface roles plus only the selected Intent's subtle, base, hover and pressed roles (Disabled offers surfaces and the disabled role). Each starts at its actual compiled default: Hover is "Button hover" (base +100), Pressed is "Button pressed" (base -100), Focus and Loading use the Intent base, and Disabled uses the disabled role. Overrides save with this Playground; reset reveals the current intent/theme default without changing the preview selection. Older saved palette shade numbers still render on their original scale. Solid uses a readable foreground automatically, so Button has no text color field; Outline and Ghost retain their transparent treatment and opacity.10 interaction tints, and their Hover and Pressed swatches preview that tint rather than the Solid fill. Loading hides visible content behind a centered spinner while retaining its exact layout width and accessible name.

Loading and disabled have different meanings. Choose one. Announce asynchronous completion or failure through an appropriate nearby status message; aria-busy alone is not a completion announcement.

## Accessibility

- Use the native button element. Tab moves focus; Enter and Space activate it. This component defaults to type="button"; explicitly use type="submit" inside a form when submission is intended.
- Keep keyboard focus visible and unobscured. Restore focus appropriately after dialogs or content changes.
- Label icon-only controls with ariaLabel. Keep toggle labels stable and expose selection with toggle and selected.
- WCAG 2.2 AA requires at least 4.5:1 contrast for normal text (3:1 for qualifying large text), and 3:1 for applicable non-text control/state indicators.
- Meet WCAG 2.2 AA target-size requirements: at least 24 by 24 CSS pixels, or a permitted exception such as sufficient spacing. Prefer larger touch targets; 44 by 44 is an enhanced target, not the universal AA minimum.
- Do not rely on color alone. Honor reduced motion and forced colors, and test the actual active theme.

References: [WAI-ARIA APG Button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## API and defaults

The unconfigured native component renders solid accent at medium size; unset variant and intent inherit lower layers. Playground starts with Brand, Solid, Medium and Hug Content.

The table below describes the restricted Playground schema, built from the component definitions. Leading Icon, Trailing Icon and the States preview selection are Studio-only arguments, not native Button props: Studio maps them to iconStart/iconEnd and the appropriate preview, disabled or loading state. Corner Radius maps to shape. Existing appearance, tone, recipe, toggle and selected APIs remain available to application code, not additional Playground controls.
`}</Markdown>
    <div className="component-docs-reference" role="region" aria-label="Button properties reference" tabIndex={0}>
      <ArgTypes of={meta} />
    </div>
    <Markdown>{`
Native button attributes and onClick are supported. children replaces the label content; className and style extend the root. Keep approved token choices rather than hard-coded colors.

## Code examples
`}</Markdown>
    <Source dark language="tsx" code={`import { Button } from "@uxms/components-react";

<Button variant="primary" intent="default" label="Save changes" />
<Button variant="secondary" intent="default" label="Back" />
<Button variant="tertiary" intent="destructive" label="Delete file" />
<Button variant="primary" loading label="Save changes" />
<Button iconStart="lucide:alarm-clock" label="Set alarm" />
<Button variant="secondary" iconOnly iconStart="action.settings" ariaLabel="Settings" />
<Button variant="tertiary" toggle selected label="Bold" />
<Button variant="primary" type="submit" label="Submit request" />`} />
    <Markdown>{`
## Tokens, theming and compatibility

Priority maps to treatment: Primary -> Solid, Secondary -> Outline, Tertiary -> Ghost. Intent maps to approved tone choices: Brand (default) -> tone.accent, Neutral -> tone.neutral, Danger (destructive) -> tone.danger. Existing component.button tokens provide dimensions, geometry, typography, focus, motion and the tone roles; themes resolve their semantic aliases. Native design-system profiles retain their own state compilation.

Resolution follows default < global (inheritable properties only) < theme < component < recipe < instance. An explicit variant determines appearance at its layer; intent determines tone. Semantic settings win over legacy appearance/tone supplied at the same layer. A higher-layer legacy appearance or tone still wins over a lower-layer semantic setting.

Existing appearance, tone and recipe APIs remain supported. Omit variant/intent when intentionally using those legacy controls. Invalid values are validation errors, not extra variants.

## Storybook workflow

The sidebar contains Docs and Playground only. Playground exposes only Intent, Variant, Size, Width Behavior, Label, Leading Icon, Trailing Icon, Icon Only, Corner Radius and States. Turn a leading or trailing icon on to reveal its searchable full Lucide selector. Icon Only uses a leading icon (Plus by default), hides the visible label and remains square even with Fill Container; Label supplies its accessible name.

Corner Radius offers Inherit (Foundation Default), Sharp, Sm, Md, Lg and Pill. Inherited icon-only geometry defaults to Circle (50%); an explicit radius applies uniformly. Choosing Inherit removes the radius override. Documentation retains inline variant comparisons; comparison fixtures and legacy APIs are not additional Playground controls.

Per-field reset restores the authored Button baseline; radius reset reveals the live foundation default. Save changes persists edits; panel Reset restores the last saved values. Use the shared Appearance/Preview settings for theme, light/dark, density, direction, contrast and motion.

## Responsive and RTL

Buttons never wrap to two lines; keep labels short, and a long translated label truncates on one line without sideways scrolling. Use logical spacing and verify leading/trailing icons in RTL. Full width fills the available container; it is not a substitute for responsive layout. Verify both the component and its surrounding action group at narrow widths.
`}</Markdown>
    <Markdown>{`
## Alternatives and verification

Use Link for navigation, Icon button for dedicated icon-only controls, and Button group to compose related actions. These are distinct components, not Button hierarchy variants.

Automated component and catalog tests are supplemented by browser checks. This documentation describes the intended contract; it does not certify accessibility across every theme, device or assistive technology. Application-specific submission, confirmation, error and status handling belongs to the consuming application.
`}</Markdown>
    <RelatedComponents componentId="button" />
  </div>;
}
