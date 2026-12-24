import React, { useContext, useState } from "react";
import { Button, COMPONENT_RENDERERS, Calendar, Card, Checkbox, DataTable, Icon, Input, Select, Tabs } from "@uxms/components-react";
import { LAYOUTS, slotItems, type CompositionNode, type LayoutKind } from "@uxms/composition-engine";
import { INHERIT, isVisible, type PropertyValue } from "@uxms/property-registry";
import { ICON_ALIASES, listIconAliases } from "@uxms/icon-engine";
import { cssVarName, type ResolveResult } from "@uxms/token-resolver";
import { PanelContext, PropertyControl, ctx } from "./controls.js";

/** Each step is a component slot, or `LAYOUT_CHILDREN` for the children of a layout node. */
export type CompositionPath = Array<{ slot: string; index: number }>;
export const LAYOUT_CHILDREN = "@children";

const LAYOUT_LABELS: Record<LayoutKind, string> = { stack: "Stack (vertical)", cluster: "Cluster (wrapping row)", grid: "Grid (responsive columns)" };

function initialText(slot: string): string {
  if (slot === "title") return "A considered design";
  if (slot === "body" || slot === "description") return "Supporting content for this composition.";
  if (slot === "label") return "Continue";
  if (slot === "eyebrow") return "Design system";
  if (slot === "tabs") return "Tab";
  if (slot === "caption") return "Table caption";
  return "Text";
}

export function createCompositionNode(type: string, slot = ""): CompositionNode {
  if (type === "text") return { kind: "text", text: initialText(slot) };
  if (type === "icon") return { kind: "icon", alias: ICON_ALIASES[0]?.alias ?? "status.info" };
  if (type === "media") return { kind: "media", description: "Decorative media" };
  if (type.startsWith("layout:")) {
    const layout = type.slice("layout:".length) as LayoutKind;
    return { kind: "layout", layout: LAYOUTS.includes(layout) ? layout : "stack", gap: "spacing.sm", children: [] };
  }
  const definition = ctx.components.require(type);
  const slots = Object.fromEntries(
    definition.slots.map((definitionSlot) => {
      const requiredCount = definitionSlot.min || (definitionSlot.name === "label" ? 1 : 0);
      return [
        definitionSlot.name,
        Array.from({ length: requiredCount }, () => {
          // Text slots start with the component's own default for the same-named property (e.g. a Checkbox label).
          const fallback = definition.properties.find((p) => p.property === definitionSlot.name)?.default;
          const child = createCompositionNode(definitionSlot.accepts[0]!, definitionSlot.name);
          return child.kind === "text" && typeof fallback === "string" && fallback ? { ...child, text: fallback } : child;
        }),
      ];
    }).filter(([, children]) => (children as CompositionNode[]).length > 0),
  ) as Record<string, CompositionNode[]>;
  return { kind: "component", component: type, slots };
}

function childrenOf(node: CompositionNode, slot: string): CompositionNode[] {
  if (node.kind === "layout" && slot === LAYOUT_CHILDREN) return node.children;
  if (node.kind === "component") return node.slots?.[slot] ?? [];
  return [];
}

function withChildren(node: CompositionNode, slot: string, children: CompositionNode[]): CompositionNode {
  if (node.kind === "layout" && slot === LAYOUT_CHILDREN) return { ...node, children };
  if (node.kind !== "component") return node;
  const slots = { ...node.slots };
  if (children.length) slots[slot] = children;
  else delete slots[slot];
  return { ...node, slots };
}

export function updateCompositionNode(node: CompositionNode, path: CompositionPath, update: (node: CompositionNode) => CompositionNode): CompositionNode {
  if (!path.length) return update(node);
  const [head, ...tail] = path;
  if (!head) return node;
  const children = [...childrenOf(node, head.slot)];
  if (!children[head.index]) return node;
  children[head.index] = updateCompositionNode(children[head.index]!, tail, update);
  return withChildren(node, head.slot, children);
}

function stringProp(node: Extract<CompositionNode, { kind: "component" }>, property: string, fallback: string): string {
  const value = node.props?.[property];
  return typeof value === "string" ? value : fallback;
}

function textSlot(node: Extract<CompositionNode, { kind: "component" }>, name: string, fallback = ""): string {
  const child = node.slots?.[name]?.[0];
  return child?.kind === "text" ? child.text : fallback;
}

/** Authored property values only; "inherit" means the node keeps lower-layer values. */
function authoredProps(node: Extract<CompositionNode, { kind: "component" }>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(node.props ?? {}).filter(([, v]) => v !== undefined && v !== INHERIT));
}

