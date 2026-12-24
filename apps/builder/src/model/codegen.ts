import {
  assetFile,
  exposedDefault,
  exposedField,
  findPattern,
  instanceValues,
  LINK_COMPONENTS,
  outletKey,
  REGION_SLOTS,
  resolveItem,
  safeUrl,
  TEXT_SLOT_PROPS,
  textStyle,
  textStyleObject,
  URL_PROPERTY,
  visibilityCss,
  type EditorNode,
  type ExposedProperty,
  type ExposedSlot,
  type PatternDocument,
  type PatternNode,
  type PropertyBinding,
  type TextNode,
} from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import { INHERIT, type PropertyValue } from "@uxms/property-registry";

/**
 * Exports a page as React code that uses the same design-system components. Builder components
 * become React components whose props are their exposed properties and slots; sections are written
 * inline. Only authored values are written: everything else stays inherited from the design system,
 * so exported pages keep following its tokens.
 */
export interface CodegenInput {
  ctx: StudioContext;
  name: string;
  nodes: readonly EditorNode[];
  patterns: readonly PatternDocument[];
  themeId: string;
  systemLabel: string;
}

const SIMPLE_ATTRIBUTE = /^[^"&{}<>\\\n\r]*$/;
const SIMPLE_TEXT = /^[^{}<>&\n\r]*$/;

const pascal = (name: string) => name.replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean).map((word) => word[0]!.toUpperCase() + word.slice(1)).join("");
const componentName = (name: string, suffix: string) => {
  const base = pascal(name);
  return /^[A-Za-z]/.test(base) ? `${base}${suffix}` : `${suffix}${base}`;
};

/** Uploaded media in exported code: the app serves the files from its own /assets/ folder. */
const EXPORTED_ASSETS = "/assets/";

function literal(name: string, value: PropertyValue, assets?: Set<string>): string | undefined {
  if (value === INHERIT) return undefined;
  if (value === true) return name;
  if (typeof value === "string") {
    const link = URL_PROPERTY.test(name) || name === "href";
    const file = link ? assetFile(value) : undefined;
    if (file) assets?.add(file);
    const safe = file ? `${EXPORTED_ASSETS}${file}` : link ? safeUrl(value) : value;
    return SIMPLE_ATTRIBUTE.test(safe) ? `${name}="${safe}"` : `${name}={${JSON.stringify(safe)}}`;
  }
  return `${name}={${JSON.stringify(value)}}`;
}

function textContent(value: string): string {
  return SIMPLE_TEXT.test(value) && value.trim() === value && value ? value : `{${JSON.stringify(value)}}`;
}

/** Inside a Builder component function: which master values are props. */
interface ApiScope {
  item: PatternDocument;
  bound: (binding: PropertyBinding) => ExposedProperty | undefined;
  slotFor: (nodeId: string, region: string) => ExposedSlot | undefined;
}

/** An inlined section use: its exposed slots hold the use's own content. */
interface Frame {
  instance: PatternNode;
  outlets: ReadonlyMap<string, ExposedSlot>;
  outer: Frame | undefined;
  outerApi: ApiScope | undefined;
}

interface Context {
  seen: ReadonlySet<string>;
  api?: ApiScope | undefined;
  frame?: Frame | undefined;
}

const sameTarget = (a: PropertyBinding, b: PropertyBinding) =>
  a.nodeId === b.nodeId && a.target === b.target && (a.target !== "prop" || (b.target === "prop" && a.property === b.property)) && (a.target !== "slotText" || (b.target === "slotText" && a.slot === b.slot));

class Writer {
  readonly imports = new Set<string>(["StudioProvider"]);
  /** Uploaded files the code refers to. */
  readonly assets = new Set<string>();
  usesVisibility = false;
  readonly functions = new Map<string, { name: string; code: string[] }>();

  constructor(private readonly input: CodegenInput) {}

  nodes(nodes: readonly EditorNode[], depth: number, context: Context): string[] {
    return nodes.flatMap((node) => this.node(node, depth, context));
  }

  node(node: EditorNode, depth: number, context: Context): string[] {
    const pad = "  ".repeat(depth);
    const lines = this.element(node, depth, context);
    const hidden = context.api?.bound({ nodeId: node.id, target: "visible" });
    if (!hidden || !lines.length) return lines;
    // A visibility property renders the element only while it is on.
    return [`${pad}{${hidden.id} ? (`, ...lines.map((line) => `  ${line}`), `${pad}) : null}`];
  }

