import { textStyle, type PatternDocument } from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import { DOCUMENTATION_FIELDS, DOCUMENTATION_PANEL_ID, controlSummary, storySourceDocumentation, type DocumentationStory } from "@uxms/storybook-addon-studio/inspector";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { studioPath } from "./catalog.js";
import { studioControls } from "./controls.js";
import type { StudioCatalog } from "./studio-catalog.js";

/** Where Studio runs; values and documentation are edited there, not in Builder. */
export const STUDIO_URL = "http://127.0.0.1:6006/";

export interface DocSection {
  key: string;
  label: string;
  text: string;
  /** Text edited in Studio replaces the generated text. */
  edited: boolean;
}

export interface DocProperty {
  key: string;
  name: string;
  summary: string;
  description?: string;
}

export interface Docs {
  /** What the text documents: the Studio catalog title or Builder's own kind. */
  source: string;
  sections: DocSection[];
  propertiesLabel: string;
  properties: DocProperty[];
  /** The Studio Docs page, and the Playground with its Documentation panel open (where the text is edited). */
  docsUrl?: string;
  editUrl?: string;
}

export const studioDocsUrl = (storyId: string) => `${STUDIO_URL}?path=/docs/${encodeURIComponent(storyId)}--docs`;
export const studioDocumentationUrl = (storyId: string) => `${STUDIO_URL}?path=/story/${encodeURIComponent(storyId)}--playground&addonPanel=${encodeURIComponent(DOCUMENTATION_PANEL_ID)}`;

const sections = (texts: Record<string, string>): DocSection[] => DOCUMENTATION_FIELDS.map(({ key, label }) => ({ key, label, text: texts[key] ?? "", edited: false }));

/**
 * A component's documentation as the Studio's Documentation panel shows it on the component's Playground: generated
 * from the registry and the Playground Controls, with text edited in Studio (the live configuration) on top.
 */
export function componentDocs(ctx: StudioContext, studio: StudioCatalog, configuration: StudioConfiguration, componentId: string): Docs | undefined {
  const def = ctx.components.get(componentId);
  if (!def) return undefined;
  const path = studioPath(studio, componentId);
  const base = path ? studio.storyIds[componentId] : undefined;
  const storyId = base ? `${base}--playground` : undefined;
  const source = path ? `Studio/${path.join("/")}` : `${def.name} · not in the Studio catalog`;
  const argTypes = studioControls(ctx, componentId) as NonNullable<DocumentationStory["argTypes"]>;
  const story: DocumentationStory = {
    id: storyId ?? componentId,
    title: path ? source : def.name,
    name: "Playground",
    args: ctx.components.defaults(componentId),
    parameters: { uxms: { component: componentId, system: "studio" } },
    argTypes,
  };
  const generated = storySourceDocumentation(story, def);
  const saved = storyId ? configuration.storyDocumentation?.[storyId] : undefined;
  return {
    source,
    sections: DOCUMENTATION_FIELDS.map(({ key, label }) => {
      const own = saved?.[key];
      return { key, label, text: own ?? generated[key] ?? "", edited: own !== undefined && own !== generated[key] };
    }),
    propertiesLabel: "Properties",
    properties: Object.entries(argTypes)
      .filter(([, type]) => type.table?.disable !== true)
      .map(([key, type]) => ({
        key,
        name: type.name ?? key,
        summary: `${type.table?.category ?? "Properties"} · ${controlSummary(type)}${type.table?.defaultValue?.summary ? ` · ${type.table.defaultValue.summary}` : ""}`,
        ...(type.description ? { description: type.description } : {}),
      })),
    ...(base ? { docsUrl: studioDocsUrl(base), editUrl: studioDocumentationUrl(base) } : {}),
  };
}

const FAMILY_LABELS = { display: "Display", heading: "Heading", body: "Body" } as const;

