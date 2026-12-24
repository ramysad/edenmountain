import React from "react";
import { useArgs, useGlobals } from "storybook/manager-api";
import { ActionList, Button, PopoverProvider, ToggleButton } from "storybook/internal/components";
import { styled } from "storybook/theming/emotion";
import { EditIcon, GlobeIcon, GridIcon, MoonIcon, RulerIcon, SunIcon } from "@storybook/icons";
import { ADDON_ID, EDIT_MODE_GLOBAL, GLOBALS } from "./constants.js";
import { useCanvasAnnotationPreference } from "./experience.js";
import { PREVIEW_DEFAULTS, PREVIEW_SETTINGS, TYPOGRAPHY_DEFAULTS, previewSummary } from "./settings.js";
import { Segments } from "./designer-controls.js";
import { DesignerSurface } from "./designer-surface.js";

export const PREVIEW_TOOL_ID = `${ADDON_ID}/preview-as`;
export const MODE_TOOL_ID = `${ADDON_ID}/preview-mode`;
export const LANGUAGE_TOOL_ID = `${ADDON_ID}/preview-language`;
export const EDIT_TOOL_ID = `${ADDON_ID}/edit-elements`;
export const GRID_TOOL_ID = `${ADDON_ID}/grid`;
export const MEASURE_TOOL_ID = `${ADDON_ID}/measure`;

export function GridTool() {
  const [globals, updateGlobals] = useGlobals();
  const backgrounds = globals.backgrounds ?? {};
  const active = backgrounds.grid === true;
  return <ToggleButton variant="ghost" padding="small" ariaLabel="Grid visibility" tooltip="Toggle grid visibility" pressed={active}
    onClick={() => updateGlobals({ backgrounds: { ...backgrounds, grid: !active } })}>
    <GridIcon aria-hidden="true" />
  </ToggleButton>;
}

export function MeasureTool() {
  const [globals, updateGlobals] = useGlobals();
  const active = globals.measureEnabled === true;
  return <ToggleButton variant="ghost" padding="small" ariaLabel="Measure" tooltip="Toggle measurement annotations" pressed={active}
    onClick={() => updateGlobals({ measureEnabled: !active })}>
    <RulerIcon aria-hidden="true" />
  </ToggleButton>;
}

export function EditElementsTool() {
  const [globals, updateGlobals] = useGlobals();
  const active = globals[EDIT_MODE_GLOBAL] === true;
  return <ToggleButton variant="ghost" padding="small" ariaLabel="Edit elements" pressed={active}
    data-testid="uxms-edit-elements" onClick={() => updateGlobals({ [EDIT_MODE_GLOBAL]: !active })}>
    <EditIcon aria-hidden="true" />
  </ToggleButton>;
}

/** One toolbar menu instead of six switches; the button text summarises the current preview. */
export function PreviewAsTool() {
  const [globals, updateGlobals] = useGlobals();
  useCanvasAnnotationPreference(globals.measureEnabled, enabled => updateGlobals({ measureEnabled: enabled }));
  const [args = {}, updateArgs, resetArgs] = useArgs();
  const summary = previewSummary({ ...globals, ...(args.studioAppearance === "light" || args.studioAppearance === "dark" ? { uxmsMode: args.studioAppearance } : {}) });
  return (
    <PopoverProvider
      ariaLabel="Preview settings"
      placement="bottom"
      padding={0}
      popover={
        <Menu role="group" aria-label="Preview settings" data-uxms-motion={globals.uxmsMotion ?? "system"}>
          {PREVIEW_SETTINGS.map((setting) => {
            const id = `uxms-preview-${setting.global}`;
            const value = setting.global === GLOBALS.mode && (args.studioAppearance === "light" || args.studioAppearance === "dark")
              ? args.studioAppearance
              : globals[setting.global] ?? PREVIEW_DEFAULTS[setting.global];
            return (
              <div key={setting.global} className="row">
                <span id={id} title={setting.description}>{setting.label}</span>
                <Segments label={setting.label} value={String(value)}
                  options={setting.options.map(option => ({ value: option.value, label: option.title }))}
                  onChange={value => {
                    if (setting.global === GLOBALS.mode) updateArgs({ studioAppearance: "default" });
                    updateGlobals({ [setting.global]: value });
                  }} />
              </div>
            );
          })}
          <button type="button" className="reset" onClick={() => {
            const resetKeys = [
              "studioAppearance",
              ...(Object.hasOwn(args, "sourceLocale") ? ["sourceLocale"] : []),
              ...(args.language === "auto" || args.language === "en" || args.language === "ar" ? ["language"] : []),
            ];
            resetArgs(resetKeys);
            updateGlobals({ ...PREVIEW_DEFAULTS, ...TYPOGRAPHY_DEFAULTS });
          }}>Reset preview</button>
        </Menu>
      }
    >
      <Button variant="ghost" ariaLabel={false} tooltip="Preview settings: theme, motion and contrast. Mode and language are in the toolbar." data-testid="uxms-preview-as">
        Preview as: {summary}
      </Button>
    </PopoverProvider>
  );
}

