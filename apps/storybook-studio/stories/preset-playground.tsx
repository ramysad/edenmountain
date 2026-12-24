import { createElement } from "react";
import type { Args, ReactRenderer } from "@storybook/react";
import type { ComponentAnnotations, StoryAnnotations, StoryContext } from "storybook/internal/types";

type Preset<A extends Args> = StoryAnnotations<ReactRenderer, A, Partial<A>>;
type PresetArgs<A extends Args> = A & { scenario?: string };

const scenarioKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Keep the original meta and fixtures intact. Only the public story is a dispatcher:
 * meta decorators still run once in Storybook, and fixture decorators wrap only that fixture.
 */
export function presetPlayground<A extends Args>(
  meta: ComponentAnnotations<ReactRenderer, A>,
  presets: Record<string, Preset<A>>,
  defaultScenario = "Playground",
): StoryAnnotations<ReactRenderer, PresetArgs<A>, Partial<PresetArgs<A>>> {
  const initial = presets[defaultScenario];
  if (!initial) throw new Error(`Unknown default Studio example: ${defaultScenario}`);
  const defaults = { ...meta.args, ...initial.args };
  const examples = new Map(Object.entries(presets).map(([label, preset]) => [scenarioKey(label), preset]));
  if (examples.size !== Object.keys(presets).length) throw new Error("Studio example names must have distinct URL-safe keys.");

  function resolve(context: StoryContext<ReactRenderer, PresetArgs<A>>) {
    const { scenario = defaultScenario, ...controls } = context.args;
    // Raw labels remain accepted for saved content from the first consolidation.
    const selected = examples.get(scenario) ?? presets[scenario];
    if (!selected) throw new Error(`Unknown Studio example: ${scenario}`);
    // Storybook supplies the default fixture's args even after the example changes.
    // Unchanged defaults must not erase the selected fixture's meaningful data.
    const args = { ...context.args, ...selected.args };
    delete args.scenario;
    for (const key of Object.keys(controls)) {
      if (!sameValue(controls[key], defaults[key])) Object.assign(args, { [key]: controls[key] });
    }
    return {
      selected,
      context: {
        ...context,
        args,
        globals: { ...context.globals, ...selected.globals },
        parameters: { ...context.parameters, ...selected.parameters },
      },
    };
  }

  return {
    args: Object.assign({}, initial.args, { scenario: scenarioKey(defaultScenario) }),
    argTypes: Object.assign({}, meta.argTypes, {
      scenario: {
        name: "Example",
        description: "Choose a fixture; component properties remain available in Controls.",
        options: [...examples.keys()],
        control: {
          type: Object.keys(presets).length <= 4 ? "radio" as const : "select" as const,
          labels: Object.fromEntries(Object.keys(presets).map((label) => [scenarioKey(label), label])),
        },
      },
    }),
    // Serializable per-example control lists: the Controls panel reads them (the render context alone never reaches it).
    parameters: {
      ...initial.parameters,
      studioExamples: Object.fromEntries([...examples].flatMap(([key, preset]) => {
        const include = (preset.parameters as { controls?: { include?: unknown } } | undefined)?.controls?.include;
        return Array.isArray(include) ? [[key, include.filter((name): name is string => typeof name === "string")]] : [];
      })),
    },
    render: (_args, context) => {
      const { selected, context: selectedContext } = resolve(context);
      const render = selected.render ?? meta.render;
      let story = () => render
        ? render(selectedContext.args, selectedContext)
        : meta.component
          ? createElement(meta.component, selectedContext.args)
          : <></>;
      const decorators = selected.decorators
        ? Array.isArray(selected.decorators) ? selected.decorators : [selected.decorators]
        : [];
      for (const decorator of [...decorators].reverse()) {
        const next = story;
        story = () => decorator(
          Object.assign(next, { args: selectedContext.args }),
          selectedContext,
        );
      }
      return story();
    },
    play: async (context) => {
      const { selected, context: selectedContext } = resolve(context);
      await (selected.play ?? meta.play)?.(selectedContext);
    },
  };
}
