import { findNode, findPattern, resolvePatternNodes, slotAccepts, textStyle, type DragItem, type EditorNode, type LibraryKind, type PatternDocument } from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { searchCatalog, type CatalogNode } from "../model/catalog.js";
import { patternUsage, type DocRef } from "../model/operations.js";
import { PAGE_TEMPLATES, type Workspace } from "../model/workspace.js";
import { markerId, sameSelection, type DropTarget, type Selection } from "../protocol.js";
import { ContextMenu, Glyph, IconButton, PromptDialog, Segmented, type MenuEntry } from "./ui.js";

/* Add ------------------------------------------------------------------------------------------ */

const ADD_EXPANDED_KEY = "uxms.builder.add.expanded.v1";
/** First visit: both roots open, and the library's sections, the fastest way to a page. */
const ADD_DEFAULT_EXPANDED = ["builder", "studio", "folder:5 Patterns", "folder:patterns/sections"];

function readExpanded(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(ADD_EXPANDED_KEY) ?? "null");
    if (Array.isArray(stored)) return new Set(stored.filter((entry): entry is string => typeof entry === "string"));
  } catch {
    // Storage is optional; the default layout applies.
  }
  return new Set(ADD_DEFAULT_EXPANDED);
}

interface AddRow {
  node: CatalogNode;
  depth: number;
  expanded: boolean;
  parent?: CatalogNode;
}

/** What a row is: an item's description and what it is built from, or a folder's description. */
function aboutRow(node: CatalogNode): string | undefined {
  const item = node.kind === "item" ? node.item : undefined;
  if (!item) return node.description;
  return `${item.description}${item.composes.length ? `\nBuilt from: ${item.composes.join(", ")}` : ""}`;
}

/**
 * The Add panel, laid out like the Studio sidebar: the same levels, groups, names and order (Studio root), and the
 * text and layout containers Builder adds (Builder root). Click an item to insert it, or drag it onto the canvas.
 */
