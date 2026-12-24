import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AccessibilityIcon, BookmarkIcon, ButtonIcon, CategoryIcon, ChevronSmallDownIcon, ChevronSmallUpIcon, CogIcon, ComponentIcon, ContrastIcon, ControlsIcon, DocumentIcon, ExpandAltIcon, EyeIcon, GridIcon, InfoIcon, LightningIcon, LinkIcon, ListUnorderedIcon, LockIcon, OutlineIcon, PaintBrushIcon, PhotoIcon, PointerHandIcon, RulerIcon, SearchIcon, StackedIcon, StarIcon, TrashIcon, TypeIcon, UndoIcon, UnlockIcon } from "@storybook/icons";
import { Icon, StudioProvider, Tooltip } from "@uxms/components-react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { INHERIT, type MediaKind } from "@uxms/property-registry";
import { GRADIENT_KEY, readGradients, validateGradientSources, isStoryArgValue, type GradientSource } from "@uxms/validation-engine";
import { DirectionGrid, GradientControls, redrawGradient, type GridDirection } from "./gradient-controls.js";
import { DesignerSurface } from "./designer-surface.js";
import { MediaField } from "./media-field.js";
import { NumericInput } from "./numeric-input.js";
import { SpacingScaleControls, type SpacingScaleControlProps } from "./spacing-scale-controls.js";
import { isControlEnabled } from "./story-controls.js";
import { opacityScaleControl, segmentsFit, type PaletteShadeBinding } from "./argtypes.js";
import { GLOBALS } from "./constants.js";
import type { SemanticColorBinding } from "./semantic-color-controls.js";
import type { TypographyStyleBinding } from "./typography-controls.js";
import type { TextContrast, TextContrastTarget } from "./text-contrast.js";
import { LayoutGlyph, glyphLabel, isLayoutGlyph, resolveGlyphId, type LayoutGlyphId } from "./layout-glyphs.js";
import type { ShapeGlyph } from "./design-values.js";
import { PaletteColorControl } from "./palette-color-control.js";
import { usePersistentList } from "./experience.js";
import { BezierEditor, EditorSummary, ShadowChip, ShadowEditor, TokenNumberInput } from "./foundation-editors.js";
import { bezierCss, isBezierValue, isShadowValue, shadowCss, shadowSummary } from "./foundation-values.js";
import { STUDIO_SHADE_STEPS } from "../../../src/showcase/color-scale.js";
import { BRAND_COLLECTION_KEY, OPACITY_SCALE_KEY, readBrandCollection, readOpacityScale, applyPaletteControls, paletteGradientSources, type BrandCollection, type PaletteColor } from "../../../src/showcase/palette-controls.js";

export interface DesignerArgType {
  /** Advisory warning shown under the field while every listed arg matches one of its values ("*.suffix" matches by ending); never blocks the edit. */
  studioWarnWhen?: { args: Record<string, readonly string[]>; message: string };
  studioInfo?: string;
  name?: string;
  description?: string;
  options?: readonly unknown[];
  control?: false | string | { type?: string; disable?: boolean; min?: number; max?: number; step?: number; maxLength?: number; multiline?: boolean; labels?: Record<string, string>; accept?: string };
  table?: { disable?: boolean; category?: string };
  studioSwatches?: Record<string, string>;
  studioDefaultToken?: string;
  /** The design default as an option key, boolean or number; displayed until the user edits the field. */
  studioDefaultValue?: string | number | boolean | readonly unknown[];
  /** A token-only design default that is not one of the options: concise value, tooltip and preview. */
  studioDefaultLabel?: string;
  /** Effective menu selection only; does not author an override. */
  studioDefaultSelection?: string | number | boolean;
  studioDefaultTitle?: string;
  studioDefaultSwatch?: string;
  studioDefaultShape?: ShapeGlyph;
  studioOptionShapes?: Record<string, ShapeGlyph>;
  /** Menu section per option; ungrouped options come first. */
  studioOptionGroups?: Record<string, string>;
  /** CSS box-shadow per option (elevation choices) and for a token-only design default. */
  studioOptionShadows?: Record<string, string>;
  studioOptionPaths?: Record<string, string>;
  studioDefaultShadow?: string;
  /** Non-numeric foundation editor: shadow layers or a cubic-bezier easing, expanded from its row. */
  studioEditor?: "shadow" | "bezier";
  studioBezierBounds?: { x: { min: number; max: number }; y: { min: number; max: number } };
  /** Maximum shadow layers the editor offers. */
  studioMaxLayers?: number;
  /** Elevation policy: fixed near-black colour with a bounded alpha, no horizontal offset and no inset. */
  studioShadowPolicy?: { color: string; alpha: { min: number; max: number } };
  /** Registry property the argType was generated from (see argTypeForProperty). */
  studioProperty?: string;
  studioColorLabelKey?: string;
  studioColorLabel?: boolean;
  studioColorCollection?: boolean;
  studioOpacityScale?: boolean;
  /** Opacity field whose choices follow the Foundations > Color opacity scale (see `opacityScaleControl`). */
  studioOpacitySteps?: { min: number; max: number; step: number };
  studioSpacingScale?: boolean;
  studioCorner?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  studioCornerLink?: string;
  studioEdge?: "left" | "right";
  studioEdgeLink?: string;
  studioGradients?: boolean;
  studioComputed?: "displayStyleCount";
  studioDropdown?: boolean;
  studioFloatingDropdown?: boolean;
  studioSearchableDropdown?: boolean;
  studioDropdownWidth?: "trigger" | "panel";
  studioOptionDescriptions?: Record<string, string>;
  studioOptionTokenNames?: Record<string, string>;
  /** Short resolved value shown beside each option's name and in the trigger (shape radius "8px", "50%"). */
  studioOptionValues?: Record<string, string>;
  studioOptionTitles?: Record<string, string>;
  studioOptionTriggerLabels?: Record<string, string>;
  /** Option -> token path; the manager resolves each live: the value joins short labels ("Base · 200ms") and every option description. */
  studioOptionTokens?: Record<string, string>;
  studioIconAliasOptions?: boolean;
  /** An editable JSON list of named rows with an optional icon: rows replace the field, the heading carries Add. */
  studioItemList?: {
    itemLabel: string; addLabel: string; newLabel: string; maxItems: number; icon?: DesignerArgType; newIcon?: string;
    choice?: { key: string; type: DesignerArgType; unique?: boolean; newText?: Record<string, string> };
    textKey?: string; textType?: "text" | "url";
    value?: { key: string; label: string; newValue: string };
    /** Boolean arg that shows the per-row icon field. */
    iconWhen?: string;
  };
  studioSegments?: boolean;
  studioSegmentColumns?: number;
  studioFullRow?: boolean;
  /** A media address: preview, link and (where the host keeps files) Upload and Library; see `media-field.tsx`. */
  studioMedia?: MediaKind;
  studioInheritOption?: boolean;
  studioIconPack?: IconPack;
  studioOrder?: number;
  studioAuthoredPresentation?: boolean;
  studioInlineControl?: string;
  studioShadeToken?: PaletteShadeBinding;
  studioSemanticColor?: SemanticColorBinding;
  studioTypography?: TypographyStyleBinding;
  studioTextContrast?: TextContrastTarget;
  studioOptionContrast?: Record<string, TextContrast>;
  studioSelectedContrast?: TextContrast;
  studioPreviewState?: { arg: string; value: string; aliases?: readonly string[] };
  studioStateArgs?: Record<string, Record<string, unknown>>;
  studioUnsetOption?: string;
  studioOptionTokensByArg?: { arg: string; unset: string; tokens: Record<string, Record<string, string>> };
  studioDefaultValueByArg?: { arg: string; unset: string; values: Record<string, string | number> };
  /** A gradient direction rendered as the 3×3 inward-arrow grid. */
  studioDirectionGrid?: boolean;
  /** CSS of the gradient the direction applies to, previewed beside the grid in the chosen direction. */
  studioDirectionPreview?: string;
  studioNestedElements?: boolean;
  /**
   * Option value (booleans: "false" / "true") to a layout glyph id (`layout-glyphs.tsx`): up to four options render as
   * icon-only segments (full name as accessible name and tooltip), more as a dropdown with the glyph in each row.
   * A `*` in the id stands for the glyph axis ("align-*-start"), resolved from `studioIconAxis`.
   */
  studioOptionIcons?: Record<string, string>;
  /**
   * Makes `studioOptionIcons` axis-aware. `role` says which axis the property controls ("cross": align, "main": justify);
   * `arg` names the arg that holds the item axis (axis / orientation) and `default` is the axis when it is unset or the
   * component has no such arg.
   */
  studioIconAxis?: { role: "cross" | "main"; arg?: string; default?: "horizontal" | "vertical" };
  /** Layout glyph id shown inside the field, before its value (gap, padding, columns, corner radius, ...). */
  studioFieldIcon?: string;
  /** Option keys ordered by resolved size: the field gets up/down chevrons and arrow keys that step through them. */
  studioStepOrder?: readonly string[];
  studioStepDefault?: { next?: string; previous?: string };
  studioUnit?: string;
  studioZeroLabel?: string;
  /** Foundations path (`space.4`) this control edits. The Studio store owns the value, never the story args. */
  studioToken?: string;
  /** Auto-derived density override (control height or horizontal padding); options resolve against the live Default ladder. */
  studioDensityOverride?: { kind: "height" | "padding"; shift: -1 | 0 | 1; size: "sm" | "md" | "lg" };
  /** Keeps the field's name as its accessible name and tooltip but hides the visible label; the value spans the row. */
  studioHideLabel?: boolean;
  /** Puts one reset beside the category heading that restores every field in the category, including hidden ones. */
  studioCategoryReset?: boolean;
  /**
   * Shared visible label for a paired row: with `studioInlineControl`, this field and its inline partner render as equal
   * icon-led cells under one label ("Small"); each keeps its own name ("Small padding") as accessible name.
   */
  studioRowLabel?: string;
  /** Short hover text naming what the control sets ("Set height"); shown before the value details in its tooltip. */
  studioControlTitle?: string;
  /** The unedited default (`studioDefaultLabel`) reads like an input placeholder (secondary ink): an Auto value, not a choice. */
  studioDefaultPlaceholder?: boolean;
  /** Semantic token whose current Default-density alias target is the foundation this control edits (resolved live for the theme). */
  studioTokenRole?: string;
  /** Global token slot id (`control-shape`, `disabled-opacity`) this control edits through `store.setToken`. */
  studioTokenSlot?: string;
  /** Shown as a read-only value; the description says why. */
  studioReadOnly?: boolean;
  if?: { arg?: string; global?: string; exists?: boolean; truthy?: boolean; eq?: unknown; neq?: unknown };
}

export function gradientSourcesFromControls(args: Record<string, unknown>, types: Record<string, DesignerArgType>): GradientSource[] {
  // Foundation-bound seeds (Studio) carry their live value in `args` but stay token-linked: their key is withheld from
  // `applyPaletteControls` and `paletteGradientSources`, which treat a present arg as an edit that unlinks the token.
  const bound = Object.entries(types).filter(([, type]) => type.studioColorLabelKey && type.studioToken);
  const withoutBound = Object.fromEntries(Object.entries(args).filter(([key]) => !bound.some(([boundKey]) => boundKey === key)));
  const colors: PaletteColor[] = Object.entries(types).filter(([, type]) => type.studioColorLabelKey).map(([key, type]) => ({
    category: type.table!.category!, name: type.name!, token: type.studioDefaultToken,
    value: type.studioToken && typeof args[key] === "string" ? args[key] as string : String(type.studioDefaultValue),
  }));
  colors.push({ category: "Basic colors", name: "Black", value: "#000000" }, { category: "Basic colors", name: "White", value: "#ffffff" });
  return paletteGradientSources(applyPaletteControls(colors, withoutBound), colors, withoutBound, bound.length ? STUDIO_SHADE_STEPS : undefined);
}

const DISPLAY_TSHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"];

function DesignerSearch({ label, placeholder, value, onChange }: {
  label: string; placeholder: string; value: string; onChange: (value: string) => void;
}) {
  return <div className="designer-search-field">
    <SearchIcon aria-hidden="true" focusable="false" />
    <input className="designer-search" type="search" aria-label={label} placeholder={placeholder} value={value}
      onChange={event => onChange(event.target.value)} />
  </div>;
}

