import { slotAccepts, type DragItem, type EditorNode, type PatternDocument, type RenderHooks, type RenderScope } from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import type { FocusEvent, KeyboardEvent } from "react";
import { markerId, type Selection } from "../protocol.js";
import { ROOT_DROP } from "./dnd.js";

/**
 * Canvas hooks for the shared Builder renderer: selection markers, wrappers for components that do
 * not forward attributes, drop placeholders and inline text editing. The page itself renders
 * exactly as it does on a published site.
 */
export interface EditorEnvironment {
  ctx: StudioContext;
  nodes: readonly EditorNode[];
  patterns: readonly PatternDocument[];
  editingPatternId?: string;
  preview: boolean;
  selection: Selection | null;
  drag: DragItem | null;
  /** Markers of components that do not forward data attributes; they get a `display: contents` wrapper. */
  wrapped: ReadonlySet<string>;
  /** Filled during render with every component marker and its component id, so the canvas can detect unforwarded attributes. */
  expected: Map<string, string>;
  editingText: string | null;
  onTextCommit(selection: Selection, text: string): void;
  onTextCancel(): void;
}

export function selectionOf(node: EditorNode, scope: RenderScope): Selection {
  if (!scope.instanceId) return { nodeId: node.id };
  return { nodeId: scope.instanceId, innerId: scope.nestedId ?? node.id };
}

function Placeholder({ id, label, active }: { id: string; label: string; active: boolean }) {
  return (
    <div className="edc-placeholder" data-editor-drop={id} data-active={active || undefined}>
      <span>{label}</span>
    </div>
  );
}

export function editorHooks(env: EditorEnvironment): RenderHooks {
  const doc = { nodes: env.nodes, patterns: env.patterns, ...(env.editingPatternId ? { editingPatternId: env.editingPatternId } : {}) };
  return {
    attributes(node, scope) {
      const attributes: Record<string, string> = { "data-editor-node": markerId(selectionOf(node, scope)) };
      if (scope.instanceId && scope.instanceRoot) attributes["data-editor-instance"] = scope.instanceId;
      return attributes;
    },
    wrap: (_node, attributes) => env.wrapped.has(attributes["data-editor-node"] ?? ""),
    rendered(node, attributes) {
      const marker = attributes["data-editor-node"];
      if (marker) env.expected.set(marker, node.component);
    },
    emptyRegion(region) {
      // Only regions and slots owned by the edited document take drops.
      if (env.preview || region.scope.instanceId) return null;
      const selected = env.selection?.nodeId === region.parentId && !env.selection.innerId;
      const accepted = env.drag ? slotAccepts(env.ctx, doc, region.parentId, region.slot, env.drag).ok : false;
      const visible = region.owner === "slot" ? accepted || selected || !region.hasDefault : region.container || selected || accepted;
      if (!visible) return null;
      return <Placeholder id={`${region.parentId}|${region.slot}`} label={`${region.label} · drop here`} active={accepted} />;
    },
    text(node, scope, attributes) {
      const marker = attributes["data-editor-node"];
      if (env.preview || !marker || env.editingText !== marker) return undefined;
      const selection = selectionOf(node, scope);
      return {
        contentEditable: "plaintext-only" as unknown as boolean,
        suppressContentEditableWarning: true,
        ...({ "data-editing": "" } as Record<string, string>),
        onBlur: (event: FocusEvent<HTMLElement>) => env.onTextCommit(selection, event.currentTarget.textContent ?? ""),
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.textContent = node.text;
            env.onTextCancel();
          }
        },
      };
    },
    emptyText: env.preview ? "" : "Empty text",
  };
}

/** Root placeholder of an empty document. */
export function EmptyDocument({ label }: { label: string }) {
  return <Placeholder id={`${ROOT_DROP}|root`} label={label} active={false} />;
}