  element(node: EditorNode, depth: number, context: Context): string[] {
    const pad = "  ".repeat(depth);
    if (node.type === "pattern") return this.instance(node, depth, context);
    const className = node.hideOn?.length ? node.hideOn.map((viewport) => `uxms-hide-${viewport}`).join(" ") : undefined;
    if (className) this.usesVisibility = true;
    if (node.type === "text") return [this.text(node, pad, className, context)];
    const def = this.input.ctx.components.get(node.component);
    if (!def?.reactExport) return [`${pad}{/* Unknown component ${node.component.replace(/\*\//g, "")} */}`];
    this.imports.add(def.reactExport);
    const { api } = context;
    const attributes: string[] = [];
    for (const [name, value] of Object.entries(node.props)) {
      const exposed = api?.bound({ nodeId: node.id, target: "prop", property: name });
      if (exposed) attributes.push(`${name}={${exposed.id}}`);
      else if (value !== undefined) {
        const written = literal(name, value, this.assets);
        if (written) attributes.push(written);
      }
    }
    // Exposed properties the master leaves to the design system are still passed through.
    for (const prop of api?.item.api.props ?? []) {
      for (const bind of prop.binds) {
        if (bind.nodeId === node.id && bind.target === "prop" && !(bind.property in node.props)) attributes.push(`${bind.property}={${prop.id}}`);
      }
    }
    if (node.recipe) attributes.push(literal("recipe", node.recipe)!);
    if (LINK_COMPONENTS.has(node.component)) {
      const exposed = api?.bound({ nodeId: node.id, target: "href" });
      if (exposed) attributes.push(`href={${exposed.id}}`);
      else if (node.href) attributes.push(literal("href", node.href, this.assets)!);
    }
    if (className) attributes.push(`className="${className}"`);
    let textChildren: string | undefined;
    for (const [slot, prop] of Object.entries(TEXT_SLOT_PROPS[node.component] ?? {})) {
      const exposed = api?.bound({ nodeId: node.id, target: "slotText", slot });
      const value = exposed ? `{${exposed.id}}` : node.slotText?.[slot] ? undefined : null;
      if (value === null) continue;
      if (prop === "children") textChildren = value ?? textContent(node.slotText![slot]!);
      else attributes.push(value ? `${prop}=${value}` : literal(prop, node.slotText![slot]!)!);
    }
    const regions = REGION_SLOTS[node.component] ?? [];
    /** JSX children of a region at `childDepth`: a section use's own content, an exposed slot, or the master's nodes. */
    const regionLines = (region: string, childDepth: number): string[] => {
      const frame = context.frame;
      const outlet = frame?.outlets.get(outletKey(node.id, region));
      const filled = outlet && frame ? frame.instance.slots?.[outlet.id] ?? [] : [];
      if (frame && filled.length) return this.nodes(filled, childDepth, { seen: context.seen, api: frame.outerApi, frame: frame.outer });
      const exposedSlot = api?.slotFor(node.id, region);
      const defaults = this.nodes(node.slots[region] ?? [], childDepth + (exposedSlot ? 2 : 0), context);
      if (!exposedSlot) return defaults;
      const indent = "  ".repeat(childDepth);
      return defaults.length ? [`${indent}{${exposedSlot.id} ?? (`, `${indent}  <>`, ...defaults, `${indent}  </>`, `${indent})}`] : [`${indent}{${exposedSlot.id}}`];
    };
    for (const region of regions) {
      if (region === "children") continue;
      const inner = regionLines(region, depth + 3);
      if (inner.length) attributes.push(`${region}={\n${pad}    <>\n${inner.join("\n")}\n${pad}    </>\n${pad}  }`);
    }
    const children = regions.includes("children") ? regionLines("children", depth + 1) : [];
    if (textChildren) children.unshift(`${pad}  ${textChildren}`);
    const tag = def.reactExport;
    const open = attributes.length ? `<${tag} ${attributes.join(" ")}` : `<${tag}`;
    const multiline = attributes.some((value) => value.includes("\n")) || open.length > 110;
    const start = multiline ? `<${tag}\n${attributes.map((value) => `${pad}  ${value}`).join("\n")}\n${pad}` : open;
    if (!children.length) return [`${pad}${start}${multiline ? "/>" : " />"}`];
    return [`${pad}${start}>`, ...children, `${pad}</${tag}>`];
  }

  text(node: TextNode, pad: string, className: string | undefined, context: Context): string {
    const tag = node.tag ?? textStyle(node.textStyle).tag;
    const style = JSON.stringify(textStyleObject(node)).replace(/"([a-zA-Z]+)":/g, "$1: ").replace(/,(?=[a-zA-Z]+: )/g, ", ");
    const exposed = context.api?.bound({ nodeId: node.id, target: "text" });
    return `${pad}<${tag}${className ? ` className="${className}"` : ""} style={${style}}>${exposed ? `{${exposed.id}}` : textContent(node.text)}</${tag}>`;
  }

