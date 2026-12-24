import { createPattern, findNode, findPattern, insertionTarget, pageForPath, slotAccepts, slotChildren, type DragItem, type EditorNode, type LibraryKind, type NodeLocation } from "@uxms/builder-runtime";
import { compileTheme } from "@uxms/configuration-compiler";
import { DesignerMediaContext } from "@uxms/storybook-addon-studio/inspector";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import studioCatalog from "virtual:uxms-studio-catalog";
import { buildCatalog } from "../model/catalog.js";
import { pageToJsx } from "../model/codegen.js";
import { createMediaLibrary, mediaKindOf, type StoredAsset } from "../model/media.js";
import {
  addPage,
  addSectionPage,
  applyDrop,
  copiedNode,
  deleteNode,
  deletePage,
  deletePattern,
  detach,
  documentNodes,
  duplicate,
  duplicatePage,
  duplicatePattern,
  nudge,
  pasteNode,
  pruneInstances,
  saveAsPattern,
  setProperty,
  setText,
  updatePage,
  updatePattern,
  type DocRef,
} from "../model/operations.js";
import { ConfigServerClient, configServerUrl, loadLocalWorkspace, newerWorkspace, PREFS_KEY, saveLocalWorkspace, type LinkState, type PublishChannel } from "../model/persistence.js";
import { defaultThemeId, EDITOR_SYSTEMS, editorSystem, isEditorSystemId, systemContext, type EditorSystemId } from "../model/profiles.js";
import { recipeFits } from "../model/recipes.js";
import { emptySystemConfiguration } from "../model/system-config.js";
import { validateDocument } from "../model/validation.js";
import { createStarterWorkspace, parseWorkspace, type Workspace } from "../model/workspace.js";
import type { CanvasAction, CanvasMessage, CanvasShortcut, CanvasState, Density, DropTarget, Selection } from "../protocol.js";
import { CanvasFrame, DEVICE_PRESETS, type CanvasChannel, type DeviceId } from "./CanvasFrame.js";
import { Inspector } from "./Inspector.js";
import { AddPanel, LayersPanel, LibraryPanel, nodeLabel, PagesPanel, SaveDialog } from "./panels.js";
import { PublishDialog, type PublishCheck } from "./PublishDialog.js";
import { useEditorStore, type EditorState } from "./store.js";
import { SystemPanel } from "./SystemPanel.js";
import { TooltipLayer } from "./tooltips.js";
import { Dropdown, Glyph, IconButton, Segmented, type MenuEntry } from "./ui.js";

type LeftTab = "add" | "layers" | "pages" | "library" | "system";
const LEFT_TABS: ReadonlyArray<{ id: LeftTab; label: string; icon: string }> = [
  { id: "add", label: "Add", icon: "plus" },
  { id: "layers", label: "Layers", icon: "list-tree" },
  { id: "pages", label: "Pages", icon: "file-text" },
  { id: "library", label: "Library", icon: "component" },
  { id: "system", label: "System", icon: "palette" },
];

interface Prefs {
  systemId: EditorSystemId;
  themes: Partial<Record<EditorSystemId, string>>;
  device: DeviceId;
  mode: "light" | "dark";
  density: Density;
  dir: "ltr" | "rtl";
  leftTab: LeftTab;
}

const storage = typeof window !== "undefined" ? window.localStorage : undefined;