function layoutGap(gap: string): string | undefined {
  const path = ctx.choices.get(gap)?.tokens["space"];
  return path ? `var(${cssVarName(path)})` : undefined;
}

export function renderCompositionNode(node: CompositionNode, key: React.Key): React.ReactNode {
  if (node.kind === "text") return <span key={key}>{node.text}</span>;
  if (node.kind === "icon") return <Icon key={key} name={node.alias} aria-hidden="true" />;
  if (node.kind === "media") {
    return <div key={key} className="composition-media" role={node.description ? "img" : undefined} aria-label={node.description || undefined} />;
  }
  if (node.kind === "layout") {
    return (
      <div key={key} className={`composition-layout composition-layout--${node.layout}`} style={{ gap: layoutGap(node.gap) }}>
        {node.children.map((child, index) => renderCompositionNode(child, `${key}-${index}`))}
      </div>
    );
  }

  const slots = node.slots ?? {};
  const props = authoredProps(node);
  const content = (name: string) => slots[name]?.map((child, index) => renderCompositionNode(child, `${key}-${name}-${index}`));
  if (node.component === "card") {
    return (
      <Card
        key={key}
        mediaFill="gradient.mist"
        {...props}
        title={textSlot(node, "title", "A considered design")}
        eyebrow={textSlot(node, "eyebrow") || undefined}
        media={Boolean(slots["media"]?.length)}
        actions={slots["actions"]?.length ? content("actions") : undefined}
      >
        {content("body")}
      </Card>
    );
  }
  if (node.component === "button") {
    const startIcon = slots["iconStart"]?.find((child) => child.kind === "icon");
    const endIcon = slots["iconEnd"]?.find((child) => child.kind === "icon");
    return (
      <Button
        key={key}
        {...props}
        label={textSlot(node, "label", stringProp(node, "label", "Continue"))}
        iconStart={startIcon?.kind === "icon" ? startIcon.alias : undefined}
        iconEnd={endIcon?.kind === "icon" ? endIcon.alias : undefined}
      />
    );
  }
  if (node.component === "input") {
    return (
      <Input
        key={key}
        {...props}
        label={textSlot(node, "label", stringProp(node, "label", "Email address"))}
        description={textSlot(node, "description") || undefined}
        message={textSlot(node, "message") || undefined}
        defaultValue="Preview value"
        readOnly
      />
    );
  }
  if (node.component === "checkbox") {
    return <Checkbox key={key} {...props} label={textSlot(node, "label", "Email me updates")} description={textSlot(node, "description") || undefined} message={textSlot(node, "message") || undefined} />;
  }
  if (node.component === "select") {
    return (
      <Select key={key} {...props} label={textSlot(node, "label", "Country")} description={textSlot(node, "description") || undefined} message={textSlot(node, "message") || undefined} options={[{ value: "a", label: "First option" }, { value: "b", label: "Second option" }]} />
    );
  }
  if (node.component === "tabs") {
    const labels = (slots["tabs"] ?? []).flatMap((child) => (child.kind === "text" ? [child.text] : []));
    return <Tabs key={key} {...props} items={labels.map((label, index) => ({ id: `tab-${index}`, label, content: <p>{label} content</p> }))} />;
  }
  if (node.component === "table") {
    return <DataTable key={key} {...props} caption={textSlot(node, "caption", "Table")} columns={[{ key: "name", header: "Name", rowHeader: true }, { key: "value", header: "Value", align: "end" }]} rows={[{ name: "Alpha", value: 12 }, { name: "Beta", value: 7 }]} />;
  }
  if (node.component === "calendar") {
    return <Calendar key={key} {...props} label={textSlot(node, "label", "Choose a date")} />;
  }
  if (node.component === "dialog") {
    // A modal would cover the Storybook manager, so the panel previews the dialog surface statically.
    return (
      <div key={key} className="uxms-dialog composition-dialog" role="group" aria-label={textSlot(node, "title", "Dialog")}>
        <div className="uxms-dialog__surface">
          <p className="uxms-dialog__title">{textSlot(node, "title", "Dialog")}</p>
          {content("body")}
          {slots["actions"]?.length ? <div className="uxms-dialog__actions">{content("actions")}</div> : null}
        </div>
      </div>
    );
  }
  const Generic = COMPONENT_RENDERERS[node.component];
  if (Generic) {
    // Text slots become same-named props (label, title, description…); other slot content becomes children.
    const textProps = Object.fromEntries(Object.keys(slots).flatMap((slot) => { const text = textSlot(node, slot); return text ? [[slot, text]] : []; }));
    const children = Object.entries(slots).flatMap(([slot, nodes]) => (textSlot(node, slot) ? [] : nodes.map((child, index) => renderCompositionNode(child, `${key}-${slot}-${index}`))));
    return <Generic key={key} {...props} {...textProps}>{children.length ? children : undefined}</Generic>;
  }
  return <div key={key} className="composition-unknown">No renderer is registered for {node.component}.</div>;
}