export function AddPanel({ tree, onInsert, onDragStart, onDragEnd }: { tree: readonly CatalogNode[]; onInsert(item: DragItem): void; onDragStart(item: DragItem): void; onDragEnd(): void }) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(readExpanded);
  const [activeId, setActiveId] = useState<string | undefined>();
  const list = useRef<HTMLDivElement>(null);
  const searching = Boolean(query.trim());
  const visible = useMemo(() => searchCatalog(tree, query), [tree, query]);
  const rows = useMemo(() => {
    const out: AddRow[] = [];
    const visit = (nodes: readonly CatalogNode[], depth: number, parent?: CatalogNode) => {
      for (const node of nodes) {
        const open = node.kind !== "item" && (searching || expanded.has(node.id));
        out.push({ node, depth, expanded: open, ...(parent ? { parent } : {}) });
        if (open) visit(node.children, depth + 1, node);
      }
    };
    visit(visible, 0);
    return out;
  }, [visible, expanded, searching]);
  const libraryEmpty = !tree.some(function hasPattern(node): boolean {
    return node.item?.item.kind === "pattern" || node.children.some(hasPattern);
  });
  const activeIndex = Math.max(0, rows.findIndex((row) => row.node.id === activeId));
  const toggle = (id: string, open?: boolean) => setExpanded((current) => {
    const next = new Set(current);
    if (open ?? !next.has(id)) next.add(id);
    else next.delete(id);
    try {
      window.localStorage.setItem(ADD_EXPANDED_KEY, JSON.stringify([...next]));
    } catch {
      // The tree still opens for this session.
    }
    return next;
  });
  const focusRow = (id: string) => {
    setActiveId(id);
    // A timer, not an animation frame: it also runs while the window is in the background.
    window.setTimeout(() => list.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`)?.focus(), 0);
  };
  const activate = (row: AddRow) => {
    if (row.node.kind !== "item") toggle(row.node.id);
    else if (row.node.item) onInsert(row.node.item.item);
  };
  const onKeyDown = (event: KeyboardEvent, row: AddRow, index: number) => {
    const go = (next: number) => {
      const target = rows[Math.max(0, Math.min(rows.length - 1, next))];
      if (target) focusRow(target.node.id);
    };
    if (event.key === "ArrowDown") go(index + 1);
    else if (event.key === "ArrowUp") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(rows.length - 1);
    else if (event.key === "ArrowRight" && row.node.kind !== "item") {
      if (!row.expanded && !searching) toggle(row.node.id, true);
      else go(index + 1);
    } else if (event.key === "ArrowLeft") {
      if (row.node.kind !== "item" && row.expanded && !searching) toggle(row.node.id, false);
      else if (row.parent) focusRow(row.parent.id);
    } else if (event.key === "Enter" || event.key === " ") activate(row);
    else return;
    event.preventDefault();
  };
  const start = (event: DragEvent, node: CatalogNode) => {
    if (!node.item) return;
    event.dataTransfer.setData("text/plain", node.label);
    event.dataTransfer.effectAllowed = "copy";
    onDragStart(node.item.item);
  };
  return (
    <div className="ed-panel ed-add">
      <div className="ed-panel__search">
        <Glyph name="search" size={14} />
        <input type="search" value={query} placeholder="Find components" aria-label="Find components" onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="ed-panel__scroll">
        {rows.length ? (
          <div ref={list} className="ed-add__tree" role="tree" aria-label="Components">
            {rows.map((row, index) => {
              const { node } = row;
              const folder = node.kind !== "item";
              const doc = node.kind === "item" ? node.item : undefined;
              const about = aboutRow(node);
              // Hover shows the documentation card; assistive technology gets the same text as a description.
              const tip = doc ? { "data-tip": about, "data-tip-title": doc.label, "data-tip-meta": doc.meta, "data-tip-hint": "Click to insert, or drag onto the canvas." } : about ? { "data-tip": about } : {};
              return (
                <div
                  key={node.id}
                  role="treeitem"
                  data-row-id={node.id}
                  aria-level={row.depth + 1}
                  {...(folder ? { "aria-expanded": row.expanded } : {})}
                  {...(about ? { "aria-describedby": `add-about-${index}` } : {})}
                  tabIndex={index === activeIndex ? 0 : -1}
                  className={`ed-add__row ed-add__row--${node.kind}${node.item ? ` ed-add__row--${node.item.level}` : ""}`}
                  style={{ paddingInlineStart: 8 + Math.max(0, row.depth - 1) * 16 + (node.kind === "root" ? 0 : 4) }}
                  {...tip}
                  draggable={!folder}
                  onFocus={() => setActiveId(node.id)}
                  onClick={() => activate(row)}
                  onKeyDown={(event) => onKeyDown(event, row, index)}
                  onDragStart={(event) => start(event, node)}
                  onDragEnd={onDragEnd}
                >
                  {folder ? <span className="ed-add__chevron" aria-hidden="true"><Glyph name={row.expanded ? "chevron-down" : "chevron-right"} size={node.kind === "root" ? 12 : 14} /></span> : <span className="ed-add__chevron" aria-hidden="true" />}
                  {node.kind === "folder" ? <span className="ed-add__icon ed-add__icon--folder" aria-hidden="true"><Glyph name={row.expanded ? "folder-open" : "folder"} size={16} /></span> : null}
                  {node.kind === "item" && node.item ? <span className={`ed-add__icon ed-add__icon--${node.item.level}`} aria-hidden="true"><Glyph name={node.item.icon} size={16} /></span> : null}
                  <span className="ed-add__label">{node.label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="ed-muted ed-empty">Nothing matches “{query}”.</p>
        )}
        <div hidden>
          {rows.map((row, index) => {
            const about = aboutRow(row.node);
            return about ? <span key={row.node.id} id={`add-about-${index}`}>{row.node.item ? `${row.node.item.meta}. ${about}` : about}</span> : null;
          })}
        </div>
        {libraryEmpty && !searching ? <p className="ed-muted ed-footnote">Select an element and choose “Save as a component or section” to reuse it here under 5 Patterns.</p> : null}
        <p className="ed-muted ed-footnote">Modal and transient overlays (Dialog, Drawer, Command palette, Confirm dialog, Toast) are behaviors rather than page content; preview them in Studio.</p>
      </div>
    </div>
  );
}

/* Layers --------------------------------------------------------------------------------------- */

interface Row {
  key: string;
  selection: Selection;
  label: string;
  icon: string;
  depth: number;
  expandable: boolean;
  expanded: boolean;
  hidden?: string;
  error: boolean;
  linked: boolean;
  /** Inside an instance: read-only structure. */
  inner: boolean;
  nodeId: string;
}

export function nodeLabel(ctx: StudioContext, node: EditorNode, patterns: readonly PatternDocument[]): { label: string; icon: string } {
  if (node.type === "text") return { label: node.label ?? `${textStyle(node.textStyle).label}: ${node.text.slice(0, 40) || "Empty"}`, icon: textStyle(node.textStyle).tag === "p" ? "pilcrow" : "heading" };
  if (node.type === "pattern") {
    const item = findPattern(patterns, node.patternId);
    return { label: node.label ?? item?.name ?? "Missing library item", icon: item?.kind === "component" ? "component" : "panels-top-left" };
  }
  return { label: node.label ?? ctx.components.get(node.component)?.name ?? node.component, icon: "square" };
}

/** Keys of the rows that contain the selected layer, outermost first; undefined when Layers does not list it. */
export function layerAncestors(nodes: readonly EditorNode[], patterns: readonly PatternDocument[], selection: Selection): string[] | undefined {
  // Same structure as the rows: section uses list their master's rows, then the page's own slot content.
  const walk = (list: readonly EditorNode[], trail: readonly string[], instance: { id: string } | undefined, seen: ReadonlySet<string>): string[] | undefined => {
    for (const node of list) {
      const rowSelection: Selection = instance ? { nodeId: instance.id, innerId: node.id } : { nodeId: node.id };
      if (sameSelection(rowSelection, selection)) return [...trail];
      const next = [...trail, instance ? `${instance.id}::${node.id}` : node.id];
      let found: string[] | undefined;
      if (node.type === "component") found = walk(Object.values(node.slots).flat(), next, instance, seen);
      else if (node.type === "pattern" && !instance) {
        const item = findPattern(patterns, node.patternId);
        if (item?.kind === "section" && !seen.has(item.id)) found = walk(resolvePatternNodes(item, node), next, { id: node.id }, new Set([...seen, item.id]));
        found ??= walk(Object.values(node.slots ?? {}).flat(), next, undefined, seen);
      }
      if (found) return found;
    }
    return undefined;
  };
  return walk(nodes, [], undefined, new Set());
}

export function LayersPanel({ ctx, nodes, patterns, selection, errorIds, onSelect, onMove, canDrop, menu }: { ctx: StudioContext; nodes: readonly EditorNode[]; patterns: readonly PatternDocument[]; selection: Selection | null; errorIds: ReadonlySet<string>; onSelect(selection: Selection): void; onMove(nodeId: string, target: DropTarget): void; canDrop(nodeId: string, target: DropTarget): string | undefined; menu(selection: Selection): readonly MenuEntry[] }) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const [dragging, setDragging] = useState<string | undefined>();
  const [dropHint, setDropHint] = useState<{ key: string; position: "before" | "after"; refused?: string } | undefined>();
  const [opened, setOpened] = useState<{ selection: Selection; label: string; at: { x: number; y: number }; count: number } | undefined>();
  const tree = useRef<HTMLDivElement>(null);
  // Whether keyboard focus was last in the tree (a removed row drops focus to the body without leaving it).
  const treeFocused = useRef(false);
  const rows = useMemo(() => {
    const out: Row[] = [];
    const visit = (list: readonly EditorNode[], depth: number, instance?: { id: string }, seen: ReadonlySet<string> = new Set()) => {
      for (const node of list) {
        const rowSelection: Selection = instance ? { nodeId: instance.id, innerId: node.id } : { nodeId: node.id };
        const key = instance ? `${instance.id}::${node.id}` : node.id;
        const { label, icon } = nodeLabel(ctx, node, patterns);
        const item = node.type === "pattern" ? findPattern(patterns, node.patternId) : undefined;
        // A section shows its master (read-only rows) when used on the document; slot content is the document's own.
        const masterRows = Boolean(item && item.kind === "section" && !instance && !seen.has(item.id));
        const slotContent = node.type === "pattern" && !instance ? Object.values(node.slots ?? {}).flat() : [];
        const children = node.type === "component" ? Object.values(node.slots).flat() : [];
        const expandable = children.length > 0 || masterRows || slotContent.length > 0;
        const expanded = expandable && !collapsed.has(key);
        out.push({ key, selection: rowSelection, label, icon, depth, expandable, expanded, ...(node.hideOn?.length ? { hidden: node.hideOn.join(", ") } : {}), error: errorIds.has(key) || (!instance && errorIds.has(node.id)), linked: node.type === "pattern", inner: Boolean(instance), nodeId: node.id });
        if (!expanded) continue;
        if (node.type === "component") visit(children, depth + 1, instance, seen);
        else if (node.type === "pattern" && item) {
          if (masterRows) visit(resolvePatternNodes(item, node), depth + 1, { id: node.id }, new Set([...seen, item.id]));
          if (slotContent.length) visit(slotContent, depth + 1, undefined, seen);
        }
      }
    };
    visit(nodes, 0);
    return out;
  }, [ctx, nodes, patterns, collapsed, errorIds]);
  const activeIndex = Math.max(0, rows.findIndex((row) => sameSelection(row.selection, selection)));
  // A new selection (from the canvas or anywhere else), or opening Layers, reveals its row: collapsed ancestors
  // open and the row scrolls into view once it renders. Collapsing rows later is left alone.
  const selectedKey = selection ? markerId(selection) : undefined;
  const pendingReveal = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    pendingReveal.current = selectedKey;
    if (!selection) return;
    const trail = layerAncestors(nodes, patterns, selection) ?? [];
    if (trail.some((key) => collapsed.has(key))) {
      setCollapsed((current) => new Set([...current].filter((key) => !trail.includes(key))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new selection expands; later collapses stay.
  }, [selectedKey]);
  useLayoutEffect(() => {
    const key = pendingReveal.current;
    if (!key) return;
    const row = tree.current?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`);
    if (!row) return;
    pendingReveal.current = undefined;
    row.scrollIntoView({ block: "nearest" });
    // Keys pressed in Layers (paste, cut, duplicate, delete) leave focus on the new selection's row.
    const active = document.activeElement;
    if (treeFocused.current && active !== row && (active === document.body || tree.current?.contains(active))) row.focus({ preventScroll: true });
  });
  const toggle = (key: string) => setCollapsed((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const focusRow = (index: number) => tree.current?.querySelector<HTMLElement>(`[data-row="${index}"]`)?.focus();
  // Right click (or Shift+F10 and the Menu key) selects the row and opens its actions.
  const openMenu = (row: Row, at: { x: number; y: number }) => {
    onSelect(row.selection);
    setOpened((current) => ({ selection: row.selection, label: row.label, at, count: (current?.count ?? 0) + 1 }));
  };
  const belowRow = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + 24, y: rect.bottom };
  };
  const closeMenu = useCallback((restoreFocus: boolean) => {
    setOpened(undefined);
    // After the action renders (a timer also runs in a background window), focus the tree's current row.
    if (restoreFocus) window.setTimeout(() => tree.current?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus(), 0);
  }, []);
  const onKeyDown = (event: KeyboardEvent, row: Row, index: number) => {
    const go = (next: number) => {
      const target = rows[Math.max(0, Math.min(rows.length - 1, next))];
      if (!target) return;
      onSelect(target.selection);
      requestAnimationFrame(() => focusRow(rows.indexOf(target)));
    };
    if (event.key === "ArrowDown") go(index + 1);
    else if (event.key === "ArrowUp") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(rows.length - 1);
    else if (event.key === "ArrowRight" && row.expandable && !row.expanded) toggle(row.key);
    else if (event.key === "ArrowLeft" && row.expandable && row.expanded) toggle(row.key);
    else if ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu") openMenu(row, belowRow(event.currentTarget));
    else return;
    event.preventDefault();
  };
  const targetFor = (row: Row, position: "before" | "after"): DropTarget | undefined => {
    const found = findNode(nodes, row.nodeId);
    if (!found || row.inner) return undefined;
    return { parentId: found.location.parentId, slot: found.location.slot, index: found.location.index + (position === "after" ? 1 : 0) };
  };
  if (!rows.length) return <p className="ed-muted ed-empty">No layers yet. Add sections or widgets from the Add tab.</p>;
  const entries = opened ? menu(opened.selection) : [];
  return (
    <>
      <div
        ref={tree}
        className="ed-tree"
        role="tree"
        aria-label="Layers"
        onFocus={() => {
          treeFocused.current = true;
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) treeFocused.current = false;
        }}
      >
        {rows.map((row, index) => {
          const selected = sameSelection(row.selection, selection);
          const hint = dropHint?.key === row.key ? dropHint : undefined;
          return (
            <div
              key={row.key}
              role="treeitem"
              aria-level={row.depth + 1}
              aria-selected={selected}
              {...(row.expandable ? { "aria-expanded": row.expanded } : {})}
              tabIndex={index === activeIndex ? 0 : -1}
              data-row={index}
              data-row-key={row.key}
              className={["ed-row", selected ? "ed-row--selected" : "", row.inner ? "ed-row--inner" : "", hint ? `ed-row--drop-${hint.position}` : "", hint?.refused ? "ed-row--refused" : ""].join(" ")}
              style={{ paddingInlineStart: 8 + row.depth * 14 }}
              draggable={!row.inner}
              title={hint?.refused}
              onClick={() => onSelect(row.selection)}
              onContextMenu={(event) => {
                event.preventDefault();
                // A context menu opened from the keyboard has no pointer position.
                openMenu(row, event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : belowRow(event.currentTarget));
              }}
              onKeyDown={(event) => onKeyDown(event, row, index)}
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", row.label);
                event.dataTransfer.effectAllowed = "move";
                setDragging(row.nodeId);
              }}
              onDragEnd={() => {
                setDragging(undefined);
                setDropHint(undefined);
              }}
              onDragOver={(event) => {
                if (!dragging || row.inner) return;
                const rect = event.currentTarget.getBoundingClientRect();
                const position = event.clientY > rect.top + rect.height / 2 ? "after" : "before";
                const target = targetFor(row, position);
                const refused = target ? canDrop(dragging, target) : "Inside a linked section";
                setDropHint({ key: row.key, position, ...(refused ? { refused } : {}) });
                if (!refused) event.preventDefault();
              }}
              onDragLeave={() => setDropHint(undefined)}
              onDrop={(event) => {
                event.preventDefault();
                const target = dropHint ? targetFor(row, dropHint.position) : undefined;
                if (dragging && target && !canDrop(dragging, target)) onMove(dragging, target);
                setDragging(undefined);
                setDropHint(undefined);
              }}
            >
              {row.expandable ? (
                <button type="button" className="ed-row__toggle" tabIndex={-1} aria-hidden="true" onClick={(event) => {
                  event.stopPropagation();
                  toggle(row.key);
                }}>
                  <Glyph name={row.expanded ? "chevron-down" : "chevron-right"} size={12} />
                </button>
              ) : (
                <span className="ed-row__toggle" />
              )}
              <Glyph name={row.icon} size={14} />
              <span className="ed-row__label">{row.label}</span>
              {row.linked ? <Glyph name="link" size={12} label="Linked to the library" /> : null}
              {row.hidden ? <span className="ed-row__badge" title={`Hidden on ${row.hidden}`}><Glyph name="eye-off" size={12} /></span> : null}
              {row.error ? <span className="ed-row__error" title="Has problems" role="img" aria-label="Has problems" /> : null}
            </div>
          );
        })}
      </div>
      {opened && entries.length ? <ContextMenu key={opened.count} label={`Actions for ${opened.label}`} at={opened.at} entries={entries} onClose={closeMenu} /> : null}
    </>
  );
}