function loadPrefs(): Prefs {
  const fallback: Prefs = { systemId: "studio", themes: {}, device: "desktop", mode: "light", density: "comfortable", dir: "ltr", leftTab: "add" };
  try {
    const raw = JSON.parse(storage?.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>;
    return {
      systemId: isEditorSystemId(raw.systemId) ? raw.systemId : fallback.systemId,
      themes: typeof raw.themes === "object" && raw.themes ? raw.themes : {},
      device: DEVICE_PRESETS.some((preset) => preset.id === raw.device) ? raw.device! : fallback.device,
      mode: raw.mode === "dark" ? "dark" : "light",
      density: raw.density === "compact" || raw.density === "spacious" ? raw.density : "comfortable",
      dir: raw.dir === "rtl" ? "rtl" : "ltr",
      leftTab: LEFT_TABS.some((tab) => tab.id === raw.leftTab) ? raw.leftTab! : fallback.leftTab,
    };
  } catch {
    return fallback;
  }
}

function initialWorkspace(systemId: EditorSystemId): Workspace {
  const ctx = systemContext(systemId);
  return (storage && loadLocalWorkspace(storage, systemId)) ?? createStarterWorkspace(systemId, (recipeId) => recipeFits(ctx, recipeId));
}

interface Toast {
  id: number;
  text: string;
  tone: "info" | "success" | "error";
}

type Dialog = "export" | "publish" | "save-pattern";

/** A copied layer (a snapshot), and the layer it came from, so pasting with that layer selected lands beside it. */
interface Clip {
  node: EditorNode;
  label: string;
  sourceId?: string;
}

const KEYS = {
  copy: { text: "⌘C", keys: "Meta+C Control+C" },
  cut: { text: "⌘X", keys: "Meta+X Control+X" },
  paste: { text: "⌘V", keys: "Meta+V Control+V" },
  duplicate: { text: "⌘D", keys: "Meta+D Control+D" },
  delete: { text: "⌫", keys: "Delete Backspace" },
} as const;

const CLIPBOARD_KEYS: Readonly<Partial<Record<string, "copy" | "cut" | "paste">>> = { c: "copy", x: "cut", v: "paste" };

export function EditorApp() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const { state, dispatch, workspace, apply } = useEditorStore((): EditorState => {
    const initial = initialWorkspace(prefs.systemId);
    return { systemId: prefs.systemId, history: { past: [], present: initial, future: [] }, doc: { kind: "page", id: initial.pages[0]!.id }, selection: null, saved: initial };
  });
  const systemId = state.systemId;
  const ctx = useMemo(() => systemContext(systemId), [systemId]);
  const system = editorSystem(systemId);
  const themeId = prefs.themes[systemId] && ctx.themes.some((theme) => theme.id === prefs.themes[systemId]) ? prefs.themes[systemId]! : defaultThemeId(ctx);
  const [configuration, setConfiguration] = useState<StudioConfiguration>(() => emptySystemConfiguration(systemId, system.label));
  const [link, setLink] = useState<LinkState>("connecting");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [preview, setPreview] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, scale: 1 });
  const onCanvasWidth = useCallback((width: number, scale: number) => setCanvasSize((current) => (current.width === width && current.scale === scale ? current : { width, scale })), []);
  const [panels, setPanels] = useState({ left: true, right: true });
  const [dialog, setDialog] = useState<Dialog | undefined>();
  const [clipboard, setClipboard] = useState<Clip | undefined>();
  const channel = useRef<CanvasChannel | null>(null);
  const client = useMemo(() => {
    const url = configServerUrl(storage);
    return url ? new ConfigServerClient(url) : undefined;
  }, []);
  // Uploaded media: names for the inspector's media fields, and where the canvas loads the files from.
  const [assets, setAssets] = useState<readonly StoredAsset[]>([]);
  useEffect(() => {
    setAssets([]);
    if (!client || link !== "live") return;
    let cancelled = false;
    client.listAssets(systemId).then((entries) => !cancelled && setAssets(entries), () => undefined);
    return () => {
      cancelled = true;
    };
  }, [client, link, systemId]);
  const onStored = useCallback((stored: StoredAsset) => setAssets((current) => (current.some((entry) => entry.file === stored.file) ? current : [stored, ...current])), []);
  const media = useMemo(() => createMediaLibrary({ client, systemId, link, assets, onStored, onListed: setAssets }), [client, systemId, link, assets, onStored]);
  const assetBase = client?.assetBase(systemId);

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((entry) => entry.id !== id)), tone === "error" ? 7000 : 3500);
  }, []);

  useEffect(() => {
    try {
      storage?.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Preferences are a convenience; ignore storage failures.
    }
  }, [prefs]);

  // The link to the design system: the configuration Studio shows (its live draft), and its event stream.
  useEffect(() => {
    setConfiguration(emptySystemConfiguration(systemId, editorSystem(systemId).label));
    if (!client) {
      setLink("disabled");
      return;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    setLink("connecting");
    void (async () => {
      if (!(await client.health())) {
        if (!cancelled) setLink("offline");
        return;
      }
      try {
        const live = await client.getLive(systemId);
        if (!cancelled && live) setConfiguration(live);
      } catch {
        // The event stream below still delivers the next configuration.
      }
      if (cancelled) return;
      unsubscribe = client.subscribe(systemId, (next) => setConfiguration(next), (next) => !cancelled && setLink(next));
      setLink("live");
    })();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [client, systemId]);

  // A saved server workspace replaces the local one when it is newer.
  const loadedFor = useRef<string | undefined>();
  useEffect(() => {
    if (!client || link !== "live" || loadedFor.current === systemId) return;
    loadedFor.current = systemId;
    const base = workspace;
    void client.getWorkspace(systemId).then((remote) => {
      const newest = newerWorkspace(base, remote);
      if (remote && newest === remote && remote !== base) {
        dispatch({ type: "load", systemId, workspace: remote });
        toast(`Loaded revision ${remote.revision} from the config server.`);
      }
    }).catch(() => toast("Could not read the saved workspace from the config server.", "error"));
  }, [client, link, systemId, workspace, dispatch, toast]);

  // Every change is kept on this device immediately.
  useEffect(() => {
    if (!storage) return;
    const timer = window.setTimeout(() => {
      if (!saveLocalWorkspace(storage, workspace)) toast("This browser could not store the workspace. Save to the config server or export it.", "error");
    }, 300);
    return () => window.clearTimeout(timer);
  }, [workspace, toast]);

  const target = useMemo(() => ({ themeId, mode: prefs.mode, density: prefs.density }), [themeId, prefs.mode, prefs.density]);
  const compiled = useMemo(() => compileTheme(target, configuration, ctx), [target, configuration, ctx]);
  const doc = state.doc;
  const nodes = documentNodes(workspace, doc);
  const structure = useMemo(() => ({ nodes, patterns: workspace.patterns, ...(doc.kind === "pattern" ? { editingPatternId: doc.id } : {}) }), [nodes, workspace.patterns, doc]);
  const deferredNodes = useDeferredValue(nodes);
  const issues = useMemo(() => validateDocument({ ctx, themeId, configuration, nodes: deferredNodes, patterns: workspace.patterns }), [ctx, themeId, configuration, deferredNodes, workspace.patterns]);
  const errorIds = useMemo(() => new Set(issues.filter((issue) => issue.severity === "error").flatMap((issue) => (issue.nodeId ? [issue.nodeId, ...(issue.innerId ? [`${issue.nodeId}::${issue.innerId}`] : [])] : []))), [issues]);
  const catalog = useMemo(() => buildCatalog(ctx, workspace.patterns, studioCatalog), [ctx, workspace.patterns]);
  const dirty = workspace !== state.saved;
  const allow = useCallback((recipeId: string) => recipeFits(ctx, recipeId), [ctx]);

  const select = useCallback((selection: Selection | null) => dispatch({ type: "select", selection }), [dispatch]);
  const reveal = useCallback((nodeId: string) => channel.current?.post({ type: "uxms-editor:reveal", nodeId }), []);
  const openPage = useCallback((pageId: string) => dispatch({ type: "open", doc: { kind: "page", id: pageId } }), [dispatch]);

  const drop = useCallback((item: DragItem, location: NodeLocation | DropTarget): Selection | undefined => {
    const result = applyDrop(workspace, doc, ctx, item, location);
    if (result.refused) {
      toast(result.refused, "error");
      return undefined;
    }
    apply(result.workspace, { selection: result.selection ?? null });
    return result.selection ?? undefined;
  }, [workspace, doc, ctx, apply, toast]);

  const insert = useCallback((item: DragItem) => {
    const location = insertionTarget(ctx, structure, state.selection && !state.selection.innerId ? state.selection.nodeId : undefined, item);
    if (!location) {
      toast("Nothing here accepts that item.", "error");
      return;
    }
    const inserted = drop(item, location);
    if (inserted) window.setTimeout(() => reveal(inserted.nodeId), 80);
  }, [ctx, structure, state.selection, drop, toast, reveal]);

  // An image or video dropped from the computer becomes a Media element showing the uploaded file.
  const latest = useRef(workspace);
  latest.current = workspace;
  const insertFiles = useCallback(async (files: readonly File[], target: DropTarget) => {
    const file = files[0];
    const kind = file ? mediaKindOf(file) : undefined;
    if (!file || (kind !== "image" && kind !== "video")) {
      toast("Drop an image (PNG, JPEG, GIF, WebP or AVIF) or a video (MP4 or WebM).", "error");
      return;
    }
    if (!media.upload) {
      toast(media.unavailable ?? "Uploads are not available.", "error");
      return;
    }
    const placedIn = doc;
    const inserted = drop({ kind: "component", component: "media" }, target);
    if (!inserted) return;
    toast(`Uploading ${file.name}…`);
    try {
      const asset = await media.upload(file, kind);
      apply(setProperty(latest.current, placedIn, inserted, kind === "video" ? "videoSrc" : "mediaSrc", asset.value));
      toast(`Added ${asset.name}${files.length > 1 ? `; drop the other ${files.length - 1} file${files.length > 2 ? "s" : ""} one at a time` : ""}.`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : `${file.name} could not be uploaded.`, "error");
    }
  }, [doc, drop, media, apply, toast]);

  // Files dropped outside the canvas and media fields would replace Builder with the file.
  useEffect(() => {
    const guard = (event: DragEvent) => {
      if (event.dataTransfer && [...event.dataTransfer.types].includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", guard);
    window.addEventListener("drop", guard);
    return () => {
      window.removeEventListener("dragover", guard);
      window.removeEventListener("drop", guard);
    };
  }, []);

  const save = useCallback(async () => {
    const base = workspace;
    const next: Workspace = { ...base, revision: Math.max(base.revision, state.saved.revision) + 1, updatedAt: new Date().toISOString() };
    if (storage) saveLocalWorkspace(storage, next);
    if (!client || link !== "live") {
      dispatch({ type: "saved", base, workspace: next });
      toast(link === "disabled" ? "Saved on this device." : "Saved on this device. Start the config server to save it for the team.", "info");
      return;
    }
    try {
      await client.putWorkspace(next);
      dispatch({ type: "saved", base, workspace: next });
      toast(`Saved revision ${next.revision} to the config server.`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Saving failed.", "error");
    }
  }, [workspace, state.saved.revision, client, link, dispatch, toast]);

  const openPattern = useCallback((patternId: string) => {
    dispatch({ type: "open", doc: { kind: "pattern", id: patternId }, ...(doc.kind === "page" ? { returnPageId: doc.id } : state.returnPageId ? { returnPageId: state.returnPageId } : {}) });
    setPrefs((current) => ({ ...current, leftTab: current.leftTab === "library" ? "layers" : current.leftTab }));
  }, [dispatch, doc, state.returnPageId]);

  const closePattern = useCallback(() => {
    if (doc.kind === "pattern") apply(pruneInstances(workspace, doc.id));
    dispatch({ type: "open", doc: { kind: "page", id: state.returnPageId ?? workspace.pages[0]!.id } });
  }, [doc, workspace, apply, dispatch, state.returnPageId]);

  const saveSelection = useCallback((name: string, kind: LibraryKind) => {
    if (!state.selection || state.selection.innerId) return;
    const result = saveAsPattern(workspace, doc, state.selection.nodeId, name, kind);
    apply(result.workspace, result.selection ? { selection: result.selection } : {});
    toast(kind === "component" ? `Saved “${name}” as a component. Open its master to expose properties.` : `Saved “${name}” as a linked section.`, "success");
  }, [state.selection, workspace, doc, apply, toast]);

  const runAction = useCallback((action: CanvasAction, nodeId: string) => {
    const selection = state.selection;
    switch (action) {
      case "delete": {
        const result = deleteNode(workspace, doc, nodeId);
        apply(result.workspace, { selection: result.selection ?? null });
        break;
      }
      case "duplicate": {
        const result = duplicate(workspace, doc, ctx, nodeId);
        if (result.refused) toast(result.refused, "error");
        else apply(result.workspace, result.selection ? { selection: result.selection } : {});
        break;
      }
      case "move-up":
      case "move-down":
        apply(nudge(workspace, doc, nodeId, action === "move-up" ? -1 : 1).workspace);
        break;
      case "select-parent": {
        if (selection?.innerId) select({ nodeId: selection.nodeId });
        else {
          const parent = findNode(nodes, nodeId)?.location.parentId;
          if (parent) select({ nodeId: parent });
        }
        break;
      }
      case "save-pattern":
        setDialog("save-pattern");
        break;
      case "edit-pattern": {
        const node = findNode(nodes, nodeId)?.node;
        if (node?.type !== "pattern") break;
        // A use nested inside a section opens its own master.
        const nested = selection?.nodeId === nodeId && selection.innerId ? findNode(findPattern(workspace.patterns, node.patternId)?.nodes ?? [], selection.innerId)?.node : undefined;
        openPattern(nested?.type === "pattern" ? nested.patternId : node.patternId);
        break;
      }
      case "detach": {
        const result = detach(workspace, doc, nodeId);
        apply(result.workspace, { selection: result.selection ?? null });
        toast("Detached: these layers no longer follow the library.");
        break;
      }
    }
  }, [state.selection, workspace, doc, ctx, nodes, apply, select, openPattern, toast]);

  const copy = useCallback((selection: Selection, cut = false) => {
    if (cut && selection.innerId) {
      toast("This element belongs to the section master: edit the master to remove it, or copy it.", "error");
      return;
    }
    const node = copiedNode(workspace, doc, selection);
    if (!node) return;
    const { label } = nodeLabel(ctx, node, workspace.patterns);
    setClipboard({ node, label, ...(cut || selection.innerId ? {} : { sourceId: node.id }) });
    if (cut) {
      const result = deleteNode(workspace, doc, selection.nodeId);
      apply(result.workspace, { selection: result.selection ?? null });
    }
    toast(`${cut ? "Cut" : "Copied"} “${label}”.`);
  }, [workspace, doc, ctx, apply, toast]);

  const paste = useCallback((selection: Selection | null) => {
    if (!clipboard) {
      toast("Nothing to paste: copy a layer first (⌘C).");
      return;
    }
    const result = pasteNode(workspace, doc, ctx, clipboard.node, selection, clipboard.sourceId);
    if (result.refused) {
      toast(result.refused, "error");
      return;
    }
    apply(result.workspace, result.selection ? { selection: result.selection } : {});
    const pasted = result.selection?.nodeId;
    if (pasted) window.setTimeout(() => reveal(pasted), 80);
  }, [clipboard, workspace, doc, ctx, apply, toast, reveal]);

  /** A layer's right-click menu; actions that do not apply to it stay listed, disabled with the reason. */
  const layerMenu = useCallback((selection: Selection): MenuEntry[] => {
    const found = findNode(nodes, selection.nodeId);
    if (!found) return [];
    const inner = Boolean(selection.innerId);
    const kind = found.node.type === "pattern" ? findPattern(workspace.patterns, found.node.patternId)?.kind ?? "section" : undefined;
    const locked = inner ? "Part of the section master: edit the master to change its structure." : undefined;
    const { index, parentId, slot } = found.location;
    const last = slotChildren(nodes, parentId, slot).length - 1;
    const act = (action: CanvasAction) => () => runAction(action, selection.nodeId);
    const library: MenuEntry[] = inner
      ? [{ id: "edit-pattern", label: "Edit the master", icon: "pencil", run: act("edit-pattern") }]
      : kind
        ? [
            { id: "edit-pattern", label: `Edit the ${kind} master`, icon: "pencil", run: act("edit-pattern") },
            { id: "detach", label: `Detach from the ${kind}`, icon: "unlink", run: act("detach") },
          ]
        : [{ id: "save-pattern", label: "Save as a component or section…", icon: "component", run: act("save-pattern") }];
    return [
      { id: "copy", label: "Copy", icon: "copy", shortcut: KEYS.copy, run: () => copy(selection) },
      { id: "cut", label: "Cut", icon: "scissors", shortcut: KEYS.cut, disabled: inner, ...(locked ? { unavailable: locked } : {}), run: () => copy(selection, true) },
      { id: "paste", label: clipboard ? `Paste “${clipboard.label}”` : "Paste", icon: "clipboard-paste", shortcut: KEYS.paste, disabled: !clipboard, unavailable: "Copy a layer first.", run: () => paste(selection) },
      { id: "duplicate", label: "Duplicate", icon: "copy-plus", shortcut: KEYS.duplicate, disabled: inner, ...(locked ? { unavailable: locked } : {}), run: act("duplicate") },
      "separator",
      { id: "move-up", label: "Move up", icon: "arrow-up", disabled: inner || index === 0, unavailable: locked ?? "Already first.", run: act("move-up") },
      { id: "move-down", label: "Move down", icon: "arrow-down", disabled: inner || index >= last, unavailable: locked ?? "Already last.", run: act("move-down") },
      { id: "select-parent", label: inner ? "Select the section" : "Select parent", icon: "corner-left-up", disabled: !inner && !parentId, unavailable: "Already at the top of the page.", run: act("select-parent") },
      "separator",
      ...library,
      "separator",
      { id: "delete", label: "Delete", icon: "trash-2", shortcut: KEYS.delete, tone: "danger", disabled: inner, ...(locked ? { unavailable: locked } : {}), run: act("delete") },
    ];
  }, [nodes, workspace.patterns, clipboard, runAction, copy, paste]);

  const shortcut = useCallback((key: CanvasShortcut) => {
    const selection = state.selection;
    switch (key) {
      case "undo":
        dispatch({ type: "undo" });
        break;
      case "redo":
        dispatch({ type: "redo" });
        break;
      case "save":
        void save();
        break;
      case "preview":
        setPreview((current) => !current);
        break;
      case "escape":
        if (preview) setPreview(false);
        else if (selection) select(null);
        else if (doc.kind === "pattern") closePattern();
        break;
      case "delete":
        if (selection && !selection.innerId) runAction("delete", selection.nodeId);
        break;
      case "duplicate":
        if (selection && !selection.innerId) runAction("duplicate", selection.nodeId);
        break;
      case "copy":
      case "cut":
        if (selection) copy(selection, key === "cut");
        break;
      case "paste":
        paste(selection);
        break;
    }
  }, [state.selection, dispatch, save, preview, select, doc.kind, closePattern, runAction, copy, paste]);

  const onCanvasMessage = useCallback((message: CanvasMessage) => {
    switch (message.type) {
      case "uxms-canvas:select":
        select(message.selection);
        break;
      case "uxms-canvas:drop":
        drop(message.item, message.target);
        break;
      case "uxms-canvas:files":
        void insertFiles(message.files, message.target);
        break;
      case "uxms-canvas:refused":
        toast(message.reason, "error");
        break;
      case "uxms-canvas:action":
        runAction(message.action, message.nodeId);
        break;
      case "uxms-canvas:shortcut":
        shortcut(message.shortcut);
        break;
      case "uxms-canvas:text": {
        const selection = { nodeId: message.nodeId, ...(message.innerId ? { innerId: message.innerId } : {}) };
        const next = setText(workspace, doc, selection, message.text);
        if (next !== workspace) apply(next);
        break;
      }
      case "uxms-canvas:navigate": {
        const page = pageForPath(workspace.pages, message.href);
        if (page && page.slug === `/${message.href.replace(/^[#/]+/, "").replace(/\/+$/, "")}`) openPage(page.id);
        else toast(`No page has the path ${message.href}.`, "info");
        break;
      }
      default:
        break;
    }
  }, [select, drop, insertFiles, toast, runAction, shortcut, workspace, doc, apply, openPage]);

  // Builder-level shortcuts (the canvas forwards its own).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const element = event.target instanceof HTMLElement ? event.target : null;
      const typing = Boolean(element?.closest("input, textarea, select, [contenteditable]"));
      const inOverlay = Boolean(element?.closest("dialog, .ed-dropdown__popover, .ed-menu"));
      // Layer keys act on the canvas selection from Layers or an unfocused page, never from other controls.
      const onLayers = element === document.body || Boolean(element?.closest("[role=tree]"));
      const clipboardKey = meta && !event.shiftKey && !event.altKey ? CLIPBOARD_KEYS[key] : undefined;
      let action: CanvasShortcut | undefined;
      if (meta && key === "s") action = "save";
      else if (meta && event.shiftKey && key === "p") action = "preview";
      else if (!typing && meta && key === "z") action = event.shiftKey ? "redo" : "undo";
      else if (!typing && meta && key === "y") action = "redo";
      else if (!typing && meta && key === "d") action = "duplicate";
      // Text the user selected keeps the browser's own copy.
      else if (!typing && onLayers && clipboardKey && (clipboardKey === "paste" || !window.getSelection()?.toString())) action = clipboardKey;
      else if (!typing && !inOverlay && key === "escape") action = "escape";
      else if (!typing && !meta && (key === "delete" || key === "backspace") && onLayers) action = "delete";
      if (!action) return;
      event.preventDefault();
      shortcut(action);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  const canvasState: CanvasState = useMemo(() => ({
    systemId,
    themeId,
    mode: prefs.mode,
    density: prefs.density,
    dir: prefs.dir,
    preview,
    zoom: canvasSize.scale,
    configuration,
    documentId: doc.id,
    ...(doc.kind === "pattern" ? { editingPatternId: doc.id } : {}),
    nodes,
    patterns: workspace.patterns,
    selection: state.selection,
    errorNodeIds: [...errorIds],
    ...(assetBase ? { assetBase } : {}),
  }), [systemId, themeId, prefs.mode, prefs.density, prefs.dir, preview, canvasSize.scale, configuration, doc, nodes, workspace.patterns, state.selection, errorIds, assetBase]);

  const setDrag = useCallback((item: DragItem | null) => channel.current?.post({ type: "uxms-editor:drag", item }), []);

  const switchSystem = (next: string) => {
    if (!isEditorSystemId(next) || next === systemId) return;
    if (storage) saveLocalWorkspace(storage, workspace);
    loadedFor.current = undefined;
    setClipboard(undefined);
    setPrefs((current) => ({ ...current, systemId: next }));
    dispatch({ type: "load", systemId: next, workspace: initialWorkspace(next) });
  };

  /** Publishing is blocked while pages (site) or masters (library) have errors. */
  const publishCheck = useCallback((publishChannel: PublishChannel): PublishCheck => {
    const documents = publishChannel === "site" ? workspace.pages.map((page) => ({ name: page.name, nodes: page.nodes })) : workspace.patterns.map((item) => ({ name: item.name, nodes: item.nodes }));
    return {
      errors: documents.flatMap((entry) => {
        const count = validateDocument({ ctx, themeId, configuration, nodes: entry.nodes, patterns: workspace.patterns }).filter((issue) => issue.severity === "error").length;
        return count ? [{ name: entry.name, count }] : [];
      }),
    };
  }, [workspace, ctx, themeId, configuration]);

  const docName = doc.kind === "page" ? workspace.pages.find((page) => page.id === doc.id)?.name ?? "Page" : findPattern(workspace.patterns, doc.id)?.name ?? "Library item";
  const editingItem = doc.kind === "pattern" ? findPattern(workspace.patterns, doc.id) : undefined;
  const errorCount = issues.filter((issue) => issue.severity === "error").length;
  const device = DEVICE_PRESETS.find((preset) => preset.id === prefs.device) ?? DEVICE_PRESETS[0];
  const theme = ctx.themes.find((entry) => entry.id === themeId);

  return (
    <div className="ed-app" data-left={panels.left && !preview ? "open" : "closed"} data-right={panels.right && !preview ? "open" : "closed"}>
      <TooltipLayer />
      <header className="ed-topbar" data-tip-placement="bottom">
        <div className="ed-topbar__group">
          <span className="ed-brand" aria-label="UXMS Builder">
            <Glyph name="blocks" size={18} /> <span className="ed-brand__text">Builder</span>
          </span>
          <IconButton icon="panel-left" label={panels.left ? "Hide the left panel" : "Show the left panel"} pressed={panels.left} onClick={() => setPanels((current) => ({ ...current, left: !current.left }))} />
          <div className="ed-topbar__system">
            <Dropdown label="Design system" value={systemId} options={EDITOR_SYSTEMS.map((entry) => ({ value: entry.id, label: entry.label, description: `${entry.description} ${entry.renderer}.` }))} onChange={switchSystem} />
          </div>
          <div className="ed-topbar__theme">
            <Dropdown label="Theme" value={themeId} options={ctx.themes.map((entry) => ({ value: entry.id, label: entry.label, ...(entry.description ? { description: entry.description } : {}) }))} onChange={(next) => setPrefs((current) => ({ ...current, themes: { ...current.themes, [systemId]: next } }))} />
          </div>
        </div>
        <div className="ed-topbar__group ed-topbar__center">
          <Segmented label="Preview device" iconOnly value={prefs.device} options={DEVICE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label, icon: preset.icon, title: `${preset.label}${preset.width ? ` · ${preset.width}px` : ""}` }))} onChange={(next) => setPrefs((current) => ({ ...current, device: next }))} />
          <span className="ed-width" aria-live="polite">{device.label} · {canvasSize.width}px{canvasSize.scale < 1 ? ` · ${Math.round(canvasSize.scale * 100)}%` : ""}</span>
          <Segmented label="Color mode" iconOnly value={prefs.mode} options={[{ value: "light", label: "Light", icon: "sun" }, { value: "dark", label: "Dark", icon: "moon" }]} onChange={(next) => setPrefs((current) => ({ ...current, mode: next }))} />
          <Segmented label="Reading direction" value={prefs.dir} options={[{ value: "ltr", label: "LTR", title: "Left to right" }, { value: "rtl", label: "RTL", title: "Right to left (Arabic)" }]} onChange={(next) => setPrefs((current) => ({ ...current, dir: next }))} />
          <Segmented label="Density" value={prefs.density} options={[{ value: "compact", label: "S", title: "Compact density" }, { value: "comfortable", label: "M", title: "Comfortable density" }, { value: "spacious", label: "L", title: "Spacious density" }]} onChange={(next) => setPrefs((current) => ({ ...current, density: next }))} />
        </div>
        <div className="ed-topbar__group ed-topbar__end">
          <IconButton icon="undo-2" label="Undo (⌘Z)" disabled={!state.history.past.length} onClick={() => dispatch({ type: "undo" })} />
          <IconButton icon="redo-2" label="Redo (⇧⌘Z)" disabled={!state.history.future.length} onClick={() => dispatch({ type: "redo" })} />
          <span className={`ed-status ed-status--${link}`} title={link === "live" ? "Linked to the design system: values changed in Studio appear here live." : link === "disabled" ? "The config server link is turned off." : "Config server not reachable: working on this device."}>
            <Glyph name={link === "live" ? "wifi" : "wifi-off"} size={14} /> {link === "live" ? "Linked" : link === "connecting" ? "Connecting" : link === "disabled" ? "Local" : "Offline"}
          </span>
          {errorCount ? (
            <button type="button" className="ed-chip ed-chip--error" onClick={() => select(null)} title="Show problems in the inspector">
              <Glyph name="circle-alert" size={12} /> {errorCount}
            </button>
          ) : null}
          <IconButton icon={preview ? "pencil" : "eye"} label={preview ? "Back to editing (Esc)" : "Preview (⇧⌘P)"} pressed={preview} onClick={() => setPreview((current) => !current)} />
          <IconButton icon="code" label="Export" onClick={() => setDialog("export")} />
          <button type="button" className="ed-button" onClick={() => void save()} title="Save (⌘S)">
            <Glyph name="save" size={14} /> {dirty ? "Save" : "Saved"}
          </button>
          <button type="button" className="ed-button ed-button--primary" onClick={() => setDialog("publish")} title="Publish the library and the site">
            <Glyph name="upload" size={14} /> Publish
          </button>
          <IconButton icon="panel-right" label={panels.right ? "Hide the inspector" : "Show the inspector"} pressed={panels.right} onClick={() => setPanels((current) => ({ ...current, right: !current.right }))} />
        </div>
      </header>

      {!preview && panels.left ? (
        <aside className="ed-left" aria-label="Library and structure" data-tip-placement="right">
          <div className="ed-left__tabs" role="tablist" aria-label="Panels" aria-orientation="vertical">
            {LEFT_TABS.map((tab) => (
              <button key={tab.id} type="button" role="tab" aria-selected={prefs.leftTab === tab.id} className="ed-left__tab" onClick={() => setPrefs((current) => ({ ...current, leftTab: tab.id }))} title={tab.label}>
                <Glyph name={tab.icon} size={18} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
          <div className="ed-left__body" role="tabpanel" aria-label={LEFT_TABS.find((tab) => tab.id === prefs.leftTab)?.label}>
            {prefs.leftTab === "add" ? <AddPanel tree={catalog} onInsert={insert} onDragStart={setDrag} onDragEnd={() => setDrag(null)} /> : null}
            {prefs.leftTab === "layers" ? (
              <LayersPanel
                ctx={ctx}
                nodes={nodes}
                patterns={workspace.patterns}
                selection={state.selection}
                errorIds={errorIds}
                onSelect={(selection) => {
                  select(selection);
                  reveal(selection.innerId ? `${selection.nodeId}::${selection.innerId}` : selection.nodeId);
                }}
                canDrop={(nodeId, location) => {
                  const result = slotAccepts(ctx, structure, location.parentId, location.slot, { kind: "move", nodeId });
                  return result.ok ? undefined : result.reason;
                }}
                onMove={(nodeId, location) => drop({ kind: "move", nodeId }, location)}
                menu={layerMenu}
              />
            ) : null}
            {prefs.leftTab === "pages" ? (
              <PagesPanel
                workspace={workspace}
                doc={doc}
                onOpen={openPage}
                onAdd={(name, templateId) => {
                  const result = addPage(workspace, name, templateId, allow);
                  apply(result.workspace);
                  openPage(result.pageId);
                }}
                onCompose={(name, sectionIds) => {
                  const result = addSectionPage(workspace, name, sectionIds);
                  apply(result.workspace);
                  openPage(result.pageId);
                }}
                onRename={(pageId, name) => apply(updatePage(workspace, pageId, { name }))}
                onDuplicate={(pageId) => {
                  const result = duplicatePage(workspace, pageId);
                  apply(result.workspace);
                  if (result.pageId) openPage(result.pageId);
                }}
                onDelete={(pageId) => apply(deletePage(workspace, pageId))}
              />
            ) : null}
            {prefs.leftTab === "library" ? (
              <LibraryPanel
                ctx={ctx}
                workspace={workspace}
                doc={doc}
                selection={state.selection}
                actions={{
                  onInsert: (patternId) => insert({ kind: "pattern", patternId }),
                  onEdit: openPattern,
                  onCreate: (name, kind) => {
                    const item = createPattern(name, [], kind === "component" ? "Cards" : "Content", "", kind);
                    apply({ ...workspace, patterns: [...workspace.patterns, item] });
                    openPattern(item.id);
                  },
                  onRename: (patternId, name) => apply(updatePattern(workspace, patternId, { name })),
                  onDuplicate: (patternId) => apply(duplicatePattern(workspace, patternId).workspace),
                  onDelete: (patternId) => {
                    if (doc.kind === "pattern" && doc.id === patternId) dispatch({ type: "open", doc: { kind: "page", id: state.returnPageId ?? workspace.pages[0]!.id } });
                    apply(deletePattern(workspace, patternId));
                  },
                  onSaveSelection: saveSelection,
                  onDragStart: setDrag,
                  onDragEnd: () => setDrag(null),
                }}
              />
            ) : null}
            {prefs.leftTab === "system" ? <SystemPanel ctx={ctx} systemLabel={system.label} themeLabel={theme?.label ?? themeId} link={link} configuration={configuration} compiled={compiled} /> : null}
          </div>
        </aside>
      ) : null}

      <main className="ed-main" aria-label="Canvas">
        {editingItem ? (
          <div className="ed-banner" role="status">
            <Glyph name={editingItem.kind === "component" ? "component" : "panels-top-left"} size={14} />
            <span>
              Editing the <strong>{docName}</strong> {editingItem.kind} master. Changes update every use.
            </span>
            <button type="button" className="ed-button ed-button--primary" onClick={closePattern}>
              Done
            </button>
          </div>
        ) : null}
        <CanvasFrame state={canvasState} device={prefs.device} onMessage={onCanvasMessage} channel={channel} onWidth={onCanvasWidth} />
        <p className="ed-renderer">{system.renderer}</p>
      </main>

      {!preview && panels.right ? (
        <aside className="ed-right" aria-label="Inspector" data-tip-placement="left">
          <DesignerMediaContext.Provider value={media}>
            <Inspector ctx={ctx} themeId={themeId} configuration={configuration} compiled={compiled} workspace={workspace} doc={doc} selection={state.selection} issues={issues} studio={studioCatalog} dir={prefs.dir} mode={prefs.mode} apply={apply} onSelect={(selection) => {
              select(selection);
              if (selection) reveal(selection.innerId ? `${selection.nodeId}::${selection.innerId}` : selection.nodeId);
            }} onAction={runAction} onClosePattern={closePattern} />
          </DesignerMediaContext.Provider>
        </aside>
      ) : null}

      <div className="ed-toasts" role="status" aria-live="polite">
        {toasts.map((entry) => (
          <div key={entry.id} className={`ed-toast ed-toast--${entry.tone}`}>
            {entry.text}
          </div>
        ))}
      </div>

      {dialog === "export" ? <ExportDialog workspace={workspace} pageName={docName} code={pageToJsx({ ctx, name: docName, nodes, patterns: workspace.patterns, themeId, systemLabel: system.label })} onImport={(next) => {
        const parsed = parseWorkspace(next, systemId);
        if (!parsed) {
          toast("That file is not a Builder workspace.", "error");
          return;
        }
        apply({ ...parsed, revision: Math.max(parsed.revision, workspace.revision) });
        openPage(parsed.pages[0]!.id);
        toast("Workspace imported. Save to keep it.", "success");
        setDialog(undefined);
      }} onClose={() => setDialog(undefined)} /> : null}
      {dialog === "publish" ? <PublishDialog client={client} link={link} systemId={systemId} systemLabel={system.label} themeId={themeId} workspace={workspace} check={publishCheck} onClose={() => setDialog(undefined)} toast={toast} /> : null}
      {dialog === "save-pattern" && state.selection ? (
        <SaveDialog title="Save to the library" message="The selection becomes a linked use of the new item. Editing the item later updates every use." initialKind="section" confirmLabel="Save" onCancel={() => setDialog(undefined)} onConfirm={(name, kind) => {
          saveSelection(name, kind);
          setDialog(undefined);
        }} />
      ) : null}
    </div>
  );
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ExportDialog({ workspace, pageName, code, onImport, onClose }: { workspace: Workspace; pageName: string; code: string; onImport(value: unknown): void; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  const slug = pageName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
  return (
    <dialog ref={ref} className="ed-dialog ed-dialog--wide" aria-labelledby="export-title" onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <h2 id="export-title" className="ed-dialog__title">Export “{pageName}”</h2>
      <p className="ed-dialog__message">React code that uses the same design-system components. Builder components become React components with their properties; only values you set are written, everything else stays inherited from the design system.</p>
      <pre className="ed-code" tabIndex={0} aria-label="Generated React code"><code>{code}</code></pre>
      <div className="ed-dialog__actions ed-dialog__actions--spread">
        <div className="ed-actions">
          <button type="button" className="ed-button" onClick={() => download(`${slug}.tsx`, code, "text/plain")}>
            <Glyph name="download" size={14} /> Download .tsx
          </button>
          <button type="button" className="ed-button" onClick={() => download(`uxms-builder-${workspace.systemId}.json`, JSON.stringify(workspace, null, 2), "application/json")}>
            <Glyph name="download" size={14} /> Workspace JSON
          </button>
          <label className="ed-button">
            <Glyph name="upload" size={14} /> Import JSON
            <input type="file" accept="application/json,.json" hidden onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file || file.size > 5 * 1024 * 1024) return;
              try {
                onImport(JSON.parse(await file.text()));
              } catch {
                onImport(undefined);
              }
            }} />
          </label>
        </div>
        <div className="ed-actions">
          <button type="button" className="ed-button" onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
          }}>
            <Glyph name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy code"}
          </button>
          <button type="button" className="ed-button ed-button--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