function displayStyleSummary(args: Record<string, unknown>): string {
  const baseline = Number(args.baselineFont);
  const ratio = Number(args.typeScale);
  if (!Number.isFinite(baseline) || baseline <= 0 || !Number.isFinite(ratio) || ratio <= 1) return "—";
  const count = Math.min(DISPLAY_TSHIRT_SIZES.length, Math.max(1, Math.floor(Math.log(128 / baseline) / Math.log(ratio))));
  return `${count} styles · ${DISPLAY_TSHIRT_SIZES[0]}–${DISPLAY_TSHIRT_SIZES[count - 1]}`;
}


/** Icon-only segments carry their full name as `label`; the glyph replaces the visible text. */
export function Segments({ label, value, options, onChange, describedBy, rtl = false, columns }: { label: string; value: string; options: { value: string; label: string; description?: string; title?: string; swatch?: string | undefined; glyph?: LayoutGlyphId }[]; onChange: (value: string) => void; describedBy?: string; rtl?: boolean; columns?: number }) {
  const name = useId();
  return <div className="designer-segments" role="radiogroup" aria-label={label} aria-describedby={describedBy}
    data-columns={columns} style={columns ? { display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>{options.map(option =>
    <label key={option.value} className="designer-segment" data-icon={option.glyph ? "true" : undefined} title={option.title ?? option.description ?? (option.glyph ? option.label : undefined)}>
      <input type="radio" name={name} value={option.value} aria-label={option.description ?? option.label} checked={value === option.value} onChange={() => onChange(option.value)} />
      {option.glyph ? <LayoutGlyph id={option.glyph} rtl={rtl} /> : <>{option.swatch && <span className="designer-swatch" style={{ background: option.swatch }} aria-hidden="true" />}{option.label}</>}
    </label>)}</div>;
}

/** Item axis and reading direction of the preview, so axis-aware glyphs pick the right set and directional ones mirror. */
export interface LayoutContext { axis: "horizontal" | "vertical"; rtl: boolean }

/** Layout glyph for one option: resolves a `*` template against the item axis and the property's role. */
function optionGlyph(type: DesignerArgType, key: string, layout: LayoutContext): LayoutGlyphId | undefined {
  const template = type.studioOptionIcons?.[key];
  if (!template) return undefined;
  const horizontal = layout.axis === "horizontal";
  const glyphAxis = type.studioIconAxis?.role === "main" ? (horizontal ? "x" : "y") : (horizontal ? "y" : "x");
  const id = resolveGlyphId(template, glyphAxis);
  return isLayoutGlyph(id) ? id : undefined;
}

/** The axis an axis-aware property works against: the live value of its axis arg, else the arg's design value, else its default. */
export function itemAxis(type: DesignerArgType, args: Record<string, unknown>, argTypes: Record<string, DesignerArgType>): "horizontal" | "vertical" {
  const spec = type.studioIconAxis;
  if (!spec) return "vertical";
  const source = spec.arg ? argTypes[spec.arg] : undefined;
  const raw = spec.arg ? args[spec.arg] : undefined;
  const value = source && !unsetValue(raw, source) ? raw : source?.studioDefaultValue;
  return value === "horizontal" || value === "vertical" ? value : spec.default ?? "vertical";
}

/** An unedited field shows its design value, so a condition on it reads that value too (status unset is "default"). */
export function controlIsVisible(type: DesignerArgType, args: Record<string, unknown>, globals: Record<string, unknown>, argTypes?: Record<string, DesignerArgType>, depth = 0): boolean {
  const condition = type.if;
  if (!condition) return true;
  const source = condition.arg ? argTypes?.[condition.arg] : undefined;
  // A field that depends on a hidden field is hidden too (Card overlay Color → Overlay type → Media slot).
  if (source && depth < 4 && !controlIsVisible(source, args, globals, argTypes, depth + 1)) return false;
  const raw = condition.arg ? args[condition.arg] : condition.global ? globals[condition.global] : undefined;
  const value = source && unsetValue(raw, source) ? source.studioDefaultValue : raw;
  if (condition.exists !== undefined) return (value !== undefined) === condition.exists;
  if ("eq" in condition) return value === condition.eq;
  if ("neq" in condition) return value !== condition.neq;
  return Boolean(value) === (condition.truthy ?? true);
}

function ShapePreview({ shape }: { shape: ShapeGlyph }) {
  return <span className="designer-shape-glyph" data-square={shape.square ? "true" : undefined} style={{ borderRadius: shape.borderRadius, clipPath: shape.clipPath }} aria-hidden="true" />;
}

type DropdownOption = { contrast?: TextContrast; value: string; label: string; detail?: string; token?: string; description?: string; title?: string; swatch?: string | undefined; shape?: ShapeGlyph | undefined; shadow?: string | undefined; path?: string | undefined; icon?: { name: string; pack: IconPack; weight: IconWeight }; group?: string; glyph?: { id: LayoutGlyphId; rtl: boolean } };

/** Trigger text split at the first " · " so narrow triggers can hide the detail and keep the name readable. */
function TriggerValue({ text }: { text: string }) {
  const split = text.indexOf(" · ");
  return <span className="designer-floating-select-value">
    {split < 0 ? text : <>{text.slice(0, split)}<span className="designer-floating-select-detail">{text.slice(split)}</span></>}
  </span>;
}

function FloatingDropdown({ id, label, options, selected, selectedLabel, selectedTitle, selectedSwatch, selectedShape, selectedShadow, width = "trigger", searchable = false, describedBy, fieldGlyph, stepper, placeholder = false, autoValue = false, autoLabel = "Auto", defaultOption, defaultLabel = autoLabel, selectedContrast, onChange }: {
  id: string;
  label: string;
  options: DropdownOption[];
  selected: number;
  /** Trigger text; also shown with no selected option, e.g. a token-only design default ("9999px"). */
  selectedLabel?: string;
  selectedTitle?: string;
  selectedSwatch?: string;
  selectedShape?: ShapeGlyph;
  selectedShadow?: string;
  width?: "trigger" | "panel";
  searchable?: boolean;
  describedBy?: string;
  /** Leading glyph inside the trigger (gap, padding, max width). */
  fieldGlyph?: LayoutGlyphId;
  /** Up/down chevrons and arrow keys step through `order` (option indexes, smallest first) instead of opening the list. */
  stepper?: { order: readonly number[]; initial?: { next?: number; previous?: number } };
  /** Shows the trigger text in secondary ink, like an input placeholder (an Auto value). */
  placeholder?: boolean;
  autoValue?: boolean;
  autoLabel?: string;
  /** Index of the option the design resolves to; the open list marks it with `defaultLabel` (Auto/Inherit) whether or not it is selected. */
  defaultOption?: number;
  defaultLabel?: string;
  selectedContrast?: TextContrast;
  onChange: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(Math.max(0, selected));
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = selected >= 0 ? options[selected] : undefined;
  const visible = options.map((option, index) => ({ option, index })).filter(({ option }) =>
    !searchable || `${option.label} ${option.detail ?? ""} ${option.token ?? ""} ${option.description ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const activeIndex = visible.some(({ index }) => index === active) ? active : visible[0]?.index;
  const choose = (index: number) => {
    onChange(index);
    setOpen(false);
    trigger.current?.focus();
  };
  // Args echo back from Storybook a moment after a step: keep the last stepped option so held or rapid keys never repeat a step.
  const pendingStep = useRef<{ index: number; timer: ReturnType<typeof setTimeout> } | undefined>(undefined);
  useEffect(() => {
    if (pendingStep.current?.index === selected) { clearTimeout(pendingStep.current.timer); pendingStep.current = undefined; }
  }, [selected]);
  useEffect(() => () => clearTimeout(pendingStep.current?.timer), []);
  const base = pendingStep.current?.index ?? selected;
  const position = stepper ? stepper.order.indexOf(base) : -1;
  const nextStep = (direction: 1 | -1) => {
    if (!stepper?.order.length) return undefined;
    if (position >= 0) return stepper.order[position + direction];
    if (stepper.initial) return direction > 0 ? stepper.initial.next : stepper.initial.previous;
    return direction > 0 ? stepper.order[0] : stepper.order.at(-1);
  };
  const stepTo = (direction: 1 | -1) => {
    const next = nextStep(direction);
    if (next === undefined) return;
    if (pendingStep.current) clearTimeout(pendingStep.current.timer);
    pendingStep.current = { index: next, timer: setTimeout(() => { pendingStep.current = undefined; }, 600) };
    onChange(next);
  };
  const canStep = (direction: 1 | -1) => nextStep(direction) !== undefined;

  useLayoutEffect(() => {
    if (!open || !trigger.current || !menu.current) return;
    const position = () => {
      const anchor = trigger.current?.getBoundingClientRect();
      const popup = menu.current;
      if (!anchor || !popup) return;
      popup.setAttribute("popover", "auto");
      if (!popup.matches(":popover-open")) popup.showPopover?.();
      const panel = width === "panel" ? trigger.current?.closest(".designer-controls-panel")?.getBoundingClientRect() : undefined;
      const popupWidth = panel ? Math.min(panel.width - 16, window.innerWidth - 16) : Math.min(Math.max(anchor.width, options.some(option => option.token) ? 320 : 220), window.innerWidth - 16);
      const left = panel
        ? Math.max(8, Math.min(panel.left + 8, window.innerWidth - popupWidth - 8))
        : Math.max(8, Math.min(anchor.left, window.innerWidth - popupWidth - 8));
      popup.style.width = `${popupWidth}px`;
      popup.style.left = `${left}px`;
      popup.style.maxHeight = `${Math.max(120, Math.min(360, window.innerHeight - 16))}px`;
      const popupHeight = popup.getBoundingClientRect().height;
      const below = anchor.bottom + 6;
      popup.style.top = `${below + popupHeight <= window.innerHeight - 8 ? below : Math.max(8, anchor.top - popupHeight - 6)}px`;
    };
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    };
    const toggle = () => { if (!menu.current?.matches(":popover-open")) setOpen(false); };
    position();
    menu.current.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(position);
    if (trigger.current) observer?.observe(trigger.current);
    if (menu.current) observer?.observe(menu.current);
    menu.current.addEventListener("toggle", toggle);
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer?.disconnect();
      menu.current?.removeEventListener("toggle", toggle);
      if (menu.current?.matches(":popover-open")) menu.current.hidePopover?.();
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open, options.length, width]);

  const GlyphIcon = fieldGlyph;
  return <div className="designer-floating-select" data-stepper={stepper ? "true" : undefined}>
    <button id={id} ref={trigger} type="button" className="designer-floating-select-trigger" role="combobox" aria-label={label}
      aria-describedby={[describedBy, current?.icon && `${id}-value`, autoValue && `${id}-auto`, selectedContrast && `${id}-contrast`].filter(Boolean).join(" ") || undefined}
      aria-invalid={selectedContrast?.rating === "Fail" || undefined}
      data-intent={selectedContrast?.rating === "Fail" ? "danger" : undefined}
      data-placeholder={placeholder && (selected < 0 || autoValue) ? "true" : undefined}
      title={selectedTitle ?? options[selected]?.title ?? options[selected]?.description ?? options[selected]?.label ?? selectedLabel}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-options`}
      aria-activedescendant={open && activeIndex !== undefined ? `${id}-option-${activeIndex}` : undefined}
      onClick={() => { setQuery(""); setActive(Math.max(0, selected)); setOpen(current => !current); }}
      onKeyDown={event => {
        if (stepper && !open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          stepTo(event.key === "ArrowUp" ? 1 : -1);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const direction = event.key === "ArrowDown" ? 1 : -1;
          if (!open) { setActive(Math.max(0, selected)); setOpen(true); }
          else if (visible.length) setActive(visible[(visible.findIndex(({ index }) => index === activeIndex) + direction + visible.length) % visible.length]!.index);
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setActive(event.key === "Home" ? visible[0]?.index ?? 0 : visible.at(-1)?.index ?? 0);
          setOpen(true);
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (open && activeIndex !== undefined) choose(activeIndex);
          else { setActive(Math.max(0, selected)); setOpen(true); }
        } else if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
        }
      }}>
      {GlyphIcon && <LayoutGlyph id={GlyphIcon} className="designer-field-glyph" />}
      {current?.icon && <Icon {...current.icon} size="sm" />}
      {current?.path && <OptionPath d={current.path} />}
      {!GlyphIcon && current?.glyph && <LayoutGlyph id={current.glyph.id} rtl={current.glyph.rtl} className="designer-field-glyph" />}
      {(current?.swatch ?? selectedSwatch) && <span className="designer-floating-option-swatch" style={{ background: current?.swatch ?? selectedSwatch }} aria-hidden="true" />}
      {!current?.swatch && !current?.icon && (current?.shape ?? selectedShape) && <ShapePreview shape={(current?.shape ?? selectedShape)!} />}
      {(current?.shadow ?? selectedShadow) && <ShadowChip shadow={(current?.shadow ?? selectedShadow)!} />}
      {current?.icon
        ? <span id={`${id}-value`} className="designer-visually-hidden">{selectedLabel ?? current.label}</span>
        : <TriggerValue text={selectedLabel ?? current?.label ?? `Choose ${label.toLowerCase()}`} />}
      {autoValue && <span id={`${id}-auto`} className="designer-auto-value">{autoLabel}</span>}
      {!stepper && <span className="designer-dropdown-chevron" aria-hidden="true" />}
    </button>
    {selectedContrast && <span id={`${id}-contrast`} className="designer-visually-hidden" role="status">{selectedContrast.description}</span>}
    {stepper && <div className="designer-numeric-spinner designer-stepper">
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={!canStep(1)} onMouseDown={event => event.preventDefault()} onClick={() => stepTo(1)}><ChevronSmallUpIcon aria-hidden="true" /></button>
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={!canStep(-1)} onMouseDown={event => event.preventDefault()} onClick={() => stepTo(-1)}><ChevronSmallDownIcon aria-hidden="true" /></button>
    </div>}
    {open && <div ref={menu} className="designer-floating-options">
      {searchable && <div onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
        else if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); trigger.current?.focus(); }
        else if (event.key === "Enter" && activeIndex !== undefined) { event.preventDefault(); choose(activeIndex); }
      }}><DesignerSearch label={`Find ${label}`} placeholder="Find by name or token…" value={query} onChange={setQuery} /></div>}
      <div id={`${id}-options`} role="listbox" aria-label={`${label} options`}>
      {[...new Set(options.map(option => option.group ?? ""))].map(group => <div key={group} role={group ? "group" : undefined} aria-label={group || undefined}>
      {group && <div className="designer-hint">{group}</div>}
      {visible.map(({ option, index }) => (option.group ?? "") !== group ? null : <div key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={index === selected}
        title={option.title ?? option.description ?? option.label}
        className="designer-floating-option" data-active={index === activeIndex ? "true" : undefined}
        data-token={option.token ? "true" : undefined} data-visual={option.swatch || option.shape || option.shadow || option.icon || option.glyph || option.path ? "true" : undefined}
        onPointerDown={event => { if (event.button === 0) { event.preventDefault(); choose(index); } }}
        onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => choose(index)}>
        {option.swatch && <span className="designer-floating-option-swatch" style={{ background: option.swatch }} aria-hidden="true" />}
        {!option.swatch && option.shape && <ShapePreview shape={option.shape} />}
        {option.shadow && <ShadowChip shadow={option.shadow} />}
        {option.icon && <Icon {...option.icon} size="sm" />}
        {option.path && <OptionPath d={option.path} />}
        {option.glyph && <LayoutGlyph id={option.glyph.id} rtl={option.glyph.rtl} className="designer-option-glyph" />}
        <span className="designer-floating-option-label">{option.label}{option.detail && <span className="designer-floating-option-value"> {option.detail}</span>}{index === defaultOption && <span className="designer-floating-option-auto"> {defaultLabel}</span>}</span>
        {option.token ? <span className="designer-floating-option-token">{option.token}</span> : option.description && <span className="designer-floating-option-description">{option.description}</span>}
        {option.contrast && <span className="designer-contrast" data-rating={option.contrast.rating} title={option.contrast.description}>
          {option.contrast.rating}
        </span>}
      </div>)}</div>)}
      </div>
      {!visible.length && <p className="designer-hint" role="status">No matching options.</p>}
    </div>}
  </div>;
}