/** Builder's text styles, which only point at the system's type tokens. */
export function textDocs(styleId: string): Docs {
  const style = textStyle(styleId);
  const heading = style.tag !== "p";
  return {
    source: `Builder · Text · ${style.label}`,
    sections: sections({
      summary: `${style.label} sets ${FAMILY_LABELS[style.family].toLowerCase()} type at the ${style.size.toUpperCase()} size token, ${style.weight} weight and ${style.leading} line height.${style.measure ? ` Lines stop at ${style.measure} so running text stays readable.` : ""}`,
      usage: "Type on the canvas to edit the copy, and choose another style under Controls. Fonts, sizes and line heights come from the design system's type tokens, so they change with the theme in Studio, not here.",
      accessibility: heading
        ? `Renders as an ${style.tag.toUpperCase()} heading. Choose the style for the page outline, not for its size: keep one H1 per page and do not skip levels.`
        : "Renders as a paragraph. Keep copy concise and check it with long translations and right-to-left text.",
      notes: `Builder text node. Style id: ${style.id}; element: ${style.tag}; tokens: ${style.family} family, ${style.size} size.`,
    }),
    propertiesLabel: "Properties",
    properties: [],
  };
}

/** A component or section built in Builder: what it is, how uses change it and its API. */
export function patternDocs(pattern: PatternDocument, usage: { instances: number; pages: number }): Docs {
  const component = pattern.kind === "component";
  const used = usage.instances ? `Used ${usage.instances} time${usage.instances === 1 ? "" : "s"} on ${usage.pages} page${usage.pages === 1 ? "" : "s"}.` : "Not used on a page yet.";
  return {
    source: `5 Patterns · ${component ? "Components" : "Sections"} · ${pattern.category}`,
    sections: sections({
      summary: pattern.description || `${pattern.name} is a ${pattern.category.toLowerCase()} ${pattern.kind} built in Builder.`,
      usage: `${component
        ? "Every use is configured through the component's properties, slots and variants; its inside stays private."
        : "Each use can change the section's properties and any text or value inside, for that page only."} Edit the master to change every use. ${used}`,
      accessibility: "Its parts are design-system components and keep their accessibility. Where it is placed, check that headings stay in order and that images have alternative text.",
      notes: `Library ${pattern.kind}; id: ${pattern.id}. Publishing the library lists it in Studio under 5 Patterns.`,
    }),
    propertiesLabel: "API",
    properties: [
      ...pattern.api.props.map((prop) => ({ key: `prop:${prop.id}`, name: prop.label, summary: `Property · sets ${prop.binds.length} value${prop.binds.length === 1 ? "" : "s"}` })),
      ...pattern.api.slots.map((slot) => ({ key: `slot:${slot.id}`, name: slot.label, summary: "Slot · each use adds its own content" })),
      ...pattern.api.variants.map((variant) => ({ key: `variant:${variant.id}`, name: variant.name, summary: "Variant · a named set of property values" })),
    ],
  };
}

/* Text ------------------------------------------------------------------------------------------ */

/** Documentation text is light Markdown: paragraphs, headings and lists. Nothing is parsed as HTML. */
export type DocBlock = { kind: "paragraph" | "heading"; text: string } | { kind: "list"; items: string[] };
export type DocSpan = { kind: "text" | "code" | "strong"; text: string } | { kind: "link"; text: string; href: string };

export function docBlocks(text: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | undefined;
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
    if (list) blocks.push({ kind: "list", items: list });
    paragraph = [];
    list = undefined;
  };
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      blocks.push({ kind: "heading", text: heading[1]! });
    } else if (item) {
      if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
      paragraph = [];
      (list ??= []).push(item[1]!);
    } else {
      if (list) blocks.push({ kind: "list", items: list });
      list = undefined;
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

export function docInline(text: string): DocSpan[] {
  const spans: DocSpan[] = [];
  const plain = (value: string) => {
    const last = spans.at(-1);
    if (last?.kind === "text") last.text += value;
    else if (value) spans.push({ kind: "text", text: value });
  };
  let last = 0;
  for (const match of text.matchAll(/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    const index = match.index ?? 0;
    plain(text.slice(last, index));
    if (match[1] !== undefined) spans.push({ kind: "code", text: match[1] });
    else if (match[2] !== undefined) spans.push({ kind: "strong", text: match[2] });
    // Only web and mail links; anything else stays as written.
    else if (/^(https?:\/\/|mailto:)/i.test(match[4]!)) spans.push({ kind: "link", text: match[3]!, href: match[4]! });
    else plain(match[0]);
    last = index + match[0].length;
  }
  plain(text.slice(last));
  return spans;
}
