import { findPattern, overrideCount, removeExposedSlot, textStyle, type PatternNode } from "@uxms/builder-runtime";
import type { StudioContext } from "@uxms/configuration-compiler";
import { hasCollapsibleControls } from "@uxms/storybook-addon-studio/inspector";
import type { ResolveResult } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { useState } from "react";
import { catalogTrail, studioPath } from "../model/catalog.js";
import { componentFieldSet, controlsEnv, EMPTY_FIELDS, exposeFieldSet, iconContextOf, instanceFieldSet, layerFieldSet, resolveTarget, textFieldSet, type FieldSet, type InspectorTarget } from "../model/controls.js";
import { componentDocs, patternDocs, textDocs, type Docs } from "../model/docs.js";
import { patternUsage, resetOverrides, updateItem, type DocRef } from "../model/operations.js";
import type { StudioCatalog } from "../model/studio-catalog.js";
import type { EditorIssue } from "../model/validation.js";
import type { Workspace } from "../model/workspace.js";
import type { CanvasAction, Selection } from "../protocol.js";
import { DocsPanel } from "./DocsPanel.js";
import { FieldControls } from "./FieldControls.js";
import { IssueList } from "./issues.js";
import { DocumentInspector } from "./ItemPanel.js";
import { nodeLabel } from "./panels.js";
import { Glyph, PromptDialog, Section } from "./ui.js";

export interface InspectorProps {
  ctx: StudioContext;
  themeId: string;
  configuration: StudioConfiguration;
  compiled: ResolveResult;
  workspace: Workspace;
  doc: DocRef;
  selection: Selection | null;
  issues: readonly EditorIssue[];
  /** The Studio sidebar, for where a component sits in the catalog. */
  studio: StudioCatalog;
  /** Canvas reading direction: directional glyphs in the controls follow it. */
  dir: "ltr" | "rtl";
  mode: "light" | "dark";
  apply(next: Workspace, options?: { key?: string; selection?: Selection | null }): void;
  onSelect(selection: Selection | null): void;
  onAction(action: CanvasAction, nodeId: string): void;
  onClosePattern(): void;
}

/** Controls, Content and Docs as the Studio's Controls, Content and Documentation panels; Layer and Expose are Builder's own. */
type Tab = "controls" | "content" | "layer" | "expose" | "docs";
const TABS: readonly Tab[] = ["controls", "content", "layer", "expose", "docs"];
const TAB_LABELS: Record<Tab, string> = { controls: "Controls", content: "Content", layer: "Layer", expose: "Expose", docs: "Docs" };
const TAB_TIPS: Partial<Record<Tab, string>> = { docs: "Documentation, as in the Studio's Documentation panel" };

const isContent = (category: unknown) => String(category ?? "").toLowerCase() === "content";

/** The Studio title of what is selected, which decides whether its categories collapse (Composites and above). */
function studioTitle(studio: StudioCatalog, target: InspectorTarget): string | undefined {
  const node = target.node;
  if (node.type === "pattern") return "Studio/5 Patterns";
  const path = node.type === "component" ? studioPath(studio, node.component) : undefined;
  return path ? `Studio/${path.join("/")}` : undefined;
}

/** The documentation of what is selected: the Studio's for a design-system component, Builder's own otherwise. */
function documentation(props: InspectorProps, target: InspectorTarget): Docs | undefined {
  const node = target.node;
  if (node.type === "component") return componentDocs(props.ctx, props.studio, props.configuration, node.component);
  if (node.type === "text") return textDocs(node.textStyle);
  const linked = findPattern(props.workspace.patterns, node.patternId);
  if (!linked) return undefined;
  const usage = patternUsage(props.workspace, linked.id);
  return patternDocs(linked, { instances: usage.instances, pages: usage.pages.length });
}

