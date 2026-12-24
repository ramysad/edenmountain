import { builderVisibilityCss, exposedFor, findNode, findPattern, renderNodes, textStyle, type DragItem, type EditorNode, type StructureDocument } from "@uxms/builder-runtime";
import { Icon, StudioProvider } from "@uxms/components-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { systemContext } from "../model/profiles.js";
import { TooltipLayer } from "../editor/tooltips.js";
import { isEditorMessage, markerId, parseMarker, sameSelection, type CanvasAction, type CanvasMessage, type CanvasShortcut, type CanvasState, type Selection } from "../protocol.js";
import { resolveDrop, type DropPreview } from "./dnd.js";
import { editorHooks, EmptyDocument, type EditorEnvironment } from "./hooks.js";
import { Overlay, type OverlayTarget } from "./overlay.js";

const post = (message: CanvasMessage) => window.parent.postMessage(message, window.location.origin);

/** Files dragged in from the computer drop where a Media element could go. */
const FILE_ITEM: DragItem = { kind: "component", component: "media" };
const carriesFiles = (event: DragEvent) => Boolean(event.dataTransfer && [...event.dataTransfer.types].includes("Files"));

/** Preview hides nodes per viewport like a published page; editing keeps them faded and selectable. */
const HIDE_CSS = `${builderVisibilityCss("hide", 'html[data-mode="preview"]')}\n${builderVisibilityCss("dim", 'html[data-mode="edit"]')}`;

const CLIPBOARD_KEYS: Readonly<Record<string, CanvasShortcut>> = { c: "copy", x: "cut", v: "paste" };

function shortcutFor(event: KeyboardEvent, preview: boolean): CanvasShortcut | undefined {
  const meta = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (meta && key === "s") return "save";
  if (key === "escape") return "escape";
  if (preview) return undefined;
  if (meta && key === "z") return event.shiftKey ? "redo" : "undo";
  if (meta && key === "y") return "redo";
  if (meta && key === "d") return "duplicate";
  const clipboard = meta && !event.shiftKey && !event.altKey ? CLIPBOARD_KEYS[key] : undefined;
  // Fields, and text the user selected, keep the browser's own copy and paste.
  const field = event.target instanceof Element && Boolean(event.target.closest("input, textarea, select, [contenteditable]"));
  if (clipboard && !field && (clipboard === "paste" || !document.getSelection()?.toString())) return clipboard;
  if (meta && event.shiftKey && key === "p") return "preview";
  if (!meta && (key === "delete" || key === "backspace")) return "delete";
  return undefined;
}

/** Label for an outline: component name, text style or library item name. */
function labelFor(state: CanvasState, selection: Selection): string {
  const ctx = systemContext(state.systemId);
  const found = findNode(state.nodes, selection.nodeId)?.node;
  if (!found) return "";
  let node: EditorNode = found;
  if (found.type === "pattern") {
    const pattern = findPattern(state.patterns, found.patternId);
    if (!selection.innerId || pattern?.kind === "component") return `${found.label ?? pattern?.name ?? "Missing item"} · ${pattern?.kind ?? "item"}`;
    const inner = pattern ? findNode(pattern.nodes, selection.innerId)?.node : undefined;
    if (!inner) return pattern?.name ?? "Section";
    node = inner;
  }
  if (node.label) return node.label;
  if (node.type === "text") return textStyle(node.textStyle).label;
  if (node.type === "pattern") return findPattern(state.patterns, node.patternId)?.name ?? "Library item";
  return ctx.components.get(node.component)?.name ?? node.component;
}

/** Components keep their inside private: clicks inside a use of one select the use. */
function isClosedInstance(state: CanvasState, nodeId: string): boolean {
  const node = findNode(state.nodes, nodeId)?.node;
  return node?.type === "pattern" && findPattern(state.patterns, node.patternId)?.kind === "component";
}

function ToolButton({ icon, label, onClick, disabled }: { icon: string; label: string; onClick(): void; disabled?: boolean }) {
  return (
    <button type="button" className="edc-tool" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon name={`lucide:${icon}`} size="14px" />
    </button>
  );
}

