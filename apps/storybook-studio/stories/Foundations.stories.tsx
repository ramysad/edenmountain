import type { Meta, StoryObj } from "@storybook/react";
import { addons, useArgs } from "storybook/preview-api";
import { UPDATE_STORY_ARGS } from "storybook/internal/core-events";
import { createElement, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { compileTheme } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { Badge, Button, ButtonGroup, Card, Checkbox, Cluster, Container, DarkSurface, Grid as LayoutGrid, Icon, Inline, Input, Logo as BrandLogo, logoSvgMarkup, Stack, type LogoSize, type LogoTone, type LogoVariant } from "@uxms/components-react";
import { compileMacroGridCss, compileMicroGrid, governStyle, layoutMediaQueries, layoutPlacement } from "@uxms/composition-engine";
import { ADAPTERS } from "@uxms/icon-engine";
import { IconGallery, iconGalleryArgs, iconGalleryArgTypes, type IconGalleryArgs } from "./studio-icons.js";
import { useStudioConfiguration } from "@uxms/storybook-addon-studio/preview";
import { LINE_HEIGHTS, ROLE_LINE_HEIGHTS, scaleSizePx } from "@uxms/typography-engine";
import { Specimen, storyGlobals, studio } from "./support.js";
import { STUDIO_SHADE_STEPS, studioColorArgTypes, studioPalette, withStudioShades } from "./studio-color-palette.js";
import { withSemanticRoles } from "./studio-semantic-colors.js";
import { applyPaletteControls, paletteGradientSources, readOpacityScale, paletteControlErrors, type PaletteControlArgs } from "../../../src/showcase/palette-controls.js";
import { readGradients, gradientCss, validateGradientSources } from "@uxms/validation-engine";
import { scaleRatioLabel } from "../../../src/showcase/typography-scale.js";
import { foundationArgKey, foundationArgTypes, slotArgTypes, strongTypographyWeight, typographyStylePresets } from "@uxms/storybook-addon-studio";
import { DENSITY_HEIGHT_SIZES, DENSITY_SHIFT_LABELS, DENSITY_SHIFT_PATH, DENSITY_STATES, DENSITY_STATE_SHIFT, GAP_TAXONOMY, LAYOUT_MAX_WIDTH_PATH, LAYOUT_SIZES, LAYOUT_VIEWPORTS, MACRO_GRID, PADDING_AXES, PADDING_PATTERNS, SEMANTIC_SPACING, densityHeightOverridePath, densityPaddingOverridePath, layoutGutterPath, layoutMarginPath, layoutSpanPath, spacingMultipliers, type LayoutSize, type LayoutViewport } from "@uxms/token-registry";
import { ShapePreview, shapeCornerArgTypes, shapeEdgeArgTypes, slantPreviewArgs, type SlantPreviewArgs } from "./studio-shape-preview.js";
import { editedTokenPaths } from "./edited-tokens.js";
import { foundationTokenCount, type FoundationTokenCategory } from "./foundation-token-count.js";
import { STUDIO_MOTION_TOKENS, STUDIO_SCHEMES, STUDIO_SPEEDS, STUDIO_STYLES, springPath } from "@uxms/token-registry";
import { MOTION_PREVIEWS, MotionPatterns, MotionTabs, MotionTimingPreview, MotionTokenGallery, SpringPreview } from "./studio-motion-preview.js";
import "../../../src/showcase/color-palette.js";
import "../../../src/showcase/typography-token.js";
import "../../../solid-design-system/src/styles/fonts.css";

const TOKEN_GROUPS = (() => {
  const groups = new Set<string>();
  for (const theme of studio.themes) {
    const result = compileTheme({ themeId: theme.id, mode: "light", density: "comfortable", contrast: "standard" }, undefined, studio);
    for (const token of result.tokens.values()) {
      const [namespace, subgroup] = token.path.split(".");
      groups.add(namespace === "semantic" || namespace === "component" ? `${namespace}.${subgroup}` : namespace!);
    }
  }
  return [...groups].sort((left, right) => left.localeCompare(right));
})();
const TOKEN_GROUP_LABELS = Object.fromEntries([["all", "All token groups"], ...TOKEN_GROUPS.map((group) => [group, group])]);
const BORDER_WIDTHS = ["none", "thin", "medium", "thick"];
const OPACITY_STEPS = ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];
const DENSITY_OVERRIDE_ARG_TYPES = Object.fromEntries(DENSITY_STATES.flatMap(density => DENSITY_HEIGHT_SIZES.flatMap(size => (["height", "padding"] as const).map(kind => {
  const path = kind === "height" ? densityHeightOverridePath(density, size) : densityPaddingOverridePath(density, size);
  const shift = DENSITY_STATE_SHIFT[density];
  const name = `${size === "sm" ? "Small" : size === "md" ? "Medium" : "Large"} ${kind}`;
  const field = foundationArgTypes([path], studio, { category: "UI density", labels: { [path]: name } })[foundationArgKey(path)]!;
  const auto = shift ? `Auto moves the Default ${kind} one step ${shift < 0 ? "down" : "up"}; overrides must be ${shift < 0 ? "smaller" : "larger"} than Default` : `Auto uses the system Default ${kind}`;
  return [foundationArgKey(path), {
    ...field,
    description: `${name} at ${DENSITY_SHIFT_LABELS[String(shift)]} density${kind === "padding" ? " (horizontal, on the Space scale)" : " (on the size.control scale)"}. ${auto}.`,
    studioDensityOverride: { kind, shift, size },
    studioControlTitle: `Set ${kind}`,
    // One row per size: the padding cell leads and carries the height cell inline.
    ...(kind === "padding" ? { studioRowLabel: name.split(" ")[0], studioInlineControl: foundationArgKey(densityHeightOverridePath(density, size)) } : {}),
    if: { arg: foundationArgKey(DENSITY_SHIFT_PATH), eq: shift },
  }];
}))));
const ELEVATION_CHOICES = [["shadow.none", "Flat"], ["shadow.level-1", "Level 1"], ["shadow.level-2", "Level 2"], ["shadow.level-3", "Level 3"], ["shadow.level-4", "Level 4"], ["shadow.level-5", "Level 5"], ["semantic.shadow.glow", "Accent glow"]] as const;
const MOTION_DURATIONS = ["duration.instant", "semantic.motion.duration.fast", "semantic.motion.duration.base", "semantic.motion.duration.slow",
  ...STUDIO_MOTION_TOKENS.filter(t => t.group === "Duration scale").map(t => t.path)];
const MOTION_EASINGS = ["semantic.motion.easing", "easing.out", "easing.in", "easing.linear",
  ...STUDIO_MOTION_TOKENS.filter(t => t.group === "Easing curves").map(t => t.path)];
const MOTION_DURATION_LABELS = { "duration.instant": "Instant", "semantic.motion.duration.fast": "Fast", "semantic.motion.duration.base": "Standard", "semantic.motion.duration.slow": "Slow" };
const MOTION_EASING_LABELS = { "semantic.motion.easing": "Theme easing", "easing.out": "Ease-out", "easing.in": "Ease-in", "easing.linear": "Linear" };
const SPRING_PREVIEWS = STUDIO_SCHEMES.flatMap(scheme => STUDIO_SPEEDS.flatMap(speed => STUDIO_STYLES.map(style =>
  ({ path: springPath(scheme, speed, style), scheme, speed, style }))));
const STUDIO_MOTION_ARG_TYPES = Object.fromEntries(STUDIO_MOTION_TOKENS.flatMap(token => {
  const field = foundationArgTypes([token.path], studio, { category: token.group });
  const spring = SPRING_PREVIEWS.find(s => token.path.startsWith(`${s.path}.`));
  return Object.entries(field).map(([key, type]) => [key, { ...type, if: spring
    ? { arg: "springPreview", eq: spring.path }
    : { arg: "motionPreview", eq: token.group === "Duration scale" ? "duration" : "easing" } }]);
}));
const BREAKPOINTS = ["sm", "md", "lg", "xl"];
const LAYERS = ["content", "raised", "sticky", "dropdown", "overlay", "modal", "toast", "tooltip"];
const BORDER_PATHS = ["thin", "medium", "thick"].map((step) => `border.width.${step}`);
const OPACITY_PATHS = OPACITY_STEPS.filter((step) => step !== "0" && step !== "100").map((step) => `opacity.${step}`);
const FOCUS_PATHS = ["semantic.focus.width", "semantic.focus.offset", "semantic.focus.inset"];
const LAYER_PATHS = ["base", "raised", "sticky", "dropdown", "overlay", "modal", "toast", "tooltip"].map((layer) => `z-index.${layer}`);
const BREAKPOINT_NOTE = "Breakpoints are fixed in component layouts, so they're read-only here.";
const BREAKPOINT_PATHS = BREAKPOINTS.map((bp) => `breakpoint.${bp}`);

const meta = {
  title: "Studio/1 Foundations",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

function useResolved(globals: Record<string, unknown>) {
  const g = storyGlobals(globals);
  const config = useStudioConfiguration();
  return useMemo(() => compileTheme({ themeId: g.theme, mode: g.mode, density: g.density, contrast: g.contrast === "more" ? "more" : "standard" }, config, studio), [g.theme, g.mode, g.density, g.contrast, config]);
}

const show = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : JSON.stringify(value));
function FoundationSpecimen({ tokenCategory, globals, ...props }: Parameters<typeof Specimen>[0] & { tokenCategory: FoundationTokenCategory; globals: Record<string, unknown> }) {
  const result = useResolved(globals);
  const count = foundationTokenCount(result.tokens, tokenCategory);
  return <Specimen {...props} eyebrow="Level 1 · Foundations"
    headerMeta={<span className="foundation-token-count">{count} {count === 1 ? "token" : "tokens"}</span>}
    className={["foundation-specimen", props.className].filter(Boolean).join(" ")} />;
}