type Change = (path: CompositionPath, update: (node: CompositionNode) => CompositionNode) => void;

interface NodeActions {
  onRemove?: (() => void) | undefined;
  onMoveUp?: (() => void) | undefined;
  onMoveDown?: (() => void) | undefined;
}

function NodeToolbar({ label, actions }: { label: string; actions: NodeActions }) {
  return (
    <span className="node-actions">
      {actions.onMoveUp && <button type="button" onClick={actions.onMoveUp} aria-label={`Move ${label} up`}>↑</button>}
      {actions.onMoveDown && <button type="button" onClick={actions.onMoveDown} aria-label={`Move ${label} down`}>↓</button>}
      {actions.onRemove && <button type="button" onClick={actions.onRemove}>Remove {label}</button>}
    </span>
  );
}

function typeLabel(type: string): string {
  if (type.startsWith("layout:")) return LAYOUT_LABELS[type.slice(7) as LayoutKind] ?? type;
  if (type === "text" || type === "icon" || type === "media") return type;
  return ctx.components.get(type)?.name ?? type;
}

/** Children of one slot or layout, with reordering and an add control limited to accepted types. */
function ChildList({
  parent,
  path,
  slot,
  accepts,
  max,
  name,
  onChange,
  resolved,
}: {
  parent: CompositionNode;
  path: CompositionPath;
  slot: string;
  accepts: string[];
  max: number;
  name: string;
  onChange: Change;
  resolved: ResolveResult;
}) {
  const children = childrenOf(parent, slot);
  const options = [...accepts, ...LAYOUTS.map((l) => `layout:${l}`)];
  const [choice, setChoice] = useState(options[0] ?? "text");
  const used = slotItems(children).length;
  const setChildren = (next: CompositionNode[]) => onChange(path, (current) => withChildren(current, slot, next));
  const move = (from: number, to: number) => {
    const next = [...children];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    setChildren(next);
  };
  const addId = `composition-add-${path.map((p) => `${p.slot}-${p.index}`).join("-")}-${slot}`.replace(/@/g, "");
  return (
    <>
      {children.map((child, index) => (
        <CompositionNodeEditor
          key={`${slot}-${index}`}
          node={child}
          path={[...path, { slot, index }]}
          onChange={onChange}
          resolved={resolved}
          accepts={accepts}
          actions={{
            onRemove: () => setChildren(children.filter((_, i) => i !== index)),
            onMoveUp: index > 0 ? () => move(index, index - 1) : undefined,
            onMoveDown: index < children.length - 1 ? () => move(index, index + 1) : undefined,
          }}
        />
      ))}
      <div className="composition-add">
        <label htmlFor={addId}>
          Add to {name}
          <select id={addId} value={choice} onChange={(e) => setChoice(e.target.value)}>
            {options.map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}
          </select>
        </label>
        <button
          type="button"
          aria-label={`Add ${typeLabel(choice)} to ${name}`}
          onClick={() => setChildren([...children, createCompositionNode(choice, slot)])}
          disabled={used >= max && !choice.startsWith("layout:")}
        >
          Add
        </button>
      </div>
    </>
  );
}

function NodeProperties({ node, path, onChange, resolved }: { node: Extract<CompositionNode, { kind: "component" }>; path: CompositionPath; onChange: Change; resolved: ResolveResult }) {
  const context = useContext(PanelContext);
  const definition = context.components.get(node.component);
  if (!definition) return null;
  const values = { ...context.components.defaults(node.component), ...authoredProps(node) } as Record<string, PropertyValue>;
  const base = `composition-${path.map((s) => `${s.slot}-${s.index}`).join("-") || "root"}`.replace(/@/g, "");
  const controls = definition.properties.flatMap((p) => {
    const def = context.properties.require(p.property);
    if (def.kind === "text" || !isVisible(def, values)) return [];
    return [
      <PropertyControl
        key={p.property}
        def={def}
        id={`${base}-${p.property}`}
        value={node.props?.[p.property]}
        current={p.default}
        componentId={node.component}
        resolved={resolved}
        onChange={(value) =>
          onChange(path, (current) => {
            if (current.kind !== "component") return current;
            const props = { ...current.props };
            if (value === undefined) delete props[p.property];
            else props[p.property] = value;
            const { props: _old, ...rest } = current;
            return Object.keys(props).length ? { ...rest, props } : rest;
          })
        }
      />,
    ];
  });
  const count = Object.keys(authoredProps(node)).length;
  return (
    <details className="node-properties">
      <summary>Properties{count ? ` · ${count} set` : ""}</summary>
      {controls}
    </details>
  );
}

