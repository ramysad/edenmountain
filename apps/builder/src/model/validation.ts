import { findPattern, isUnsafeUrl, LINK_COMPONENTS, outletKey, REGION_SLOTS, resolveItem, textSlotFields, URL_PROPERTY, type ComponentNode, type EditorNode, type ExposedSlot, type PatternDocument, type PatternNode } from "@uxms/builder-runtime";
import { validateComposition, type CompositionNode } from "@uxms/composition-engine";
import type { StudioContext } from "@uxms/configuration-compiler";
import { validateInstance, type StudioConfiguration } from "@uxms/validation-engine";
import { resolveInheritance } from "./inheritance.js";

/**
 * Validation of the edited document with the same engines Studio uses: the registry composition
 * rules (accepted children, counts, interactive nesting, depth) and every component's effective
 * values and rules. Each issue maps back to the node to select.
 */
export interface EditorIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  /** Node in the edited document (the instance for issues inside its master). */
  nodeId?: string;
  /** Master node id when the issue is inside an instance. */
  innerId?: string;
}

interface NodeRef {
  nodeId: string;
  innerId?: string;
}

/** Where a node sits relative to instances: issues inside masters attribute to the outer instance. */
interface InstanceScope {
  instanceId: string;
  /** A nested instance inside the master; its inner nodes are not selectable from the page. */
  nestedId?: string;
}

/** The instance whose master is being converted: its exposed slots hold the instance's own content. */
interface Frame {
  instance: PatternNode;
  outlets: ReadonlyMap<string, ExposedSlot>;
  outerScope: InstanceScope | undefined;
  outerSeen: ReadonlySet<string>;
  outerFrame: Frame | undefined;
}

export interface ValidationInput {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration | undefined;
  nodes: readonly EditorNode[];
  patterns: readonly PatternDocument[];
}

const LAYOUT_FAMILY = new Set(["stack", "inline", "cluster", "grid", "container"]);
const SLOT_CODES = new Set(["slot-min", "slot-max", "slot-not-accepted", "unknown-slot"]);

