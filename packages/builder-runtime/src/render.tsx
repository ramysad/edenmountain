import { COMPONENT_RENDERERS } from "@uxms/components-react";
import type { StudioContext } from "@uxms/configuration-compiler";
import { INHERIT } from "@uxms/property-registry";
import { Component, Fragment, type ErrorInfo, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import { textStyle, type ComponentNode, type EditorNode, type PatternNode, type TextNode } from "./nodes.js";
import { findPattern, outletKey, resolveItem, type ExposedSlot, type PatternDocument } from "./patterns.js";
import { LINK_COMPONENTS, REGION_SLOTS, slotLabel, TEXT_SLOT_PROPS } from "./structure.js";
import { textStyleObject } from "./text-style.js";
import { resolveUrl, URL_PROPERTY } from "./url.js";

/**
 * One renderer for Builder documents. The Builder canvas, published sites and Studio's pattern
 * catalog all render through it, so a page looks the same everywhere and every value still comes
 * from the design system the surrounding `StudioProvider` compiles. Editors attach markers, drop
 * placeholders and inline editing through hooks; apps that only show content pass none.
 */
export interface RenderScope {
  /** Set inside an instance: the outermost instance in the document. */
  instanceId?: string;
  /** A nested instance inside that instance's master. */
  nestedId?: string;
  /** This node is a root of its instance (instance outlines measure the roots). */
  instanceRoot?: boolean;
  /** Items already expanded on this branch (cycle guard). */
  seen: ReadonlySet<string>;
}

export const ROOT_SCOPE: RenderScope = { seen: new Set() };

export interface RegionContext {
  /** Document node that owns the drop: a component (region) or an instance (exposed slot). */
  parentId: string;
  slot: string;
  label: string;
  owner: "region" | "slot";
  /** Layout containers stay visible and droppable while empty. */
  container: boolean;
  /** An exposed slot the instance left empty shows the master's default content. */
  hasDefault: boolean;
  /** Scope of the drop owner; only document-level owners (no `instanceId`) take drops. */
  scope: RenderScope;
}

export interface RenderHooks {
  /** Attributes for a node's root element (editor markers). */
  attributes?(node: EditorNode, scope: RenderScope): Record<string, string> | undefined;
  /** Components that do not forward attributes get a `display: contents` wrapper carrying them. */
  wrap?(node: ComponentNode, attributes: Readonly<Record<string, string>>): boolean;
  /** Called for every component rendered with attributes. */
  rendered?(node: ComponentNode, attributes: Readonly<Record<string, string>>): void;
  /** Extra content for a region or slot without content of its own (drop placeholders). */
  emptyRegion?(region: RegionContext): ReactNode;
  /** Extra attributes for a text element (inline editing). */
  text?(node: TextNode, scope: RenderScope, attributes: Readonly<Record<string, string>>): HTMLAttributes<HTMLElement> | undefined;
  /** Text shown for empty text nodes. */
  emptyText?: string;
}

export interface RenderOptions {
  ctx: StudioContext;
  patterns: readonly PatternDocument[];
  hooks?: RenderHooks;
  /** Where uploaded media (`asset:` references) is served: `<config server>/api/<system>/builder/assets/`. */
  assetBase?: string;
}

/** The instance whose master is being rendered: its exposed slots render the instance's own content. */
interface Frame {
  instance: PatternNode;
  outlets: ReadonlyMap<string, ExposedSlot>;
  outerScope: RenderScope;
  outerFrame: Frame | undefined;
}

/** Containers keep a drop placeholder while empty, so they stay visible and droppable. */
const CONTAINERS = new Set(["stack", "inline", "cluster", "grid", "container", "list", "marketing-section", "marketing-layout", "form-layout", "detail-layout", "dashboard-layout", "auth-layout", "app-shell"]);

class NodeBoundary extends Component<{ label: string; resetKey: string; attributes: Record<string, string>; children: ReactNode }, { error?: string }> {
  override state: { error?: string } = {};
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  override componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: undefined });
  }
  override componentDidCatch(_error: unknown, _info: ErrorInfo) {
    // The error is shown in place; one node never blanks the page.
  }
  override render() {
    return this.state.error ? (
      <div className="ubr-node-error" role="alert" {...this.props.attributes}>
        {this.props.label} could not render: {this.state.error}
      </div>
    ) : (
      this.props.children
    );
  }
}

export function renderNodes(nodes: readonly EditorNode[], options: RenderOptions, scope: RenderScope = ROOT_SCOPE, frame?: Frame): ReactNode[] {
  return nodes.map((node) => renderNode(node, options, scope, frame));
}

function renderNode(node: EditorNode, options: RenderOptions, scope: RenderScope, frame: Frame | undefined): ReactNode {
  const element = node.type === "text" ? renderText(node, options, scope) : node.type === "pattern" ? renderInstance(node, options, scope, frame) : renderComponent(node, options, scope, frame);
  if (!node.hideOn?.length) return element;
  // Responsive visibility: the media rules live in `builderVisibilityCss`, keyed by this attribute.
  return (
    <div key={node.id} className="ubr-visibility" data-builder-hide={node.hideOn.join(" ")} style={{ display: "contents" }}>
      {element}
    </div>
  );
}

