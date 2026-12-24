import type { CompositionNode } from "@uxms/composition-engine";
import { compileInstanceStyle, effectiveProperties, type StudioContext } from "@uxms/configuration-compiler";
import { INHERIT, type PropertyValue, type PropertyValues } from "@uxms/property-registry";
import { cssVarName } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";

/** React export name for a registry component (from its definition). */
const exportName = (ctx: StudioContext, componentId: string) => ctx.components.get(componentId)?.reactExport ?? componentId;

const quote = (text: string) => JSON.stringify(text);

function prop(name: string, value: PropertyValue): string {
  if (value === true) return name;
  if (typeof value === "string") return `${name}=${quote(value)}`;
  return `${name}={${JSON.stringify(value)}}`;
}

function element(name: string, props: string[], children: string[], indent: string): string {
  const open = props.length ? `<${name} ${props.join(" ")}` : `<${name}`;
  if (!children.length) return `${indent}${open} />`;
  return `${indent}${open}>\n${children.join("\n")}\n${indent}</${name}>`;
}

/** Props an author set on the instance: values that differ from the registry default, in registry order. */
export function authoredInstanceProps(componentId: string, args: Record<string, unknown>, ctx: StudioContext): PropertyValues {
  const definition = ctx.components.get(componentId);
  if (!definition) return {};
  return Object.fromEntries(
    definition.properties.flatMap((p) => {
      const value = args[p.property];
      if (value === undefined || value === INHERIT || value === "" || value === p.default) return [];
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") return [];
      return [[p.property, value]];
    }),
  );
}

/** JSX for one component instance, using the same prop names the Controls panel edits. */
export function instanceJsx(componentId: string, args: Record<string, unknown>, ctx: StudioContext): string {
  const name = exportName(ctx, componentId);
  const props = Object.entries(authoredInstanceProps(componentId, args, ctx)).flatMap(([k, v]) => (v === undefined ? [] : [prop(k, v)]));
  const recipe = typeof args["recipe"] === "string" && args["recipe"] ? [prop("recipe", args["recipe"] as string)] : [];
  return [`import { ${name} } from "@uxms/components-react";`, "", element(name, [...recipe, ...props], [], "")].join("\n");
}

/** Component custom properties an instance sets inline (the component layer above the exported tokens). */
export function instanceCss(componentId: string, args: Record<string, unknown>, ctx: StudioContext, themeId: string, configuration: StudioConfiguration | undefined): string {
  const definition = ctx.components.get(componentId);
  if (!definition) return "";
  const recipe = typeof args["recipe"] === "string" && args["recipe"] ? (args["recipe"] as string) : undefined;
  const effective = effectiveProperties(definition, themeId, configuration, authoredInstanceProps(componentId, args, ctx), ctx, recipe);
  const declarations = Object.entries(compileInstanceStyle(definition, effective, ctx)).map(([k, v]) => `  ${k}: ${v};`);
  return declarations.length
    ? `/* Set inline by <${exportName(ctx, componentId)}>; values reference the exported tokens. */\n.uxms-${componentId} {\n${declarations.join("\n")}\n}`
    : `/* No component-level overrides: this instance uses the exported tokens as-is. */`;
}

function textOf(node: Extract<CompositionNode, { kind: "component" }>, slot: string): string | undefined {
  const child = node.slots?.[slot]?.[0];
  return child?.kind === "text" ? child.text : undefined;
}

function nodeJsx(node: CompositionNode, ctx: StudioContext, indent: string, used: Set<string>): string {
  const inner = `${indent}  `;
  if (node.kind === "text") return `${indent}${node.text.replace(/[{}<>]/g, (c) => `{${quote(c)}}`)}`;
  if (node.kind === "icon") {
    used.add("Icon");
    return `${indent}<Icon name=${quote(node.alias)} />`;
  }
  if (node.kind === "media") return `${indent}<div role="img" aria-label=${quote(node.description ?? "")} />`;
  if (node.kind === "layout") {
    const space = ctx.choices.get(node.gap)?.tokens["space"];
    const display = node.layout === "grid" ? `display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))"` : node.layout === "stack" ? `display: "flex", flexDirection: "column"` : `display: "flex", flexWrap: "wrap"`;
    const gap = space ? `, gap: "var(${cssVarName(space)})"` : "";
    return element("div", [`style={{ ${display}${gap} }}`], node.children.map((c) => nodeJsx(c, ctx, inner, used)), indent);
  }
  const name = exportName(ctx, node.component);
  used.add(name);
  const props = Object.entries(node.props ?? {}).flatMap(([k, v]) => (v === undefined || v === INHERIT ? [] : [prop(k, v)]));
  const textProp = (slot: string, as = slot) => {
    const text = textOf(node, slot);
    return text ? [prop(as, text)] : [];
  };
  const slots = node.slots ?? {};
  switch (node.component) {
    case "card": {
      const actions = slots["actions"]?.map((c) => nodeJsx(c, ctx, `${inner}  `, used)) ?? [];
      const actionProp = actions.length ? [`actions={\n${inner}<>\n${actions.join("\n")}\n${inner}</>\n${indent}}`] : [];
      const media = slots["media"]?.length ? ["media"] : [];
      return element(name, [...textProp("title"), ...textProp("eyebrow"), ...media, ...props, ...actionProp], (slots["body"] ?? []).map((c) => nodeJsx(c, ctx, inner, used)), indent);
    }
    case "button":
    case "input":
    case "checkbox":
    case "select":
    case "calendar": {
      const icons = (["iconStart", "iconEnd"] as const).flatMap((slot) => {
        const icon = slots[slot]?.find((c) => c.kind === "icon");
        return icon?.kind === "icon" ? [prop(slot, icon.alias)] : [];
      });
      return element(name, [...textProp("label"), ...textProp("description"), ...textProp("message"), ...icons, ...props], [], indent);
    }
    case "dialog":
      return element(name, [...textProp("title"), "open={open}", "onClose={() => setOpen(false)}", ...props], (slots["body"] ?? []).map((c) => nodeJsx(c, ctx, inner, used)), indent);
    case "tabs": {
      const labels = (slots["tabs"] ?? []).flatMap((c) => (c.kind === "text" ? [c.text] : []));
      const items = labels.map((label, i) => `{ id: ${quote(`tab-${i + 1}`)}, label: ${quote(label)}, content: null }`).join(", ");
      return element(name, [`items={[${items}]}`, ...props], [], indent);
    }
    case "table":
      return element(name, [...textProp("caption"), "columns={columns}", "rows={rows}", ...props], [], indent);
    default: {
      // Text slots become same-named props; other slot content becomes children.
      const textProps = Object.keys(slots).flatMap((slot) => textProp(slot));
      const children = Object.entries(slots).flatMap(([slot, nodes]) => (textOf(node, slot) !== undefined ? [] : nodes.map((c) => nodeJsx(c, ctx, inner, used))));
      return element(name, [...textProps, ...props], children, indent);
    }
  }
}

/** JSX for a whole Layout Studio composition, with the imports it needs. */
export function compositionJsx(root: CompositionNode, ctx: StudioContext): string {
  const used = new Set<string>();
  const body = nodeJsx(root, ctx, "", used);
  const imports = used.size ? `import { ${[...used].sort().join(", ")} } from "@uxms/components-react";\n\n` : "";
  return `${imports}${body}`;
}