export function Inspector(props: InspectorProps) {
  const { ctx, workspace, doc, selection, issues, studio, apply, onSelect } = props;
  const [tab, setTab] = useState<Tab>("controls");
  // A tab chosen for this element opens even when empty, to say why; selecting another element falls back.
  const [picked, setPicked] = useState<string | undefined>();
  const [customLink, setCustomLink] = useState<string | undefined>();
  const [slotRemoval, setSlotRemoval] = useState<{ itemId: string; slotId: string; uses: number } | undefined>();
  const target = resolveTarget(workspace, doc, selection);
  if (!target || !selection) return <DocumentInspector {...props} />;

  const scope = `${doc.kind}:${doc.id}:${selection.nodeId}:${selection.innerId ?? ""}`;
  const env = controlsEnv(props, selection);
  const node = target.node;
  const item = doc.kind === "pattern" && !target.instance ? findPattern(workspace.patterns, doc.id) : undefined;
  const values: FieldSet = node.type === "component" ? componentFieldSet(env, target, { customLink: customLink === scope }) : node.type === "text" ? textFieldSet(env, target) : instanceFieldSet(env, node, target);
  const layer = layerFieldSet(env, target);
  const expose = item ? exposeFieldSet(env, target, item, values, { confirmSlotRemoval: (slotId, uses) => setSlotRemoval({ itemId: item.id, slotId, uses }) }) : EMPTY_FIELDS;
  // A section whose master is one design-system component is designed by it: its Controls are the section's, for this page.
  const linked = node.type === "pattern" ? findPattern(workspace.patterns, node.patternId) : undefined;
  const root = linked?.kind === "section" && !target.instance && linked.nodes.length === 1 && linked.nodes[0]!.type === "component" ? linked.nodes[0] : undefined;
  const rootSelection = root ? { nodeId: selection.nodeId, innerId: root.id } : undefined;
  const rootTarget = rootSelection ? resolveTarget(workspace, doc, rootSelection) : undefined;
  const rootScope = `${scope}${root?.id ?? ""}`;
  const rootValues = rootSelection && rootTarget ? componentFieldSet(controlsEnv(props, rootSelection), rootTarget, { customLink: customLink === rootScope }) : undefined;
  const designs = (set: FieldSet | undefined) => Object.values(set?.fields ?? {}).some((field) => !isContent(field.type.table?.category));
  const categories = Object.values(values.fields).map((field) => field.type.table?.category);
  const available: Record<Tab, boolean> = {
    controls: designs(values) || designs(rootValues),
    content: categories.some(isContent),
    layer: Object.keys(layer.fields).length > 0,
    expose: Object.keys(expose.fields).length > 0,
    docs: true,
  };
  const tabs = TABS.filter((entry) => entry === "controls" || entry === "content" || available[entry]);
  // The remembered tab, unless this element has nothing there and it was not chosen for it.
  const shown: Tab = available[tab] || picked === `${scope}#${tab}` ? tab : tabs.find((entry) => available[entry]) ?? "controls";
  const choose = (entry: Tab) => {
    setTab(entry);
    setPicked(`${scope}#${entry}`);
  };
  const nodeIssues = issues.filter((issue) => issue.nodeId === selection.nodeId && (selection.innerId && target.instance ? issue.innerId === selection.innerId : true));
  const fieldProps = { workspace, apply, scope, dir: props.dir, iconContext: iconContextOf(props.configuration) };
  const onLocal = (key: string, value: unknown) => {
    if (key === "builder:link") setCustomLink(value === "custom" ? scope : undefined);
  };

  let title: string;
  let meta: string;
  if (node.type === "component") {
    const def = ctx.components.get(node.component);
    title = node.label ?? def?.name ?? node.component;
    meta = [node.label && node.label !== def?.name ? def?.name : undefined, def ? catalogTrail(studio, def) : "Missing component"].filter(Boolean).join(" · ");
  } else if (node.type === "text") {
    title = node.label ?? textStyle(node.textStyle).label;
    meta = node.label ? `${textStyle(node.textStyle).label} · Builder · Text` : "Builder · Text";
  } else {
    const linked = findPattern(workspace.patterns, node.patternId);
    title = node.label ?? linked?.name ?? "Missing library item";
    meta = linked ? `5 Patterns · ${linked.kind === "component" ? "Components" : "Sections"} · ${linked.category}` : "Linked";
  }
  const where = target.pattern ? `Inside “${target.pattern.name}”` : item ? `In the ${item.name} master` : undefined;
  const empty = (what: string) => (
    <p className="ed-muted ed-empty">{what}</p>
  );

  return (
    <div className="ed-inspector">
      <header className="ed-inspector__head">
        <div>
          <h2 className="ed-inspector__title">{title}</h2>
          <p className="ed-inspector__meta">{meta}</p>
          {where ? <p className="ed-inspector__meta">{where}</p> : null}
        </div>
        {target.instance ? (
          <button type="button" className="ed-chip" onClick={() => onSelect({ nodeId: selection.nodeId })} title="Select the section">
            <Glyph name="panels-top-left" size={12} /> Section
          </button>
        ) : node.type === "pattern" ? (
          <span className="ed-chip"><Glyph name="link" size={12} /> Linked</span>
        ) : null}
      </header>
      {target.instance ? (
        <p className="ed-note">
          <Glyph name="link" size={12} />
          <span>
            Edits here apply to this page only. Structure and recipes come from the section master.{" "}
            <button type="button" className="ed-link-button" onClick={() => props.onAction("edit-pattern", selection.nodeId)}>Edit the master</button> to change every page.
          </span>
        </p>
      ) : item && available.expose ? (
        <p className="ed-note"><Glyph name="variable" size={12} /> Turn values on under Expose to let each use of {item.name} set them.</p>
      ) : null}
      {node.type === "pattern" ? <LinkedItem props={props} instance={node} target={target} /> : null}

      <div className="ed-tabs" role="tablist" aria-label="Inspector">
        {tabs.map((entry) => (
          <button
            key={entry}
            type="button"
            role="tab"
            id={`inspector-tab-${entry}`}
            aria-selected={shown === entry}
            aria-controls="inspector-panel"
            tabIndex={shown === entry ? 0 : -1}
            className="ed-tab"
            {...(TAB_TIPS[entry] ? { "data-tip": TAB_TIPS[entry] } : {})}
            onClick={() => choose(entry)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const index = tabs.indexOf(shown);
              const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length]!;
              choose(next);
              document.getElementById(`inspector-tab-${next}`)?.focus();
            }}
          >
            {TAB_LABELS[entry]}
          </button>
        ))}
      </div>
      <div id="inspector-panel" role="tabpanel" aria-labelledby={`inspector-tab-${shown}`} className="ed-tabpanel">
        {shown === "controls" ? (
          <>
            {designs(values) ? <FieldControls set={values} excludeCategory="Content" collapsible={hasCollapsibleControls(studioTitle(studio, target))} onLocal={onLocal} {...fieldProps} /> : null}
            {rootValues && rootTarget && designs(rootValues) ? (
              <>
                <p className="ed-muted ed-panel-note">Controls of its {ctx.components.get(root!.component)?.name ?? "element"}, for this page only.</p>
                <FieldControls set={rootValues} excludeCategory="Content" collapsible={hasCollapsibleControls(studioTitle(studio, rootTarget))} onLocal={(key, value) => {
                  if (key === "builder:link") setCustomLink(value === "custom" ? rootScope : undefined);
                }} {...fieldProps} scope={rootScope} />
              </>
            ) : null}
            {!available.controls ? <DesignElsewhere props={props} target={target} title={title} /> : null}
          </>
        ) : null}
        {shown === "content"
          ? available.content
            ? <FieldControls set={values} category="Content" emptyMessage="No editable content matches this search." onLocal={onLocal} {...fieldProps} />
            : empty(`${title} has no editable content.`)
          : null}
        {shown === "layer" ? <FieldControls set={layer} hideSearch {...fieldProps} /> : null}
        {shown === "expose" ? <FieldControls set={expose} {...fieldProps} /> : null}
        {shown === "docs" ? (() => {
          const docs = documentation(props, target);
          return docs ? <DocsPanel docs={docs} /> : empty(`${title} has no documentation: it is missing from the design system.`);
        })() : null}
      </div>

      <Section title={`Problems (${nodeIssues.length})`}>
        <IssueList issues={nodeIssues} onSelect={onSelect} empty="No problems in this element." />
      </Section>
      {slotRemoval ? (
        <PromptDialog title="Remove this slot?" message={`${slotRemoval.uses} use${slotRemoval.uses === 1 ? "" : "s"} placed content in it. Removing the slot removes that content from those pages. You can undo this.`} confirmLabel="Remove slot" tone="danger" onCancel={() => setSlotRemoval(undefined)} onConfirm={() => {
          apply(updateItem(workspace, slotRemoval.itemId, (current) => removeExposedSlot(current, slotRemoval.slotId)));
          setSlotRemoval(undefined);
        }} />
      ) : null}
    </div>
  );
}