/* Pages ---------------------------------------------------------------------------------------- */

export function PagesPanel({ workspace, doc, onOpen, onAdd, onCompose, onRename, onDuplicate, onDelete }: { workspace: Workspace; doc: DocRef; onOpen(pageId: string): void; onAdd(name: string, templateId: string): void; onCompose(name: string, sectionIds: string[]): void; onRename(pageId: string, name: string): void; onDuplicate(pageId: string): void; onDelete(pageId: string): void }) {
  const [dialog, setDialog] = useState<{ kind: "add" } | { kind: "rename" | "delete"; pageId: string } | undefined>();
  const [mode, setMode] = useState<"template" | "sections">("template");
  const [template, setTemplate] = useState("landing");
  const sections = workspace.patterns.filter((entry) => entry.kind === "section");
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const page = dialog && dialog.kind !== "add" ? workspace.pages.find((entry) => entry.id === dialog.pageId) : undefined;
  const openAdd = () => {
    setChosen(sections.filter((entry) => ["Header", "Hero", "Footer"].includes(entry.category)).map((entry) => entry.id));
    setDialog({ kind: "add" });
  };
  return (
    <div className="ed-panel">
      <div className="ed-panel__toolbar">
        <button type="button" className="ed-button ed-button--primary" onClick={openAdd}>
          <Glyph name="plus" size={14} /> New page
        </button>
      </div>
      <ul className="ed-list" aria-label="Pages">
        {workspace.pages.map((entry) => {
          const active = doc.kind === "page" && doc.id === entry.id;
          return (
            <li key={entry.id} className={["ed-list__item", active ? "ed-list__item--active" : ""].join(" ")}>
              <button type="button" className="ed-list__main" aria-current={active ? "page" : undefined} onClick={() => onOpen(entry.id)}>
                <Glyph name="file-text" size={14} />
                <span className="ed-list__text">
                  <span className="ed-list__label">{entry.name}</span>
                  <span className="ed-list__meta">{entry.slug}</span>
                </span>
              </button>
              <IconButton icon="pencil" label={`Rename ${entry.name}`} onClick={() => setDialog({ kind: "rename", pageId: entry.id })} size={14} />
              <IconButton icon="copy" label={`Duplicate ${entry.name}`} onClick={() => onDuplicate(entry.id)} size={14} />
              <IconButton icon="trash" label={`Delete ${entry.name}`} tone="danger" disabled={workspace.pages.length <= 1} onClick={() => setDialog({ kind: "delete", pageId: entry.id })} size={14} />
            </li>
          );
        })}
      </ul>
      {dialog?.kind === "add" ? (
        <PromptDialog title="New page" confirmLabel="Create page" initialValue="New page" input onCancel={() => setDialog(undefined)} onConfirm={(name) => {
          if (mode === "template") onAdd(name, template);
          else onCompose(name, [...chosen]);
          setDialog(undefined);
        }}>
          <div className="ed-start">
            <Segmented<"template" | "sections"> label="Start from" value={mode} options={[{ value: "template", label: "Template" }, { value: "sections", label: "Sections" }]} onChange={setMode} />
            {mode === "template" ? (
              <fieldset className="ed-templates">
                <legend className="ed-visually-hidden">Template</legend>
                {PAGE_TEMPLATES.map((entry) => (
                  <label key={entry.id} className="ed-template">
                    <input type="radio" name="page-template" value={entry.id} checked={template === entry.id} onChange={() => setTemplate(entry.id)} />
                    <Glyph name={entry.icon} size={16} />
                    <span>
                      <strong>{entry.label}</strong>
                      <span className="ed-list__meta">{entry.description}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <fieldset className="ed-templates">
                <legend className="ed-visually-hidden">Sections, in page order</legend>
                {sections.length ? (
                  sections.map((entry) => (
                    <label key={entry.id} className="ed-template">
                      <input type="checkbox" checked={chosen.includes(entry.id)} onChange={(event) => setChosen((current) => (event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id)))} />
                      <Glyph name="panels-top-left" size={16} />
                      <span>
                        <strong>{entry.name}</strong>
                        <span className="ed-list__meta">{entry.category}{entry.description ? ` · ${entry.description}` : ""}</span>
                      </span>
                    </label>
                  ))
                ) : (
                  <p className="ed-muted">The library has no sections yet.</p>
                )}
                <p className="ed-hint">Sections are placed in library order; Header and Footer sections go to the page header and footer. Every section stays linked.</p>
              </fieldset>
            )}
          </div>
        </PromptDialog>
      ) : null}
      {dialog?.kind === "rename" && page ? (
        <PromptDialog title="Rename page" confirmLabel="Rename" initialValue={page.name} input onCancel={() => setDialog(undefined)} onConfirm={(name) => {
          onRename(page.id, name);
          setDialog(undefined);
        }} />
      ) : null}
      {dialog?.kind === "delete" && page ? (
        <PromptDialog title={`Delete “${page.name}”?`} message="The page and its layers are removed. You can undo this." confirmLabel="Delete page" tone="danger" onCancel={() => setDialog(undefined)} onConfirm={() => {
          onDelete(page.id);
          setDialog(undefined);
        }} />
      ) : null}
    </div>
  );
}

/* Library -------------------------------------------------------------------------------------- */

export interface LibraryActions {
  onInsert(patternId: string): void;
  onEdit(patternId: string): void;
  onCreate(name: string, kind: LibraryKind): void;
  onRename(patternId: string, name: string): void;
  onDuplicate(patternId: string): void;
  onDelete(patternId: string): void;
  onSaveSelection(name: string, kind: LibraryKind): void;
  onDragStart(item: DragItem): void;
  onDragEnd(): void;
}

export function LibraryPanel({ ctx, workspace, doc, selection, actions }: { ctx: StudioContext; workspace: Workspace; doc: DocRef; selection: Selection | null; actions: LibraryActions }) {
  const [dialog, setDialog] = useState<{ kind: "rename" | "delete"; patternId: string } | { kind: "save" | "create"; libraryKind: LibraryKind } | undefined>();
  const groups = useMemo(() => (["component", "section"] as const).map((kind) => ({ kind, items: workspace.patterns.filter((entry) => entry.kind === kind) })), [workspace.patterns]);
  const pattern = dialog && (dialog.kind === "rename" || dialog.kind === "delete") ? findPattern(workspace.patterns, dialog.patternId) : undefined;
  const usage = pattern ? patternUsage(workspace, pattern.id) : undefined;
  const canSave = Boolean(selection && !selection.innerId);
  const editing = doc.kind === "pattern" ? doc.id : undefined;
  return (
    <div className="ed-panel">
      <div className="ed-panel__toolbar ed-panel__toolbar--wrap">
        <button type="button" className="ed-button" onClick={() => setDialog({ kind: "create", libraryKind: "component" })}>
          <Glyph name="component" size={14} /> New component
        </button>
        <button type="button" className="ed-button" onClick={() => setDialog({ kind: "create", libraryKind: "section" })}>
          <Glyph name="panels-top-left" size={14} /> New section
        </button>
        <button type="button" className="ed-button" disabled={!canSave} title={canSave ? "Turn the selected element into a linked library item" : "Select an element first"} onClick={() => setDialog({ kind: "save", libraryKind: "component" })}>
          <Glyph name="square-plus" size={14} /> Save selection
        </button>
      </div>
      <div className="ed-panel__scroll">
        {groups.map(({ kind, items }) => (
          <section key={kind} className="ed-library" aria-labelledby={`library-group-${kind}`}>
            <h3 id={`library-group-${kind}`} className="ed-library__title">
              {kind === "component" ? "Components" : "Sections"}
              <span className="ed-library__description">{kind === "component" ? "Built from the system; configured through properties, slots and variants." : "Page blocks; each page can also change their text and values."}</span>
            </h3>
            {items.length ? (
              <ul className="ed-list" aria-label={kind === "component" ? "Components" : "Sections"}>
                {items.map((entry) => {
                  const count = patternUsage(workspace, entry.id).instances;
                  const refused = editing ? slotAccepts(ctx, { nodes: [], patterns: workspace.patterns, editingPatternId: editing }, null, "root", { kind: "pattern", patternId: entry.id }) : { ok: true as const };
                  const api = entry.api.props.length + entry.api.slots.length;
                  return (
                    <li key={entry.id} className={["ed-list__item", editing === entry.id ? "ed-list__item--active" : ""].join(" ")}>
                      <button
                        type="button"
                        className="ed-list__main"
                        draggable={refused.ok}
                        disabled={!refused.ok}
                        title={refused.ok ? `${entry.description}\nClick to insert, or drag onto the canvas.` : refused.reason}
                        onClick={() => actions.onInsert(entry.id)}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", entry.name);
                          event.dataTransfer.effectAllowed = "copy";
                          actions.onDragStart({ kind: "pattern", patternId: entry.id });
                        }}
                        onDragEnd={actions.onDragEnd}
                      >
                        <Glyph name={kind === "component" ? "component" : "panels-top-left"} size={14} />
                        <span className="ed-list__text">
                          <span className="ed-list__label">{entry.name}</span>
                          <span className="ed-list__meta">
                            {count} use{count === 1 ? "" : "s"}
                            {api ? ` · ${api} propert${api === 1 ? "y" : "ies"}` : ""}
                            {entry.api.variants.length ? ` · ${entry.api.variants.length} variant${entry.api.variants.length === 1 ? "" : "s"}` : ""}
                          </span>
                        </span>
                      </button>
                      <IconButton icon="pencil" label={`Edit the ${entry.name} master`} onClick={() => actions.onEdit(entry.id)} size={14} />
                      <IconButton icon="type" label={`Rename ${entry.name}`} onClick={() => setDialog({ kind: "rename", patternId: entry.id })} size={14} />
                      <IconButton icon="copy" label={`Duplicate ${entry.name}`} onClick={() => actions.onDuplicate(entry.id)} size={14} />
                      <IconButton icon="trash" label={`Delete ${entry.name}`} tone="danger" onClick={() => setDialog({ kind: "delete", patternId: entry.id })} size={14} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="ed-muted">None yet.</p>
            )}
          </section>
        ))}
      </div>
      {dialog?.kind === "save" || dialog?.kind === "create" ? (
        <SaveDialog
          title={dialog.kind === "save" ? "Save selection to the library" : `New ${dialog.libraryKind}`}
          message={dialog.kind === "save" ? "The selection becomes a linked use of the new item. Editing the item later updates every use." : "An empty master opens; build it from primitives and components, then expose the values each use should set."}
          initialKind={dialog.libraryKind}
          confirmLabel={dialog.kind === "save" ? "Save" : "Create"}
          onCancel={() => setDialog(undefined)}
          onConfirm={(name, kind) => {
            if (dialog.kind === "save") actions.onSaveSelection(name, kind);
            else actions.onCreate(name, kind);
            setDialog(undefined);
          }}
        />
      ) : null}
      {dialog?.kind === "rename" && pattern ? (
        <PromptDialog title={`Rename ${pattern.kind}`} confirmLabel="Rename" initialValue={pattern.name} input onCancel={() => setDialog(undefined)} onConfirm={(name) => {
          actions.onRename(pattern.id, name);
          setDialog(undefined);
        }} />
      ) : null}
      {dialog?.kind === "delete" && pattern ? (
        <PromptDialog title={`Delete “${pattern.name}”?`} message={usage?.instances ? `${usage.instances} use${usage.instances === 1 ? "" : "s"} will become editable copies, so no page loses content. You can undo this.` : "It is not used anywhere. You can undo this."} confirmLabel={`Delete ${pattern.kind}`} tone="danger" onCancel={() => setDialog(undefined)} onConfirm={() => {
          actions.onDelete(pattern.id);
          setDialog(undefined);
        }} />
      ) : null}
    </div>
  );
}

/** Name plus kind (component or section) for a new library item. */
export function SaveDialog({ title, message, initialKind, confirmLabel, onConfirm, onCancel }: { title: string; message: string; initialKind: LibraryKind; confirmLabel: string; onConfirm(name: string, kind: LibraryKind): void; onCancel(): void }) {
  const [kind, setKind] = useState<LibraryKind>(initialKind);
  return (
    <PromptDialog title={title} message={message} confirmLabel={confirmLabel} initialValue={kind === "component" ? "New component" : "New section"} input onCancel={onCancel} onConfirm={(name) => onConfirm(name, kind)}>
      <div className="ed-start">
        <Segmented<LibraryKind> label="Type" value={kind} options={[{ value: "component", label: "Component", title: "Configured only through its properties, slots and variants" }, { value: "section", label: "Section", title: "Each page can also change any text or value inside" }]} onChange={setKind} />
        <p className="ed-hint">{kind === "component" ? "A component keeps its inside private. Expose the values each use may set." : "A section is a page block. Each page can change its text and values."}</p>
      </div>
    </PromptDialog>
  );
}
