import type { Meta, StoryObj } from "@storybook/react";
import { useContext, useMemo, type TableHTMLAttributes } from "react";
import { Accordion, useStudioRuntime, type AccordionItem, type AccordionProps } from "@uxms/components-react";
import { ACCORDION_STATE_COLOR_BINDINGS, ACCORDION_RULE_COLOR_BINDINGS, ACCORDION_TEXT_COLOR_BINDINGS, TYPOGRAPHY_STYLE_PRESETS, accordionControlArgTypes, semanticColorDefault, semanticColorValue, typographyPresetValues, type AccordionPreviewState, type TypographyStyleId, type ColorIntent } from "@uxms/storybook-addon-studio";
import { compileTheme, readablePaletteForeground } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { ArgTypes, DocsContext, Markdown, Source, useOf } from "@storybook/addon-docs/blocks";
import { withStudio } from "@uxms/storybook-addon-studio/preview";
import { ComponentTokenCount, ShowcaseHeader, catalogEyebrow } from "../showcase.js";
import { DOCS_COLOR_INTENT, DocsMeasuredPreview, DocsPreviewWindow, StudioDocsContainer } from "../docs-preview.js";
import { densityArgTypes, schemaArgTypes, storyGlobals, studio } from "../support.js";
import { RelatedComponents } from "../related-components.js";

type AccordionPlaygroundArgs = AccordionProps & Partial<Record<`${AccordionPreviewState}Shade`, number | string>> & {
  colorIntent?: ColorIntent;
  headingStyle?: TypographyStyleId;
  paragraphStyle?: TypographyStyleId;
  headingColor?: string;
  paragraphColor?: string;
  borderShade?: number | string;
  dividerShade?: number | string;
  statePreview?: AccordionPreviewState | "none";
};
const controls = accordionControlArgTypes(studio);
const ACCORDION_MEASUREMENT_PARTS = [
  { selector: ".uxms-accordion__trigger", label: "Header" },
  { selector: ".uxms-accordion__content", label: "Panel" },
];
const meta: Meta<AccordionPlaygroundArgs> = {
  includeStories: ["Playground"],
  tags: ["autodocs"],
  title: "Studio/3 Composites/Overlays and behaviour/Accordion",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-accordion",
  component: Accordion,
  parameters: {
    uxms: { component: "accordion", inspection: false, measurementCanvas: { target: ".uxms-accordion", parts: ACCORDION_MEASUREMENT_PARTS } },
    docs: { page: AccordionDocumentation, container: StudioDocsContainer },
  },
  argTypes: {
    ...Object.fromEntries(Object.keys(schemaArgTypes("accordion")).map(key => [key, { control: false, table: { disable: true } }])),
    ...controls,
    ...densityArgTypes(),
  },
  args: { colorIntent: "system", size: "md", indicatorIcon: "lucide:chevron-down", indicatorPosition: "end", headingLevel: "h3", bordered: false, divided: true, multiple: false, initiallyOpen: false, statePreview: "default" },
};
export default meta;
type Story = StoryObj<AccordionPlaygroundArgs>;

/** Sample FAQ in both reading directions so the Direction toolbar shows real Arabic content. */
const FAQ: Record<"en" | "ar", AccordionItem[]> = {
  en: [
    { id: "delivery", title: "How long does delivery take?", content: <p>Standard delivery takes 3–5 working days. Express orders placed before 2 pm arrive the next working day.</p> },
    { id: "returns", title: "Can I return an item I have already used?", content: <p>Unused items can be returned within 30 days for a full refund. Faulty items can be exchanged at any time within the warranty period.</p> },
    { id: "payment", title: "Which payment methods do you accept?", content: <p>Visa, Mastercard, American Express, Apple Pay and cash on delivery for orders under $500.</p> },
    { id: "international", title: "Do you ship internationally?", content: <p>We ship to 40 countries. Duties and taxes are calculated at checkout, so there are no surprises on delivery.</p> },
  ],
  ar: [
    { id: "delivery", title: "كم يستغرق التوصيل؟", content: <p>يستغرق التوصيل العادي من 3 إلى 5 أيام عمل. تصل الطلبات السريعة المقدمة قبل الساعة 2 ظهرًا في يوم العمل التالي.</p> },
    { id: "returns", title: "هل يمكنني إرجاع منتج استخدمته؟", content: <p>يمكن إرجاع المنتجات غير المستخدمة خلال 30 يومًا لاسترداد كامل المبلغ. ويمكن استبدال المنتجات المعيبة في أي وقت خلال فترة الضمان.</p> },
    { id: "payment", title: "ما طرق الدفع المقبولة؟", content: <p>فيزا وماستركارد وأمريكان إكسبريس وApple Pay والدفع عند الاستلام للطلبات التي تقل عن 500 دولار.</p> },
    { id: "international", title: "هل تشحنون دوليًا؟", content: <p>نشحن إلى 40 دولة. تُحتسب الرسوم والضرائب عند الدفع، فلا مفاجآت عند الاستلام.</p> },
  ],
};
const faqFor = (globals: Record<string, unknown>) => FAQ[storyGlobals(globals).dir === "rtl" ? "ar" : "en"];