function renderInstance(node: PatternNode, options: RenderOptions, scope: RenderScope, frame: Frame | undefined): ReactNode {
  const item = findPattern(options.patterns, node.patternId);
  if (!item || scope.seen.has(item.id)) {
    return (
      <div key={node.id} className="ubr-node-error" role="note" {...options.hooks?.attributes?.(node, scope)}>
        {item ? `“${item.name}” cannot contain itself.` : "This element uses a library item that no longer exists."}
      </div>
    );
  }
  const seen = new Set([...scope.seen, item.id]);
  const inner: RenderScope = scope.instanceId
    ? { instanceId: scope.instanceId, nestedId: scope.nestedId ?? node.id, ...(scope.instanceRoot ? { instanceRoot: true } : {}), seen }
    : { instanceId: node.id, instanceRoot: true, seen };
  const resolved = resolveItem(item, node);
  const innerFrame: Frame = { instance: node, outlets: resolved.outlets, outerScope: scope, outerFrame: frame };
  // A fragment keys the instance, so two uses of one item never share keys.
  return <Fragment key={node.id}>{resolved.nodes.map((child) => renderNode(child, options, inner, innerFrame))}</Fragment>;
}

function renderComponent(node: ComponentNode, options: RenderOptions, scope: RenderScope, frame: Frame | undefined): ReactNode {
  const { ctx, hooks } = options;
  const Renderer = COMPONENT_RENDERERS[node.component];
  const def = ctx.components.get(node.component);
  const name = def?.name ?? node.component;
  const attributes = hooks?.attributes?.(node, scope) ?? {};
  if (!Renderer || !def) {
    return (
      <div key={node.id} className="ubr-node-error" role="note" {...attributes}>
        “{node.component}” is not available in this design system.
      </div>
    );
  }
  const props: Record<string, unknown> = {};
  for (const [property, value] of Object.entries(node.props)) {
    if (value === INHERIT) continue;
    // A media source that cannot load is empty (the component shows its fallback); a refused link is "#".
    props[property] = URL_PROPERTY.test(property) && typeof value === "string" ? resolveUrl(value, options.assetBase, /src$/i.test(property) ? "" : "#") : value;
  }
  if (node.recipe && ctx.recipes.get(node.recipe)?.component === node.component) props["recipe"] = node.recipe;
  if (node.href && LINK_COMPONENTS.has(node.component)) props["href"] = resolveUrl(node.href, options.assetBase);
  for (const [slot, prop] of Object.entries(TEXT_SLOT_PROPS[node.component] ?? {})) {
    const value = node.slotText?.[slot];
    if (value) props[prop] = value;
  }
  // Card renders a heading for its title; keep it present while the author fills it in.
  if (node.component === "card" && !props["title"]) props["title"] = "Untitled card";
  const childScope: RenderScope = scope.instanceId && scope.instanceRoot ? { ...scope, instanceRoot: false } : scope;
  for (const region of REGION_SLOTS[node.component] ?? []) {
    const outlet = frame?.outlets.get(outletKey(node.id, region));
    const master = node.slots[region] ?? [];
    let content: ReactNode[];
    if (outlet && frame) {
      const filled = frame.instance.slots?.[outlet.id] ?? [];
      if (filled.length) content = renderNodes(filled, options, frame.outerScope, frame.outerFrame);
      else {
        content = renderNodes(master, options, childScope, frame);
        const extra = hooks?.emptyRegion?.({ parentId: frame.instance.id, slot: outlet.id, label: outlet.label, owner: "slot", container: true, hasDefault: master.length > 0, scope: frame.outerScope });
        if (extra) content.push(<Fragment key={`${frame.instance.id}-${outlet.id}-drop`}>{extra}</Fragment>);
      }
    } else {
      content = renderNodes(master, options, childScope, frame);
      if (!master.length) {
        const extra = hooks?.emptyRegion?.({ parentId: node.id, slot: region, label: slotLabel(region), owner: "region", container: CONTAINERS.has(node.component), hasDefault: false, scope });
        if (extra) content.push(<Fragment key={`${node.id}-${region}-drop`}>{extra}</Fragment>);
      }
    }
    if (content.length) props[region] = content.length === 1 ? content[0] : content;
  }
  const element = hooks?.wrap?.(node, attributes) ? (
    <div key={node.id} style={{ display: "contents" }} {...attributes}>
      <Renderer {...props} />
    </div>
  ) : (
    <Renderer key={node.id} {...props} {...attributes} />
  );
  hooks?.rendered?.(node, attributes);
  return (
    <NodeBoundary key={node.id} label={name} resetKey={JSON.stringify(node)} attributes={attributes}>
      {element}
    </NodeBoundary>
  );
}

function renderText(node: TextNode, options: RenderOptions, scope: RenderScope): ReactNode {
  const Tag = node.tag ?? textStyle(node.textStyle).tag;
  const attributes = options.hooks?.attributes?.(node, scope) ?? {};
  const extra = options.hooks?.text?.(node, scope, attributes);
  return (
    <Tag key={node.id} {...attributes} style={textStyleObject(node)} {...extra}>
      {node.text || options.hooks?.emptyText || ""}
    </Tag>
  );
}

export interface BuilderContentProps extends RenderOptions {
  nodes: readonly EditorNode[];
}

/** Renders Builder nodes inside the nearest `StudioProvider`. */
export function BuilderContent({ nodes, ...options }: BuilderContentProps): ReactElement {
  return <>{renderNodes(nodes, options)}</>;
}