function JsonEditor({ id, value, onChange, describedBy }: { id: string; value: unknown; onChange: (value: unknown) => void; describedBy?: string }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? null, null, 2));
  const [error, setError] = useState("");
  const last = useRef(JSON.stringify(value));
  useEffect(() => {
    const next = JSON.stringify(value);
    if (next !== last.current) { setText(JSON.stringify(value ?? null, null, 2)); setError(""); }
    last.current = next;
  }, [value]);
  return <><textarea id={id} rows={5} value={text} aria-invalid={Boolean(error)} aria-describedby={[describedBy, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
    onChange={event => {
      const next = event.target.value;
      setText(next);
      let parsed: unknown;
      try { parsed = JSON.parse(next); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Enter valid JSON."); return; }
      if (!isStoryArgValue(parsed)) { setError("Use JSON-compatible content with finite numbers and safe property names."); return; }
      last.current = JSON.stringify(parsed);
      onChange(parsed);
      setError("");
    }} />
    {error && <span id={`${id}-error`} className="designer-error" role="alert">{error}</span>}</>;
}

function FileControl({ id, accept, onChange }: { id: string; accept: string | undefined; onChange: (value: unknown) => void }) {
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const request = useRef(0);
  return <><input id={id} type="file" accept={accept} multiple aria-describedby={message ? `${id}-error` : undefined} onChange={async event => {
    const files = Array.from(event.currentTarget.files ?? []);
    const current = ++request.current;
    setMessage("");
    setReading(true);
    try {
      const contents = await Promise.all(files.map(file => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error(`Could not read ${file.name}.`));
        reader.onerror = () => reject(new Error(`Could not read ${file.name}: ${reader.error?.message ?? "File read failed"}`));
        reader.readAsDataURL(file);
      })));
      if (request.current === current) onChange(contents);
    } catch (cause) {
      if (request.current === current) setMessage(cause instanceof Error ? cause.message : "The files could not be read.");
    } finally { if (request.current === current) setReading(false); }
  }} />{reading && <span role="status">Reading files…</span>}{message && <span id={`${id}-error`} className="designer-error" role="alert">{message}</span>}</>;
}

/** "inherit" stored where it is not an option means "no value at this layer": the design default shows instead. */
function unsetValue(value: unknown, type: DesignerArgType): boolean {
  return value === undefined || (value === INHERIT && !type.options?.includes(INHERIT));
}