export const Playground: Story = {
  render: (args, { globals }) => <AccordionPlaygroundPreview args={args} globals={globals} />,
};

function AccordionPlaygroundPreview({ args, globals, itemLimit }: { args: AccordionPlaygroundArgs; globals: Record<string, unknown>; itemLimit?: number }) {
  const runtime = useStudioRuntime();
  const { statePreview: selectedState = "default", colorIntent = "system", defaultShade, hoverShade, pressedShade, focusShade, openShade, disabledShade, headingStyle, paragraphStyle, headingColor, paragraphColor, borderShade, dividerShade, ...accordion } = args;
  const statePreview = selectedState === "none" ? "default" : selectedState;
  const resolved = useMemo(() => compileTheme({ themeId: runtime.themeId, mode: runtime.mode, density: runtime.density,
    contrast: runtime.contrast === "more" ? "more" : "standard" }, runtime.configuration, runtime.context),
  [runtime.themeId, runtime.mode, runtime.density, runtime.contrast, runtime.configuration, runtime.context]);
  const presentation: Record<string, string> = {};
  const colorArgs = { colorIntent };
  const shades = { default: defaultShade, hover: hoverShade, pressed: pressedShade, focus: focusShade, open: openShade, disabled: disabledShade };
  for (const state of Object.keys(ACCORDION_STATE_COLOR_BINDINGS) as AccordionPreviewState[]) {
    const binding = ACCORDION_STATE_COLOR_BINDINGS[state];
    if (shades[state] === undefined && (colorIntent === "system" || !binding.intentRole)) continue;
    const color = semanticColorValue(shades[state] ?? semanticColorDefault(binding, colorArgs), binding, resolved, colorArgs);
    const foreground = color === "#00000000" ? "var(--uxms-semantic-color-text-primary)" : readablePaletteForeground(color, resolvedCssValue(resolved, colorIntent === "system" ? "component.accordion.header-fg" : `semantic.color.${colorIntent}.text`));
    const suffix = state === "pressed" ? "active" : state;
    presentation[state === "disabled" ? "--uxms-semantic-color-disabled-bg" : `--uxms-component-accordion-${state === "default" ? "header-bg" : `bg-${suffix}`}`] = color;
    if (state !== "disabled" || color !== "#00000000") presentation[state === "disabled" ? "--uxms-semantic-color-disabled-fg" : `--uxms-component-accordion-${state === "default" ? "header-fg" : `fg-${suffix}`}`] = foreground;
  }
  for (const [part, selected] of [["heading", headingStyle], ["paragraph", paragraphStyle]] as const) {
    const textStyle = TYPOGRAPHY_STYLE_PRESETS.find(style => style.variant === selected);
    if (!textStyle) continue;
    const g = storyGlobals(globals);
    const text = typographyPresetValues(textStyle, g, resolved, runtime.context);
    const prefix = `--uxms-component-accordion-${part === "heading" ? "" : "content-"}`;
    presentation[part === "heading" ? "--_fs" : "--_content-fs"] = text.size;
    presentation[`${prefix}font-family`] = text.family;
    presentation[`${prefix}font-weight`] = text.weight;
    presentation[`${prefix}line-height`] = text.lineHeight;
    presentation[`${prefix}letter-spacing`] = text.letterSpacing;
    presentation[`${prefix}text-transform`] = text.textTransform;
  }
  for (const [part, value] of [["border", borderShade], ["divider", dividerShade]] as const) {
    const binding = ACCORDION_RULE_COLOR_BINDINGS[part];
    if (value === undefined && colorIntent === "system") continue;
    presentation[`--uxms-component-accordion-${part === "border" ? "border-color" : "divider-color"}`] = semanticColorValue(value ?? semanticColorDefault(binding, colorArgs), binding, resolved, colorArgs);
  }
  for (const [part, value] of [["heading", headingColor], ["paragraph", paragraphColor]] as const) {
    const binding = ACCORDION_TEXT_COLOR_BINDINGS[part];
    if (value === undefined && (part === "paragraph" || colorIntent === "system")) continue;
    const color = semanticColorValue(value ?? semanticColorDefault(binding, colorArgs), binding, resolved, colorArgs);
    const suffixes = part === "paragraph" ? ["content-fg"] : value === undefined ? ["header-fg"] : ["header-fg", "fg-hover", "fg-active", "fg-focus", "fg-open"];
    for (const suffix of suffixes) {
      presentation[`--uxms-component-accordion-${suffix}`] = color;
    }
  }
  const items = faqFor(globals).slice(0, itemLimit).map((item, index) => index === 0 && statePreview === "disabled" ? { ...item, disabled: true } : item);
  return <div style={{ inlineSize: "min(100%, 40rem)" }}>
    <Accordion {...accordion} shape={accordion.shape === "shape.sharp" ? "shape.none" : accordion.shape} initiallyOpen={statePreview === "open" ? true : accordion.initiallyOpen} items={items} style={{ ...accordion.style, ...presentation }}
      data-preview-state={statePreview === "default" ? undefined : statePreview} />
  </div>;
}

