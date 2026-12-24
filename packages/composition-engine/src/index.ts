import type { ComponentRegistry } from "@uxms/component-registry";
import type { PropertyValues } from "@uxms/property-registry";
import { concentricRadius } from "./guardrails.js";

export * from "./guardrails.js";
export * from "./grid.js";

export const LAYOUTS = ["stack", "cluster", "grid"] as const;
export type LayoutKind = (typeof LAYOUTS)[number];

export type CompositionNode =
  | { kind: "component"; component: string; props?: PropertyValues; slots?: Record<string, CompositionNode[]> }
  | { kind: "layout"; layout: LayoutKind; gap: string; children: CompositionNode[] }
  | { kind: "text"; text: string }
  | { kind: "icon"; alias: string }
  | { kind: "media"; description?: string };

export type AuthoredComponentRuntime = "react" | "custom-element";
export type AuthoredComponentPropertyType = "text" | "boolean" | "number" | "choice" | "token";

export interface AuthoredComponentProperty {
  id: string;
  label: string;
  type: AuthoredComponentPropertyType;
  tokenCategory?: string;
  defaultValue?: string | number | boolean;
  choices?: Array<{ value: string; label: string }>;
  binding: { nodePath: string[]; property: string };
}

export interface AuthoredComponentSlot {
  id: string;
  label: string;
  description: string;
  accepts: string[];
  min: number;
  max: number;
  binding: { nodePath: string[]; slot: string };
}

export interface AuthoredComponentDefinition {
  schemaVersion: 1;
  id: string;
  name: string;
  description: string;
  root: CompositionNode;
  properties: AuthoredComponentProperty[];
  slots: AuthoredComponentSlot[];
  runtimes: AuthoredComponentRuntime[];
}

export type CompositionIssueCode =
  | "unknown-component"
  | "unknown-slot"
  | "slot-not-accepted"
  | "slot-min"
  | "slot-max"
  | "nested-interactive"
  | "max-depth"
  | "unknown-layout"
  | "invalid-gap"
  | "empty-layout"
  | "invalid-component-props"
  | "concentric-radius";

export interface CompositionIssue {
  severity: "error" | "warning";
  code: CompositionIssueCode;
  path: string;
  message: string;
}

export interface CompositionOptions {
  maxDepth?: number;
  /** Returns true when `id` is an approved spacing choice. */
  isSpacingChoice?: (id: string) => boolean;
  /** Validates component props against the shared property schema and combination rules. */
  validateProps?: (componentId: string, props: PropertyValues) => Array<{ severity: "error" | "warning"; message: string }>;
  /** Corner radius (px, or a full-round geometry) of a component node; with `paddingOf`, enables the concentric radius rule. */
  radiusOf?: (node: Extract<CompositionNode, { kind: "component" }>) => number | "pill" | "circle" | undefined;
  /** Padding (px) between a container's edge and its content. */
  paddingOf?: (node: Extract<CompositionNode, { kind: "component" }>) => number | undefined;
}

function nodeType(node: CompositionNode): string {
  return node.kind === "component" ? node.component : node.kind;
}

/** Layouts only arrange content, so slot rules count and check the nodes they contain. */
export function slotItems(nodes: readonly CompositionNode[]): CompositionNode[] {
  return nodes.flatMap((node) => (node.kind === "layout" ? slotItems(node.children) : [node]));
}

/** A component establishes an interactive region if it is natively interactive or configured as a link. */
function isInteractiveRegion(node: CompositionNode, registry: ComponentRegistry): boolean {
  if (node.kind !== "component") return false;
  const def = registry.get(node.component);
  return Boolean(def?.interactive || node.props?.interactive === true);
}