/** Why an element has no Controls of its own, and the way to them: its elements on this page, or its master for every page. */
function DesignElsewhere({ props, target, title }: { props: InspectorProps; target: InspectorTarget; title: string }) {
  const { ctx, workspace, selection, onSelect, onAction } = props;
  const node = target.node;
  const item = node.type === "pattern" ? findPattern(workspace.patterns, node.patternId) : undefined;
  if (!item || !selection) return <p className="ed-muted ed-empty">{title} has no controls here: its values come from the design system.</p>;
  const section = item.kind === "section" && !target.instance;
  return (
    <div className="ed-elsewhere">
      <p className="ed-muted">
        {section
          ? `${title} has no design of its own: it is the elements it is made of. Choose one to change it on this page only, or edit the master to change every page.`
          : `${title} is a linked ${item.kind === "component" ? "Builder component" : "section"}: each use is set through its properties under Content. Its design comes from its master; edit the master to change every use.`}
      </p>
      {section ? (
        <ul className="ed-elsewhere__list" aria-label={`Elements of ${title}`}>
          {item.nodes.map((child) => {
            const { label, icon } = nodeLabel(ctx, child, workspace.patterns);
            return (
              <li key={child.id}>
                <button type="button" className="ed-button" onClick={() => onSelect({ nodeId: selection.nodeId, innerId: child.id })}>
                  <Glyph name={icon} size={14} /> {label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <button type="button" className="ed-button ed-button--primary" onClick={() => onAction("edit-pattern", selection.nodeId)}>
        <Glyph name="pencil" size={14} /> Edit master
      </button>
    </div>
  );
}

/** What a linked use is, where else it is used, and its actions. */
function LinkedItem({ props, instance, target }: { props: InspectorProps; instance: PatternNode; target: InspectorTarget }) {
  const { workspace, doc, selection, apply, onAction } = props;
  const item = findPattern(workspace.patterns, instance.patternId);
  if (!item || !selection) return <p className="ed-muted ed-linked">This element uses a library item that was deleted. Delete it or undo the deletion.</p>;
  const usage = patternUsage(workspace, item.id);
  const nested = Boolean(target.instance);
  const edits = nested ? Object.keys(target.override?.props ?? {}).length + (target.override?.variant ? 1 : 0) : overrideCount(instance);
  // The design-system components at the master's root: their full Studio Controls are one click away.
  const builtFrom = [...new Set(item.nodes.flatMap((child) => {
    const def = child.type === "component" ? props.ctx.components.get(child.component) : undefined;
    return def ? [def] : [];
  }))];
  return (
    <div className="ed-linked">
      <p className="ed-muted">{item.description || "No description."}</p>
      {builtFrom.length ? (
        <p className="ed-muted">
          Built from {builtFrom.map((def) => `${def.name} (${catalogTrail(props.studio, def)})`).join(", ")}. Edit the master for {builtFrom.length === 1 ? "its" : "their"} full Studio controls.
        </p>
      ) : null}
      <p className="ed-muted">
        Used {usage.instances} time{usage.instances === 1 ? "" : "s"}: {usage.pages.length} page{usage.pages.length === 1 ? "" : "s"}, {usage.patterns.length} library item{usage.patterns.length === 1 ? "" : "s"}. Editing the master updates every use.
        {item.kind === "section" && !nested ? " Click inside the section on the canvas to change its copy on this page only." : ""}
      </p>
      <div className="ed-actions">
        <button type="button" className="ed-button ed-button--primary" onClick={() => onAction("edit-pattern", selection.nodeId)}>
          <Glyph name="pencil" size={14} /> Edit master
        </button>
        {!nested ? (
          <>
            <button type="button" className="ed-button" disabled={!edits} onClick={() => apply(resetOverrides(workspace, doc, instance.id))}>
              <Glyph name="rotate-ccw" size={14} /> Reset {edits} change{edits === 1 ? "" : "s"}
            </button>
            <button type="button" className="ed-button" onClick={() => onAction("detach", instance.id)}>
              <Glyph name="unlink" size={14} /> Detach
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
