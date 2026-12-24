import type { DragItem, EditorNode, PatternDocument } from "@uxms/builder-runtime";
import type { StudioConfiguration } from "@uxms/validation-engine";
import type { EditorSystemId } from "./model/profiles.js";

/**
 * Builder's chrome and its canvas run in separate documents (the canvas is a same-origin iframe, so
 * the page gets real media queries and none of the chrome's CSS). They talk only through these
 * structured-clone messages; both sides check the sender's origin and window.
 */
export interface Selection {
  nodeId: string;
  /** Master node inside an instance. */
  innerId?: string;
}

export type Density = "compact" | "comfortable" | "spacious";

export interface CanvasState {
  systemId: EditorSystemId;
  themeId: string;
  mode: "light" | "dark";
  density: Density;
  dir: "ltr" | "rtl";
  preview: boolean;
  /** Zoom applied to the canvas to fit the stage; canvas chrome counter-scales to stay readable. */
  zoom: number;
  configuration: StudioConfiguration;
  /** Page or library item id; a change resets scrolling. */
  documentId: string;
  /** Set while a library item's master is edited. */
  editingPatternId?: string;
  nodes: EditorNode[];
  patterns: PatternDocument[];
  selection: Selection | null;
  /** Node ids with validation errors. */
  errorNodeIds: string[];
  /** Where uploaded media is served (`asset:` references); unset without a config server. */
  assetBase?: string;
}

export type CanvasAction = "delete" | "duplicate" | "move-up" | "move-down" | "save-pattern" | "select-parent" | "edit-pattern" | "detach";
export type CanvasShortcut = "undo" | "redo" | "delete" | "duplicate" | "copy" | "cut" | "paste" | "escape" | "save" | "preview";

export interface DropTarget {
  parentId: string | null;
  slot: string;
  index: number;
}

export type EditorMessage =
  | { type: "uxms-editor:state"; state: CanvasState }
  | { type: "uxms-editor:drag"; item: DragItem | null }
  | { type: "uxms-editor:reveal"; nodeId: string };

export type CanvasMessage =
  | { type: "uxms-canvas:ready" }
  | { type: "uxms-canvas:select"; selection: Selection | null }
  | { type: "uxms-canvas:drop"; item: DragItem; target: DropTarget }
  /** Image or video files dropped from the computer: Builder uploads them into new Media elements at `target`. */
  | { type: "uxms-canvas:files"; files: File[]; target: DropTarget }
  | { type: "uxms-canvas:refused"; reason: string }
  | { type: "uxms-canvas:action"; action: CanvasAction; nodeId: string }
  | { type: "uxms-canvas:shortcut"; shortcut: CanvasShortcut }
  | { type: "uxms-canvas:text"; nodeId: string; innerId?: string; text: string }
  /** A link clicked in preview: Builder opens the page with that path. */
  | { type: "uxms-canvas:navigate"; href: string };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

export function isEditorMessage(value: unknown): value is EditorMessage {
  return isRecord(value) && typeof value["type"] === "string" && value["type"].startsWith("uxms-editor:");
}

export function isCanvasMessage(value: unknown): value is CanvasMessage {
  return isRecord(value) && typeof value["type"] === "string" && value["type"].startsWith("uxms-canvas:");
}

/** Canvas marker ids: page nodes use their id; nodes inside an instance use `instanceId::masterNodeId`. */
export const markerId = (selection: Selection) => (selection.innerId ? `${selection.nodeId}::${selection.innerId}` : selection.nodeId);

export function parseMarker(marker: string): Selection {
  const [nodeId, innerId] = marker.split("::");
  return innerId ? { nodeId: nodeId!, innerId } : { nodeId: nodeId! };
}

export const sameSelection = (a: Selection | null | undefined, b: Selection | null | undefined) => (a?.nodeId ?? null) === (b?.nodeId ?? null) && a?.innerId === b?.innerId;