export function DesignerInput({ id, label, value: given, type, onChange, iconContext, describedBy, error, layout = { axis: type.studioIconAxis?.default ?? "vertical", rtl: false }, compact = false }: { id: string; label: string; value: unknown; type: DesignerArgType; onChange: (value: unknown) => void; iconContext?: { pack: IconPack; weight: IconWeight }; describedBy?: string; error?: string; layout?: LayoutContext;
  /** A paired-row cell: a range keeps its numeric input (chevrons, arrow keys and unit) without the slider. */
  compact?: boolean }) {
  const [numberError, setNumberError] = useState("");
  // An invalid typed number stays visible (with its error) instead of snapping back to the last valid value.
  const [numberDraft, setNumberDraft] = useState<string | undefined>(undefined);
  const value = unsetValue(given, type) ? type.studioDefaultValue : given;
  useEffect(() => { setNumberError(""); setNumberDraft(undefined); }, [value]);
  const glyphId = type.studioCorner ? `corner-${type.studioCorner}` : type.studioEdge ? `edge-${type.studioEdge}` : type.studioFieldIcon;
  const fieldGlyph = glyphId && isLayoutGlyph(glyphId) ? glyphId : undefined;
  if (type.studioReadOnly) {
    const text = value === undefined ? "—" : isShadowValue(value) ? shadowSummary(value) : isBezierValue(value) ? bezierCss(value) : `${String(value)}${type.studioUnit ?? ""}`;
    return <output id={id} className="designer-readonly" aria-label={label} aria-describedby={describedBy}>
      {isShadowValue(value) && <ShadowChip shadow={shadowCss(value)} />}{text}
    </output>;
  }
  if ((type.studioToken || type.studioTokenSlot) && (typeof type.control === "object" ? type.control?.type : type.control) === "number") {
    return <TokenNumberInput id={id} label={label} type={type} glyph={fieldGlyph} value={typeof value === "number" && Number.isFinite(value) ? value : undefined} onChange={onChange} describedBy={describedBy} {...(error ? { error } : {})} />;
  }
  if (type.studioComputed === "displayStyleCount") return <output id={id} aria-label={label} aria-describedby={describedBy}>{String(value ?? "—")}</output>;
  if (type.studioMedia) return <MediaField id={id} label={label} kind={type.studioMedia} value={value} onChange={onChange} {...(describedBy ? { describedBy } : {})} />;
  const control = typeof type.control === "object" ? type.control : { type: type.control || "text" };
  const kind = control.type;
  const describe = (...ids: Array<string | false | undefined>) => ids.filter(Boolean).join(" ") || undefined;
  if (kind === "file") return <FileControl id={id} accept={control.accept} onChange={onChange} />;
  if (kind === "text" && Number.isFinite(control.maxLength)) {
    const maxLength = Math.max(0, Math.floor(control.maxLength!));
    const text = typeof value === "string" ? value : "";
    const boundedText = Array.from(text).slice(0, maxLength).join("");
    const countId = `${id}-count`;
    const inputProps = {
      id,
      "aria-label": label,
      "aria-describedby": describe(describedBy, countId),
      value: boundedText,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(Array.from(event.currentTarget.value).slice(0, maxLength).join("")),
    };
    return <>{control.multiline
      ? <textarea {...inputProps} rows={4} />
      : <input {...inputProps} type="text" />}
      <span id={countId} className="designer-character-count">{Array.from(boundedText).length} / {maxLength} characters</span>
    </>;
  }
  if (type.options?.length) {
    const options: DropdownOption[] = type.options.map((option, index) => {
      const key = String(option);
      return {
        value: String(index),
        label: control.labels?.[key] ?? key,
        detail: type.studioOptionValues?.[key],
        description: type.studioOptionDescriptions?.[key],
        token: type.studioOptionTokenNames?.[key],
        contrast: type.studioOptionContrast?.[key],
        title: type.studioOptionTitles?.[key],
        swatch: type.studioSwatches?.[key],
        shape: type.studioOptionShapes?.[key],
        ...(type.studioOptionGroups?.[key] ? { group: type.studioOptionGroups[key] } : {}),
        shadow: type.studioOptionShadows?.[key],
        path: type.studioOptionPaths?.[key],
        ...(optionGlyph(type, key, layout) ? { glyph: { id: optionGlyph(type, key, layout)!, rtl: layout.rtl } } : {}),
        ...(type.studioIconAliasOptions && iconContext && key !== "none" ? { icon: { name: key, ...iconContext, pack: type.studioIconPack ?? iconContext.pack } } : {}),
      };
    });
    const defaulted = unsetValue(given, type) || given === type.studioDefaultValue;
    const effectiveValue = defaulted && type.studioDefaultSelection !== undefined ? type.studioDefaultSelection
      : value === "auto" && type.studioDefaultValue !== undefined ? type.studioDefaultValue : value;
    let selected = type.options.findIndex(option => option === effectiveValue);
    if (kind === "check" || kind === "inline-check" || kind === "multi-select") {
      const current = Array.isArray(value) ? value : [];
      return <div className="designer-segments" role="group" aria-label={label} aria-describedby={describedBy}>{options.map(option => {
        const actual = type.options?.[Number(option.value)];
        const checked = current.includes(actual);
        return <label className="designer-segment" key={option.value}><input type="checkbox" checked={checked}
          onChange={() => onChange(checked ? current.filter(item => item !== actual) : [...current, actual])} />{option.label}</label>;
      })}</div>;
    }
    if (type.studioDirectionGrid) {
      const direction = typeof effectiveValue === "string" ? effectiveValue as GridDirection : undefined;
      const grid = <DirectionGrid id={id} label={label} describedBy={describedBy} value={direction} onChange={next => onChange(next)} />;
      // Same layout as the gradient editor: a preview as high as the grid, before it.
      return type.studioDirectionPreview ? <div className="designer-gradient-stage">
        <span className="designer-gradient-preview" role="img" aria-label={`${label} preview`}
          style={{ backgroundImage: direction ? redrawGradient(type.studioDirectionPreview, direction) : type.studioDirectionPreview }} />
        {grid}
      </div> : grid;
    }
    // Up to four short options that fit one row are segments; everything else is the shared floating dropdown.
    const iconic = options.length > 0 && options.every(option => option.glyph);
    if (iconic && !type.studioFloatingDropdown && !type.studioDropdown && segmentsFit(options.map(option => option.label), true)) {
      return <Segments label={label} value={String(selected)} rtl={layout.rtl} describedBy={describedBy}
        options={options.map(({ glyph, ...option }) => ({ value: option.value, label: option.title ?? glyphLabel(glyph!.id, layout.rtl), glyph: glyph!.id }))}
        onChange={index => onChange(type.options?.[Number(index)])} />;
    }
    if (!iconic && (type.studioSegments || !type.studioFloatingDropdown && !type.studioDropdown && segmentsFit(options.map(option => option.label)))) {
      return <Segments label={label} value={String(selected)} columns={type.studioSegmentColumns} options={options.map(({ glyph: _glyph, ...option }) => option)} describedBy={describedBy} onChange={index => onChange(type.options?.[Number(index)])} />;
    }
    const selectedKey = selected >= 0 ? String(type.options[selected]) : undefined;
    const retainedShape = !defaulted && selected < 0 && typeof value === "string" && type.studioOptionShapes?.[value] ? value : undefined;
    const presentedKey = selectedKey ?? retainedShape;
    const withValue = (key: string) => {
      const name = control.labels?.[key] ?? key;
      const detail = type.studioOptionValues?.[key];
      return detail ? `${name} · ${detail}` : retainedShape === key ? name : undefined;
    };
    const inherited = Boolean(type.studioInheritOption && defaulted);
    const derived = defaulted && selected < 0 && Boolean(type.studioDefaultLabel);
    const defaultKey = type.studioDefaultSelection ?? type.studioDefaultValue;
    const defaultIndex = defaultKey === undefined ? -1 : type.options.findIndex(option => option === defaultKey);
    if (derived) {
      selected = options.length;
      options.push({
        value: "foundation-value", label: type.studioDefaultLabel!, title: type.studioDefaultTitle,
        swatch: type.studioDefaultSwatch, shape: type.studioDefaultShape, shadow: type.studioDefaultShadow,
      });
    }
    const order = type.studioStepOrder?.map(key => type.options!.findIndex(option => String(option) === key)).filter(index => index >= 0);
    const stepIndex = (key: string | undefined) => {
      const index = type.options!.findIndex(option => String(option) === key);
      return index >= 0 ? index : undefined;
    };
    const initial = type.studioStepDefault ? { next: stepIndex(type.studioStepDefault.next), previous: stepIndex(type.studioStepDefault.previous) } : undefined;
    return <FloatingDropdown id={id} label={label} options={options} selected={selected} describedBy={describedBy}
      selectedContrast={type.studioSelectedContrast}
      {...(fieldGlyph ? { fieldGlyph } : {})} {...(order && order.length > 1 ? { stepper: { order, initial } } : {})}
      searchable={type.studioSearchableDropdown ?? (!type.studioDropdown && options.length > 6)}
      selectedLabel={presentedKey !== undefined ? type.studioOptionTriggerLabels?.[presentedKey] ?? withValue(presentedKey) : type.studioDefaultLabel}
      selectedTitle={[type.studioControlTitle, defaulted ? type.studioDefaultTitle : presentedKey !== undefined ? type.studioOptionTitles?.[presentedKey] ?? type.studioOptionDescriptions?.[presentedKey] : type.studioDefaultTitle].filter(Boolean).join("\n") || undefined}
      selectedSwatch={selectedKey === undefined ? type.studioDefaultSwatch : undefined}
      selectedShape={retainedShape ? type.studioOptionShapes?.[retainedShape] : selectedKey === undefined ? type.studioDefaultShape : undefined}
      selectedShadow={selectedKey === undefined ? type.studioDefaultShadow : undefined}
      autoValue={inherited || derived || defaulted && type.studioDefaultSelection !== undefined}
      autoLabel={inherited ? "Inherit" : "Auto"}
      defaultOption={derived ? selected : defaultIndex >= 0 ? defaultIndex : undefined}
      defaultLabel={type.studioInheritOption ? "Inherit" : "Auto"}
      placeholder={Boolean(type.studioDefaultPlaceholder)} width={type.studioDropdownWidth} onChange={index => {
        if (options[index]?.value !== "foundation-value") onChange(type.options?.[index]);
      }} />;
  }
  if ((kind === "boolean" || typeof value === "boolean") && type.studioOptionIcons) {
    const names = [false, true].map(flag => {
      const glyph = optionGlyph(type, String(flag), layout);
      return glyph ? { value: String(flag), glyph, label: type.studioOptionTitles?.[String(flag)] ?? glyphLabel(glyph, layout.rtl) } : undefined;
    });
    if (names.every(Boolean)) return <Segments label={label} value={value === true ? "true" : "false"} options={names as { value: string; label: string; glyph: LayoutGlyphId }[]} rtl={layout.rtl} describedBy={describedBy}
      onChange={next => onChange(next === "true")} />;
  }
  if (kind === "boolean" || typeof value === "boolean") {
    return <button id={id} className="designer-switch" type="button" role="switch" aria-label={label} aria-describedby={describedBy} aria-checked={value === true} onClick={() => onChange(value !== true)}>
      <span className="designer-switch-track" aria-hidden="true"><span className="designer-switch-thumb" /></span><span className="designer-switch-state">{value === true ? "On" : "Off"}</span>
    </button>;
  }
  if (kind === "range" || kind === "number") {
    const number = typeof value === "number" && Number.isFinite(value) ? value : undefined;
    const errorId = numberError ? `${id}-error` : undefined;
    const input = <NumericInput id={id} aria-label={label} unit={type.studioUnit} zeroLabel={type.studioZeroLabel} glyph={fieldGlyph ? <LayoutGlyph id={fieldGlyph} className="designer-field-glyph" /> : undefined} onStep={next => { setNumberError(""); setNumberDraft(undefined); onChange(next); }} aria-invalid={Boolean(numberError)} aria-describedby={describe(describedBy, errorId)}
      placeholder={number === undefined ? type.studioDefaultLabel : undefined} title={number === undefined ? type.studioDefaultTitle : undefined}
      min={control.min} max={control.max} step={control.step ?? "any"} value={numberDraft ?? number ?? ""} onChange={event => {
      if (!event.currentTarget.validity.valid || !Number.isFinite(event.currentTarget.valueAsNumber)) {
        setNumberDraft(event.currentTarget.value);
        setNumberError(event.currentTarget.validationMessage || "Enter a finite number within the approved range.");
        return;
      }
      setNumberError("");
      setNumberDraft(undefined);
      onChange(event.currentTarget.valueAsNumber);
    }} />;
    return <>{kind === "range" && !compact ? <div className="designer-range"><input type="range" aria-label={`${label} slider`} aria-valuetext={number === 0 ? type.studioZeroLabel : undefined} min={control.min ?? 0} max={control.max ?? 100} step={control.step ?? 1} value={number ?? control.min ?? 0} onChange={event => { setNumberError(""); setNumberDraft(undefined); onChange(event.currentTarget.valueAsNumber); }} />{input}</div> : input}
      {numberError && <span id={errorId} className="designer-error" role="alert">{numberError}</span>}</>;
  }
  if (kind === "object" || kind === "array" || (value !== null && typeof value === "object")) {
    return <JsonEditor id={id} value={value} describedBy={describedBy} onChange={onChange} />;
  }
  if (kind === "date") {
    const instant = typeof value === "number" ? new Date(value) : undefined;
    const date = instant && Number.isFinite(instant.getTime()) ? instant.toISOString().slice(0, 10) : "";
    return <input id={id} type="date" aria-describedby={describedBy} value={date} onChange={event => {
      if (Number.isFinite(event.currentTarget.valueAsNumber)) onChange(event.currentTarget.valueAsNumber);
    }} />;
  }
  return <input id={id} type={kind === "color" ? "color" : "text"} aria-describedby={describedBy} value={typeof value === "string" ? value : ""} onChange={event => onChange(event.target.value)} />;
}

const LABEL_WORDS: Record<string, string> = { href: "link URL", src: "source", min: "minimum", max: "maximum", url: "URL", id: "ID" };

/** A human label for an argType: its declared name, else the arg key as sentence-case words ("defaultValue" -> "Default value"). */
export function fieldLabel(key: string, type: { name?: string }): string {
  if (type.name && type.name !== key) return type.name;
  const words = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map(word => LABEL_WORDS[word.toLowerCase()] ?? word.toLowerCase());
  const text = words.join(" ");
  return text ? `${text[0]!.toUpperCase()}${text.slice(1)}` : key;
}

const categoryIcons: Record<string, React.ComponentType<React.ComponentProps<typeof CategoryIcon>>> = {
  button: ButtonIcon,
  "utility actions": ButtonIcon,
  "utility links": LinkIcon,
  "utility bar": StackedIcon,
  media: PhotoIcon,
  overlay: ContrastIcon,
  states: PointerHandIcon,
  preview: EyeIcon,
  "state preview": PointerHandIcon,
  content: DocumentIcon,
  appearance: PaintBrushIcon,
  "component style": ComponentIcon,
  shape: OutlineIcon,
  layout: GridIcon,
  typography: TypeIcon,
  "text style": TypeIcon,
  fonts: TypeIcon,
  "type scale": GridIcon,
  "style weights": ControlsIcon,
  icon: StarIcon,
  library: ComponentIcon,
  "icon preview": StarIcon,
  icons: StarIcon,
  "token explorer": DocumentIcon,
  spacing: RulerIcon,
  "spacing scale": RulerIcon,
  "ui density": ExpandAltIcon,
  "control sizes": RulerIcon,
  "icon sizes": RulerIcon,
  "shape roles": OutlineIcon,
  "radius scale": OutlineIcon,
  radius: OutlineIcon,
  chamfer: OutlineIcon,
  slant: () => <LayoutGlyph id="slant" />,
  "corner bases": OutlineIcon,
  "border widths": OutlineIcon,
  "opacity roles": ContrastIcon,
  "opacity scale": ContrastIcon,
  "focus ring": AccessibilityIcon,
  "layer order": StackedIcon,
  "shadow steps": StackedIcon,
  "surface elevation": StackedIcon,
  durations: LightningIcon,
  easing: LightningIcon,
  sizing: ControlsIcon,
  "shape preview": OutlineIcon,
  borders: OutlineIcon,
  opacity: ContrastIcon,
  elevation: StackedIcon,
  motion: LightningIcon,
  breakpoints: RulerIcon,
  layers: StackedIcon,
  "accessibility and context": AccessibilityIcon,
  "focus, motion and context": AccessibilityIcon,
  state: PointerHandIcon,
  behavior: LightningIcon,
  behaviour: LightningIcon,
  accessibility: AccessibilityIcon,
  properties: CogIcon,
  recipe: BookmarkIcon,
  defaults: ListUnorderedIcon,
};

/** A 16×16 path glyph shown beside an option (social platform marks). */
function OptionPath({ d }: { d: string }) {
  return <svg className="designer-option-path" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d={d} /></svg>;
}

/** A row of a `studioItemList`: an id plus its string fields (`label` and `icon`, or a choice and text). */
export interface DesignerListItem { id: string; [field: string]: string }

/** Reads a `studioItemList` value; malformed rows are dropped rather than failing the panel. */
export function readItemList(value: unknown): DesignerListItem[] {
  let list: unknown = value;
  if (typeof value === "string") {
    try { list = JSON.parse(value); } catch { return []; }
  }
  if (!Array.isArray(list)) return [];
  return list.flatMap(item => item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string"
    ? [Object.fromEntries(Object.entries(item).filter(([, field]) => typeof field === "string")) as DesignerListItem] : []);
}

/** The row an Add action appends, or undefined once a unique choice has no unused option left. */
export function newListItem(list: NonNullable<DesignerArgType["studioItemList"]>, items: DesignerListItem[]): DesignerListItem | undefined {
  const taken = new Set(items.map(item => item.id));
  let number = items.length + 1;
  while (taken.has(`item-${number}`)) number += 1;
  const id = `item-${number}`;
  const textKey = list.textKey ?? "label";
  if (list.choice) {
    const used = new Set(items.map(item => item[list.choice!.key]));
    const option = (list.choice.type.options ?? []).map(String).find(candidate => !list.choice!.unique || !used.has(candidate));
    if (option === undefined) return undefined;
    return { id, [list.choice.key]: option, [textKey]: list.choice.newText?.[option] ?? "" };
  }
  return { id, ...(list.value ? { [list.value.key]: list.value.newValue } : {}), [textKey]: `${list.newLabel} ${number}`, ...(list.newIcon ? { icon: list.newIcon } : {}) };
}

