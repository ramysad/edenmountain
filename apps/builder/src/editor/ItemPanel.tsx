import {
  addVariant,
  countNodes,
  findNode,
  findPattern,
  removeExposedProperty,
  removeExposedSlot,
  removeVariant,
  renameExposed,
  renameVariant,
  slotLabel,
  textStyle,
  type PatternDocument,
  type PropertyBinding,
} from "@uxms/builder-runtime";
import { useState } from "react";
import { controlsEnv, iconContextOf, itemFieldSet, pageFieldSet, variantFieldSet } from "../model/controls.js";
import { patternUsage, slotContentUses, updateItem } from "../model/operations.js";
import { FieldControls } from "./FieldControls.js";
import type { InspectorProps } from "./Inspector.js";
import { IssueList } from "./issues.js";
import { Glyph, IconButton, PromptDialog, Section, TextInput } from "./ui.js";

/** What a binding controls, in words: "Card · Title", "Button · Label". */
function bindingLabel(props: InspectorProps, item: PatternDocument, binding: PropertyBinding): string {
  const node = findNode(item.nodes, binding.nodeId)?.node;
  if (!node) return "Removed element";
  const name = node.label ?? (node.type === "component" ? props.ctx.components.get(node.component)?.name ?? node.component : node.type === "text" ? textStyle(node.textStyle).label : findPattern(props.workspace.patterns, node.patternId)?.name ?? "Element");
  switch (binding.target) {
    case "prop":
      return `${name} · ${props.ctx.properties.get(binding.property)?.label ?? binding.property}`;
    case "text":
      return `${name} · Text`;
    case "slotText":
      return `${name} · ${slotLabel(binding.slot)}`;
    case "href":
      return `${name} · Link`;
    case "visible":
      return `${name} · Visibility`;
  }
}

export function DocumentInspector(props: InspectorProps) {
  const { ctx, workspace, doc, issues, apply, onSelect } = props;
  const errors = issues.filter((issue) => issue.severity === "error").length;
  if (doc.kind === "pattern") return <ItemInspector {...props} />;
  const page = workspace.pages.find((entry) => entry.id === doc.id);
  if (!page) return null;
  return (
    <div className="ed-inspector">
      <header className="ed-inspector__head">
        <div>
          <h2 className="ed-inspector__title">{page.name}</h2>
          <p className="ed-inspector__meta">Page · {countNodes(page.nodes)} layers · {errors ? `${errors} error${errors === 1 ? "" : "s"}` : "valid"}</p>
        </div>
      </header>
      <FieldControls set={pageFieldSet(workspace, page.id)} workspace={workspace} apply={apply} scope={`page:${page.id}`} dir={props.dir} hideSearch />
      <Section title={`Problems (${issues.length})`}>
        <IssueList issues={issues} onSelect={onSelect} empty={`This page follows the ${ctx.profile.name ?? "system"} rules.`} />
      </Section>
      <p className="ed-muted ed-empty">Select an element on the canvas or in Layers to edit it.</p>
    </div>
  );
}