export function validateDocument(input: ValidationInput): EditorIssue[] {
  const { ctx, themeId, configuration, patterns } = input;
  const issues: EditorIssue[] = [];
  const refs = new Map<string, NodeRef>();
  const componentAt = new Map<string, string>();

  const refOf = (node: EditorNode, scope: InstanceScope | undefined): NodeRef => {
    if (!scope) return { nodeId: node.id };
    return { nodeId: scope.instanceId, innerId: scope.nestedId ?? node.id };
  };

  const checkComponent = (node: ComponentNode, ref: NodeRef) => {
    const def = ctx.components.get(node.component);
    if (!def) {
      issues.push({ severity: "error", code: "unknown-component", message: `“${node.component}” is not in this design system.`, ...ref });
      return;
    }
    if (node.recipe && ctx.recipes.get(node.recipe)?.component !== node.component) {
      issues.push({ severity: "warning", code: "unknown-recipe", message: `${def.name}: recipe “${node.recipe}” is not available in this system.`, ...ref });
    }
    // Inside an instance, `node` is already resolved (master values with this use's values applied).
    const { values } = resolveInheritance({ ctx, themeId, configuration, componentId: node.component, ...(node.recipe ? { recipe: node.recipe } : {}), own: node.props });
    for (const issue of validateInstance(def, values, ctx)) issues.push({ severity: issue.severity, code: issue.code, message: `${def.name}: ${issue.message}`, ...ref });
    for (const field of textSlotFields(def)) {
      if (field.required && !node.slotText?.[field.slot]?.trim()) issues.push({ severity: "error", code: "required-text", message: `${def.name}: ${field.label} is required.`, ...ref });
    }
    for (const [property, value] of Object.entries(values)) {
      if (URL_PROPERTY.test(property) && typeof value === "string" && isUnsafeUrl(value)) {
        issues.push({ severity: "error", code: "unsafe-url", message: `${def.name}: ${property} must be a web, mail, phone or relative link; the preview ignores it.`, ...ref });
      }
    }
    if (node.href && LINK_COMPONENTS.has(node.component) && isUnsafeUrl(node.href)) {
      issues.push({ severity: "error", code: "unsafe-url", message: `${def.name}: the link must be a page, web, mail or phone link; it is ignored.`, ...ref });
    }
  };

  const convertList = (nodes: readonly EditorNode[], parentPath: string, slot: string, layoutChildren: boolean, scope: InstanceScope | undefined, seen: ReadonlySet<string>, frame: Frame | undefined): CompositionNode[] => {
    const out: CompositionNode[] = [];
    const add = (node: EditorNode, nodeScope: InstanceScope | undefined, nodeSeen: ReadonlySet<string>, nodeFrame: Frame | undefined) => {
      if (node.type === "pattern") {
        const ref = refOf(node, nodeScope);
        const item = findPattern(patterns, node.patternId);
        if (!item) {
          issues.push({ severity: "error", code: "missing-pattern", message: "This element uses a library item that no longer exists.", ...ref });
          return;
        }
        if (nodeSeen.has(item.id)) {
          issues.push({ severity: "error", code: "pattern-cycle", message: `“${item.name}” contains itself.`, ...ref });
          return;
        }
        if (node.variant && !item.api.variants.some((variant) => variant.id === node.variant)) {
          issues.push({ severity: "warning", code: "missing-variant", message: `${item.name}: variant “${node.variant}” no longer exists; the base design is shown.`, ...ref });
        }
        const inner: InstanceScope = nodeScope ? { instanceId: nodeScope.instanceId, nestedId: nodeScope.nestedId ?? node.id } : { instanceId: node.id };
        const resolved = resolveItem(item, node);
        const innerFrame: Frame = { instance: node, outlets: resolved.outlets, outerScope: nodeScope, outerSeen: nodeSeen, outerFrame: nodeFrame };
        const nested = new Set([...nodeSeen, item.id]);
        for (const child of resolved.nodes) add(child, inner, nested, innerFrame);
        return;
      }
      if (node.type === "text") {
        // Layout primitives take running text as React children; it is not a registry slot type.
        if (!layoutChildren) out.push({ kind: "text", text: node.text });
        return;
      }
      const path = `${parentPath}.${slot}[${out.length}]`;
      const ref = refOf(node, nodeScope);
      refs.set(path, ref);
      componentAt.set(path, node.component);
      checkComponent(node, ref);
      const regions = REGION_SLOTS[node.component] ?? [];
      const slots: Record<string, CompositionNode[]> = {};
      for (const name of regions) {
        const outlet = nodeFrame?.outlets.get(outletKey(node.id, name));
        const filled = outlet && nodeFrame ? nodeFrame.instance.slots?.[outlet.id] ?? [] : [];
        const converted = outlet && nodeFrame && filled.length
          ? convertList(filled, path, name, LAYOUT_FAMILY.has(node.component), nodeFrame.outerScope, nodeFrame.outerSeen, nodeFrame.outerFrame)
          : convertList(node.slots[name] ?? [], path, name, LAYOUT_FAMILY.has(node.component), nodeScope, nodeSeen, nodeFrame);
        if (converted.length) slots[name] = converted;
      }
      out.push({ kind: "component", component: node.component, props: node.props, slots });
    };
    for (const node of nodes) add(node, scope, seen, frame);
    return out;
  };

  // validateComposition names the root layout's children `root.children[i]`.
  const children = convertList(input.nodes, "root", "children", false, undefined, new Set(), undefined);
  if (!children.length) return dedupe(issues);
  const root: CompositionNode = { kind: "layout", layout: "stack", gap: "spacing.md", children };
  for (const issue of validateComposition(root, ctx.components, { isSpacingChoice: (id) => ctx.choices.has(id, "spacing"), maxDepth: 12 })) {
    if (issue.code === "empty-layout" && issue.path === "root") continue;
    if (SLOT_CODES.has(issue.code)) {
      // Non-region slots (a section title, a card body) are fed by properties and text fields.
      const match = /^(.*)\.([A-Za-z0-9_-]+)(\[\d+\])?$/.exec(issue.path);
      const owner = match ? componentAt.get(match[1]!) : undefined;
      if (owner && match && !(REGION_SLOTS[owner] ?? []).includes(match[2]!)) continue;
    }
    issues.push({ severity: issue.severity, code: issue.code, message: issue.message, ...refFor(refs, issue.path) });
  }
  return dedupe(issues);
}

/** The node owning a composition path: the longest recorded prefix. */
function refFor(refs: ReadonlyMap<string, NodeRef>, path: string): Partial<NodeRef> {
  let best: string | undefined;
  for (const candidate of refs.keys()) {
    if ((path === candidate || path.startsWith(`${candidate}.`)) && (!best || candidate.length > best.length)) best = candidate;
  }
  return best ? refs.get(best)! : {};
}

function dedupe(issues: EditorIssue[]): EditorIssue[] {
  const seen = new Set<string>();
  return issues.filter((issue) => {
    const key = `${issue.severity}|${issue.nodeId}|${issue.innerId}|${issue.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Issues of one node; for an instance without `innerId`, also the issues inside its master. */
export function issuesFor(issues: readonly EditorIssue[], nodeId: string, innerId?: string): EditorIssue[] {
  return issues.filter((issue) => issue.nodeId === nodeId && (innerId === undefined || issue.innerId === innerId));
}
