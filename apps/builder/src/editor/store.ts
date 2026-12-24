import { findNode, findPattern } from "@uxms/builder-runtime";
import { useCallback, useReducer } from "react";
import { commit, createHistory, redo, undo, type History } from "../model/history.js";
import { documentNodes, type DocRef } from "../model/operations.js";
import type { EditorSystemId } from "../model/profiles.js";
import type { Workspace } from "../model/workspace.js";
import type { Selection } from "../protocol.js";

/**
 * Builder state: the workspace history (every edit is an immutable snapshot), the open document
 * (a page or a library item master), the selection, and the last saved snapshot for the dirty state.
 */
export interface EditorState {
  systemId: EditorSystemId;
  history: History<Workspace>;
  doc: DocRef;
  /** The page to return to after editing a pattern master. */
  returnPageId?: string;
  selection: Selection | null;
  /** Snapshot last written to the config server (or local storage when offline). */
  saved: Workspace;
}

export type EditorAction =
  | { type: "load"; systemId: EditorSystemId; workspace: Workspace }
  | { type: "commit"; workspace: Workspace; key?: string; selection?: Selection | null }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "select"; selection: Selection | null }
  | { type: "open"; doc: DocRef; returnPageId?: string; selection?: Selection | null }
  | { type: "saved"; base: Workspace; workspace: Workspace };

/** Keeps the selection only while its node still exists in the open document. */
function validSelection(workspace: Workspace, doc: DocRef, selection: Selection | null | undefined): Selection | null {
  if (!selection) return null;
  const found = findNode(documentNodes(workspace, doc), selection.nodeId)?.node;
  if (!found) return null;
  if (!selection.innerId) return selection;
  if (found.type !== "pattern") return { nodeId: selection.nodeId };
  const pattern = findPattern(workspace.patterns, found.patternId);
  // Components keep their inside private: a selection inside one selects the use.
  return pattern && pattern.kind === "section" && findNode(pattern.nodes, selection.innerId) ? selection : { nodeId: selection.nodeId };
}

function validDoc(workspace: Workspace, doc: DocRef): DocRef {
  if (doc.kind === "page" && workspace.pages.some((page) => page.id === doc.id)) return doc;
  if (doc.kind === "pattern" && findPattern(workspace.patterns, doc.id)) return doc;
  return { kind: "page", id: workspace.pages[0]!.id };
}

export function reducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "load":
      return { systemId: action.systemId, history: createHistory(action.workspace), doc: { kind: "page", id: action.workspace.pages[0]!.id }, selection: null, saved: action.workspace };
    case "commit": {
      const history = commit(state.history, action.workspace, action.key);
      const doc = validDoc(history.present, state.doc);
      return { ...state, history, doc, selection: validSelection(history.present, doc, action.selection === undefined ? state.selection : action.selection) };
    }
    case "undo":
    case "redo": {
      const history = action.type === "undo" ? undo(state.history) : redo(state.history);
      if (history === state.history) return state;
      const doc = validDoc(history.present, state.doc);
      return { ...state, history, doc, selection: validSelection(history.present, doc, state.selection) };
    }
    case "select":
      return { ...state, selection: validSelection(state.history.present, state.doc, action.selection) };
    case "open": {
      const doc = validDoc(state.history.present, action.doc);
      const next: EditorState = { ...state, doc, selection: validSelection(state.history.present, doc, action.selection ?? null) };
      if (action.returnPageId) next.returnPageId = action.returnPageId;
      else if (doc.kind === "page") delete next.returnPageId;
      return next;
    }
    case "saved": {
      // Saving bumps the revision; the present snapshot is replaced without an undo step. Edits made while
      // the save was in flight are kept (they carry the new revision and stay unsaved).
      const unchanged = state.history.present === action.base;
      const present = unchanged ? action.workspace : { ...state.history.present, revision: action.workspace.revision };
      return { ...state, history: { ...state.history, present }, saved: action.workspace };
    }
  }
}

export function useEditorStore(initial: () => EditorState) {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  const workspace = state.history.present;
  const apply = useCallback((next: Workspace, options: { key?: string; selection?: Selection | null } = {}) => dispatch({ type: "commit", workspace: next, ...options }), []);
  return { state, dispatch, workspace, apply };
}