function ItemInspector(props: InspectorProps) {
  const { ctx, workspace, doc, issues, apply, onSelect, onClosePattern } = props;
  const item = findPattern(workspace.patterns, doc.id);
  const [dialog, setDialog] = useState<{ kind: "add-variant" } | { kind: "remove-slot"; slotId: string; uses: number } | undefined>();
  if (!item) return null;
  const usage = patternUsage(workspace, item.id);
  const edit = (update: (current: PatternDocument) => PatternDocument, key?: string) => apply(updateItem(workspace, item.id, update), key ? { key } : {});
  const isComponent = item.kind === "component";
  const env = controlsEnv(props, { nodeId: item.id });
  return (
    <div className="ed-inspector">
      <header className="ed-inspector__head">
        <div>
          <h2 className="ed-inspector__title">{item.name}</h2>
          <p className="ed-inspector__meta">{isComponent ? "Component" : "Section"} master · {usage.instances} use{usage.instances === 1 ? "" : "s"} on {usage.pages.length} page{usage.pages.length === 1 ? "" : "s"}</p>
        </div>
        <button type="button" className="ed-button ed-button--primary" onClick={onClosePattern}>
          <Glyph name="check" size={14} /> Done
        </button>
      </header>
      <FieldControls set={itemFieldSet(workspace, item.id)} workspace={workspace} apply={apply} scope={`item:${item.id}`} dir={props.dir} hideSearch />

      <Section title={`Properties (${item.api.props.length})`}>
        {item.api.props.length ? (
          <ul className="ed-api" aria-label="Exposed properties">
            {item.api.props.map((prop) => (
              <li key={prop.id} className="ed-api__row">
                <div className="ed-api__main">
                  <TextInput label={`Property name for ${prop.id}`} value={prop.label} maxLength={60} onChange={(next) => edit((current) => renameExposed(current, prop.id, next), `api-label:${item.id}:${prop.id}`)} />
                  <span className="ed-api__meta" title={`Key: ${prop.id}`}>
                    {prop.binds.map((bind) => bindingLabel(props, item, bind)).join(" + ")}
                  </span>
                </div>
                <IconButton icon="trash" label={`Remove the ${prop.label} property`} tone="danger" size={14} onClick={() => edit((current) => removeExposedProperty(current, prop.id))} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="ed-hint">No properties yet. Select an element in the master and turn its values on under Expose.</p>
        )}
      </Section>

      <Section title={`Slots (${item.api.slots.length})`}>
        {item.api.slots.length ? (
          <ul className="ed-api" aria-label="Slots">
            {item.api.slots.map((slot) => {
              const owner = findNode(item.nodes, slot.nodeId)?.node;
              const ownerName = owner?.label ?? (owner?.type === "component" ? ctx.components.get(owner.component)?.name : undefined) ?? "Element";
              return (
                <li key={slot.id} className="ed-api__row">
                  <div className="ed-api__main">
                    <TextInput label={`Slot name for ${slot.id}`} value={slot.label} maxLength={60} onChange={(next) => edit((current) => renameExposed(current, slot.id, next), `api-label:${item.id}:${slot.id}`)} />
                    <span className="ed-api__meta">{ownerName} · {slotLabel(slot.region)}</span>
                  </div>
                  <IconButton icon="trash" label={`Remove the ${slot.label} slot`} tone="danger" size={14} onClick={() => {
                    const uses = slotContentUses(workspace, item.id, slot.id);
                    if (uses) setDialog({ kind: "remove-slot", slotId: slot.id, uses });
                    else edit((current) => removeExposedSlot(current, slot.id));
                  }} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="ed-hint">No slots yet. Select a container in the master and turn its region on under Expose.</p>
        )}
      </Section>

      <Section
        title={`Variants (${item.api.variants.length})`}
        actions={
          <button type="button" className="ed-button ed-button--small" disabled={!item.api.props.length} title={item.api.props.length ? "Add a named set of property values" : "Expose a property first"} onClick={() => setDialog({ kind: "add-variant" })}>
            <Glyph name="plus" size={12} /> Add
          </button>
        }
      >
        {item.api.variants.length ? (
          item.api.variants.map((variant) => (
            <div key={variant.id} className="ed-variant">
              <div className="ed-variant__head">
                <TextInput label={`Variant name for ${variant.id}`} value={variant.name} maxLength={60} onChange={(next) => edit((current) => renameVariant(current, variant.id, next), `variant-name:${item.id}:${variant.id}`)} />
                <IconButton icon="trash" label={`Delete the ${variant.name} variant`} tone="danger" size={14} onClick={() => edit((current) => removeVariant(current, variant.id))} />
              </div>
              <FieldControls set={variantFieldSet(env, item, variant)} workspace={workspace} apply={apply} scope={`variant:${item.id}:${variant.id}`} dir={props.dir} iconContext={iconContextOf(props.configuration)} hideSearch />
            </div>
          ))
        ) : (
          <p className="ed-hint">{item.api.props.length ? "Variants are named sets of property values, such as Highlighted or Compact." : "Expose properties first; variants set their values."}</p>
        )}
      </Section>

      <Section title={`Problems (${issues.length})`}>
        <IssueList issues={issues} onSelect={onSelect} empty="This master follows the system rules." />
      </Section>

      {dialog?.kind === "add-variant" ? (
        <PromptDialog title="Add a variant" message="A variant is a named set of property values. Uses pick it, then change any property on top." confirmLabel="Add variant" initialValue="Highlighted" input onCancel={() => setDialog(undefined)} onConfirm={(name) => {
          edit((current) => addVariant(current, name).item);
          setDialog(undefined);
        }} />
      ) : null}
      {dialog?.kind === "remove-slot" ? (
        <PromptDialog title="Remove this slot?" message={`${dialog.uses} use${dialog.uses === 1 ? "" : "s"} placed content in it. Removing the slot removes that content from those pages. You can undo this.`} confirmLabel="Remove slot" tone="danger" onCancel={() => setDialog(undefined)} onConfirm={() => {
          edit((current) => removeExposedSlot(current, dialog.slotId));
          setDialog(undefined);
        }} />
      ) : null}
    </div>
  );
}