function ItemListRows({ id, items, type, iconContext, showIcon = true, onChange }: { id: string; items: DesignerListItem[]; type: DesignerArgType; iconContext?: { pack: IconPack; weight: IconWeight }; showIcon?: boolean; onChange: (items: DesignerListItem[]) => void }) {
  const list = type.studioItemList!;
  const icon = showIcon ? list.icon : undefined;
  const textKey = list.textKey ?? "label";
  const url = list.textType === "url";
  const choice = list.choice;
  const update = (index: number, change: Record<string, string>) => onChange(items.map((item, at) => at === index ? { ...item, ...change } : item));
  if (!items.length) return <p className="designer-hint designer-item-list-empty">No {list.newLabel.toLowerCase()}s. Use {list.addLabel} to add one.</p>;
  return <ul className="designer-item-list" aria-label={type.name}>{items.map((item, index) => {
    const rowId = `${id}-${index}`;
    const text = item[textKey] ?? "";
    const error = text.trim() ? "" : url ? "Enter a URL, or delete this row. Rows without one are hidden." : "Enter a name, or delete this row. Unnamed rows are hidden.";
    const chosen = choice ? item[choice.key] ?? "" : "";
    const choiceName = choice ? (choice.type.control as { labels?: Record<string, string> } | undefined)?.labels?.[chosen] ?? chosen : "";
    const name = choice ? choiceName || `${list.newLabel} ${index + 1}` : text.trim() || `${list.itemLabel.replace(/ name$/i, "")} ${index + 1}`;
    const valueField = list.value;
    const valueText = valueField ? item[valueField.key] ?? "" : "";
    return <li key={`${item.id}-${index}`} className="designer-item-row" data-choice={choice ? "true" : undefined} data-value={valueField ? "true" : undefined} data-icon={icon ? "true" : undefined}>
      {valueField && <input id={`${rowId}-${valueField.key}`} className="designer-item-name designer-item-value" type="text" value={valueText}
        aria-label={`${list.itemLabel} ${index + 1} ${valueField.label.toLowerCase()}`} maxLength={20}
        onChange={event => update(index, { [valueField.key]: event.currentTarget.value })} />}
      {choice && <div className="designer-item-choice">
        <DesignerInput id={`${rowId}-${choice.key}`} label={`${list.newLabel} ${index + 1} ${String(choice.type.name ?? choice.key).toLowerCase()}`} value={chosen} type={choice.type} compact
          onChange={value => update(index, { [choice.key]: String(value) })} />
      </div>}
      {icon && <div className="designer-item-icon">
        <DesignerInput id={`${rowId}-icon`} label={`${name} icon`} value={item.icon || "none"} type={icon} compact iconContext={iconContext}
          onChange={value => update(index, { icon: String(value) })} />
      </div>}
      <input id={`${rowId}-${textKey}`} className="designer-item-name" type={url ? "url" : "text"} value={text}
        aria-label={choice ? `${name} ${list.itemLabel}` : `${list.itemLabel} ${index + 1}`} title={url ? text : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${rowId}-error` : undefined} maxLength={url ? 300 : 40}
        spellCheck={url ? false : undefined} autoComplete={url ? "off" : undefined}
        onChange={event => update(index, { [textKey]: event.currentTarget.value })} />
      <button type="button" className="designer-item-delete" aria-label={`Delete ${name}`} title={`Delete ${name}`}
        onClick={event => {
          const row = event.currentTarget.closest(".designer-item-list");
          onChange(items.filter((_, at) => at !== index));
          // Keep keyboard focus in the list: the next row's delete, else the previous one.
          requestAnimationFrame(() => {
            const buttons = row?.querySelectorAll<HTMLButtonElement>(".designer-item-delete");
            buttons?.[Math.min(index, buttons.length - 1)]?.focus();
          });
        }}><TrashIcon aria-hidden="true" /></button>
      {error && <p id={`${rowId}-error`} className="designer-error designer-field-error designer-item-error" role="alert">{error}</p>}
    </li>;
  })}</ul>;
}

function useCollectionDraft(value: unknown, onChange: (value: string) => void): [unknown, (value: string) => void] {
  const [draft, setDraft] = useState(value);
  const pending = useRef<string[]>([]);
  useEffect(() => {
    const index = typeof value === "string" ? pending.current.indexOf(value) : -1;
    if (index >= 0) {
      pending.current.splice(0, index + 1);
      if (pending.current.length) return;
    } else pending.current = [];
    setDraft(value);
  }, [value]);
  return [draft, next => {
    pending.current.push(next);
    setDraft(next);
    onChange(next);
  }];
}

function OpacityStepInput({ value, index, steps, onChange }: { value: number; index: number; steps: number[]; onChange: (value: number) => boolean }) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState("");
  useLayoutEffect(() => { setDraft(String(value)); setError(""); }, [value]);
  const commit = (text = draft) => {
    const next = Number(text);
    if (!text.trim() || !Number.isInteger(next) || next < 0 || next > 100) {
      setError("Enter a whole percentage from 0 to 100.");
    } else if (steps.some((step, position) => position !== index && step === next)) {
      setError("This percentage already exists. Enter a unique value.");
    } else {
      setError("");
      setDraft(String(next !== value && !onChange(next) ? value : next));
    }
  };
  const original = readOpacityScale(undefined)[index];
  const edited = original !== undefined && original !== value;
  return <div className="designer-opacity-row" onClick={activateRowInput}>
    <span className="designer-opacity-chip" aria-hidden="true"><span style={{ opacity: value / 100 }} /></span>
    <label htmlFor={id}>Step {index + 1}</label>
    {edited && <button className="designer-reset" type="button" aria-label={`Reset opacity step ${index + 1}`} title={`Reset step ${index + 1} to ${original}%`}
      onClick={() => commit(String(original))}><UndoIcon aria-hidden="true" /></button>}
    <NumericInput id={id} min={0} max={100} step={1} increment={5} unit="%" value={draft} onStep={next => commit(String(next))}
      aria-label={`Opacity step ${index + 1}`} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
      onChange={event => { setDraft(event.target.value); setError(""); }} onBlur={() => commit()}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(); } }} />
    {error && <p className="designer-error" id={`${id}-error`} role="alert">{error}</p>}
  </div>;
}

function OpacityScaleControls({ value, onChange, onReset, dependents, gradientValue }: {
  value: unknown; onChange: (value: string) => void; onReset: () => void; dependents?: (step: number) => string[]; gradientValue?: unknown;
}) {
  const [draft, update] = useCollectionDraft(value, onChange);
  const [deleting, setDeleting] = useState(false);
  const [dependencyError, setDependencyError] = useState("");
  useEffect(() => { setDependencyError(""); }, [gradientValue]);
  let steps: number[] = [];
  let error = "";
  try { steps = readOpacityScale(draft); }
  catch (cause) { error = cause instanceof Error ? cause.message : "Invalid opacity scale."; }
  useEffect(() => { if (steps.length <= 1) setDeleting(false); }, [steps.length]);
  const change = (next: number[]) => {
    const names = steps.filter(step => !next.includes(step)).flatMap(step => dependents?.(step) ?? []);
    if (names.length) { setDependencyError(`Used by ${[...new Set(names)].join(", ")}. Change or remove these gradients first.`); return false; }
    setDependencyError(""); update(JSON.stringify(next)); return true;
  };
  const candidate = [...Array.from({ length: 11 }, (_, i) => 100 - i * 10), ...Array.from({ length: 101 }, (_, i) => 100 - i)].find(step => !steps.includes(step));
  return <section className="designer-group designer-opacity-group" aria-label="Opacity scale controls">
    <div className="designer-category-header"><h3 className="designer-category"><ContrastIcon aria-hidden="true" />Opacity scale</h3>
      <div className="designer-color-actions">
        <button type="button" className="designer-add-color" aria-label="+ Add step" disabled={Boolean(error) || candidate === undefined}
          onClick={() => { if (candidate !== undefined) change([...steps, candidate].sort((a, b) => b - a)); setDeleting(false); }}>
          <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25"><circle cx="8" cy="8" r="6" /><path d="M8 5v6M5 8h6" /></svg>Add step</button>
        {(error || JSON.stringify(steps) !== JSON.stringify(readOpacityScale(undefined))) && <button type="button" aria-label="Reset opacity scale" title="Restore original opacity steps"
          onClick={() => { setDeleting(false); onReset(); }}><UndoIcon aria-hidden="true" /></button>}
        {steps.length > 1 && <><span className="designer-color-action-divider" aria-hidden="true" /><button type="button" aria-label="Delete an opacity step"
          aria-pressed={deleting} onClick={() => setDeleting(!deleting)}><TrashIcon aria-hidden="true" /></button></>}
      </div>
    </div>
    {dependencyError && <p className="designer-error" role="alert">{dependencyError}</p>}
    {error ? <p className="designer-error" role="alert">{error} Reset the opacity scale to restore valid steps.</p> : <>
      {deleting && <p className="designer-hint" role="status">Select a step below to delete. <button type="button" onClick={() => setDeleting(false)}>Cancel</button></p>}
      {steps.map((step, index) => deleting
        ? <button type="button" className="designer-delete-color" key={index} aria-label={`Delete ${step}% opacity`}
          onClick={() => { change(steps.filter((_, position) => position !== index)); setDeleting(false); }}>{step}%<TrashIcon aria-hidden="true" /></button>
        : <OpacityStepInput key={index} value={step} index={index} steps={steps} onChange={next => change(steps.map((step, position) => position === index ? next : step))} />)}
    </>}
  </section>;
}

function activateRowInput(event: React.MouseEvent<HTMLDivElement>) {
  if (!(event.target instanceof Element) || event.target.closest("input, select, textarea, button, a, label[for], [role='option'], [role='dialog']")) return;
  const input = event.currentTarget.querySelector<HTMLElement>("input.designer-color-hex:not(:disabled)")
    ?? event.currentTarget.querySelector<HTMLElement>(".designer-editor-control :is(input:not([type='hidden']):not(.designer-state-radio), select, textarea, button):not(:disabled)")
    ?? event.currentTarget.querySelector<HTMLInputElement>(".designer-opacity-row input:not(:disabled)");
  if (!input) return;
  // Segments and check groups are choices, not fields to open: clicking the row's empty space must not pick the first option.
  if (input instanceof HTMLInputElement && (input.type === "radio" || input.type === "checkbox")) {
    const group = input.closest("[role='radiogroup'], [role='group']");
    (group?.querySelector<HTMLInputElement>("input:checked") ?? input).focus();
    return;
  }
  input.focus();
  input.click();
  if (input instanceof HTMLSelectElement && event.nativeEvent.isTrusted && typeof input.showPicker === "function") input.showPicker();
}

export type DesignerRole = "designer" | "developer" | "admin";
type IconContext = { pack: IconPack; weight: IconWeight };

/** Category names compare case-insensitively: schema groups are lowercase ("content"), panels name them "Content". */
export function sameCategory(category: string | undefined, other: string | undefined): boolean {
  return (category ?? "").toLowerCase() === (other ?? "").toLowerCase();
}

/** Edited state ignores a stored "inherit" where it only means "no value at this layer". */
export function fieldChanged(type: DesignerArgType, value: unknown, initial: unknown): boolean {
  const normalize = (candidate: unknown) => (candidate === INHERIT && !type.options?.includes(INHERIT) ? undefined : candidate);
  return JSON.stringify(normalize(value)) !== JSON.stringify(normalize(initial));
}

/**
 * Icon glyph context for alias selectors: the Icons foundation's library and per-library weight, a component's own
 * icon pack/weight properties, or the active pack.
 */
export function iconContextFor(args: Record<string, unknown>, fallback: IconContext = { pack: "lucide", weight: "regular" }): IconContext {
  if (typeof args.library === "string") return { pack: args.library as IconPack, weight: String(args[`${args.library}Weight`] ?? "regular") as IconWeight };
  const pack = typeof args.iconPack === "string" && args.iconPack !== INHERIT ? args.iconPack as IconPack : fallback.pack;
  const weight = typeof args.iconWeight === "string" && args.iconWeight !== INHERIT ? args.iconWeight as IconWeight : fallback.weight;
  return { pack, weight };
}

/**
 * One inspector row: label left, value right, trailing reset when edited. Designers get the description and token as
 * a tooltip and an accessible description; developers and administrators also see the token line under the field.
 */
function FieldInfo({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return <StudioProvider className="designer-info-scope">
    <Tooltip label={text} open={open} onOpenChange={setOpen} placement="top" delay={0}>
      <button type="button" className="designer-info-button" aria-label={`About ${label.toLowerCase()}`} onClick={() => setOpen(true)}><InfoIcon aria-hidden="true" /></button>
    </Tooltip>
  </StudioProvider>;
}

export function DesignerFieldRow({ id, label, type, value, onChange, changed = false, onReset, description, tokenHint, role = "designer", iconContext, error, warning, layout, accessory, previewRadio, messages }: {
  id: string; label: string; type: DesignerArgType; value: unknown; onChange: (value: unknown) => void;
  /** Item axis and reading direction for axis-aware and directional glyphs. */
  layout?: LayoutContext;
  changed?: boolean; onReset?: () => void; description?: string; tokenHint?: string; role?: DesignerRole; iconContext?: IconContext;
  /** Nearby validation message (for example a rule broken by another token); associated with the field. */
  error?: string;
  /** Advisory message (for example a focus ring under 2px); shown under the field and never blocks the edit. */
  warning?: string;
  accessory?: React.ReactNode;
  previewRadio?: React.ReactNode;
  /** Messages of a paired partner field, shown under the row like this field's own. */
  messages?: React.ReactNode;
}) {
  const showToken = role !== "designer" && Boolean(tokenHint);
  const hidden = [description, showToken ? undefined : tokenHint].filter((text): text is string => Boolean(text))
    .map((text, index, all) => index < all.length - 1 && !/[.!?]$/.test(text) ? `${text}.` : text).join(" ");
  const describedBy = [hidden && `${id}-description`, showToken && `${id}-token`, error && `${id}-error`, warning && `${id}-warning`].filter(Boolean).join(" ") || undefined;
  const tooltip = [description, tokenHint].filter(Boolean).join("\n") || undefined;
  const grouped = Boolean(type.options?.length) || Boolean(type.studioComputed) || Boolean(type.studioOptionIcons);
  const [expanded, setExpanded] = useState(false);
  const summary = useRef<HTMLButtonElement>(null);
  const editor = type.studioReadOnly ? undefined : type.studioEditor;
  const shown = unsetValue(value, type) ? type.studioDefaultValue : value;
  const errorId = error ? `${id}-error` : undefined;
  const resettable = !type.studioComputed && !type.studioCategoryReset && changed && Boolean(onReset);
  // The reset takes its space from the label, which may truncate; its tooltip keeps the full name.
  const labelTitle = [label, tooltip].filter(Boolean).join("\n");
  const labelClass = type.studioCorner || type.studioEdge || type.studioHideLabel ? "designer-label designer-visually-hidden" : "designer-label";
  const paired = Boolean(type.studioRowLabel && accessory);
  const rowLabel = paired ? type.studioRowLabel! : label;
  const input = editor ? <EditorSummary ref={summary} id={id} label={label} kind={editor} value={shown} open={expanded} panelId={`${id}-editor`} describedBy={describedBy} onToggle={() => setExpanded(open => !open)} />
    : <DesignerInput id={id} label={label} value={value} type={type} iconContext={iconContext} describedBy={describedBy} onChange={onChange} compact={paired} {...(error ? { error } : {})} {...(layout ? { layout } : {})} />;
  return <div className="designer-field" title={tooltip} data-resettable={resettable ? "true" : undefined} data-corner={type.studioCorner} data-edge={type.studioEdge}
    data-full-row={type.studioFullRow || type.studioHideLabel || undefined} data-inherit-option={type.studioInheritOption || undefined} onClick={!type.studioComputed ? activateRowInput : undefined}>
    {type.studioInfo ? <div className={`${labelClass} designer-label-info`}>
      {grouped || paired ? <span title={labelTitle}>{rowLabel}</span> : <label htmlFor={id} title={labelTitle}>{label}</label>}
      <FieldInfo label={label} text={type.studioInfo} />
    </div> : grouped || paired ? <span className={labelClass} title={paired ? rowLabel : labelTitle}>{rowLabel}</span> : <label className={labelClass} htmlFor={id} title={labelTitle}>{label}</label>}
    <div className="designer-input">
      <div className="designer-editor">
        <div className={`designer-editor-control${accessory ? " designer-inline-controls" : ""}${previewRadio ? " designer-state-control" : ""}`} data-paired={paired || undefined}>
          {previewRadio}
          {paired ? <div className="designer-paired-value" title={type.studioControlTitle ?? label}>{input}</div> : input}
          {accessory}
        </div>
        {resettable && onReset && <button className="designer-reset" type="button" aria-label={`Reset ${rowLabel.toLowerCase()}`} title={`Reset ${rowLabel.toLowerCase()}`} onClick={onReset}><UndoIcon aria-hidden="true" /></button>}
      </div>
    </div>
    {editor && expanded && <div id={`${id}-editor`} className="designer-editor-panel" role="group" aria-label={`${label} editor`}
      onClick={event => event.stopPropagation()}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setExpanded(false); summary.current?.focus(); } }}>
      {editor === "shadow" && isShadowValue(shown) && <ShadowEditor id={id} label={label} value={shown} error={error} errorId={errorId} onChange={onChange}
        {...(type.studioMaxLayers ? { maxLayers: type.studioMaxLayers } : {})} {...(type.studioShadowPolicy ? { policy: type.studioShadowPolicy } : {})} />}
      {editor === "bezier" && isBezierValue(shown) && type.studioBezierBounds && <BezierEditor id={id} label={label} value={shown} bounds={type.studioBezierBounds} error={error} errorId={errorId} onChange={onChange} />}
    </div>}
    {hidden && <span id={`${id}-description`} className="designer-visually-hidden">{hidden}</span>}
    {showToken && <p id={`${id}-token`} className="designer-hint">{tokenHint}</p>}
    {error && <p id={`${id}-error`} className="designer-error designer-field-error" role="alert">{error}</p>}
    {warning && !error && <p id={`${id}-warning`} className="designer-warning designer-field-error" role="status">{warning}</p>}
    {messages}
  </div>;
}

const COLLAPSED_CATEGORIES_KEY = "uxms.studio.controls.collapsed";

/** Rows of a category; a collapsible category wraps them so the heading can hide them (layout-neutral, `display: contents`). */
function CategoryBody({ id, enabled, collapsed, children }: { id: string; enabled: boolean; collapsed: boolean; children: React.ReactNode }) {
  return enabled ? <div className="designer-group-body" id={id} hidden={collapsed}>{children}</div> : <>{children}</>;
}

/** Warnings declared on argTypes through `studioWarnWhen`, for their current args. */
export function declaredFieldWarnings(argTypes: Record<string, DesignerArgType>, args: Record<string, unknown>): Record<string, string> {
  const matches = (value: unknown, pattern: string) => typeof value === "string" && (pattern.startsWith("*") ? value.endsWith(pattern.slice(1)) : value === pattern);
  return Object.fromEntries(Object.entries(argTypes).flatMap(([key, type]) => {
    const rule = type.studioWarnWhen;
    return rule && Object.entries(rule.args).every(([arg, values]) => values.some(pattern => matches(args[arg], pattern))) ? [[key, rule.message]] : [];
  }));
}

export function DesignerControls({ args, initialArgs, argTypes: givenArgTypes, globals = {}, opacityScale, onChange, onReset, onDeleteGradients = () => undefined, hideResetAction = false, hideSearch = false, className, tokenHints = {}, category, excludeCategory, title, caption, hideCategoryHeadings = false, resetLabel, emptyMessage = "No properties match this search.", role = "designer", iconContext: activeIconContext, fieldErrors = {}, fieldWarnings: givenFieldWarnings = {}, validateField, spacingScale, collapsibleCategories = false }: {
  args: Record<string, unknown>; initialArgs: Record<string, unknown>; argTypes: Record<string, DesignerArgType>; globals?: Record<string, unknown>;
  onChange: (args: Record<string, unknown>) => void; onReset: (keys?: string[]) => void; tokenHints?: Record<string, string>;
  onDeleteGradients?: (ids: string[]) => string | undefined;
  hideResetAction?: boolean;
  hideSearch?: boolean;
  className?: string;
  category?: string; excludeCategory?: string; title?: string; caption?: string; hideCategoryHeadings?: boolean; resetLabel?: string; emptyMessage?: string;
  /** Studio role: developers and administrators also see each field's token line. */
  role?: DesignerRole;
  /** Icon pack and weight used for alias glyphs when the story has no icon library properties. */
  iconContext?: IconContext;
  /** Messages for fields whose stored value breaks a rule (keyed by arg key). */
  fieldErrors?: Record<string, string>;
  fieldWarnings?: Record<string, string>;
  /** Checks a candidate before it is applied; a message rejects the edit, shows beside the field and leaves state unchanged. */
  validateField?: (key: string, value: unknown) => string | undefined;
  spacingScale?: SpacingScaleControlProps;
  /** The system's Foundations > Color opacity scale; opacity-step fields offer its steps. */
  opacityScale?: readonly number[];
  /** Category headings expand and collapse their rows (Composites and above); the choice persists per category name. */
  collapsibleCategories?: boolean;
}) {
  const id = useId();
  const [collapsedCategories, setCollapsedCategories] = usePersistentList(COLLAPSED_CATEGORIES_KEY);
  const argTypes = useMemo(() => {
    if (!opacityScale || !Object.values(givenArgTypes).some(type => type.studioOpacitySteps)) return givenArgTypes;
    return Object.fromEntries(Object.entries(givenArgTypes).map(([key, type]) => [key, opacityScaleControl(type as Parameters<typeof opacityScaleControl>[0], opacityScale, args[key]) as DesignerArgType]));
  }, [givenArgTypes, opacityScale, args]);
  const fieldWarnings = useMemo(() => ({ ...declaredFieldWarnings(argTypes, args), ...givenFieldWarnings }), [argTypes, args, givenFieldWarnings]);
  const [rejected, setRejected] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  // Storybook echoes args asynchronously; a click immediately after unlocking must already be independent.
  const [pendingLinks, setPendingLinks] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setPendingLinks(current => {
      const entries = Object.entries(current).filter(([key, value]) => argTypes[key] && args[key] !== value);
      return entries.length === Object.keys(current).length ? current : Object.fromEntries(entries);
    });
  }, [args, argTypes]);
  const [deletingBrand, setDeletingBrand] = useState(false);
  const [dependencyError, setDependencyError] = useState("");
  const [gradientDraft, updateGradients] = useCollectionDraft(args[GRADIENT_KEY], value => onChange({ [GRADIENT_KEY]: value }));
  useEffect(() => { setDependencyError(""); }, [gradientDraft]);
  const gradientsEnabled = Boolean(argTypes[GRADIENT_KEY]?.studioGradients);
  let gradients: ReturnType<typeof readGradients> = [];
  let gradientSources: GradientSource[] = [];
  let gradientError = "";
  if (gradientsEnabled) {
    try {
      gradients = readGradients(gradientDraft);
      gradientSources = gradientSourcesFromControls(args, argTypes);
      validateGradientSources(gradients, gradientSources, readOpacityScale(args[OPACITY_SCALE_KEY]));
    }
    catch (cause) { gradientError = (cause as Error).message; }
  }
  const [collectionDraft, setCollectionDraft] = useCollectionDraft(args[BRAND_COLLECTION_KEY], value => onChange({ [BRAND_COLLECTION_KEY]: value }));
  const opacityEnabled = Boolean(argTypes[OPACITY_SCALE_KEY]?.studioOpacityScale);
  const showOpacity = opacityEnabled && (!category || sameCategory(category, "Opacity scale")) && !sameCategory(excludeCategory, "Opacity scale")
    && "opacity scale steps percentages".includes(query.toLowerCase());
  const brandTypes = Object.entries(argTypes).filter(([, type]) => type.studioColorLabelKey && type.table?.category === "Brand colors");
  const collectionEnabled = Boolean(argTypes[BRAND_COLLECTION_KEY]?.studioColorCollection);
  let collection: BrandCollection = { added: [], removed: [] };
  let collectionError = "";
  if (collectionEnabled) {
    try { collection = readBrandCollection(collectionDraft, brandTypes.map(([key]) => key)); }
    catch (error) { collectionError = error instanceof Error ? error.message : "Invalid brand color collection."; }
  }
  const brandCount = brandTypes.length - collection.removed.length + collection.added.length;
  useEffect(() => { if (brandCount <= 1) setDeletingBrand(false); }, [brandCount]);
  const updateCollection = (next: BrandCollection) => {
    const serialized = JSON.stringify(next);
    setCollectionDraft(serialized);
  };
  const deleteBrand = (key: string, added: boolean) => {
    const source = added ? `brand-${key}` : key;
    const names = gradients.filter(g => [g.start, g.end].some(endpoint => endpoint.source === source || endpoint.source.startsWith(`${source}.`))).map(g => g.name);
    if (names.length) { setDependencyError(`Used by ${names.join(", ")}. Change or remove these gradients first.`); return; }
    setDependencyError("");
    updateCollection(added ? { ...collection, added: collection.added.filter(color => color.id !== key) }
      : { ...collection, removed: [...collection.removed, key] });
    setDeletingBrand(false);
  };
  const previewArgs = new Set(Object.entries(argTypes).flatMap(([key, type]) => type.studioNestedElements ? [key] : type.studioCornerLink || type.studioEdgeLink ? [type.studioCornerLink ?? type.studioEdgeLink!] : type.studioPreviewState ? [type.studioPreviewState.arg] : []));
  const availableControls = Object.entries(argTypes).filter(([key, type]) => !previewArgs.has(key) && !type.studioSpacingScale && !type.studioGradients && !type.studioColorLabel && !type.studioColorCollection && !type.studioOpacityScale && !collection.removed.includes(key) && (isControlEnabled(type.control) || type.studioComputed) && !type.table?.disable && (!category || sameCategory(type.table?.category, category)) && (!excludeCategory || !sameCategory(type.table?.category, excludeCategory)) && controlIsVisible(type, args, globals, argTypes));
  const matchesSearch = ([key, type]: [string, DesignerArgType]) => `${fieldLabel(key, type)} ${type.studioColorLabelKey ? args[type.studioColorLabelKey] ?? "" : ""} ${type.description ?? ""} ${tokenHints[key] ?? ""}`.toLowerCase().includes(query.toLowerCase());
  const controls = availableControls.filter(entry => matchesSearch(entry) || Boolean(entry[1].studioInlineControl && availableControls.some(child => child[0] === entry[1].studioInlineControl && matchesSearch(child))));
  const inlineKeys = new Set(controls.flatMap(([, type]) => type.studioInlineControl && availableControls.some(([key]) => key === type.studioInlineControl) ? [type.studioInlineControl] : []));
  const linkedFields = (key: string) => {
    const link = argTypes[key]?.studioCornerLink ?? argTypes[key]?.studioEdgeLink;
    return link && (pendingLinks[link] ?? args[link]) === true ? Object.keys(argTypes).filter(candidate => (argTypes[candidate]?.studioCornerLink ?? argTypes[candidate]?.studioEdgeLink) === link) : [key];
  };
  const resetField = (...fields: string[]) => {
    const keys = fields.flatMap(linkedFields);
    setRejected(current => Object.fromEntries(Object.entries(current).filter(([candidate]) => !keys.includes(candidate))));
    onReset(keys);
  };
  const changeField = (key: string, type: DesignerArgType, value: unknown) => {
    const keys = linkedFields(key);
    const problem = keys.map(candidate => validateField?.(candidate, value)).find(Boolean);
    setRejected(({ [key]: _gone, ...rest }) => problem ? { ...rest, [key]: problem } : rest);
    if (!problem) (type.studioInheritOption && value === INHERIT) || (type.studioUnsetOption !== undefined && value === type.studioUnsetOption) || ((type.studioShadeToken || type.studioSemanticColor) && value === type.studioDefaultValue)
      ? onReset(keys) : onChange(Object.fromEntries(keys.map(candidate => [candidate, value])));
  };
  // Rapid list edits (typing, repeated Add) build on the last list written, not on args that have not caught up yet.
  const itemListSent = useRef<Record<string, { sent: string; base: unknown }>>({});
  const itemListValue = (key: string) => {
    const pending = itemListSent.current[key];
    const current = args[key] ?? argTypes[key]?.studioDefaultValue;
    return readItemList(pending && (current === pending.sent || args[key] === pending.base) ? pending.sent : current);
  };
  const writeItemList = (key: string, items: DesignerListItem[]) => {
    const sent = JSON.stringify(items);
    itemListSent.current[key] = { sent, base: args[key] };
    onChange({ [key]: sent });
  };
  const resetItemList = (key: string) => {
    delete itemListSent.current[key];
    resetField(key);
  };
  const editableControls = controls.filter(([, type]) => !type.studioComputed);
  const categories = [...new Set(controls.map(([, type]) => type.table?.category ?? "Properties"))];
  if (collectionEnabled && (!category || sameCategory(category, "Brand colors")) && !sameCategory(excludeCategory, "Brand colors") && !categories.includes("Brand colors")) categories.unshift("Brand colors");
  const categoryOrder = ["preview", "content", "appearance", "component style", "color", "shape", "layout", "typography", "icon", "icons", "state", "behavior", "accessibility", "properties"];
  const categoryRank = (category: string) => {
    const rank = categoryOrder.indexOf(category.toLowerCase());
    return rank < 0 ? categoryOrder.length : rank;
  };
  const categoryFirstOrder = (category: string) => Math.min(...controls.filter(([, type]) => (type.table?.category ?? "Properties") === category).map(([, type]) => type.studioOrder ?? Number.MAX_SAFE_INTEGER));
  categories.sort((a, b) => categoryRank(a) - categoryRank(b) || categoryFirstOrder(a) - categoryFirstOrder(b));
  controls.sort((a, b) => categories.indexOf(a[1].table?.category ?? "Properties") - categories.indexOf(b[1].table?.category ?? "Properties")
    || (a[1].studioOrder ?? Number.MAX_SAFE_INTEGER) - (b[1].studioOrder ?? Number.MAX_SAFE_INTEGER));
  return <DesignerSurface className={className} data-testid="designer-controls">
    {(title || caption) && <header>{title && <h2 className="designer-heading">{title}</h2>}{caption && <p className="designer-caption">{caption}</p>}</header>}
    {!hideSearch && <DesignerSearch label="Find a design property" placeholder="Find a property or token…" value={query} onChange={setQuery} />}
    {collectionError && <p className="designer-error" role="alert">{collectionError} Reset the palette to restore valid colors.</p>}
    {(dependencyError || gradientError) && <p className="designer-error" role="alert">{dependencyError || gradientError}</p>}
    <div className="designer-fields">{categories.map(group => {
      const groupControls = controls.filter(([key, type]) => !inlineKeys.has(key) && (type.table?.category ?? "Properties") === group);
      const GroupIcon = /\bcolou?rs?\b/i.test(group) ? PaintBrushIcon : categoryIcons[group.toLowerCase()] ?? CategoryIcon;
      const stateGroup = groupControls.some(([, type]) => type.studioPreviewState);
      const stateArg = groupControls.find(([, type]) => type.studioPreviewState)?.[1].studioPreviewState?.arg;
      const Group = stateGroup ? "div" : "section";
      const cornerGroup = groupControls.some(([, type]) => type.studioCorner || type.studioEdge);
      const linkType = groupControls.find(([, type]) => type.studioCornerLink || type.studioEdgeLink)?.[1];
      const linkArg = linkType?.studioCornerLink ?? linkType?.studioEdgeLink;
      const edgeGroup = groupControls.some(([, type]) => type.studioEdge);
      const linked = Boolean(linkArg && (pendingLinks[linkArg] ?? args[linkArg]) === true);
      const LinkIcon = linked ? LockIcon : UnlockIcon;
      const categoryKeys = groupControls.some(([, type]) => type.studioCategoryReset)
        ? Object.entries(argTypes).filter(([, type]) => (type.table?.category ?? "Properties") === group).map(([key]) => key) : [];
      const categoryChanged = categoryKeys.some(key => fieldChanged(argTypes[key]!, args[key], initialArgs[key]));
      const collapsible = collapsibleCategories && !hideCategoryHeadings;
      const groupKey = group.toLowerCase();
      // A search shows every match, so it opens collapsed categories without changing the saved choice.
      const collapsed = collapsible && !query.trim() && collapsedCategories.includes(groupKey);
      const groupEdited = collapsed && groupControls.some(([key, type]) => fieldChanged(type, args[key], initialArgs[key])
        || Boolean(type.studioInlineControl && argTypes[type.studioInlineControl] && fieldChanged(argTypes[type.studioInlineControl]!, args[type.studioInlineControl], initialArgs[type.studioInlineControl])));
      const bodyId = `${id}-category-${groupKey.replace(/[^a-z0-9]+/g, "-")}`;
      return <Group className="designer-group" data-corners={cornerGroup && !edgeGroup || undefined} data-edges={edgeGroup || undefined} key={group} role={stateGroup ? "radiogroup" : undefined} aria-label={stateGroup ? group : `${group} controls`}>
        {!hideCategoryHeadings && <div className="designer-category-header">{collapsible
          ? <h3 className="designer-category designer-category-collapsible" data-icon={GroupIcon === CategoryIcon ? "generic" : undefined}>
            <button type="button" className="designer-category-toggle" aria-expanded={!collapsed} aria-controls={bodyId} aria-label={groupEdited ? `${group}, edited` : group}
              title={collapsed ? `Expand ${group.toLowerCase()}` : `Collapse ${group.toLowerCase()}`}
              onClick={() => setCollapsedCategories(collapsed ? collapsedCategories.filter(name => name !== groupKey) : [...collapsedCategories, groupKey])}>
              <GroupIcon aria-hidden="true" focusable="false" />{group}
              {groupEdited && <span className="designer-category-edited" title="Has edited properties" />}
              <ChevronSmallDownIcon className="designer-category-chevron" aria-hidden="true" focusable="false" />
            </button>
          </h3>
          : <h3 className="designer-category" data-icon={GroupIcon === CategoryIcon ? "generic" : undefined}><GroupIcon aria-hidden="true" focusable="false" />{group}</h3>}
          {categoryChanged && <button className="designer-reset designer-category-reset" type="button" aria-label={`Reset ${group.toLowerCase()}`} title={`Reset ${group.toLowerCase()}`}
            onClick={() => {
              setRejected(current => Object.fromEntries(Object.entries(current).filter(([key]) => !categoryKeys.includes(key))));
              onReset(categoryKeys);
            }}><UndoIcon aria-hidden="true" /></button>}
          {linkArg && <button className="designer-corner-link" type="button" aria-label={`Link ${group} ${edgeGroup ? "edges" : "corners"}`} aria-pressed={linked}
            title={linked ? `Unlock ${group.toLowerCase()} ${edgeGroup ? "edges" : "corners"}` : `Lock ${group.toLowerCase()} ${edgeGroup ? "edges" : "corners"} to the ${edgeGroup ? "left" : "top-left"} value`}
            onClick={() => {
              const linkedEntries = Object.entries(argTypes).filter(([, type]) => (type.studioCornerLink ?? type.studioEdgeLink) === linkArg);
              const first = linkedEntries.find(([, type]) => edgeGroup ? type.studioEdge === "left" : type.studioCorner === "top-left");
              if (!first) throw new Error(`Linked ${group} ${edgeGroup ? "edges" : "corners"} require a ${edgeGroup ? "left" : "top-left"} field.`);
              setPendingLinks(current => ({ ...current, [linkArg]: !linked }));
              onChange({ [linkArg]: !linked, ...(!linked ? Object.fromEntries(linkedEntries.map(([key]) => [key, args[first[0]] ?? initialArgs[first[0]] ?? first[1].studioDefaultValue])) : {}) });
            }}><LinkIcon aria-hidden="true" /></button>}
          {groupControls.filter(([, type]) => type.studioItemList).map(([key, type]) => {
            const list = type.studioItemList!;
            const items = itemListValue(key);
            const next = newListItem(list, items);
            const full = items.length >= list.maxItems || !next;
            return <div className="designer-color-actions" key={key}>
              <button type="button" className="designer-add-color" aria-label={`+ ${list.addLabel}`} disabled={full}
                title={full ? list.choice?.unique ? `Every ${String(list.choice.type.name ?? "option").toLowerCase()} is in the list` : `Up to ${list.maxItems} rows` : undefined} onClick={() => {
                  if (!next) return;
                  writeItemList(key, [...items, next]);
                  setQuery("");
                }}><svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25"><circle cx="8" cy="8" r="6" /><path d="M8 5v6M5 8h6" /></svg>{list.addLabel}</button>
              {fieldChanged(type, args[key], initialArgs[key]) && <button type="button" aria-label={`Reset ${fieldLabel(key, type).toLowerCase()}`} title={`Restore the original ${fieldLabel(key, type).toLowerCase()}`}
                onClick={() => resetItemList(key)}><UndoIcon aria-hidden="true" /></button>}
            </div>;
          })}
          {group === "Brand colors" && collectionEnabled && <div className="designer-color-actions">
            <button type="button" className="designer-add-color" aria-label="+ Add color" disabled={Boolean(collectionError)} onClick={() => {
              const added = { id: crypto.randomUUID(), name: `Brand color ${brandCount + 1}`, value: "#3986eb" };
              updateCollection({ ...collection, added: [...collection.added, added] });
              setQuery("");
              setDeletingBrand(false);
            }}><svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25"><circle cx="8" cy="8" r="6" /><path d="M8 5v6M5 8h6" /></svg>Add color</button>
            {(collection.added.length > 0 || collection.removed.length > 0 || collectionError) && <button type="button" aria-label="Reset brand colors" title="Restore original brand colors" onClick={() => {
              setDeletingBrand(false);
              onReset([BRAND_COLLECTION_KEY, ...brandTypes.flatMap(([key, type]) => type.studioColorLabelKey ? [key, type.studioColorLabelKey] : [key])]);
            }}><UndoIcon aria-hidden="true" /></button>}
            {brandCount > 1 && <><span className="designer-color-action-divider" aria-hidden="true" /><button type="button" aria-label="Delete a brand color" title="Select a brand color to delete" aria-pressed={deletingBrand} disabled={Boolean(collectionError)}
              onClick={() => { setDeletingBrand(!deletingBrand); setQuery(""); }}><TrashIcon aria-hidden="true" /></button></>}
          </div>}
        </div>}
        <CategoryBody id={bodyId} enabled={collapsible} collapsed={collapsed}>
        {stateArg && argTypes[stateArg]?.options?.includes("none") && <div className="designer-field">
          <label className="designer-label" htmlFor={`${id}-${stateArg}-none`}>No state</label>
          <div className="designer-editor-control designer-state-control">
            <input id={`${id}-${stateArg}-none`} className="designer-state-radio" type="radio" name={`${id}-${stateArg}`} value="none" aria-label="No state"
              title="Use natural pointer and keyboard interaction"
              checked={(args[stateArg] ?? argTypes[stateArg]?.studioDefaultValue) === "none"}
              onChange={() => onChange({ [stateArg]: "none" })} />
          </div>
        </div>}
        {group === "Brand colors" && deletingBrand && <p className="designer-hint" role="status">Select a color below to delete. <button type="button" onClick={() => setDeletingBrand(false)}>Cancel</button></p>}
        {groupControls.map(([key, type]) => {
          const label = fieldLabel(key, type);
          const inputId = `${id}-${key}`;
          const value = type.studioComputed === "displayStyleCount" ? displayStyleSummary(args) : args[key] ?? type.studioDefaultValue;
          const labelKey = type.studioColorLabelKey;
          const previewState = type.studioPreviewState;
          const previewValue = previewState && (args[previewState.arg] ?? argTypes[previewState.arg]?.studioDefaultValue);
          const previewRadio = previewState && <input className="designer-state-radio" type="radio"
            name={`${id}-${previewState.arg}`} value={previewState.value} aria-label={label}
            title={`Preview ${label.toLowerCase()} state`}
            checked={previewValue === previewState.value || Boolean(previewState.aliases?.some(alias => alias === previewValue))}
            onChange={() => onChange({ [previewState.arg]: previewState.value })} />;
          const inline = type.studioInlineControl ? availableControls.find(([child]) => child === type.studioInlineControl) : undefined;
          const pairedChild = inline && type.studioRowLabel ? inline : undefined;
          const pairedChildError = pairedChild && (rejected[pairedChild[0]] ?? fieldErrors[pairedChild[0]]);
          const pairedChildDescription = pairedChild && [pairedChild[1].description, tokenHints[pairedChild[0]]].filter(Boolean).join("\n");
          const accessory = pairedChild ? (() => {
            const [child, childType] = pairedChild;
            const childId = `${id}-${child}`;
            return <div className="designer-paired-value" title={childType.studioControlTitle ?? fieldLabel(child, childType)}>
              <DesignerInput id={childId} label={fieldLabel(child, childType)} value={args[child] ?? childType.studioDefaultValue} type={childType} compact
                describedBy={[pairedChildDescription && `${childId}-description`, pairedChildError && `${childId}-error`].filter(Boolean).join(" ") || undefined}
                error={pairedChildError} onChange={value => changeField(child, childType, value)} />
            </div>;
          })() : inline && (() => {
            const [child, childType] = inline;
            const childLabel = fieldLabel(child, childType);
            const childId = `${id}-${child}`;
            const childError = rejected[child] ?? fieldErrors[child];
            const description = [childType.description, tokenHints[child]].filter(Boolean).join("\n");
            return <div className="designer-inline-value" title={description || childLabel}>
              <span className="designer-inline-reset-slot">{fieldChanged(childType, args[child], initialArgs[child]) && <button className="designer-reset" type="button" aria-label={`Reset ${childLabel.toLowerCase()}`} onClick={() => resetField(child)}><UndoIcon aria-hidden="true" /></button>}</span>
              <DesignerInput id={childId} label={childLabel} value={args[child] ?? childType.studioDefaultValue} type={childType}
                iconContext={childType.studioIconAliasOptions ? iconContextFor(args, activeIconContext) : undefined}
                describedBy={[description && `${childId}-description`, childError && `${childId}-error`].filter(Boolean).join(" ") || undefined}
                error={childError} onChange={value => changeField(child, childType, value)} />
              {description && <span className="designer-visually-hidden" id={`${childId}-description`}>{description}</span>}
              {childError && <p id={`${childId}-error`} className="designer-error designer-field-error" role="alert">{childError}</p>}
              {role !== "designer" && tokenHints[child] && <p className="designer-hint">{tokenHints[child]}</p>}
            </div>;
          })();
          if (type.studioItemList) return <div key={key} className="designer-field designer-item-field" title={type.description}>
            <ItemListRows id={inputId} items={itemListValue(key)} type={type} iconContext={iconContextFor(args, activeIconContext)}
              showIcon={!type.studioItemList.iconWhen || args[type.studioItemList.iconWhen] === true}
              onChange={items => writeItemList(key, items)} />
          </div>;
          if (!labelKey) return <DesignerFieldRow key={key} id={inputId} label={label} type={type} value={value} role={role}
            description={type.description} tokenHint={tokenHints[key]}
            iconContext={type.studioIconAliasOptions ? iconContextFor(args, activeIconContext) : undefined}
            error={rejected[key] ?? fieldErrors[key]} warning={fieldWarnings[key]}
            {...(type.studioOptionIcons || type.studioIconAxis ? { layout: { axis: itemAxis(type, args, argTypes), rtl: globals[GLOBALS.dir] === "rtl" } } : {})}
            changed={fieldChanged(type, args[key], initialArgs[key]) || Boolean(pairedChild && fieldChanged(pairedChild[1], args[pairedChild[0]], initialArgs[pairedChild[0]]))}
            accessory={accessory}
            previewRadio={previewRadio}
            messages={pairedChild && <>
              {pairedChildDescription && <span id={`${id}-${pairedChild[0]}-description`} className="designer-visually-hidden">{pairedChildDescription}</span>}
              {role !== "designer" && tokenHints[pairedChild[0]] && <p className="designer-hint">{tokenHints[pairedChild[0]]}</p>}
              {pairedChildError && <p id={`${id}-${pairedChild[0]}-error`} className="designer-error designer-field-error" role="alert">{pairedChildError}</p>}
            </>}
            onReset={() => pairedChild ? resetField(key, pairedChild[0]) : resetField(key)}
            onChange={value => changeField(key, type, value)} />;
          if (group === "Brand colors" && deletingBrand) return <button key={key} type="button" className="designer-delete-color" aria-label={`Delete ${String(args[labelKey] ?? label)}`} onClick={() => deleteBrand(key, false)}>
            <span className="designer-color-chip" style={{ background: typeof value === "string" ? value : "" }} aria-hidden="true" />{String(args[labelKey] ?? label)}<TrashIcon aria-hidden="true" />
          </button>;
          const tooltip = [type.description, tokenHints[key] ?? type.studioDefaultToken].filter(Boolean).join("\n") || undefined;
          return <div key={key} className="designer-field" title={tooltip} onClick={activateRowInput}>
            <div className="designer-input designer-palette-input">
              <div className="designer-editor">
                <div className="designer-editor-control">
                  <PaletteColorControl label={label} name={typeof args[labelKey] === "string" ? String(args[labelKey]) : label} value={typeof value === "string" ? value : ""}
                    describedBy={fieldWarnings[key] ? `${inputId}-warning` : undefined}
                    onResetName={JSON.stringify(args[labelKey]) !== JSON.stringify(initialArgs[labelKey]) ? () => onReset([labelKey]) : undefined}
                    onNameChange={value => onChange({ [labelKey]: value })} onChange={value => onChange({ [key]: value })} />
                </div>
                {JSON.stringify(args[key]) !== JSON.stringify(initialArgs[key]) && <button className="designer-reset" type="button" aria-label={`Reset ${label.toLowerCase()}`} title={`Reset ${label.toLowerCase()}`} onClick={() => onReset([key])}><UndoIcon aria-hidden="true" /></button>}
              </div>
            </div>
            {fieldWarnings[key] && <p id={`${inputId}-warning`} className="designer-warning designer-field-error" role="status">{fieldWarnings[key]}</p>}
          </div>;
        })}
        {group === "Brand colors" && collectionEnabled && collection.added.filter(color => color.name.toLowerCase().includes(query.toLowerCase())).map(color => deletingBrand
          ? <button key={color.id} type="button" className="designer-delete-color" aria-label={`Delete ${color.name}`} onClick={() => deleteBrand(color.id, true)}><span className="designer-color-chip" style={{ background: color.value }} aria-hidden="true" />{color.name}<TrashIcon aria-hidden="true" /></button>
          : <div key={color.id} className="designer-field" onClick={activateRowInput}><div className="designer-input designer-palette-input">
            <PaletteColorControl label={color.name} name={color.name} value={color.value}
              onNameChange={name => updateCollection({ ...collection, added: collection.added.map(item => item.id === color.id ? { ...item, name } : item) })}
              onChange={value => updateCollection({ ...collection, added: collection.added.map(item => item.id === color.id ? { ...item, value } : item) })} />
          </div></div>)}
        </CategoryBody>
      </Group>;
    })}{spacingScale && <SpacingScaleControls {...spacingScale} query={query} />}{showOpacity && <OpacityScaleControls value={args[OPACITY_SCALE_KEY]}
      gradientValue={gradientDraft}
      dependents={step => gradients.filter(g => g.start.opacity === step || g.end.opacity === step).map(g => g.name)}
      onChange={value => onChange({ [OPACITY_SCALE_KEY]: value })} onReset={() => onReset([OPACITY_SCALE_KEY])} />}
      {gradientsEnabled && !gradientError && (!category || sameCategory(category, "Gradient")) && !sameCategory(excludeCategory, "Gradient") && <GradientControls value={gradientDraft}
        sources={gradientSources} steps={readOpacityScale(args[OPACITY_SCALE_KEY])} onChange={updateGradients} onDelete={onDeleteGradients}
        sourcePicker={({ id, label, sources, value, onChange }) => <FloatingDropdown id={id} label={label}
          options={sources.map(source => ({ value: source.id, label: source.label, group: source.group, swatch: source.value,
            description: `${source.token ?? source.id}${source.shade ? ` · calculated ${source.shade}` : ""} · ${source.value}` }))}
          selected={sources.findIndex(source => source.id === value)} onChange={index => onChange(sources[index]!.id)} />}
        segmentPicker={props => <Segments {...props} />} />}
      {!controls.length && !showOpacity && query.trim() && <p>{emptyMessage}</p>}</div>
    {!hideResetAction && <button type="button" disabled={!editableControls.length && !collectionEnabled && !opacityEnabled} onClick={() => { setDeletingBrand(false); category ? onReset([...Object.entries(argTypes).filter(([, type]) => sameCategory(type.table?.category, category)).map(([key]) => key)]) : onReset(); }}>{resetLabel ?? (category ? `Reset ${category.toLowerCase()}` : "Reset playground")}</button>}
  </DesignerSurface>;
}
