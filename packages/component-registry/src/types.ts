import type { Condition, PropertyValue } from "@uxms/property-registry";

export type ComponentState = "default" | "hover" | "focus-visible" | "active" | "disabled" | "loading" | "readonly" | "error" | "warning" | "success" | "selected" | "expanded" | "dragging";

export interface SlotDefinition {
  name: string;
  description: string;
  /** Component ids, or the primitives "text" | "icon" | "media". */
  accepts: string[];
  min: number;
  max: number;
}

export interface ComponentProperty {
  property: string;
  default: PropertyValue;
  /**
   * Choice role → component token (relative to `component.<id>.`) that an instance value re-aliases.
   * Step properties use the role "value".
   */
  binds?: Record<string, string>;
  /** Property may be set at the global / theme layers and inherited here. */
  inheritable?: boolean;
}

export interface ComponentRule {
  id: string;
  severity: "error" | "warning";
  message: string;
  /** Rule is violated when every condition matches. */
  when: Condition[];
}

/** Level in the system hierarchy, from primitives to templates (foundations are tokens, pages are compositions). */
export type ComponentLevel = "primitive" | "composite" | "complex" | "template";

export interface ComponentDefinition {
  id: string;
  name: string;
  level: ComponentLevel;
  /** Grouping inside a level, e.g. "forms" or "navigation". */
  family: string;
  /** Named export in @uxms/components-react. */
  reactExport: string;
  /**
   * Registry components this one renders (component ids, sorted). Docs show them as "Built with",
   * and derive "Used in" by reverse lookup. A components-react test keeps the list in sync with source.
   */
  composes?: string[];
  status: "experimental" | "beta" | "stable";
  description: string;
  element: string;
  capabilities: string[];
  slots: SlotDefinition[];
  states: ComponentState[];
  /** Properties that define visual variants (subset of properties). */
  variants: string[];
  properties: ComponentProperty[];
  rules: ComponentRule[];
  /** Interactive components may not be nested inside other interactive regions. */
  interactive: boolean;
}

export interface RuleViolation {
  component: string;
  rule: string;
  severity: "error" | "warning";
  message: string;
}
