import { createElement, type ComponentType, type ReactNode } from "react";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { argTypesFromSchema, foundationArgTypes, primitiveControlArgTypes, readStudioGlobals } from "@uxms/storybook-addon-studio";
import { DENSITY_SHIFT_PATH } from "@uxms/token-registry";
import { ShowcasePage } from "./showcase.js";

/** One registry context for every story (the same registries the Studio panel uses). */
export const studio = createDefaultStudioContext({ has: hasIconAlias });

export const schemaArgTypes = (componentId: string, exclude: string[] = []) => argTypesFromSchema(componentId, studio, { exclude });

export const primitiveArgTypes = (componentId: string, exclude: string[] = []) => primitiveControlArgTypes(componentId, studio, exclude);

/** Fixture data and callbacks (option arrays, people, series, handlers) stay out of Controls; examples still supply them. */
export const hiddenArgTypes = (...keys: string[]) =>
  Object.fromEntries(keys.map((key) => [key, { control: false as const, table: { disable: true } }]));

/** Global UI Density as a component's "UI density" category: an unlabeled segment whose reset faces the category heading. */
export const densityArgTypes = () => Object.fromEntries(Object.entries(foundationArgTypes([DENSITY_SHIFT_PATH], studio, { category: "UI density" })).map(([key, type]) =>
  [key, { ...type, control: { type: "inline-radio", labels: typeof type.control === "object" ? type.control.labels : undefined }, studioHideLabel: true, studioCategoryReset: true, studioSegments: true, studioFullRow: false, studioFloatingDropdown: false }]));

/** Explicit `false` for schema toggles so Controls renders a switch (and Reset restores it), not "Set boolean". */
export function schemaBooleanArgs(componentId: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const prop of studio.components.require(componentId).properties) {
    if (studio.properties.require(prop.property).kind === "boolean") out[prop.property] = prop.default === true;
  }
  return out;
}

export function storyGlobals(globals: Record<string, unknown>) {
  return readStudioGlobals(globals);
}

/**
 * Action objects (label plus handler or href) edited as one Content text field each, instead of a JSON editor.
 * `apply` writes each label into its action (empty hides it) and strips the label args before they reach the component.
 */
export function contentActions<K extends string>(fields: Record<K, { name: string; description: string }>) {
  const keys = Object.keys(fields) as K[];
  const labelKey = (key: K) => `${key}Label`;
  return {
    argTypes: Object.fromEntries(keys.flatMap((key) => [
      [key, { control: false, table: { disable: true } }],
      [labelKey(key), {
        name: fields[key].name,
        description: `${fields[key].description} Leave empty to hide it.`,
        control: { type: "text" },
        table: { category: "Content" },
      }],
    ])),
    args: (actions: Record<K, { label: string } & Record<string, unknown>>) => Object.fromEntries(keys.flatMap((key) =>
      [[key, actions[key]], [labelKey(key), actions[key].label]])),
    apply: <A extends object>(args: A): A => {
      const out = { ...args } as Record<string, unknown>;
      for (const key of keys) {
        const label = out[labelKey(key)];
        delete out[labelKey(key)];
        if (typeof label !== "string") continue;
        const action = out[key] as Record<string, unknown> | undefined;
        out[key] = label.trim() && action ? { ...action, label: label.trim() } : undefined;
      }
      return out as A;
    },
  };
}

export function globalsWithAppearance(globals: Record<string, unknown>, appearance: unknown) {
  if (appearance === "dark") return { ...globals, uxmsMode: "dark" };
  if (appearance === "light") return { ...globals, uxmsMode: "light" };
  return globals;
}

type StoryPreset = {
  args?: Record<string, unknown>;
  decorators?: Array<(story: () => ReactNode, context: unknown) => ReactNode>;
  globals?: Record<string, unknown>;
  play?: (context: unknown) => Promise<void> | void;
  render?: (args: Record<string, unknown>, context: unknown) => ReactNode;
};

type StoryPresetMeta = {
  args?: Record<string, unknown>;
  component?: ComponentType<Record<string, unknown>>;
  decorators?: Array<(story: () => ReactNode, context: unknown) => ReactNode>;
  render?: (args: Record<string, unknown>, context: unknown) => ReactNode;
};

