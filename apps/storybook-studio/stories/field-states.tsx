import { useMemo, type CSSProperties, type ReactElement } from "react";
import type { Args } from "@storybook/react";
import { useStudioRuntime } from "@uxms/components-react";
import { compileTheme } from "@uxms/configuration-compiler";
import { fieldFocusGlowBinding, fieldStateBorderBindings, fieldStateColorBindings, semanticColorValue, type FieldPreviewState, type SemanticColorBinding, type FieldStateComponent } from "@uxms/storybook-addon-studio";
import { hiddenArgTypes } from "./support.js";

// Presets keep their own Storybook render signature.
type StoryRender = (args: any, context: any) => unknown;

const STATES: FieldPreviewState[] = ["default", "hover", "focus", "readOnly", "disabled"];
/** The component's private fill and border variables each state color overrides (see the field rules in styles.css). */
const FILL_VARIABLES: Record<FieldPreviewState, string> = {
  default: "--_field-bg",
  hover: "--_field-bg-hover",
  focus: "--_field-bg-focus",
  readOnly: "--_field-bg-readonly",
  disabled: "--uxms-semantic-color-disabled-bg",
};
const BORDER_VARIABLES: Record<FieldPreviewState, string> = {
  default: "--_border",
  hover: "--_border-hover",
  focus: "--_border-focus",
  readOnly: "--_border-readonly",
  disabled: "--_border-disabled",
};
const COLORS = [
  ...STATES.map(state => ({ key: `${state}Shade`, state, variable: FILL_VARIABLES[state], bindings: fieldStateColorBindings })),
  ...STATES.map(state => ({ key: `${state}Border`, state, variable: BORDER_VARIABLES[state], bindings: fieldStateBorderBindings })),
  { key: "focusGlow", state: "focus" as FieldPreviewState, variable: "--_focus-glow",
    bindings: (componentId: FieldStateComponent): Partial<Record<FieldPreviewState, SemanticColorBinding>> => ({ focus: fieldFocusGlowBinding(componentId) }) },
];
const STATE_KEYS = ["statePreview", ...COLORS.map(color => color.key)];

/** Disabled and Read only are previewed from the States radios, so their switches stay out of Controls. */
export const fieldStateHiddenArgTypes = () => hiddenArgTypes("disabled", "readOnly");

function split<A extends Args>(args: A): { state: Record<string, unknown>; rest: A } {
  const rest = { ...args };
  const state: Record<string, unknown> = {};
  for (const key of STATE_KEYS) {
    if (key in rest) state[key] = rest[key];
    delete rest[key];
  }
  return { state, rest };
}

function FieldStatePreview<A extends Args>({ componentId, args, state, render }: {
  componentId: FieldStateComponent; args: A; state: Record<string, unknown>; render: (args: A) => unknown;
}) {
  const runtime = useStudioRuntime();
  const bindings = fieldStateColorBindings(componentId);
  const selected = (state.statePreview ?? "default") as FieldPreviewState | "none";
  const preview: FieldPreviewState = selected === "none" || !bindings[selected] ? "default" : selected;
  const shades = COLORS.map(color => state[color.key]);
  const style = useMemo(() => {
    const vars: Record<string, string> = {};
    if (shades.every(shade => shade === undefined)) return vars;
    const resolved = compileTheme({ themeId: runtime.themeId, mode: runtime.mode, density: runtime.density,
      contrast: runtime.contrast === "more" ? "more" : "standard" }, runtime.configuration, runtime.context);
    COLORS.forEach((color, index) => {
      const shade = shades[index];
      const binding = color.bindings(componentId)[color.state];
      if (binding && (typeof shade === "string" || typeof shade === "number")) {
        vars[color.variable] = semanticColorValue(shade, binding, resolved, { status: args.status });
      }
    });
    return vars;
  }, [...shades, args.status, componentId, runtime.themeId, runtime.mode, runtime.density, runtime.contrast, runtime.configuration, runtime.context]);
  const interactive = preview === "default";
  return render({
    ...args,
    style: { ...(args.style as CSSProperties | undefined), ...style },
    disabled: interactive ? args.disabled : preview === "disabled",
    readOnly: interactive ? args.readOnly : preview === "readOnly",
    ...(preview === "hover" || preview === "focus" ? { "data-preview-state": preview } : {}),
  }) as ReactElement;
}

/**
 * Field Playgrounds: the selected Playground example previews the States radios and fills; every other example
 * receives the authored args without the state controls, so they never reach the DOM.
 */
export function withFieldStates<P extends { render?: unknown }>(componentId: FieldStateComponent, presets: Record<string, P>, playground = "Playground"): Record<string, P> {
  return Object.fromEntries(Object.entries(presets).map(([label, preset]) => {
    const render = preset.render as StoryRender | undefined;
    if (!render) throw new Error(`${label} needs a render function for field state previews.`);
    return [label, {
      ...preset,
      render: (args: Args, context: { args: Args }) => {
        const { state, rest } = split(args);
        if (label !== playground) return render(rest, { ...context, args: rest });
        return <FieldStatePreview componentId={componentId} args={rest} state={state}
          render={applied => render(applied, { ...context, args: applied })} />;
      },
    }];
  }));
}