export function PreviewModeTool() {
  const [globals, updateGlobals] = useGlobals();
  const [args = {}, updateArgs] = useArgs();
  const mode = args.studioAppearance === "dark" || args.studioAppearance === "light"
    ? args.studioAppearance
    : globals[GLOBALS.mode] === "dark" ? "dark" : "light";
  const Icon = mode === "dark" ? MoonIcon : SunIcon;
  return (
    <PopoverProvider
      ariaLabel="Preview mode"
      placement="bottom"
      padding={0}
      popover={({ onHide }) => <ActionList>
        <ActionList.Item active={mode === "light"}>
          <ActionList.Action ariaLabel={false} onClick={() => {
            updateArgs({ studioAppearance: "light" });
            updateGlobals({ [GLOBALS.mode]: "light" });
            onHide();
          }}>
            <ActionList.Icon><SunIcon aria-hidden="true" /></ActionList.Icon>
            <ActionList.Text>Light</ActionList.Text>
          </ActionList.Action>
        </ActionList.Item>
        <ActionList.Item active={mode === "dark"}>
          <ActionList.Action ariaLabel={false} onClick={() => {
            updateArgs({ studioAppearance: "dark" });
            updateGlobals({ [GLOBALS.mode]: "dark" });
            onHide();
          }}>
            <ActionList.Icon><MoonIcon aria-hidden="true" /></ActionList.Icon>
            <ActionList.Text>Dark</ActionList.Text>
          </ActionList.Action>
        </ActionList.Item>
      </ActionList>}
    >
      <Button variant="ghost" padding="small" ariaLabel={`Preview mode: ${mode === "dark" ? "Dark" : "Light"}`} data-testid="uxms-preview-mode">
        <Icon aria-hidden="true" />
      </Button>
    </PopoverProvider>
  );
}

export function PreviewLanguageTool() {
  const [globals, updateGlobals] = useGlobals();
  const [args = {}, updateArgs] = useArgs();
  const storyLanguage = args.sourceLocale === "en" || args.sourceLocale === "ar"
    ? args.sourceLocale
    : args.language === "en" || args.language === "ar" ? args.language : undefined;
  const language = storyLanguage ?? (globals[GLOBALS.dir] === "rtl" ? "ar" : "en");
  return (
    <PopoverProvider
      ariaLabel="Preview language"
      placement="bottom"
      padding={0}
      popover={({ onHide }) => <ActionList>
        <ActionList.Item active={language === "en"}>
          <ActionList.Action ariaLabel={false} onClick={() => {
            const nextArgs: Record<string, unknown> = {};
            if (Object.hasOwn(args, "sourceLocale")) nextArgs.sourceLocale = "en";
            if (args.language === "auto" || args.language === "en" || args.language === "ar") nextArgs.language = "en";
            if (Object.keys(nextArgs).length) updateArgs(nextArgs);
            updateGlobals({ [GLOBALS.dir]: "ltr" });
            onHide();
          }}>
            <ActionList.Text>English</ActionList.Text>
            <span aria-hidden="true">EN</span>
          </ActionList.Action>
        </ActionList.Item>
        <ActionList.Item active={language === "ar"}>
          <ActionList.Action ariaLabel={false} onClick={() => {
            const nextArgs: Record<string, unknown> = {};
            if (Object.hasOwn(args, "sourceLocale")) nextArgs.sourceLocale = "ar";
            if (args.language === "auto" || args.language === "en" || args.language === "ar") nextArgs.language = "ar";
            if (Object.keys(nextArgs).length) updateArgs(nextArgs);
            updateGlobals({ [GLOBALS.dir]: "rtl" });
            onHide();
          }}>
            <ActionList.Text>Arabic</ActionList.Text>
            <span aria-hidden="true">AR</span>
          </ActionList.Action>
        </ActionList.Item>
      </ActionList>}
    >
      <Button variant="ghost" padding="small" ariaLabel={`Preview language: ${language === "ar" ? "Arabic" : "English"}`} data-testid="uxms-preview-language">
        <GlobeIcon aria-hidden="true" />
      </Button>
    </PopoverProvider>
  );
}

const Menu = styled(DesignerSurface)(({ theme }) => ({
  "@keyframes uxms-menu-enter": { from: { opacity: 0, translate: "0 -4px" }, to: { opacity: 1, translate: "0 0" } },
  animation: "uxms-menu-enter 160ms ease-out both",
  '&[data-uxms-motion="reduce"], &[data-uxms-motion="reduce"] *': { animation: "none !important", transition: "none !important" },
  "@media (prefers-reduced-motion: reduce)": {
    '&:not([data-uxms-motion="no-preference"]), &:not([data-uxms-motion="no-preference"]) *': { animation: "none !important", transition: "none !important" },
  },
  display: "grid",
  gap: 8,
  padding: 12,
  width: 420,
  maxWidth: "calc(100vw - 24px)",
  fontSize: 13,
  color: theme.color.defaultText,
  ".row": { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", alignItems: "center", gap: 8 },
  "select, button": { font: "inherit", color: theme.color.defaultText, background: theme.background.content, border: `1px solid ${theme.appBorderColor}`, borderRadius: 4, padding: "4px 8px", transition: "border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease" },
  "select:focus-visible, button:focus-visible": { outline: `2px solid ${theme.color.secondary}`, outlineOffset: 1 },
  ".reset": { justifySelf: "start", cursor: "pointer" },
}));