  instance(node: PatternNode, depth: number, context: Context): string[] {
    const pad = "  ".repeat(depth);
    const item = findPattern(this.input.patterns, node.patternId);
    if (!item || context.seen.has(item.id)) return [`${pad}{/* Missing library item */}`];
    const seen = new Set([...context.seen, item.id]);
    if (item.kind === "section") {
      const resolved = resolveItem(item, node);
      return [`${pad}{/* Section: ${item.name.replace(/\*\//g, "")} */}`, ...this.nodes(resolved.nodes, depth, { seen, frame: { instance: node, outlets: resolved.outlets, outer: context.frame, outerApi: context.api } })];
    }
    const name = this.component(item, seen);
    const values = instanceValues(item, node);
    const attributes = item.api.props.flatMap((prop) => (values[prop.id] === undefined ? [] : literal(prop.id, values[prop.id]!, this.assets) ?? []));
    for (const slot of item.api.slots) {
      const content = node.slots?.[slot.id];
      if (content?.length) attributes.push(`${slot.id}={\n${pad}    <>\n${this.nodes(content, depth + 3, context).join("\n")}\n${pad}    </>\n${pad}  }`);
    }
    const open = attributes.length ? `<${name} ${attributes.join(" ")}` : `<${name}`;
    const multiline = attributes.some((value) => value.includes("\n")) || open.length > 110;
    const start = multiline ? `<${name}\n${attributes.map((value) => `${pad}  ${value}`).join("\n")}\n${pad}` : open;
    return [`${pad}${start}${multiline ? "/>" : " />"}`];
  }

  /** Writes (once) the React component for a Builder component and returns its name. */
  component(item: PatternDocument, seen: ReadonlySet<string>): string {
    const existing = this.functions.get(item.id);
    if (existing) return existing.name;
    const taken = new Set([...this.functions.values()].map((entry) => entry.name));
    let name = componentName(item.name, "Component");
    for (let index = 2; taken.has(name) || this.input.ctx.components.list().some((def) => def.reactExport === name); index += 1) name = `${componentName(item.name, "Component")}${index}`;
    const entry = { name, code: [] as string[] };
    this.functions.set(item.id, entry);
    const api: ApiScope = {
      item,
      bound: (binding) => item.api.props.find((prop) => prop.binds.some((bind) => sameTarget(bind, binding))),
      slotFor: (nodeId, region) => item.api.slots.find((slot) => slot.nodeId === nodeId && slot.region === region),
    };
    const typeOf = (prop: ExposedProperty): string => {
      const field = exposedField(this.input.ctx, item, prop);
      if (field.kind === "boolean") return "boolean";
      if (field.kind !== "property") return "string";
      const { def } = field;
      if (def.kind === "boolean") return "boolean";
      if (def.kind === "step") return "number";
      if (def.kind === "enum") return def.options.map((option) => JSON.stringify(option.value)).join(" | ") || "string";
      return "string";
    };
    const params = [
      ...item.api.props.map((prop) => {
        const fallback = prop.binds[0]?.target === "visible" ? true : exposedDefault(item, prop);
        return fallback === undefined || fallback === INHERIT ? prop.id : `${prop.id} = ${JSON.stringify(fallback)}`;
      }),
      ...item.api.slots.map((slot) => slot.id),
    ];
    const body = this.nodes(item.nodes, 3, { seen, api });
    const description = item.description.replace(/\*\//g, "").replace(/[\r\n]+/g, " ");
    entry.code = [
      `/** ${item.name.replace(/\*\//g, "")}${description ? `: ${description}` : ""} */`,
      `export interface ${name}Props {`,
      ...item.api.props.map((prop) => `  /** ${prop.label.replace(/\*\//g, "")} */\n  ${prop.id}?: ${typeOf(prop)};`),
      ...item.api.slots.map((slot) => `  /** ${slot.label.replace(/\*\//g, "")} */\n  ${slot.id}?: ReactNode;`),
      "}",
      "",
      `export function ${name}({ ${params.join(", ")} }: ${name}Props) {`,
      "  return (",
      "    <>",
      ...(body.length ? body : ["      {/* Empty */}"]),
      "    </>",
      "  );",
      "}",
    ];
    return name;
  }
}

export function pageToJsx(input: CodegenInput): string {
  const writer = new Writer(input);
  const body = writer.nodes(input.nodes, 3, { seen: new Set() });
  const name = componentName(input.name, "Page");
  const imports = [...writer.imports].sort();
  const theme = input.ctx.themes.find((candidate) => candidate.id === input.themeId);
  const functions = [...writer.functions.values()];
  const lines = [
    `// Generated by UXMS Builder from the "${input.name.replace(/[\r\n]/g, " ")}" page (${input.systemLabel} · ${theme?.label ?? input.themeId}).`,
    "// Only authored values are written; everything else is inherited from the design system tokens.",
    ...(writer.assets.size ? [`// Uploaded media: copy ${[...writer.assets].sort().join(", ")} from configurations/${input.ctx.profile.id}/builder/assets/ to the app's public${EXPORTED_ASSETS} folder.`] : []),
    ...(functions.length ? ['import type { ReactNode } from "react";'] : []),
    `import { ${imports.join(", ")} } from "@uxms/components-react";`,
    "",
    ...functions.flatMap((entry) => [...entry.code, ""]),
    `export function ${name}() {`,
    "  return (",
    `    <StudioProvider theme="${input.themeId}">`,
    ...(body.length ? body : ["      {/* Empty page */}"]),
    "    </StudioProvider>",
    "  );",
    "}",
  ];
  if (writer.usesVisibility) {
    lines.push("", "/* Responsive visibility used above (system breakpoints):", ...visibilityCss().split("\n").map((rule) => `   ${rule}`), "*/");
  }
  return `${lines.join("\n")}\n`;
}