export const Tokens: StoryObj<{ tokenGroup: string; editedOnly: boolean }> = {
  args: { tokenGroup: "all", editedOnly: false },
  argTypes: {
    editedOnly: { name: "Edited only", description: "Show only tokens changed by this configuration's foundation and slot edits, including the tokens that follow them.", control: "boolean", table: { category: "Token explorer" } },
    tokenGroup: { name: "Token group", options: ["all", ...TOKEN_GROUPS], control: { type: "select", labels: TOKEN_GROUP_LABELS }, studioFloatingDropdown: true, studioSearchableDropdown: true, table: { category: "Token explorer" } },
  },
  parameters: { controls: { disable: false } },
  render: function Render({ tokenGroup, editedOnly }, { globals }) {
    const result = useResolved(globals);
    const config = useStudioConfiguration();
    const g = storyGlobals(globals);
    const baseline = useMemo(() => editedOnly ? compileTheme({ themeId: g.theme, mode: g.mode, density: g.density, contrast: g.contrast === "more" ? "more" : "standard" },
      config ? { ...config, tokens: {}, foundations: undefined, spacing: undefined } : undefined, studio) : undefined, [editedOnly, g.theme, g.mode, g.density, g.contrast, config]);
    const edited = useMemo(() => baseline ? editedTokenPaths(result.tokens, baseline.tokens) : new Set<string>(), [baseline, result]);
    const groupOf = (path: string) => { const [namespace, subgroup] = path.split("."); return namespace === "semantic" || namespace === "component" ? `${namespace}.${subgroup}` : namespace!; };
    const editedGroups = new Set([...edited].map(groupOf));
    const groups = (tokenGroup === "all" ? TOKEN_GROUPS : [tokenGroup]).filter((group) => !editedOnly || editedGroups.has(group));
    return (
      <FoundationSpecimen globals={globals} tokenCategory="tokens" title="Resolved tokens" note={`Stack: ${result.stack.join(" → ")}. ${result.issues.length} resolution issue(s).${editedOnly ? ` ${edited.size} token(s) changed by foundation and slot edits.` : ""}`}>
        {editedOnly && !groups.length && <p className="foundation-text" role="status">No tokens are edited. Change a value in Controls on any Foundations story to see it and the tokens that follow it here.</p>}
        {groups.map((prefix) => (
          <details key={prefix} className="tokens" open={editedOnly || prefix === (tokenGroup === "all" ? "semantic.color" : tokenGroup)}>
            <summary>{prefix}</summary>
            <div className="tokens__scroll" role="region" aria-label={`${prefix} tokens`} tabIndex={0}>
            <table className="tokens__table">
              <thead>
                <tr><th scope="col">Token</th><th scope="col">Resolved</th><th scope="col">Alias chain</th><th scope="col">Set</th></tr>
              </thead>
              <tbody>
                {[...result.tokens.values()].filter((t) => t.path.startsWith(prefix + ".") && (!editedOnly || edited.has(t.path))).map((t) => (
                  <tr key={t.path} data-edited={edited.has(t.path) || undefined}>
                    <th scope="row"><code>{t.path}</code></th>
                    <td>
                      {t.type === "color" && typeof t.value === "string" && <span className="tokens__swatch" style={{ background: t.value }} aria-hidden="true" />}
                      <code>{show(t.value)}</code>
                    </td>
                    <td><code>{t.aliasChain.slice(1).join(" → ") || "—"}</code></td>
                    <td>{t.setId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </details>
        ))}
      </FoundationSpecimen>
    );
  },
};

export const Typography: StoryObj = {
  parameters: { uxms: { typographyControls: true } },
  render: (_args, { globals }) => {
    const g = storyGlobals(globals);
    const theme = studio.themes.find((t) => t.id === g.theme) ?? studio.themes[0]!;
    const lang = g.dir === "rtl" ? "ar" : "en";
    const languageKey = lang === "ar" ? "arabic" : "latin";
    const sample = lang === "ar" ? "نص حكيم له سر قاطع وذو شأن عظيم" : "The quick brown fox jumps over the lazy dog";
    const paragraph = lang === "ar"
      ? "تساعد الطباعة الواضحة على قراءة المحتوى وفهمه. يجمع التسلسل البصري والإيقاع المتوازن بين الوضوح والراحة."
      : "Clear typography brings structure and rhythm to every page. A considered hierarchy helps readers find what matters and understand the content.";
    const roles = theme.typography.roles;
    const fontFor = (kind: "expressive" | "informative" | "mono", heading = false) => {
      const setting = kind === "expressive" ? g.fontExpressive : kind === "informative" ? g.fontInformative : "auto";
      const role = heading ? "heading" : kind === "expressive" ? "display" : kind === "informative" ? "body" : "mono";
      const font = studio.fonts.require(roles[role][languageKey]);
      return { label: setting === "auto" ? font.label : setting, family: `var(--uxms-semantic-font-family-${role})` };
    };
    const expressive = fontFor("expressive");
    const informative = fontFor("informative");
    const bodyLineHeight = lang === "ar" ? 1.75 : LINE_HEIGHTS[roles.body?.lineHeight ?? ROLE_LINE_HEIGHTS.body];
    const typeStyles = typographyStylePresets(g.baselineFont, g.typeScale);
    return (
      <FoundationSpecimen globals={globals} tokenCategory="typography" className="foundation-typography" title="Typography" note="Expressive and informative voices. A measured hierarchy, across English and Arabic.">
        <section aria-labelledby="foundation-typefaces-title">
          <h2 className="foundation-type-section-title" id="foundation-typefaces-title">Typefaces</h2>
          <div className="foundation-typeface-grid">
            {[
              { roleLabel: "Expressive", token: lang === "ar" ? "--font-family-ar-expressive" : "--font-family-expressive", ...expressive },
              { roleLabel: "Informative", token: lang === "ar" ? "--font-family-ar-informative" : "--font-family-informative", ...informative },
            ].map((face) => (
              <figure className="foundation-typeface-card" key={face.roleLabel}>
                <div className="foundation-typeface-card__face">
                  <span className="foundation-typeface-card__sample" lang={lang} dir={g.dir} style={{ fontFamily: face.family, fontWeight: 400 }}>{lang === "ar" ? "أب" : "Aa"}</span>
                  <span className="foundation-typeface-card__family">{face.label}</span>
                </div>
                <figcaption>{createElement("typography-token", { token: face.token }, face.roleLabel)}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section className="foundation-type-scale" aria-labelledby="foundation-type-scale-title" lang={lang} dir={g.dir}>
          <h2 className="foundation-type-section-title" id="foundation-type-scale-title">Typescale</h2>
          <dl className="foundation-type-scale-facts">
            <div><dt>Base size</dt><dd>{g.baselineFont}px</dd></div>
            <div><dt>Scale ratio</dt><dd>{scaleRatioLabel(g.typeScale)}</dd></div>
            <div><dt>Body line height</dt><dd>{bodyLineHeight}</dd></div>
          </dl>
          <div className="foundation-type-scale-rows" aria-label={`${lang === "ar" ? "Arabic" : "English"} type styles`}>
            {typeStyles.map((style) => {
              const isEdenHeading = g.theme === "eden-mountain" && /^h[1-6]$/.test(style.variant);
              const font = fontFor(isEdenHeading ? "expressive" : style.fontKind, isEdenHeading);
              const size = Math.min(128, scaleSizePx(g.baselineFont, g.typeScale, style.exponent));
              const weight = g.fontWeights[style.variant] ?? (style.variant.endsWith("-strong") ? strongTypographyWeight(g, studio) : style.weight);
              const sampleText = style.sample === "paragraph" ? paragraph : style.sample === "code" ? "const scale = baseline * ratio;" : style.sample === "label" ? (lang === "ar" ? "عنوان توضيحي" : "FIELD LABEL") : sample;
              return (
                <section className="foundation-type-scale-row" key={style.variant} aria-label={style.label}>
                  <div className="foundation-type-scale-meta">
                    <strong>{createElement("typography-token", { token: `--font-size-${({ body: "p", caption: "small", label: "small", code: "small" } as Record<string, string>)[style.variant] ?? style.variant}` }, style.label)}</strong>
                    <span>{font.label}</span>
                    <span>{size}px</span>
                    <span>Weight {weight}</span>
                    <span>Line height {lang === "ar" ? 1.75 : style.lineHeight}</span>
                  </div>
                  <p className="foundation-type-scale-sample" lang={lang} dir={g.dir} style={{
                    "--foundation-type-size": `var(--font-size-${style.variant})`,
                    "--foundation-type-mobile-max": `${style.mobileMax}px`,
                    fontFamily: font.family,
                    fontWeight: weight,
                    lineHeight: lang === "ar" ? 1.75 : style.lineHeight,
                  } as CSSProperties}>{sampleText}</p>
                </section>
              );
            })}
          </div>
        </section>
      </FoundationSpecimen>
    );
  },
};

function IconsSpecimen({ args, globals, onSelect }: { args: IconGalleryArgs; globals: Record<string, unknown>; onSelect: (name: string) => void }) {
  const result = useResolved(globals);
  return <FoundationSpecimen globals={globals} tokenCategory="icons" title={`${ADAPTERS[args.library]?.label ?? "Icons"} icons`} note="Browse every icon in the selected library. Library style filters native variants; select a card to preview it above in any size. Shared semantic aliases remain available in Controls.">
    <IconGallery {...args} onSelect={onSelect} resolvedSizes={Object.fromEntries(["xs", "sm", "md", "lg", "xl", "2xl", "3xl"].map(size => [size, resolvedCssValue(result, `size.icon.${size}`)]))} />
  </FoundationSpecimen>;
}

export const Icons: StoryObj<IconGalleryArgs> = {
  args: iconGalleryArgs,
  argTypes: {
    ...iconGalleryArgTypes,
    ...slotArgTypes(["xs", "sm", "md", "lg", "xl", "2xl", "3xl"].map(size => `icon-size-${size}`), studio, { category: "Icon sizes" }),
  },
  parameters: { controls: { disable: false } },
  render: function Render(args, { globals }) {
    const [, updateArgs] = useArgs<IconGalleryArgs>();
    return <IconsSpecimen args={args} globals={globals} onSelect={name => updateArgs({ [`${args.library}Icon`]: name })} />;
  },
};

const LOGO_TOKENS = [
  ["semantic.logo.mark", "Symbol color"],
  ["semantic.logo.wordmark", "Wordmark color"],
  ["semantic.logo.size.sm", "Small: compact bars, side navigation"],
  ["semantic.logo.size.md", "Medium: headers"],
  ["semantic.logo.size.lg", "Large: hero, splash and sign-in"],
  ["semantic.logo.min-size", "Smallest mark height"],
  ["semantic.logo.clear-space", "Free space on every side"],
] as const;
const LOGO_SIZE_KEYS: LogoSize[] = ["sm", "md", "lg"];
const LOGO_SIZE_LABELS = { sm: "Small", md: "Medium", lg: "Large" };
const EDEN_LOGOS = {
  lockup: new URL("../../../src/assets/brand/logo-h.svg", import.meta.url).href,
  mark: new URL("../../../src/assets/brand/logomark.svg", import.meta.url).href,
  wordmark: new URL("../../../src/assets/brand/logotype.svg", import.meta.url).href,
};

function downloadSvg(name: string, svg: string) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const Logo: StoryObj<{ logoVariant: LogoVariant; logoTone: LogoTone; logoSize: LogoSize }> = {
  args: { logoVariant: "lockup", logoTone: "brand", logoSize: "lg" },
  argTypes: {
    logoVariant: { name: "Variant", description: "Lockup: symbol and wordmark. Mark: the symbol alone, for tight spaces and icons.", options: ["lockup", "mark"], control: { type: "inline-radio", labels: { lockup: "Lockup", mark: "Mark" } }, table: { category: "Preview" } },
    logoTone: { name: "Tone", description: "Brand uses the logo color tokens. Mono uses one color (the surrounding text color) for media, intent fills and print.", options: ["brand", "mono"], control: { type: "inline-radio", labels: { brand: "Brand", mono: "Mono" } }, if: { global: "uxmsTheme", neq: "eden-mountain" }, table: { category: "Preview" } },
    logoSize: { name: "Size", description: "Logo height from semantic.logo.size; the width follows the proportions.", options: LOGO_SIZE_KEYS, control: { type: "inline-radio", labels: { sm: "S", md: "M", lg: "L" } }, studioOptionTitles: LOGO_SIZE_LABELS, table: { category: "Preview" } },
  },
  parameters: { controls: { disable: false } },
  render: function Render({ logoVariant, logoTone, logoSize }, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path) ?? "";
    const colors = { mark: css("semantic.logo.mark"), wordmark: css("semantic.logo.wordmark") };
    if (storyGlobals(globals).theme === "eden-mountain") {
      return (
        <FoundationSpecimen globals={globals} tokenCategory="logo" title="Logo" note="The supplied Eden Mountain artwork is shown unchanged. Alternate color treatments have not been supplied.">
          <div className="foundation-logo-stage foundation-logo-stage--asset" data-testid="logo-preview">
            <img src={EDEN_LOGOS[logoVariant]} alt={logoVariant === "mark" ? "Eden Mountain logo mark" : "Eden Mountain logo"} style={{ height: css(`semantic.logo.size.${logoSize}`) }} />
          </div>
          <div className="foundation-logo-tiles">
            {([
              ["lockup", "Horizontal logo", "logo-h.svg"],
              ["mark", "Logo mark", "logomark.svg"],
              ["wordmark", "Wordmark", "logotype.svg"],
            ] as const).map(([variant, label, filename]) => (
              <figure className="foundation-logo-tile" key={variant}>
                <div className="foundation-logo-tile__plot foundation-logo-stage--asset">
                  <img src={EDEN_LOGOS[variant]} alt={`Eden Mountain ${label.toLowerCase()}`} />
                </div>
                <figcaption>{label} · <a href={EDEN_LOGOS[variant]} download={filename}>Download SVG</a></figcaption>
              </figure>
            ))}
          </div>
        </FoundationSpecimen>
      );
    }
    return (
      <FoundationSpecimen globals={globals} tokenCategory="logo" title="Logo" note="A placeholder logo, drawn as SVG paths, that every component uses until the client's logo replaces it. Its colors and sizes are tokens, so it follows the palette, light and dark mode and contrast. Give it the brand name as its accessible name, or hide it when text beside it already names the brand.">
        <div className="foundation-logo-stage" data-testid="logo-preview">
          <BrandLogo variant={logoVariant} tone={logoTone} size={logoSize} label="Logoipsum" />
        </div>
        <div className="foundation-logo-tiles">
          <figure className="foundation-logo-tile">
            <div className="foundation-logo-tile__plot"><BrandLogo variant={logoVariant} size="md" label="Logoipsum on the page surface" /></div>
            <figcaption>Brand on the page surface</figcaption>
          </figure>
          <figure className="foundation-logo-tile foundation-logo-tile--dark">
            <DarkSurface>
              <div className="foundation-logo-tile__plot"><BrandLogo variant={logoVariant} size="md" label="Logoipsum on a dark surface" /></div>
            </DarkSurface>
            <figcaption>Brand on a dark surface</figcaption>
          </figure>
          <figure className="foundation-logo-tile foundation-logo-tile--accent">
            <div className="foundation-logo-tile__plot"><BrandLogo variant={logoVariant} tone="mono" size="md" label="Logoipsum on the accent fill" /></div>
            <figcaption>Mono on the accent fill and on media</figcaption>
          </figure>
        </div>
        <div className="foundation-logo-rules">
          <figure className="foundation-logo-rule">
            <div className="foundation-logo-rule__plot"><span className="foundation-logo-clear" style={{ padding: css("semantic.logo.clear-space") }}><BrandLogo size="md" /></span></div>
            <figcaption>Clear space: at least {css("semantic.logo.clear-space")} free on every side.</figcaption>
          </figure>
          <figure className="foundation-logo-rule">
            <div className="foundation-logo-rule__plot"><BrandLogo variant="mark" size={css("semantic.logo.min-size")} /></div>
            <figcaption>Minimum size: the mark at {css("semantic.logo.min-size")} high. Smaller, leave the logo out.</figcaption>
          </figure>
          <figure className="foundation-logo-rule">
            <div className="foundation-logo-rule__plot foundation-logo-rule__plot--sizes">
              {LOGO_SIZE_KEYS.map((size) => <BrandLogo key={size} variant={logoVariant} size={size} />)}
            </div>
            <figcaption>Sizes: {LOGO_SIZE_KEYS.map((size) => `${LOGO_SIZE_LABELS[size]} ${css(`semantic.logo.size.${size}`)}`).join(", ")}.</figcaption>
          </figure>
        </div>
        <ul className="foundation-text foundation-logo-donts" aria-label="Logo misuse">
          <li>Don't stretch, rotate, outline or add effects; scale it only through the size tokens.</li>
          <li>Don't recolor it outside the logo tokens; use Mono on images, intent fills and busy backgrounds.</li>
          <li>Keep it at the start of headers: a logo that links home is expected there.</li>
        </ul>
        <div className="foundation-logo-downloads">
          <Button variant="secondary" size="sm" iconStart="action.download" label="Download lockup SVG" onClick={() => downloadSvg("logo-lockup.svg", logoSvgMarkup({ variant: "lockup", ...colors, title: "Logoipsum" }))} />
          <Button variant="secondary" size="sm" iconStart="action.download" label="Download mark SVG" onClick={() => downloadSvg("logo-mark.svg", logoSvgMarkup({ variant: "mark", ...colors, title: "Logoipsum" }))} />
        </div>
        <div className="tokens__scroll" role="region" aria-label="Logo tokens" tabIndex={0}>
          <table className="tokens__table">
            <thead><tr><th scope="col">Token</th><th scope="col">Value</th><th scope="col">Used for</th></tr></thead>
            <tbody>
              {LOGO_TOKENS.map(([path, use]) => (
                <tr key={path}><th scope="row"><code>{path}</code></th><td>{css(path)}</td><td>{use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </FoundationSpecimen>
    );
  },
};

export const Shapes: StoryObj<SlantPreviewArgs> = {
  args: slantPreviewArgs,
  argTypes: {
    ...Object.fromEntries(["radius", "chamfer", "slant"].flatMap(factor => Object.entries(foundationArgTypes([`grid.${factor}-base`], studio, { category: factor === "radius" ? "Radius" : factor === "chamfer" ? "Chamfer" : "Slant" })))
      .map(([key, type]) => [key, { ...type, studioOrder: 0 }])),
    ...shapeCornerArgTypes,
    ...shapeEdgeArgTypes,
  },
  parameters: { controls: { disable: false }, uxms: { shapeEditor: true, customShapes: true, inspection: false } },
  render: function Render(args, { globals }) {
    const result = useResolved(globals);
    return (
    <FoundationSpecimen globals={globals} tokenCategory="shapes" title="Shapes" note="Build a shape from three factors: Slant leans each edge by a percentage of its height, Chamfer cuts corners diagonally, and Radius rounds them. Their named scales compose; nested shapes keep parallel slanted edges. Existing shapes are preserved while their gallery is hidden.">
      <ShapePreview args={args} result={result} />
    </FoundationSpecimen>
    );
  },
};

const HUES = ["slate", "stone", "blue", "indigo", "teal", "emerald", "gold", "violet", "coral", "red", "amber", "green"] as const;
const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
const SEMANTIC_COLORS = [
  ["Surfaces", ["surface.page", "surface.raised", "surface.sunken", "surface.accent-subtle", "surface.inverse", "surface.glass"]],
  ["Text", ["text.primary", "text.secondary", "text.muted", "text.accent", "text.inverse"]],
  ["Borders and focus", ["border.default", "border.strong", "border.input", "focus.ring"]],
  ["Status", ["danger.bg", "danger.text", "warning.bg", "warning.text", "success.bg", "success.text"]],
] as const;

export const Color: StoryObj<Partial<PaletteControlArgs>> = {
  parameters: {
    controls: { disable: false, include: [...Object.keys(studioColorArgTypes), ...Object.values(studioColorArgTypes).map(type => type.name)] },
  },
  argTypes: studioColorArgTypes,
  render: function Render(args: Partial<PaletteControlArgs>, { globals }) {
    const result = useResolved(globals);
    const config = useStudioConfiguration();
    const css = (path: string) => resolvedCssValue(result, path);
    const seeds = studioPalette(result, config?.foundations);
    const errors = paletteControlErrors(seeds, args);
    const colors = errors.length ? [] : withSemanticRoles(withStudioShades(applyPaletteControls(seeds, args), result), css);
    let gradients: { name: string; css: string; opacity: { step: number; css: string }[] }[] = [];
    if (!errors.length) {
      try {
        const definitions = readGradients(args.color_gradients);
        const sources = paletteGradientSources(colors, seeds, args, STUDIO_SHADE_STEPS);
        const steps = readOpacityScale(args.color_opacity_scale);
        validateGradientSources(definitions, sources, steps);
        gradients = definitions.map(gradient => ({ name: gradient.name, css: gradientCss(gradient, sources), opacity: steps.map(step => ({ step, css: gradientCss(gradient, sources, step) })) }));
      } catch (cause) { errors.push((cause as Error).message); }
    }
    return (
      <FoundationSpecimen globals={globals} tokenCategory="color" title="Color" note="Primitive ramps feed brand and semantic roles; components only reference semantic or component tokens. Switch theme, mode and contrast in the toolbar.">
        {storyGlobals(globals).theme === "eden-mountain" && <section aria-labelledby="eden-brand-reference">
          <h2 id="eden-brand-reference">Brand reference colors</h2>
          <p>Approximate swatches sampled from the supplied guide; official color values are not yet confirmed.</p>
          <ul className="swatch-list">
            {["pine", "sage", "charcoal", "mist"].map(name => <li key={name}>
              <span className="swatch-chip" style={{ background: css(`color.eden-brand.${name}`) }} aria-hidden="true" />
              <code>color.eden-brand.{name}</code>
              <span>{css(`color.eden-brand.${name}`)}</span>
            </li>)}
          </ul>
        </section>}
        {errors.length ? <p role="alert">{errors.join(" ")}</p> : createElement("foundation-color-palette", { colors: JSON.stringify(colors), gradients: JSON.stringify(gradients) })}
        {!errors.length && <p className="semantic-color-note">Semantics preview beneath the primitive they are built from; Aa uses the paired foreground. These previews show token intent, not contrast certification.</p>}
        <details style={{ marginBlockStart: "3rem" }}>
        <summary>Source color bindings</summary>
        <h2 className="specimen__label">Semantic roles</h2>
        <div className="specimen__grid">
          {SEMANTIC_COLORS.map(([group, roles]) => (
            <section key={group} aria-label={group}>
              <h3>{group}</h3>
              <ul className="swatch-list">
                {roles.map((role) => (
                  <li key={role}>
                    <span className="swatch-chip" style={{ background: css(`semantic.color.${role}`) }} aria-hidden="true" />
                    <code>semantic.color.{role}</code>
                    <span>{css(`semantic.color.${role}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <h2 className="specimen__label">Primitive ramps</h2>
        <div className="tokens__scroll" role="region" aria-label="Primitive color ramps" tabIndex={0}>
          <table className="tokens__table ramp-table">
            <thead>
              <tr><th scope="col">Hue</th>{STEPS.map((s) => <th key={s} scope="col">{s}</th>)}</tr>
            </thead>
            <tbody>
              {HUES.map((hue) => (
                <tr key={hue}>
                  <th scope="row">{hue}</th>
                  {STEPS.map((s) => <td key={s}><span className="swatch-chip" style={{ background: css(`color.${hue}.${s}`) }} title={`color.${hue}.${s} ${css(`color.${hue}.${s}`) ?? ""}`} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
      </FoundationSpecimen>
    );
  },
};

export const SpacingAndSizes: StoryObj = {
  name: "Spacing and sizes",
  // Every control is bound to a foundation token (`studioToken`): the Studio store owns the value, so nothing is a story arg.
  argTypes: {
    ...foundationArgTypes(["grid.space-unit"], studio, { category: "Spacing scale" }),
    spacingScale: { name: "Spaces", studioSpacingScale: true, table: { category: "Spacing scale" } },
    ...Object.fromEntries(Object.entries(foundationArgTypes([DENSITY_SHIFT_PATH], studio, { category: "UI density" }))
      .map(([key, type]) => [key, { ...type, studioHideLabel: true, studioCategoryReset: true }])),
    ...DENSITY_OVERRIDE_ARG_TYPES,
  },
  parameters: { controls: { disable: false } },
  render: function Render(_args, { globals }) {
    const result = useResolved(globals);
    const config = useStudioConfiguration();
    const spaceSteps = ["0", ...Object.keys(spacingMultipliers(config?.spacing))];
    const css = (path: string) => resolvedCssValue(result, path);
    const gapExample = governStyle(
      { display: "grid", gap: 16 },
      result,
      { container: { padding: "var(--uxms-semantic-padding-inset-sm-block)" } },
    );
    const gapExampleStyle = gapExample.style as CSSProperties;
    const gapTokenLabels = (gapExample.snaps[0]?.token ?? "").split(" ").filter(Boolean).map(path => {
      const [, , axis, step] = path.split(".");
      return `${axis?.[0]?.toUpperCase()}${axis?.slice(1)} ${step?.toUpperCase()} ${css(path)}`;
    }).join(" · ");
    return (
      <FoundationSpecimen globals={globals} tokenCategory="spacing" title="Spacing and sizes" note="Space X = X × base unit (4px or 8px). Edit a multiplier or add the next space in Controls; pixel values follow automatically. Semantic spacing runs from spacing-3xs to spacing-4xl.">
        <div className="foundation-spacing-preview" aria-label="Live Button and Input specimens" data-testid="spacing-specimens">
          <div className="foundation-spacing-sample" style={{ padding: "var(--uxms-semantic-padding-inset-md-block)" }} data-testid="space-4-sample"><code>space.4</code><strong>{css("space.4")}</strong></div>
          <Button size="sm" label="Small control" />
          <Button size="md" label="Medium control" />
          <Button size="lg" label="Large control" />
          <Input label="Input" placeholder="Medium control" />
        </div>
        <ul className="scale-list" aria-label="Spacing scale (3XS to 4XL)" data-testid="spacing-tshirt-scale">
          {SEMANTIC_SPACING.map(({ name: step, description }) => (
            <li key={step}>
              <code title={description}>spacing-{step}</code>
              <span className="scale-bar" style={{ inlineSize: css(`semantic.spacing.${step}`) }} aria-hidden="true" />
              <span>{css(`semantic.spacing.${step}`)}</span>
            </li>
          ))}
        </ul>
        <ul className="scale-list" aria-label="Spacing primitives">
          {spaceSteps.map((step) => (
            <li key={step}>
              <code>space.{step}</code>
              <span className="scale-bar" style={{ inlineSize: css(`space.${step}`) }} aria-hidden="true" />
              <span>{css(`space.${step}`)}</span>
            </li>
          ))}
        </ul>
        <div className="tokens__scroll" role="region" aria-label="Semantic inset spacing" tabIndex={0}>
          <table className="tokens__table">
            <thead><tr><th scope="col">Semantic inset</th><th scope="col">Value</th></tr></thead>
            <tbody>
              {["space.inset.sm", "space.inset.md", "space.inset.lg"].map((p) => (
                <tr key={p}><th scope="row"><code>semantic.{p}</code></th><td>{css(`semantic.${p}`)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Inline and stack gaps</h2>
        <p>Gaps derive from the same Space grid. Inline gaps separate side-by-side items; Stack gaps separate vertically arranged items. The layout generator selects the token from the layout axis.</p>
        <div className="tokens__scroll" role="region" aria-label="Semantic gap tokens" tabIndex={0}>
          <table className="tokens__table" data-testid="semantic-gap-scale">
            <thead><tr><th scope="col">Token</th><th scope="col">Value</th><th scope="col">Use</th></tr></thead>
            <tbody>{Object.entries(GAP_TAXONOMY).flatMap(([axis, steps]) => steps.map(({ step, description }) => {
              const path = `semantic.gap.${axis}.${step}`;
              return <tr key={path}><th scope="row"><code>{path}</code></th><td>{css(path)}</td><td>{description}</td></tr>;
            }))}</tbody>
          </table>
        </div>
        <p data-testid="gap-containment-result">Requested gap: 16px · Container inset: {css("semantic.padding.inset-sm.block")} · Applied: {gapTokenLabels}</p>
        <div className="foundation-spacing-preview foundation-gap-preview" aria-label="Gap containment example" data-testid="gap-containment-example">
          <div className="foundation-spacing-sample foundation-gap-example" style={{ ...gapExampleStyle, padding: "var(--uxms-semantic-padding-inset-sm-block)", gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            <span className="foundation-gap-example__item">Item 1</span>
            <span className="foundation-gap-example__item">Item 2</span>
            <span className="foundation-gap-example__item">Item 3</span>
            <span className="foundation-gap-example__item">Item 4</span>
          </div>
        </div>
        <h2>Global UI Density</h2>
        <p>Density shifts semantic padding and inset one consecutive Space index and moves Small, Medium and Large control heights one step on the size.control scale. Each state (Compact, Default, Relaxed) sets Small, Medium and Large height and horizontal padding: Auto follows the system math, and an override picks a grid value on that state's side of Default (Compact smaller, Relaxed larger); reset returns to Auto. Below 768px, Compact keeps Buttons, Inputs and Checkboxes at least 48px tall.</p>
        <p data-testid="density-result">Density: <strong>{DENSITY_SHIFT_LABELS[String(result.tokens.get(DENSITY_SHIFT_PATH)?.value ?? 0)] ?? "Default"}</strong> · Control heights: {css("semantic.size.control.sm")} / {css("semantic.size.control.md")} / {css("semantic.size.control.lg")} · Horizontal padding: {css("semantic.padding.squish-sm.inline-start")} / {css("semantic.padding.squish-md.inline-start")} / {css("semantic.padding.squish-lg.inline-start")} · Medium button padding: {css("semantic.padding.squish-md.block")} block, {css("semantic.padding.squish-md.inline-start")} inline · Mobile touch target: {css("semantic.size.touch-target-min") === "0px" ? "control height" : `at least ${css("semantic.size.touch-target-min")}`}</p>
        <div className="foundation-spacing-preview" aria-label="Density specimens" data-testid="density-specimens">
          <Button size="sm" label="Small" />
          <Button size="md" label="Medium" />
          <Button size="lg" label="Large" />
          <Input label="Input" placeholder="Medium" />
          <Checkbox label="Checkbox" />
        </div>
        <h2>Structural padding</h2>
        <p>Padding derives from the spacing grid: Inset contains, Squish balances text, Stretch supports scanning, and optical offsets reduce the icon side by one primitive step. Start and end mirror in RTL.</p>
        <div className="foundation-spacing-preview" aria-label="Optically balanced controls" data-testid="padding-optical-specimens">
          <Button><Icon name="action.add" /> Leading icon</Button>
          <Button label="Trailing icon" iconEnd="action.arrow-forward" />
          <Button label="Both icons" iconStart="action.add" iconEnd="action.arrow-forward" />
          <Input label="Search" iconStart="action.search" placeholder="Leading icon" />
        </div>
        <div className="tokens__scroll" role="region" aria-label="Structural padding tokens" tabIndex={0}>
          <table className="tokens__table" data-testid="padding-archetypes">
            <thead><tr><th scope="col">Archetype</th><th scope="col">Block</th><th scope="col">Inline start</th><th scope="col">Inline end</th></tr></thead>
            <tbody>{Object.keys(PADDING_PATTERNS).filter(name => name !== "inset-none" && !name.includes("both") && !/-icon-.*-(?:sm|lg)$/.test(name)).map(name => (
              <tr key={name}><th scope="row"><code>padding-{name}</code></th>{PADDING_AXES.map(axis => <td key={axis}>{css(`semantic.padding.${name}.${axis}`)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </FoundationSpecimen>
    );
  },
};

export const BordersAndOpacity: StoryObj = {
  name: "Borders and opacity",
  argTypes: {
    ...foundationArgTypes(BORDER_PATHS, studio, { category: "Border widths", labels: { "border.width.thin": "Hairline", "border.width.medium": "Thin", "border.width.thick": "Thick" } }),
    ...slotArgTypes(["overlay-opacity"], studio, { category: "Opacity roles" }),
    ...foundationArgTypes(OPACITY_PATHS, studio, { category: "Opacity scale" }),
  },
  parameters: { controls: { disable: false } },
  render: function Render(_args, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path);
    return (
      <FoundationSpecimen globals={globals} tokenCategory="borders" title="Borders and opacity" note="A static border scale: Hairline 1px for most components, Thin 2px, Thick 4px for focus rings and active states. Opacity is locked to scrims, skeletons and media overlays; disabled controls remap to the Neutral scale instead of fading.">
        <div className="foundation-border-preview" aria-label="Live border, overlay and disabled specimens" data-testid="border-specimens">
          {["thin", "medium", "thick"].map((width) => (
            <div key={width} className="foundation-border-box" data-testid={`border-${width}-sample`} style={{ borderWidth: css(`border.width.${width}`) }}><code>border.width.{width}</code><strong>{css(`border.width.${width}`)}</strong></div>
          ))}
          <div className="foundation-overlay-sample" data-testid="overlay-sample">
            <Card elevation="elevation.none" media={false} padding="spacing.sm" titleLevel="h2" eyebrow="Overlay" title="Card under a scrim">{css("semantic.opacity.overlay")} overlay opacity</Card>
            <span className="foundation-overlay-scrim" data-testid="overlay-scrim" style={{ opacity: css("semantic.opacity.overlay") }} aria-hidden="true" />
          </div>
          <div className="foundation-disabled-sample"><Button label="Enabled" /><Button label="Disabled" disabled /></div>
        </div>
        <ul className="scale-list" aria-label="Border widths">
          {BORDER_WIDTHS.map((w) => (
            <li key={w}>
              <code>border.width.{w}</code>
              <span className="border-sample" style={{ borderBlockEndWidth: css(`border.width.${w}`) }} aria-hidden="true" />
              <span>{css(`border.width.${w}`)}</span>
            </li>
          ))}
        </ul>
        <ul className="opacity-row" aria-label="Opacity scale">
          {OPACITY_STEPS.map((o) => (
            <li key={o}>
              <span className="opacity-sample" style={{ opacity: css(`opacity.${o}`) }} aria-hidden="true" />
              <code>{o}%</code>
            </li>
          ))}
        </ul>
      </FoundationSpecimen>
    );
  },
};

const SHADOW_STEP_PATHS = [1, 2, 3, 4, 5].map((level) => `shadow.level-${level}`);
const SHADOW_STEP_LABELS = Object.fromEntries(SHADOW_STEP_PATHS.map((path, at) => [path, `Level ${at + 1}`]));
const DURATION_PATHS = ["duration.fast", "duration.base", "duration.slow"];
const DURATION_LABELS = { "duration.fast": "Fast", "duration.base": "Standard", "duration.slow": "Slow" };
const EASING_PATHS = ["easing.out", "easing.in", "easing.linear"];
const EASING_LABELS = { "easing.out": "Ease-out (entering)", "easing.in": "Ease-in (exiting)", "easing.linear": "Linear (loaders)" };

export const Elevation: StoryObj<{ elevationPreview: string }> = {
  args: { elevationPreview: "shadow.level-3" },
  argTypes: {
    elevationPreview: { name: "Elevation sample", options: ELEVATION_CHOICES.map(([path]) => path), control: { type: "select", labels: Object.fromEntries(ELEVATION_CHOICES) }, studioFloatingDropdown: true, table: { category: "Preview" } },
    ...foundationArgTypes(SHADOW_STEP_PATHS, studio, { category: "Elevation levels", labels: SHADOW_STEP_LABELS }),
    ...slotArgTypes(["surface-elevation"], studio, { category: "Surface elevation" }),
  },
  parameters: { controls: { disable: false } },
  render: function Render({ elevationPreview }, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path);
    const dark = storyGlobals(globals).mode === "dark";
    return (
      <FoundationSpecimen globals={globals} tokenCategory="elevation" title="Elevation" note={dark
        ? "Dark mode: elevation is surface lightness, not shadow. Each level is a lighter surface than the page; shadow inputs are disabled."
        : "Five elevation levels. Shadows use the near-black anchor at 5–15% opacity; edit Y offset, blur and spread in Controls. Surface elevation chooses which level raised surfaces such as Card use."}>
        <ul className="elevation-grid" aria-label="Dark mode elevation surfaces" data-testid="elevation-surfaces" hidden={!dark}>
          {[1, 2, 3, 4, 5].map((level) => (
            <li key={level} style={{ background: css(`semantic.color.surface.level-${level}`), color: css("semantic.color.text.primary") }}>
              <strong>Level {level}</strong>
              <code>{css(`semantic.color.surface.level-${level}`)}</code>
            </li>
          ))}
        </ul>
        <div className="foundation-elevation-card" data-testid="elevation-card">
          <Card media={false} eyebrow="Raised surface" title="Raised Card">
            It uses semantic.shadow.raised. Edit a shadow step or change Surface elevation and it follows.
          </Card>
          <code>{css("semantic.shadow.raised")}</code>
        </div>
        <div className="foundation-elevation-preview" style={{ boxShadow: css(elevationPreview) }}>
          <strong>{ELEVATION_CHOICES.find(([path]) => path === elevationPreview)?.[1]}</strong>
          <code>{elevationPreview}</code>
        </div>
        <ul className="elevation-grid" aria-label="Elevation steps">
          {ELEVATION_CHOICES.map(([path, label]) => (
            <li key={path} data-selected={elevationPreview === path || undefined} data-token={path} style={{ boxShadow: css(path) }}>
              <strong>{label}</strong>
              <code>{path}</code>
            </li>
          ))}
        </ul>
      </FoundationSpecimen>
    );
  },
};

/** True while motion should not play: the toolbar forces it, or the system asks for it while the toolbar follows the system. */
function useReducedMotion(preference: string) {
  const [system, setSystem] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystem(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return preference === "reduce" || (preference !== "no-preference" && system);
}

export const Motion: StoryObj<{
  durationPreview: string; easingPreview: string; motionPreview: typeof MOTION_PREVIEWS[number]["id"];
  springPreview: string; springEngine: "physics" | "web"; initialVelocity: number; customTransitionTiming: boolean;
}> = {
  args: {
    durationPreview: "semantic.motion.duration.base", easingPreview: "semantic.motion.easing",
    motionPreview: "spring", springPreview: springPath("expressive", "default", "spatial"),
    springEngine: "physics", initialVelocity: 0, customTransitionTiming: false,
  },
  argTypes: {
    motionPreview: { name: "Preview", options: MOTION_PREVIEWS.map(tab => tab.id), control: { type: "select", labels: Object.fromEntries(MOTION_PREVIEWS.map(tab => [tab.id, tab.label])) }, studioFloatingDropdown: true, table: { category: "Preview" } },
    springPreview: { name: "Spring", options: SPRING_PREVIEWS.map(s => s.path), control: { type: "select", labels: Object.fromEntries(SPRING_PREVIEWS.map(s => [s.path, `${s.scheme} / ${s.speed} / ${s.style}`])) }, studioFloatingDropdown: true, studioSearchableDropdown: true, if: { arg: "motionPreview", eq: "spring" }, table: { category: "Preview" } },
    springEngine: { name: "Engine", options: ["physics", "web"], control: { type: "inline-radio", labels: { physics: "Physics", web: "Web curve" } }, if: { arg: "motionPreview", eq: "spring" }, table: { category: "Preview" } },
    initialVelocity: { name: "Initial velocity", description: "Physics/spatial preview only: progress per second, with unit mass. Not a saved token. Effects always start at zero velocity; Web curve does not use velocity.", control: { type: "number", min: -10, max: 10, step: 0.1 }, if: { arg: "motionPreview", eq: "spring" }, table: { category: "Preview" } },
    customTransitionTiming: { name: "Custom timing", description: "Use the selected duration/easing for all patterns instead of each demo's recommended pairing.", control: "boolean", if: { arg: "motionPreview", eq: "transitions" }, table: { category: "Preview" } },
    durationPreview: { name: "Duration", options: MOTION_DURATIONS, control: { type: "select", labels: { ...MOTION_DURATION_LABELS, ...Object.fromEntries(STUDIO_MOTION_TOKENS.filter(t => t.group === "Duration scale").map(t => [t.path, t.label])) } }, studioFloatingDropdown: true, studioSearchableDropdown: true, studioOptionTokens: Object.fromEntries(MOTION_DURATIONS.map((path) => [path, path])), if: { arg: "motionPreview", neq: "spring" }, table: { category: "Preview" } },
    easingPreview: { name: "Easing", options: MOTION_EASINGS, control: { type: "select", labels: { ...MOTION_EASING_LABELS, ...Object.fromEntries(STUDIO_MOTION_TOKENS.filter(t => t.group === "Easing curves").map(t => [t.path, t.label])) } }, studioFloatingDropdown: true, studioSearchableDropdown: true, studioOptionTokens: Object.fromEntries(MOTION_EASINGS.map((path) => [path, path])), if: { arg: "motionPreview", neq: "spring" }, table: { category: "Preview" } },
    ...STUDIO_MOTION_ARG_TYPES,
    ...foundationArgTypes(DURATION_PATHS, studio, { category: "Durations", labels: DURATION_LABELS }),
    ...foundationArgTypes(EASING_PATHS, studio, { category: "Easing", labels: EASING_LABELS }),
    ...foundationArgTypes(["semantic.motion.distance"], studio, { category: "Motion", labels: { "semantic.motion.distance": "Slide distance" } }),
  },
  parameters: { controls: { disable: false }, docs: { documentation: {
    summary: "Motion defines how the interface responds and connects states. Four tabs group 16 duration steps, 10 easing curves, 12 spring presets and six interactive transition patterns. Illustrated main previews and contextual UI scenes show motion in use. Descriptions beneath cards explain usage; live token properties remain on hover/focus. Existing product defaults are unchanged.",
    usage: "Choose Springs, Durations, Easing or Transitions in the canvas tabs or Controls Preview; both stay in sync. Narrow canvases use a category selector. Hover/focus samples a tile and reveals live properties without selecting it. Click, tap, Enter or Space selects a Spring, Duration or Easing card and replays the main preview; the corresponding Controls choice and Selected marker stay synchronized. Selecting the same card replays it. Selection never edits tokens and preserves the other timing choice and spring engine/velocity. Repeated Spring/Duration guidance is grouped above the gallery; unique usage descriptions remain visible. Escape dismisses properties without moving focus. Transitions remain independent and return on leave/blur. Web curve uses the separate timed spring pair; Custom timing uses the selected duration/easing for transitions. Save changes persists token edits; inline reset removes an override. Tab changes preserve edits. Expand How to use motion for CSS and existing product defaults.",
    accessibility: "Tiles have full accessible names, associated visible usage descriptions, keyboard activation and hoverable, Escape-dismissible property tooltips. Illustrations are decorative and use theme tokens without external image requests. Reduced motion (toolbar or OS) cancels active animations and uses static states. Effects do not overshoot; skeletons never loop indefinitely. Responsive and RTL geometry are supported. These demonstrations do not certify downstream application transitions or screen-reader behavior.",
    notes: "Tokens use motion.studio.* and the existing DTCG number, duration and cubicBezier types. Springs group damping-ratio/stiffness and a separate timed approximation. Physics uses unit mass; velocity only affects the spatial preview. Timed curves cannot reproduce interruption or gesture behavior. Emphasized and Standard intentionally share a web curve. Use var(--uxms-motion-studio-duration-medium2) with var(--uxms-motion-studio-easing-standard) in CSS; honor prefers-reduced-motion. Existing components keep their current role bindings until explicitly adopted. Earlier saved motion edits migrate automatically; no schema change is required.",
  } } },
  render: function Render({ durationPreview, easingPreview, motionPreview, springPreview, springEngine, initialVelocity, customTransitionTiming }, { globals, id }) {
    const result = useResolved(globals);
    const css = (path: string) => {
      const value = resolvedCssValue(result, path);
      if (value === undefined) throw new Error(`Missing motion token: ${path}`);
      return value;
    };
    const g = storyGlobals(globals);
    const reduced = useReducedMotion(g.motion);
    const spring = SPRING_PREVIEWS.find(s => s.path === springPreview);
    const [selectionReplay, setSelectionReplay] = useState(0);
    const selectPreset = (path: string) => {
      const arg = motionPreview === "spring" ? "springPreview" : motionPreview === "duration" ? "durationPreview" : "easingPreview";
      addons.getChannel().emit(UPDATE_STORY_ARGS, { storyId: id, updatedArgs: { [arg]: path } });
      setSelectionReplay(previous => previous + 1);
    };
    if (motionPreview === "spring" && !spring) throw new Error(`Unknown spring preview: ${springPreview}`);
    return (
      <FoundationSpecimen globals={globals} tokenCategory="motion" title="Motion" note="Purposeful movement gives feedback and connects related surfaces. Choose a tab to explore its preview and live tokens; the matching Controls stay in sync.">
        <MotionTabs value={motionPreview} onChange={motionPreview => addons.getChannel().emit(UPDATE_STORY_ARGS, { storyId: id, updatedArgs: { motionPreview } })}>
          {motionPreview === "spring" && spring && <SpringPreview css={css} scheme={spring.scheme} speed={spring.speed} style={spring.style} engine={springEngine} velocity={initialVelocity} reduced={reduced} rtl={g.dir === "rtl"} selectionReplay={selectionReplay} />}
          {(motionPreview === "duration" || motionPreview === "easing") && <MotionTimingPreview mode={motionPreview} duration={css(durationPreview)} easing={css(easingPreview)} distance={css("semantic.motion.distance")} reduced={reduced} rtl={g.dir === "rtl"} selectionReplay={selectionReplay} />}
          {motionPreview === "transitions"
            ? <MotionPatterns css={css} reduced={reduced} rtl={g.dir === "rtl"} duration={customTransitionTiming ? css(durationPreview) : undefined} easing={customTransitionTiming ? css(easingPreview) : undefined} />
            : <MotionTokenGallery category={motionPreview} css={css} reduced={reduced} rtl={g.dir === "rtl"}
              selectedPath={motionPreview === "spring" ? springPreview : motionPreview === "duration" ? durationPreview : easingPreview} onSelect={selectPreset} />}
        </MotionTabs>
        <details className="tokens">
          <summary>How to use motion</summary>
        <h2 className="foundation-subhead">How to use motion</h2>
        <ol className="foundation-text">
          <li>Choose Springs, Durations, Easing or Transitions using the tabs or Controls Preview. Preview choices do not change product tokens.</li>
          <li>Hover or focus a tile to sample its motion and inspect live properties. Click, tap, Enter or Space selects a Spring, Duration or Easing card, replays the main preview and synchronizes Controls without editing tokens. The selected card is marked; activating it again replays. Escape dismisses properties. Transition patterns remain independent and return on leave or blur.</li>
          <li>Select a spring or a duration/easing pair. Edit the matching token fields and press Enter or blur, then hover the preview to see the result. Invalid values stay as drafts.</li>
          <li>Save changes to keep edits. Inline reset restores the inherited value. Token specimens update immediately.</li>
          <li>Open Documentation in the addon panel (under Addons if hidden) for usage, accessibility and implementation notes.</li>
        </ol>
        <h2 className="foundation-subhead">Use tokens in a component</h2>
        <p className="foundation-text">Use duration and easing variables together for finite CSS transitions. Spring damping/stiffness need a physics engine; they cannot be passed directly to CSS transition. Always provide a reduced-motion state.</p>
        <pre className="studio-motion-code"><code>{`.example {\n  transition: transform var(--uxms-motion-studio-duration-medium2)\n    var(--uxms-motion-studio-easing-standard);\n}\n@media (prefers-reduced-motion: reduce) {\n  .example { transition: none; }\n}`}</code></pre>
        <h2 className="foundation-subhead">Existing product defaults (unchanged)</h2>
        <div className="tokens__scroll" role="region" aria-label="Motion tokens" tabIndex={0}>
          <table className="tokens__table">
            <thead><tr><th scope="col">Token</th><th scope="col">Value</th><th scope="col">Used for</th></tr></thead>
            <tbody>
              {[
                ["duration.instant", "No transition"],
                ["semantic.motion.duration.fast", "Micro-interactions: hover, press"],
                ["semantic.motion.duration.base", "Component entries: dialogs opening"],
                ["semantic.motion.duration.slow", "Page transitions"],
                ["semantic.motion.easing", "Entering items (ease-out)"],
                ["semantic.motion.easing-exit", "Exiting items (ease-in)"],
                ["semantic.motion.easing-linear", "Loaders and spinners only"],
                ["semantic.motion.distance", "Slide distance"],
              ].map(([path, use]) => (
                <tr key={path}><th scope="row"><code>{path}</code></th><td>{css(path!)}</td><td>{use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
      </FoundationSpecimen>
    );
  },
};

export const BreakpointsAndLayers: StoryObj = {
  name: "Breakpoints and layers",
  argTypes: {
    ...foundationArgTypes(LAYER_PATHS, studio, { category: "Layer order" }),
    ...foundationArgTypes(BREAKPOINT_PATHS, studio, { category: "Breakpoints", description: BREAKPOINT_NOTE }),
  },
  parameters: { controls: { disable: false } },
  render: function Render(_args, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path);
    return (
      <FoundationSpecimen globals={globals} tokenCategory="layers" title="Breakpoints and layers" note="Layers are named tiers, never raw z-index values: Z-0 canvas, Z-100 elevated surfaces, Z-200 navigation and app bars, Z-300 overlays, modals and bottom sheets, Z-400 toasts and tooltips.">
        <p className="foundation-text" data-testid="breakpoint-note">{BREAKPOINT_NOTE}</p>
        <ul className="scale-list" aria-label="Breakpoints">
          {BREAKPOINTS.map((bp) => (
            <li key={bp}>
              <code>breakpoint.{bp}</code>
              <span className="scale-bar" style={{ inlineSize: `calc(${css(`breakpoint.${bp}`)} / 5)` }} aria-hidden="true" />
              <span>{css(`breakpoint.${bp}`)} and wider</span>
            </li>
          ))}
        </ul>
        <div className="foundation-layer-preview" role="img" aria-label="Layer stack preview">
          {LAYERS.map((layer, index) => (
            <span key={layer} className="foundation-layer-preview__item"
              style={{ zIndex: Number(css(`semantic.layer.${layer}`)), insetBlockStart: `${index * 26}px`, insetInlineStart: `${index * 22}px` }}>{layer}</span>
          ))}
        </div>
        <ol className="layer-stack" aria-label="Stacking layers, lowest first">
          {LAYERS.map((layer, index) => (
            <li key={layer} style={{ marginInlineStart: `${index * 12}px` }}>
              <code>semantic.layer.{layer}</code> <span>z-index {css(`semantic.layer.${layer}`)}</span>
            </li>
          ))}
        </ol>
      </FoundationSpecimen>
    );
  },
};

export const Layout: StoryObj = {
  name: "Layout",
  render: function Render(_args, { globals }) {
    return (
      <FoundationSpecimen
        globals={globals}
        tokenCategory="grid"
        title="Layout"
        note="Layout is behaviour, not a separate kind of component. Choose a one-dimensional pattern for related content, then use a responsive grid and a semantic container for page structure. Gaps resolve through the spacing scale; breakpoints and grid spans come from Foundations."
      >
        <div style={{ display: "grid", gap: "var(--uxms-semantic-gap-stack-lg)", minInlineSize: 0 }}>
          <section aria-labelledby="layout-one-axis" style={{ display: "grid", gap: "var(--uxms-semantic-gap-stack-md)", minInlineSize: 0 }}>
            <div>
              <h2 id="layout-one-axis">One axis, one rule</h2>
              <p>Use the smallest layout behaviour that matches the content; direction and gap are available as Controls when the component supports them.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))", gap: "var(--uxms-semantic-gap-inline-md)", minInlineSize: 0 }}>
              <div style={{ minInlineSize: 0, padding: "var(--uxms-semantic-padding-inset-sm-block)", border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)", background: "var(--uxms-semantic-color-surface-raised)" }}>
                <h3>Stack</h3>
                <Stack gap="spacing.xs">
                  <span>Heading</span>
                  <span>Supporting text</span>
                  <Button appearance="outline" size="sm" label="Action" />
                </Stack>
                <p>Vertical sequence; content stays in reading order.</p>
              </div>
              <div style={{ minInlineSize: 0, padding: "var(--uxms-semantic-padding-inset-sm-block)", border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)", background: "var(--uxms-semantic-color-surface-raised)" }}>
                <h3>Inline</h3>
                <Inline gap="spacing.xs">
                  <Button appearance="outline" size="sm" label="Back" />
                  <Button appearance="outline" size="sm" label="Continue" />
                  <Button appearance="ghost" size="sm" label="Cancel" />
                </Inline>
                <p>One row in the reading direction; wraps rather than overflowing.</p>
              </div>
              <div style={{ minInlineSize: 0, padding: "var(--uxms-semantic-padding-inset-sm-block)", border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)", background: "var(--uxms-semantic-color-surface-raised)" }}>
                <h3>Cluster</h3>
                <Cluster gap="spacing.xs">
                  {["Brand", "Design", "Review", "Published", "Archived"].map((label) => <Badge key={label} label={label} />)}
                </Cluster>
                <p>Related items wrap into balanced rows, such as tags or filters.</p>
              </div>
            </div>
          </section>
          <section aria-labelledby="layout-responsive-structure" style={{ display: "grid", gap: "var(--uxms-semantic-gap-stack-md)", minInlineSize: 0 }}>
            <div>
              <h2 id="layout-responsive-structure">Responsive structure</h2>
              <p>Use semantic widths and minimum item sizes. The grid changes column count as space changes; the container never needs a fixed pixel width.</p>
            </div>
            <Container containerWidth="lg" padding="spacing.sm" style={{ border: "1px dashed var(--uxms-semantic-color-border-default)", borderRadius: "var(--uxms-semantic-radius-surface)" }}>
              <LayoutGrid minItemWidth="sm" gap="spacing.sm">
                {["Overview", "Activity", "Resources"].map((label) => (
                  <div key={label} style={{ minInlineSize: 0, padding: "var(--uxms-semantic-padding-inset-sm-block)", borderRadius: "var(--uxms-semantic-radius-control)", background: "var(--uxms-semantic-color-surface-sunken)" }}>
                    {label}
                  </div>
                ))}
              </LayoutGrid>
            </Container>
          </section>
          <section aria-labelledby="layout-composite-controls">
            <h2 id="layout-composite-controls">The same rules in composite Controls</h2>
            <p>Button groups expose Direction and token-backed Gap. Other composites expose only the layout choices they actually support; fixed accessibility and responsive behaviours are not optional controls.</p>
            <ButtonGroup label="Calendar actions" axis="horizontal" gap="spacing.xs">
              <Button appearance="outline" size="sm" label="Previous" />
              <Button appearance="outline" size="sm" label="Today" />
              <Button appearance="outline" size="sm" label="Next" />
            </ButtonGroup>
          </section>
        </div>
      </FoundationSpecimen>
    );
  },
};

const GRID_SKELETON: ReadonlyArray<{ size: LayoutSize; label: string }> = [
  { size: "full-width", label: "Page header" },
  { size: "small", label: "KPI" },
  { size: "small", label: "KPI" },
  { size: "small", label: "KPI" },
  { size: "small", label: "KPI" },
  { size: "large", label: "Ledger" },
  { size: "medium", label: "Activity" },
  { size: "half", label: "Chart" },
  { size: "half", label: "Chart" },
  { size: "full-bleed", label: "Hero media / footer" },
];
const LEDGER_ROWS = [["Opening balance", "12,480.00"], ["Payments received", "3,215.50"], ["Fees", "−42.75"], ["Closing balance", "15,652.75"]] as const;

export const Grid: StoryObj = {
  name: "Grid",
  render: function Render(_args, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path);
    const queries = layoutMediaQueries(result);
    const desktop = useMediaQuery(queries.desktop!);
    const tablet = useMediaQuery(queries.tablet!);
    const viewport: LayoutViewport = desktop ? "desktop" : tablet ? "tablet" : "mobile";
    const columns = MACRO_GRID[viewport].columns;
    const sheet = useMemo(() => [
      compileMacroGridCss(result, ".foundation-macro-grid"),
      compileMicroGrid({ content: "form", columns: 3, rowGap: "field" }, result, ".foundation-micro-form").css,
      compileMicroGrid({ content: "ledger", columns: ["minmax(0, 1fr)", "minmax(0, 1fr)"], rowGap: "label" }, result, ".foundation-micro-ledger").css,
    ].join("\n"), [result]);
    return (
      <FoundationSpecimen globals={globals} tokenCategory="grid" title="Grid" note="Containers never take pixel widths. Assign a semantic size token and the compiler snaps it to 12 columns on desktop, 8 on tablet and 4 on mobile, with margins and gutters from the spacing and Inline gap tokens. Inside a container, multi-row data uses a CSS grid that stacks to one column on mobile.">
        <style>{sheet}</style>
        <p data-testid="grid-viewport">Active: <strong>{MACRO_GRID[viewport].label}</strong> · {columns} columns · margins {css(layoutMarginPath(viewport))} (spacing-{MACRO_GRID[viewport].margin}) · gutters {css(layoutGutterPath(viewport))} (gap-inline-{MACRO_GRID[viewport].gutter}) · max width {css(LAYOUT_MAX_WIDTH_PATH)}</p>
        <h2>Macro grid</h2>
        <p>Resize the canvas: spans follow the collapse matrix below. Size Half and Medium stack full-width on mobile; Full-bleed bypasses the outer margins and is vetoed on forms and data.</p>
        <div className="foundation-grid-frame" data-testid="macro-grid-example">
          <div className="foundation-macro-grid foundation-grid-guides" aria-hidden="true">
            {Array.from({ length: columns }, (_, index) => <span key={index} />)}
          </div>
          <div className="foundation-macro-grid" aria-label="Dashboard skeleton placed by size tokens" role="group">
            {GRID_SKELETON.map(({ size, label }, index) => {
              const { spans, attributes } = layoutPlacement(size);
              return (
                <div key={index} {...attributes} className="foundation-grid-cell">
                  <strong>{label}</strong>
                  <code>size-{size} · {spans[viewport]}/{columns}</code>
                </div>
              );
            })}
          </div>
        </div>
        <h2>Responsive collapse matrix</h2>
        <div className="tokens__scroll" role="region" aria-label="Semantic size tokens" tabIndex={0}>
          <table className="tokens__table" data-testid="layout-size-matrix">
            <thead><tr><th scope="col">Semantic token</th>{LAYOUT_VIEWPORTS.map(item => <th key={item} scope="col" aria-current={item === viewport || undefined}>{MACRO_GRID[item].label} · {MACRO_GRID[item].columns}</th>)}</tr></thead>
            <tbody>{LAYOUT_SIZES.map(({ size, rule }) => (
              <tr key={size}><th scope="row" className="foundation-grid-token"><code>size-{size}</code><span>{rule}</span></th>{LAYOUT_VIEWPORTS.map(item => <td key={item}>{css(layoutSpanPath(size, item))}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
        <h2>Micro grid</h2>
        <p>Forms, tables and ledgers align on a localized CSS grid with fluid tracks; flexbox is reserved for one-dimensional rhythm such as an icon beside text. Columns use gap-inline-md, stacked fields gap-stack-md and label-to-value gap-stack-sm. Above two columns, the grid collapses to one column below the tablet breakpoint.</p>
        <div className="foundation-micro-examples">
          <form className="foundation-micro-card foundation-micro-form" aria-label="Three-column form" data-testid="micro-grid-form" onSubmit={event => event.preventDefault()}>
            <Input label="First name" />
            <Input label="Last name" />
            <Input label="Email" />
          </form>
          <dl className="foundation-micro-card foundation-micro-ledger" aria-label="Ledger summary" data-testid="micro-grid-ledger">
            {LEDGER_ROWS.flatMap(([term, amount]) => [<dt key={`${term}-t`}>{term}</dt>, <dd key={`${term}-d`}>{amount}</dd>])}
          </dl>
        </div>
      </FoundationSpecimen>
    );
  },
};

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    setMatches(list.matches);
    const onChange = () => setMatches(list.matches);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

export const AccessibilityAndContext: StoryObj = {
  name: "Focus, motion and context",
  argTypes: foundationArgTypes(FOCUS_PATHS, studio, { category: "Focus ring" }),
  parameters: { controls: { disable: false } },
  render: function Render(_args, { globals }) {
    const result = useResolved(globals);
    const css = (path: string) => resolvedCssValue(result, path);
    const g = storyGlobals(globals);
    const systemReduce = useMediaQuery("(prefers-reduced-motion: reduce)");
    const systemMore = useMediaQuery("(prefers-contrast: more)");
    const motionOff = g.motion === "reduce" || (g.motion === "system" && systemReduce);
    const context: Array<[string, string, string]> = [
      ["data-uxms-theme", g.theme, "Theme recipe compiled into scoped CSS variables"],
      ["data-uxms-mode", g.mode, "Light or dark semantic colour set"],
      ["data-uxms-density", g.density, "Spacing and control-size scale"],
      ["dir", g.dir, "Reading direction; logical CSS and mirrored icons follow it"],
      ["data-uxms-motion", g.motion, motionOff ? "Motion is off: every duration resolves to 0" : "Motion is on"],
      ["data-uxms-contrast", g.contrast, g.contrast === "more" || (g.contrast === "system" && systemMore) ? "High-contrast colour overrides active" : "Standard contrast"],
    ];
    return (
      <FoundationSpecimen globals={globals} tokenCategory="accessibility" title="Focus, motion and context" note="The context bridge passes theme, mode, direction, motion and contrast to every component through one provider; Global UI Density is a saved foundation. Focus and reduced-motion helpers are shared by all components.">
        <h2 className="foundation-subhead">Context bridge</h2>
        <div className="tokens__scroll" role="region" aria-label="Runtime context" tabIndex={0}>
          <table className="tokens__table">
            <thead><tr><th scope="col">Provider attribute</th><th scope="col">Current value</th><th scope="col">Effect</th></tr></thead>
            <tbody>
              {context.map(([attr, value, effect]) => (
                <tr key={attr}><th scope="row"><code>{attr}</code></th><td>{value}</td><td>{effect}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2 className="foundation-subhead">Focus ring</h2>
        <p className="foundation-text">Every interactive component draws the same <code>:focus-visible</code> ring: {css("semantic.focus.width")} wide, offset {css("semantic.focus.offset")}, colour <code>semantic.color.focus.ring</code>. Press Tab to move through the live examples.</p>
        <div className="focus-demo">
          <span className="focus-sample" data-testid="focus-sample" aria-hidden="true">Focus ring preview</span>
          <span className="focus-sample focus-sample--inset" data-testid="focus-inset-sample" aria-hidden="true">Inset ring (clipped shapes)</span>
          <Button appearance="outline" label="Focusable button" />
          <Input label="Focusable field" placeholder="Tab here" />
        </div>
        <h2 className="foundation-subhead">Reduced motion helper</h2>
        <p className="foundation-text">Toolbar <strong>Motion: {g.motion}</strong>{g.motion === "system" ? ` (your system ${systemReduce ? "asks for reduced motion" : "allows motion"})` : ""}. Components disable transitions and animations under <code>[data-uxms-motion="reduce"]</code>, or under <code>prefers-reduced-motion</code> when set to system, and motion durations resolve to 0.</p>
        <div className="motion-demo" data-motion={motionOff ? "off" : "on"}>
          <span className="motion-demo__track" aria-hidden="true"><span className="motion-demo__dot" /></span>
          <span role="status">{motionOff ? "Motion off — the dot stays still." : "Motion on — the dot moves."}</span>
        </div>
      </FoundationSpecimen>
    );
  },
};