export function CompositionNodeEditor({
  node,
  path,
  onChange,
  resolved,
  accepts,
  actions = {},
}: {
  node: CompositionNode;
  path: CompositionPath;
  onChange: Change;
  resolved: ResolveResult;
  /** Types the enclosing slot accepts; layouts pass it on to their children. */
  accepts?: string[] | undefined;
  actions?: NodeActions;
}) {
  if (node.kind === "text") {
    return (
      <div className="composition-node">
        <label>
          Text content
          <textarea value={node.text} rows={2} onChange={(event) => onChange(path, (current) => current.kind === "text" ? { ...current, text: event.target.value } : current)} />
        </label>
        <NodeToolbar label="text" actions={actions} />
      </div>
    );
  }
  if (node.kind === "icon") {
    return (
      <div className="composition-node">
        <label>
          Icon
          <select value={node.alias} onChange={(event) => onChange(path, (current) => current.kind === "icon" ? { ...current, alias: event.target.value } : current)}>
            {listIconAliases().map((icon) => <option key={icon.alias} value={icon.alias}>{icon.label}</option>)}
          </select>
        </label>
        <NodeToolbar label="icon" actions={actions} />
      </div>
    );
  }
  if (node.kind === "media") {
    return (
      <div className="composition-node">
        <label>
          Media description
          <input value={node.description ?? ""} onChange={(event) => onChange(path, (current) => current.kind === "media" ? { ...current, description: event.target.value } : current)} />
        </label>
        <NodeToolbar label="media" actions={actions} />
      </div>
    );
  }
  if (node.kind === "layout") {
    const spacing = ctx.choices.list("spacing");
    const childAccepts = accepts ?? [...ctx.components.list().map((c) => c.id), "text", "icon", "media"];
    const update = (patch: { layout?: LayoutKind; gap?: string }) => onChange(path, (current) => (current.kind === "layout" ? { ...current, ...patch } : current));
    const baseId = `composition-layout-${path.map((s) => `${s.slot}-${s.index}`).join("-") || "root"}`.replace(/@/g, "");
    return (
      <fieldset className="composition-node composition-layout-node">
        <legend>{LAYOUT_LABELS[node.layout]}</legend>
        <NodeToolbar label="layout" actions={actions} />
        <div className="row">
          <label htmlFor={`${baseId}-kind`}>Arrangement</label>
          <div className="control">
            <select id={`${baseId}-kind`} value={node.layout} onChange={(e) => update({ layout: e.target.value as LayoutKind })}>
              {LAYOUTS.map((l) => <option key={l} value={l}>{LAYOUT_LABELS[l]}</option>)}
            </select>
          </div>
        </div>
        <div className="row">
          <label htmlFor={`${baseId}-gap`}>Gap</label>
          <div className="control">
            <select id={`${baseId}-gap`} value={node.gap} onChange={(e) => update({ gap: e.target.value })}>
              {spacing.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
        </div>
        <ChildList parent={node} path={path} slot={LAYOUT_CHILDREN} accepts={childAccepts} max={Infinity} name="layout" onChange={onChange} resolved={resolved} />
      </fieldset>
    );
  }
  const definition = ctx.components.get(node.component);
  if (!definition) {
    return (
      <div className="composition-node">
        <strong>Unknown component: {node.component}</strong>
        <NodeToolbar label={node.component} actions={actions} />
      </div>
    );
  }
  return (
    <article className="composition-node">
      <header>
        <strong>{definition.name}</strong>
        <NodeToolbar label={definition.name} actions={actions} />
      </header>
      <NodeProperties node={node} path={path} onChange={onChange} resolved={resolved} />
      {definition.slots.map((slot) => (
        <fieldset className="composition-slot" key={slot.name}>
          <legend>{slot.name} <span className="muted">{slot.min}–{slot.max === Infinity ? "many" : slot.max}</span></legend>
          <p className="muted">{slot.description}</p>
          <ChildList parent={node} path={path} slot={slot.name} accepts={slot.accepts} max={slot.max} name={`${definition.name} ${slot.name}`} onChange={onChange} resolved={resolved} />
        </fieldset>
      ))}
    </article>
  );
}