export function validateComposition(root: CompositionNode, registry: ComponentRegistry, options: CompositionOptions = {}): CompositionIssue[] {
  const maxDepth = options.maxDepth ?? 8;
  const issues: CompositionIssue[] = [];
  const visit = (node: CompositionNode, path: string, depth: number, interactiveAncestor: string | undefined, container?: Extract<CompositionNode, { kind: "component" }>) => {
    if (depth > maxDepth) {
      issues.push({ severity: "error", code: "max-depth", path, message: `Composition deeper than ${maxDepth} levels` });
      return;
    }
    if (node.kind === "layout") {
      if (!LAYOUTS.includes(node.layout)) issues.push({ severity: "error", code: "unknown-layout", path, message: `Unknown layout "${node.layout}"` });
      if (options.isSpacingChoice && !options.isSpacingChoice(node.gap)) {
        issues.push({ severity: "error", code: "invalid-gap", path, message: `Layout gap "${node.gap}" is not an approved spacing choice` });
      }
      if (node.children.length === 0) issues.push({ severity: "warning", code: "empty-layout", path, message: `The ${node.layout} layout has no content` });
      node.children.forEach((c, i) => visit(c, `${path}.children[${i}]`, depth + 1, interactiveAncestor, container));
      return;
    }
    if (node.kind !== "component") return;
    const def = registry.get(node.component);
    if (!def) {
      issues.push({ severity: "error", code: "unknown-component", path, message: `Unknown component "${node.component}"` });
      return;
    }
    if (container && options.radiusOf && options.paddingOf) {
      const parentRadius = options.radiusOf(container);
      const padding = options.paddingOf(container);
      const radius = options.radiusOf(node);
      // Pill and circle geometries keep their curvature; the concentric law covers finite radii only.
      if (typeof parentRadius === "number" && padding !== undefined && typeof radius === "number" && radius !== concentricRadius(parentRadius, padding)) {
        const expected = concentricRadius(parentRadius, padding);
        issues.push({ severity: "warning", code: "concentric-radius", path, message: `${def.name} radius ${radius}px is not concentric with its container: ${parentRadius}px − ${padding}px padding = ${expected}px` });
      }
    }
    for (const problem of options.validateProps?.(node.component, node.props ?? {}) ?? []) {
      issues.push({
        severity: problem.severity,
        code: "invalid-component-props",
        path: `${path}.props`,
        message: problem.message,
      });
    }
    const interactive = isInteractiveRegion(node, registry);
    if (interactive && interactiveAncestor) {
      issues.push({
        severity: "error",
        code: "nested-interactive",
        path,
        message: `${def.name} is interactive and cannot be nested inside interactive ${interactiveAncestor}`,
      });
    }
    const slots = node.slots ?? {};
    for (const name of Object.keys(slots)) {
      if (!def.slots.some((s) => s.name === name)) issues.push({ severity: "error", code: "unknown-slot", path: `${path}.${name}`, message: `${def.name} has no slot "${name}"` });
    }
    for (const slot of def.slots) {
      const children = slots[slot.name] ?? [];
      const slotPath = `${path}.${slot.name}`;
      const count = slotItems(children).length;
      if (count < slot.min) issues.push({ severity: "error", code: "slot-min", path: slotPath, message: `${def.name} slot "${slot.name}" needs at least ${slot.min}` });
      if (count > slot.max) issues.push({ severity: "error", code: "slot-max", path: slotPath, message: `${def.name} slot "${slot.name}" accepts at most ${slot.max}` });
      const checkAccepted = (child: CompositionNode, childPath: string) => {
        if (child.kind === "layout") {
          child.children.forEach((nested, i) => checkAccepted(nested, `${childPath}.children[${i}]`));
          return;
        }
        const type = nodeType(child);
        if (!slot.accepts.includes(type)) {
          issues.push({ severity: "error", code: "slot-not-accepted", path: childPath, message: `${def.name} slot "${slot.name}" does not accept ${type}` });
        }
      };
      children.forEach((child, i) => {
        checkAccepted(child, `${slotPath}[${i}]`);
        visit(child, `${slotPath}[${i}]`, depth + 1, interactiveAncestor ?? (interactive ? def.name : undefined), node);
      });
    }
  };
  visit(root, "root", 0, undefined);
  return issues;
}