const SIZE_PREVIEWS = [
  { size: "sm", label: "Small", description: "32px header" },
  { size: "md", label: "Medium", description: "40px · default" },
  { size: "lg", label: "Large", description: "48px header" },
] as const;

/** One Docs window per configuration: the Playground renderer with fixed args, measurement toggles and code. */
function AccordionSizePreview({ size, label, description }: { size: "sm" | "md" | "lg"; label: string; description: string }) {
  const docs = useContext(DocsContext);
  const { story } = useOf(Playground, ["story"]);
  const context = docs.getStoryContext(story);
  return <DocsPreviewWindow label={label} description={description}
    code={`import { Accordion } from "@uxms/components-react";\n\n<Accordion items={faq}${size === "md" ? "" : ` size="${size}"`} />`}>
    {view => withStudio(
      () => <DocsMeasuredPreview target=".uxms-accordion" parts={ACCORDION_MEASUREMENT_PARTS} direction={storyGlobals(context.globals).dir} view={view}>
        <AccordionPlaygroundPreview args={{ ...meta.args, size, colorIntent: DOCS_COLOR_INTENT }} globals={context.globals} itemLimit={2} />
      </DocsMeasuredPreview>,
      { globals: context.globals, parameters: context.parameters, viewMode: "docs", args: {} },
    )}
  </DocsPreviewWindow>;
}

function AccordionReferenceTable(props: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="component-docs-reference" role="region" aria-label={props["aria-label"]} tabIndex={0}>
    <table {...props} />
  </div>;
}