export function CanvasApp() {
  const [state, setState] = useState<CanvasState | null>(null);
  const [parentDrag, setParentDrag] = useState<DragItem | null>(null);
  const [localDrag, setLocalDrag] = useState<DragItem | null>(null);
  const [hover, setHover] = useState<string | undefined>();
  const [drop, setDrop] = useState<DropPreview | undefined>();
  const [refused, setRefused] = useState<string | undefined>();
  const [editingText, setEditingText] = useState<string | null>(null);
  const [wrapped, setWrapped] = useState<ReadonlySet<string>>(() => new Set());
  const [version, setVersion] = useState(0);
  const drag = localDrag ?? parentDrag;
  const stateRef = useRef(state);
  const dragRef = useRef(drag);
  stateRef.current = state;
  dragRef.current = drag;

  const ctx = useMemo(() => (state ? systemContext(state.systemId) : undefined), [state?.systemId]);
  // Messages are structured clones; keep the configuration identity stable when its content is unchanged.
  const configurationJson = state ? JSON.stringify(state.configuration) : "";
  const configuration = useMemo(() => (configurationJson ? stateRef.current?.configuration : undefined), [configurationJson]);

  const reveal = useCallback((nodeId: string) => {
    const element = document.querySelector(`[data-editor-node="${CSS.escape(nodeId)}"]`) ?? document.querySelector(`[data-editor-instance="${CSS.escape(nodeId)}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || !isEditorMessage(event.data)) return;
      const message = event.data;
      if (message.type === "uxms-editor:state") {
        setState((previous) => {
          if (previous && previous.documentId !== message.state.documentId) window.scrollTo(0, 0);
          return message.state;
        });
        setVersion((value) => value + 1);
      } else if (message.type === "uxms-editor:drag") {
        setParentDrag(message.item);
        if (!message.item) {
          setDrop(undefined);
          setRefused(undefined);
        }
      } else if (message.type === "uxms-editor:reveal") {
        reveal(message.nodeId);
      }
    };
    window.addEventListener("message", onMessage);
    post({ type: "uxms-canvas:ready" });
    return () => window.removeEventListener("message", onMessage);
  }, [reveal]);

  const preview = state?.preview ?? false;
  useLayoutEffect(() => {
    document.documentElement.dataset["mode"] = preview ? "preview" : "edit";
    if (preview) {
      setHover(undefined);
      setEditingText(null);
    }
  }, [preview]);

  // Components that do not forward data attributes to their root (none at all, or onto an inner
  // form control) get a `display: contents` wrapper on the next render, so outlines and clicks
  // cover the whole component.
  const expected = useRef(new Map<string, string>());
  expected.current = new Map();
  useLayoutEffect(() => {
    const missing = [...expected.current].filter(([marker, component]) => {
      if (wrapped.has(marker)) return false;
      const element = document.querySelector(`[data-editor-node="${CSS.escape(marker)}"]`);
      if (!element) return true;
      const root = element.closest(`.uxms-${CSS.escape(component)}`);
      return Boolean(root && root !== element);
    }).map(([marker]) => marker);
    if (missing.length) setWrapped((current) => new Set([...current, ...missing]));
  });

  // Pointer, click, keyboard and drag handling, registered once and reading the latest state from refs.
  useEffect(() => {
    const markerOf = (target: EventTarget | null) => (target instanceof Element ? target.closest("[data-editor-node]")?.getAttribute("data-editor-node") ?? undefined : undefined);
    const inChrome = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest(".edc-overlay, [data-editing]"));
    /** First click on an instance selects it; clicks inside a selected section select its inner nodes. */
    const selectionFor = (marker: string): Selection => {
      const parsed = parseMarker(marker);
      const current = stateRef.current;
      if (parsed.innerId && (current?.selection?.nodeId !== parsed.nodeId || (current && isClosedInstance(current, parsed.nodeId)))) return { nodeId: parsed.nodeId };
      return parsed;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (stateRef.current?.preview || dragRef.current) return;
      const marker = markerOf(event.target);
      const next = marker ? markerId(selectionFor(marker)) : undefined;
      setHover((current) => (current === next ? current : next));
    };
    const onPointerLeave = () => setHover(undefined);
    const onMouseDown = (event: MouseEvent) => {
      // Edit mode: components do not take focus or start text selection; the editor owns the click.
      if (!stateRef.current?.preview && !inChrome(event.target)) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      const current = stateRef.current;
      if (!current) return;
      if (current.preview) {
        const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
        const href = anchor?.getAttribute("href") ?? "";
        if (anchor && !href.startsWith("#")) {
          event.preventDefault();
          // Page paths open the page in Builder; other links do not leave the editor.
          if (href.startsWith("/")) post({ type: "uxms-canvas:navigate", href });
        }
        return;
      }
      if (inChrome(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      // Mouse-down is cancelled in edit mode, so keep keyboard shortcuts working by focusing the canvas.
      if (!document.hasFocus()) window.focus();
      const marker = markerOf(event.target);
      const selection = marker ? selectionFor(marker) : null;
      if (!sameSelection(selection, current.selection)) post({ type: "uxms-canvas:select", selection });
    };
    const onDoubleClick = (event: MouseEvent) => {
      const current = stateRef.current;
      if (!current || current.preview) return;
      const marker = markerOf(event.target);
      const element = marker ? document.querySelector(`[data-editor-node="${CSS.escape(marker)}"]`) : null;
      if (!marker || !element) return;
      const selection = parseMarker(marker);
      const node = findNode(current.nodes, selection.nodeId)?.node;
      const item = node?.type === "pattern" ? findPattern(current.patterns, node.patternId) : undefined;
      const inner = item && selection.innerId ? findNode(item.nodes, selection.innerId)?.node : node;
      if (inner?.type !== "text") return;
      event.preventDefault();
      if (item?.kind === "component" && selection.innerId && !exposedFor(item, { nodeId: selection.innerId, target: "text" })) {
        post({ type: "uxms-canvas:refused", reason: `This text is part of ${item.name}. Expose it as a property to edit it on each use.` });
        return;
      }
      post({ type: "uxms-canvas:select", selection: item?.kind === "component" ? { nodeId: selection.nodeId } : selection });
      setEditingText(marker);
    };
    const onSubmit = (event: Event) => event.preventDefault();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-editing]")) return;
      const current = stateRef.current;
      const shortcut = shortcutFor(event, current?.preview ?? false);
      if (!shortcut) return;
      event.preventDefault();
      post({ type: "uxms-canvas:shortcut", shortcut });
    };
    const documentOf = (current: CanvasState, ctxForDrop = systemContext(current.systemId)): { ctx: typeof ctxForDrop; doc: StructureDocument } => ({
      ctx: ctxForDrop,
      doc: { nodes: current.nodes, patterns: current.patterns, ...(current.editingPatternId ? { editingPatternId: current.editingPatternId } : {}) },
    });
    const onDragOver = (event: DragEvent) => {
      const current = stateRef.current;
      const files = !dragRef.current && carriesFiles(event);
      // A file dropped anywhere else would replace the canvas with it.
      if (files) event.preventDefault();
      const item = dragRef.current ?? (files ? FILE_ITEM : null);
      if (!current || !item || current.preview) return;
      const { ctx: dropCtx, doc } = documentOf(current);
      const result = resolveDrop(event.clientX, event.clientY, item, { ctx: dropCtx, doc, rtl: current.dir === "rtl" });
      if (result && "target" in result) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = item.kind === "move" ? "move" : "copy";
        setDrop(result);
        setRefused(undefined);
      } else {
        if (files && event.dataTransfer) event.dataTransfer.dropEffect = "none";
        setDrop(undefined);
        setRefused(result?.refused);
      }
    };
    const onDragLeave = (event: DragEvent) => {
      if (!event.relatedTarget) {
        setDrop(undefined);
        setRefused(undefined);
      }
    };
    const onDrop = (event: DragEvent) => {
      const current = stateRef.current;
      const files = !dragRef.current && event.dataTransfer?.files.length ? [...event.dataTransfer.files] : undefined;
      const item = dragRef.current ?? (files ? FILE_ITEM : null);
      event.preventDefault();
      setDrop(undefined);
      setRefused(undefined);
      setLocalDrag(null);
      if (!current || !item || current.preview) return;
      const { ctx: dropCtx, doc } = documentOf(current);
      const result = resolveDrop(event.clientX, event.clientY, item, { ctx: dropCtx, doc, rtl: current.dir === "rtl" });
      if (result && "target" in result) post(files ? { type: "uxms-canvas:files", files, target: result.target } : { type: "uxms-canvas:drop", item, target: result.target });
      else if (result?.refused) post({ type: "uxms-canvas:refused", reason: result.refused });
    };
    const onDragEnd = () => {
      setLocalDrag(null);
      setDrop(undefined);
      setRefused(undefined);
    };
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", onDoubleClick, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragend", onDragEnd);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", onDoubleClick, true);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragend", onDragEnd);
    };
  }, []);

  // Focus the text being edited inline and place the caret at its end.
  useEffect(() => {
    if (!editingText) return;
    const element = document.querySelector<HTMLElement>(`[data-editor-node="${CSS.escape(editingText)}"][data-editing]`);
    if (!element) return;
    element.focus();
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [editingText, version]);

  const onTextCommit = useCallback((selection: Selection, text: string) => {
    setEditingText(null);
    post({ type: "uxms-canvas:text", nodeId: selection.nodeId, ...(selection.innerId ? { innerId: selection.innerId } : {}), text });
  }, []);
  const onTextCancel = useCallback(() => setEditingText(null), []);

  if (!state || !ctx || !configuration) return <div className="edc-loading">Loading canvas…</div>;

  const env: EditorEnvironment = {
    ctx,
    nodes: state.nodes,
    patterns: state.patterns,
    ...(state.editingPatternId ? { editingPatternId: state.editingPatternId } : {}),
    preview,
    selection: state.selection,
    drag,
    wrapped,
    editingText,
    onTextCommit,
    onTextCancel,
    expected: expected.current,
  };
  const selectionMarker = state.selection ? markerId(state.selection) : undefined;
  const selectionTarget: OverlayTarget | undefined = state.selection && selectionMarker ? { marker: selectionMarker, label: labelFor(state, state.selection) } : undefined;
  const hoverTarget: OverlayTarget | undefined = hover && !drag ? { marker: hover, label: labelFor(state, parseMarker(hover)) } : undefined;
  const act = (action: CanvasAction) => state.selection && post({ type: "uxms-canvas:action", action, nodeId: state.selection.nodeId });
  const selectedNode = state.selection ? findNode(state.nodes, state.selection.nodeId) : undefined;
  const inner = Boolean(state.selection?.innerId);
  const isInstance = selectedNode?.node.type === "pattern";
  const instanceKind = selectedNode?.node.type === "pattern" ? findPattern(state.patterns, selectedNode.node.patternId)?.kind ?? "section" : undefined;
  const startMove = (event: ReactDragEvent<HTMLElement>) => {
    if (!state.selection || inner) return;
    event.dataTransfer.setData("text/plain", selectionTarget?.label ?? "Layer");
    event.dataTransfer.effectAllowed = "move";
    setLocalDrag({ kind: "move", nodeId: state.selection.nodeId });
  };
  const toolbar = selectionTarget && !preview && !editingText ? (
    <>
      {!inner ? (
        <span className="edc-tool edc-tool--handle" draggable onDragStart={startMove} title="Drag to move" aria-label="Drag to move">
          <Icon name="lucide:grip-vertical" size="14px" />
        </span>
      ) : null}
      <span className="edc-toolbar__label">{selectionTarget.label}</span>
      <ToolButton icon="corner-left-up" label={inner ? "Select the section" : "Select parent"} onClick={() => act("select-parent")} disabled={!inner && !selectedNode?.location.parentId} />
      {inner ? (
        <ToolButton icon="pencil" label="Edit the master" onClick={() => act("edit-pattern")} />
      ) : (
        <>
          <ToolButton icon="arrow-up" label="Move up" onClick={() => act("move-up")} />
          <ToolButton icon="arrow-down" label="Move down" onClick={() => act("move-down")} />
          <ToolButton icon="copy" label="Duplicate" onClick={() => act("duplicate")} />
          {isInstance ? <ToolButton icon="pencil" label={`Edit the ${instanceKind} master`} onClick={() => act("edit-pattern")} /> : null}
          {isInstance ? <ToolButton icon="unlink" label={`Detach from the ${instanceKind}`} onClick={() => act("detach")} /> : <ToolButton icon="component" label="Save as a component or section" onClick={() => act("save-pattern")} />}
          <ToolButton icon="trash" label="Delete" onClick={() => act("delete")} />
        </>
      )}
    </>
  ) : undefined;

  return (
    <>
      <style>{HIDE_CSS}</style>
      <StudioProvider
        context={ctx}
        theme={state.themeId}
        mode={state.mode}
        density={state.density}
        dir={state.dir}
        lang={state.dir === "rtl" ? "ar" : "en"}
        configuration={configuration}
        fontBaseUrl="./fonts/"
        className="edc-root"
      >
        <div className="edc-page" data-preview={preview || undefined}>
          {state.nodes.length ? renderNodes(state.nodes, { ctx, patterns: state.patterns, hooks: editorHooks(env), ...(state.assetBase ? { assetBase: state.assetBase } : {}) }) : preview ? null : <EmptyDocument label={state.editingPatternId ? "This master is empty · drop widgets here" : "This page is empty · drag sections, components, widgets or image and video files here"} />}
        </div>
      </StudioProvider>
      {!preview ? <Overlay hover={hoverTarget} selection={selectionTarget} drop={drop} refused={refused} version={version} toolbar={toolbar} rtl={state.dir === "rtl"} zoom={state.zoom} /> : null}
      {!preview ? <TooltipLayer scope=".edc-toolbar" scale={state.zoom > 0 && state.zoom < 1 ? 1 / state.zoom : 1} /> : null}
    </>
  );
}