function sameArgValue(left: unknown, right: unknown) {
  if (Object.is(left, right)) return true;
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

export function renderStoryPreset(
  args: Record<string, unknown>,
  context: unknown,
  presets: Record<string, StoryPreset>,
  meta: StoryPresetMeta,
) {
  const selected = presets[String(args.scenario ?? "Playground")] ?? presets.Playground;
  if (!selected) return null;

  const { scenario: _scenario, ...controlArgs } = args;
  const selectedArgs = { ...selected.args, ...controlArgs };
  for (const [name, value] of Object.entries(selected.args ?? {})) {
    if (sameArgValue(controlArgs[name], meta.args?.[name])) selectedArgs[name] = value;
  }
  const storyContext = context && typeof context === "object" ? context as { globals?: Record<string, unknown> } : {};
  const selectedContext = {
    ...storyContext,
    globals: { ...storyContext.globals, ...selected.globals },
  };
  const render = selected.render ?? meta.render;
  const story = () => render
    ? render(selectedArgs, selectedContext)
    : meta.component
      ? createElement(meta.component, selectedArgs)
      : null;

  let decoratedStory = story;
  for (const decorator of [...(meta.decorators ?? []), ...(selected.decorators ?? [])].reverse()) {
    const nextStory = decoratedStory;
    decoratedStory = () => decorator(nextStory, selectedContext);
  }
  return decoratedStory();
}

export async function playStoryPreset(
  context: { args?: Record<string, unknown> },
  presets: Record<string, StoryPreset>,
) {
  const selected = presets[String(context.args?.scenario ?? "Playground")] ?? presets.Playground;
  if (!selected?.play) return;
  const { scenario: _scenario, ...controlArgs } = context.args ?? {};
  await selected.play({
    ...context,
    args: { ...selected.args, ...controlArgs },
  });
}

/** Sample copy so the Direction toolbar renders real Arabic content, not mirrored English. */
const COPY = {
  en: {
    continue: "Continue",
    save: "Save draft",
    delete: "Delete",
    learn: "Learn more",
    long: "Request an accessibility review for the quarterly onboarding journey",
    email: "Email address",
    emailHelp: "We use this only to send a demo confirmation.",
    website: "Website",
    phone: "Phone number",
    search: "Search the catalogue",
    name: "Full name",
    cardEyebrow: "Field notes",
    cardTitle: "Designing for every reading direction",
    cardBody: "Tokens, components and recipes adapt to theme, density and direction without forking the component code.",
    errorMsg: "Enter an email address in the format name@example.com.",
    warningMsg: "This address belongs to a shared mailbox.",
    successMsg: "Address format looks right.",
  },
  ar: {
    continue: "متابعة",
    save: "حفظ المسودة",
    delete: "حذف",
    learn: "اعرف المزيد",
    long: "اطلب مراجعة إمكانية الوصول لرحلة التهيئة الفصلية للمستخدمين الجدد",
    email: "البريد الإلكتروني",
    emailHelp: "نستخدمه فقط لإرسال تأكيد العرض التجريبي.",
    website: "الموقع الإلكتروني",
    phone: "رقم الهاتف",
    search: "ابحث في الكتالوج",
    name: "الاسم الكامل",
    cardEyebrow: "ملاحظات ميدانية",
    cardTitle: "التصميم لكل اتجاهات القراءة",
    cardBody: "تتكيف الرموز والمكونات والوصفات مع السمة والكثافة والاتجاه دون تفرع شيفرة المكونات.",
    errorMsg: "أدخل بريدًا إلكترونيًا بالصيغة name@example.com.",
    warningMsg: "هذا العنوان يخص صندوق بريد مشترك.",
    successMsg: "صيغة العنوان تبدو صحيحة.",
  },
} as const;

export type CopyKey = keyof (typeof COPY)["en"];
export function copyFor(globals: Record<string, unknown>) {
  return storyGlobals(globals).dir === "rtl" ? COPY.ar : COPY.en;
}

export function Specimen({ title, note, eyebrow = "Component specimen", headerMeta, className, children }: { title: string; note?: string; eyebrow?: string; headerMeta?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <ShowcasePage eyebrow={eyebrow} title={title} description={note} headerMeta={headerMeta} className={["specimen", className].filter(Boolean).join(" ")}>
      {children}
    </ShowcasePage>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="specimen__row">
      <span className="specimen__label" lang="en" dir="auto">{label}</span>
      <div className="specimen__items">{children}</div>
    </div>
  );
}