function AccordionDocumentation() {
  return <div className="component-documentation">
    <div className="button-docs-title">
      <div className="showcase-page foundation-specimen">
        <ShowcaseHeader eyebrow={catalogEyebrow(meta.title)} title="Accordion"
          headerMeta={<ComponentTokenCount componentId="accordion" />}
          description="Use an Accordion to show and hide related sections, such as FAQs or long settings. Choose whether one or several sections may stay open. Use Tabs to switch between peer views, or a Disclosure for one show/hide region." />
      </div>
    </div>
    <AccordionSizePreview size="md" label="Default" description="System · Medium 40px header" />
    <Markdown>{`
## Anatomy

Each item is a heading that contains a full-width header button, with the title and a decorative indicator icon, and a panel that the button shows and hides. Dividers are on by default; the outer Border is off. Both switches are independent. The resting container and header are transparent so their host surface shows through. The indicator turns half a revolution when its panel expands.

## Sizes and foundations

Size scales the whole header from the foundations; nothing is hard-coded.
`}</Markdown>
    <div className="component-docs-preview-grid" data-layout="rows">
      {SIZE_PREVIEWS.map(preview => <AccordionSizePreview key={preview.size} {...preview} />)}
    </div>
    <Markdown options={{ overrides: { table: { component: AccordionReferenceTable, props: { "aria-label": "Accordion size foundations" } } } }}>{`
| Size | Minimum header height | Header padding (block × inline) | Title type | Indicator | Panel padding (block × inline) |
| --- | --- | --- | --- | --- | --- |
| Small | semantic.size.control.sm (32px) | padding.inset-sm.block × squish-sm.inline-end (12 × 12px) | font.size.sm | size.icon.sm (16px) | padding.inset-sm (12px) × squish-sm (12px) |
| Medium (default) | semantic.size.control.md (40px) | padding.inset-md.block × squish-md.inline-end (16 × 16px) | font.size.md | size.icon.md (20px) | padding.inset-md (16px) × squish-md (16px) |
| Large | semantic.size.control.lg (48px) | padding.inset-lg.block × squish-lg.inline-end (24 × 24px) | font.size.lg | size.icon.lg (24px) | padding.inset-lg (24px) × squish-lg (24px) |

Pixel values are the Default density values and render exactly; nothing is computed or rounded. Padding follows the Global UI Density foundation, so Compact and Relaxed move every size together. Headers use the roomier Inset vertical padding in every interaction state and grow beyond their minimum height rather than compress that padding. Expanded panels have Inset padding at both the top and bottom. The title–indicator gap is gap.inline.md; the title uses the heading font family, heading role weight and heading role line-height. Long or translated titles wrap and grow the header rather than clip. The panel uses the body family and body role line-height at the same type step as the title.
`}</Markdown>
    <Markdown options={{ overrides: { table: { component: AccordionReferenceTable, props: { "aria-label": "Accordion state reference" } } } }}>{`
## Usage

- Write each title as the question or topic its panel answers; keep titles short enough to scan.
- Use Allow Multiple when people compare panels; leave it off when one open answer at a time keeps the page short.
- Use Initially Open when the first panel holds the most important content. Do not hide content people need to complete the task.
- Do not nest accordions or put the page's primary actions in a panel.

## Interaction and states

| State | Behavior |
| --- | --- |
| Default | Ready; transparent unless a Default shade override is set |
| Hover | The header fills with the Hover shade; no meaning only on hover |
| Pressed | Temporary feedback while the pointer or Space key is held; its fill follows the selected Intent (System uses the sunken surface) |
| Focus-visible | The header fill uses the Focus shade and the focus ring follows the Focus foundation |
| Open | The first panel is expanded; its header uses the Open shade and indicator turns |
| Disabled | Native disabled header; not focusable or operable |

The States category starts at Default, which keeps natural pointer and keyboard interaction, including visible hover and pressed feedback. Hover, Pressed, Focus, Open and Disabled radios preview that state on the first header; Open expands it. Fill menus offer only surface-purpose tokens and No fill. With System intent, rest is transparent, hover/focus use surface.page and pressed/open use surface.sunken. Other intents use their semantic subtle/background roles. Intent filters every color menu, including Default, Disabled and both text colors: only the selected intent's matching-role tokens and intent-independent System choices are offered, never other intent families. Text adjusts for readability unless Heading Color is explicitly selected; the indicator inherits it. Keyboard focus adds the independent Focus foundation ring. Reset removes a field override and reveals its current intent/foundation default. Border and divider menus offer only border-purpose tokens; saved explicit choices survive intent changes and keep their real trigger label/swatch without appearing as out-of-intent options. Token names align at the trailing edge of each option row, without visible HEX values. Edits save with this Playground and also apply on real interaction.

The UI density category exposes Global UI Density from Foundations > Spacing and sizes as Compact, Default and Relaxed segments, matching Indicator Position. This edits the shared foundation, not a local Accordion override. Padding and control heights follow its live values; reset removes the foundation override.

## Accessibility

- Each header is a native button inside a semantic H3 heading by default. Application code can set headingLevel to fit its page outline independently of the visual Heading Style.
- The button exposes aria-expanded and aria-controls; with six or fewer items each panel is a region labelled by its header.
- headingLevel supports H1–H4 and changes the semantic heading element; Heading Style changes only its visual typography.
- Tab follows native focus order through headers and any interactive content in open panels. Enter and Space toggle a header; Arrow Up/Down move between enabled headers (wrapping), and Home/End move to the first/last enabled header.
- The indicator is decorative and hidden from assistive technology; state is conveyed by aria-expanded, not the icon.
- The reveal animation and indicator turn are removed when reduced motion is preferred; forced colors keep the focus ring visible.

References: [WAI-ARIA APG Accordion pattern](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## API and defaults

The unconfigured component renders Medium, a trailing chevron, H3 headings, single-open behavior, no outer border, dividers on, transparent resting fill and all panels closed. Playground starts with the first panel closed; click any header to expand or collapse it, select Open or enable Initially Open. Initially Open affects the first panel only when no defaultValue is supplied. Allow Multiple permits several expanded rows. Border and Dividers reveal independent color selectors inline when enabled, with no duplicate label. Fill and rule selectors offer No fill; reset removes an override. Default shows No fill while unset.

The table below describes the restricted Playground schema. Intent, Text style and state-fill choices are Studio-only arguments; semantic headingLevel remains an application API, and Corner Radius maps to shape. New color selections serialize as semantic token paths; existing saved numeric shades remain render-compatible.
`}</Markdown>
    <div className="component-docs-reference" role="region" aria-label="Accordion properties reference" tabIndex={0}>
      <ArgTypes of={meta} />
    </div>
    <Markdown>{`
items supplies id, title, content and optional disabled for each section. value and onValueChange control the open ids; defaultValue sets them once. className and style extend the root.

## Code examples
`}</Markdown>
    <Source dark language="tsx" code={`import { Accordion } from "@uxms/components-react";

<Accordion items={faq} />
<Accordion items={faq} size="lg" multiple initiallyOpen />
<Accordion items={faq} indicatorIcon="lucide:plus" indicatorPosition="start" />
<Accordion items={faq} headingLevel="h2" shape="shape.none" />
<Accordion items={faq} value={open} onValueChange={setOpen} />`} />
    <Markdown>{`
## Tokens and theming

component.accordion tokens alias the foundations: header-min-height, header-padding-x/y, panel-padding-x/end, font-size, content-font-size and icon-size have sm, md and lg values bound to size.control, padding patterns, font.size and size.icon. Apart from functional transparency for the resting fill, colors use semantic surface.page/sunken, text.primary/secondary, border.default and focus.ring roles. Paragraph weight and color have independent foundation-backed tokens. Radius, focus, motion and disabled opacity also alias semantic tokens, so themes, light/dark, contrast and density restyle the Accordion without component changes.

## Storybook workflow

The sidebar contains Docs and Playground only. Intent starts at System; Brand, Neutral, Success, Warning and Danger use approved semantic roles. The Text style category separates Heading Style (H1–H6 visual styles), Heading Color, Paragraph Style (body-text presets) and Paragraph Color. Text colors include Primary, Secondary and Tertiary (text.muted). Styles share the live family, scale, weight and line-height from Foundations > Typography; reset restores foundation typography without changing semantic headingLevel. UI density is a label-free Compact/Default/Relaxed segmented selector bound to the shared foundation. Other controls remain Size, Indicator Icon, Indicator Position, Corner Radius, Border, Dividers, Allow Multiple, Initially Open and States. Indicator Icon searches the full Lucide library. Corner Radius offers Sharp, Sm, Md, Lg and Pill; its inherited foundation match is highlighted (Md at 8px), with Inherit before the arrow and no separate inheritance option. Sharp uses registered shape.none. Canvas element picking is disabled here so clicks reach interactive headers.

Unedited styles use the same label in the field and the highlighted menu option, with Auto before the arrow. Exact foundation matches select the corresponding preset (Body by default). The default 16px/600 heading does not match H1–H6, so its real Heading · 16px foundation entry is highlighted instead; opening the menu never changes the rendered style. Matching includes family, size, weight, line-height, tracking and transform. Selecting a preset removes Auto; reset restores the live foundation selection. State radios retain exclusive arrow-key navigation and use the same selected blue/white treatment as toggles.

Per-field reset restores the authored baseline; Save changes persists edits and panel Reset restores the last saved values. Use the shared Appearance and Preview settings for theme, light and dark, density, direction, contrast and motion.

## Responsive and RTL

The Accordion fills its container. Long titles and translated text wrap rather than clip, and the header grows with them. Arabic text uses the foundation's Arabic line-height, which is taller than the heading line-height, so Arabic headers grow beyond 32/40/48px while their padding stays exactly on the foundation values. Padding and the indicator position use logical properties, so Start and End follow the reading direction.
`}</Markdown>
    <Markdown>{`
## Alternatives and verification

Use Disclosure for one show/hide region, Tabs for switching between peer views and a Dialog for content that interrupts the task.

Automated component tests cover the APG structure, keyboard model, sizes and indicator. This documentation describes the intended contract; it does not certify accessibility across every theme, device or assistive technology.
`}</Markdown>
    <RelatedComponents componentId="accordion" />
  </div>;
}
