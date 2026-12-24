import React, { useEffect, useMemo, useState } from "react";
import { Markdown } from "@storybook/addon-docs/blocks";
import type { StoryDocumentation, StoryDocumentationField } from "@uxms/validation-engine";
import { DocumentIcon, EditIcon, UndoIcon } from "@storybook/icons";
import { DesignerSurface } from "./designer-surface.js";
import { useStudio } from "./controls.js";
import type { StudioStateStore } from "./store.js";
import { DOCUMENTATION_FIELDS as FIELDS, controlSummary, storySourceDocumentation, type DocumentationStory } from "./story-documentation.js";
import { ARCHITECTURE_ALIGNMENT, ARCHITECTURE_CAVEATS, COLOR_MANDATE, TYPOGRAPHY_MANDATE, FOUNDATIONS_MANDATE } from "./architecture-reference.js";
export { storySourceDocumentation, type DocumentationStory } from "./story-documentation.js";

function effectiveDocumentation(source: StoryDocumentation, overrides: StoryDocumentation | undefined): StoryDocumentation {
  return Object.fromEntries(FIELDS.map(({ key }) => [key, overrides?.[key] ?? source[key] ?? ""])) as StoryDocumentation;
}

const DocumentationMarkdown = React.memo(function DocumentationMarkdown({ text }: { text: string }) {
  return <Markdown options={{ disableParsingRawHTML: true }}>{text}</Markdown>;
});

const ArchitectureReference = React.memo(function ArchitectureReference() {
  const [expanded, setExpanded] = useState(false);
  const [requirementsExpanded, setRequirementsExpanded] = useState(false);
  return <details className="designer-documentation-reference" onToggle={event => {
    if (event.target !== event.currentTarget) return;
    setExpanded(event.currentTarget.open);
    if (!event.currentTarget.open) setRequirementsExpanded(false);
  }}>
    <summary>Architecture mandate</summary>
    {expanded && <>
      <p className="designer-documentation-status">Supplied specification. Implemented safeguards and remaining limits are listed below.</p>
      <h3>Backend alignment</h3>
      <ul>{ARCHITECTURE_ALIGNMENT.map(item => <li key={item}>{item}</li>)}</ul>
      <h3>Technical caveats</h3>
      <ul>{ARCHITECTURE_CAVEATS.map(item => <li key={item}>{item}</li>)}</ul>
      <details onToggle={event => {
        if (event.target === event.currentTarget) setRequirementsExpanded(event.currentTarget.open);
      }}>
        <summary>Supplied requirements</summary>
        {requirementsExpanded && [COLOR_MANDATE, TYPOGRAPHY_MANDATE, FOUNDATIONS_MANDATE].map((text, index) => <DocumentationMarkdown key={index} text={text} />)}
      </details>
    </>}
  </details>;
});

export function DocumentationPanel({ store, story, active = true }: { store: StudioStateStore; story: DocumentationStory; active?: boolean }) {
  const state = useStudio(store);
  const params = story.parameters?.uxms as { component?: string; system?: string } | undefined;
  const definition = (!params?.system || params.system === "studio") && params?.component ? store.baseCtx.components.get(params.component) : undefined;
  const source = useMemo(() => active ? storySourceDocumentation(story, definition) : {}, [active, story, definition]);
  const saved = state.saved?.storyDocumentation?.[story.id];
  const draft = state.draft.storyDocumentation?.[story.id];
  const [edits, setEdits] = useState<StoryDocumentation>({});
  const [editing, setEditing] = useState(false);
  useEffect(() => setEdits({}), [story.id, draft]);
  if (!active) return null;
  const values = effectiveDocumentation(effectiveDocumentation(source, draft), edits);

  const savedValues = effectiveDocumentation(source, saved);
  const changed = FIELDS.some(({ key }) => values[key] !== savedValues[key]);
  const parameters = story.parameters?.uxms as { component?: unknown } | undefined;
  const component = typeof parameters?.component === "string" ? parameters.component : undefined;
  const properties = Object.entries(story.argTypes ?? {}).filter(([, type]) => type.table?.disable !== true);

  const updateField = (key: StoryDocumentationField, value: string) => setEdits(current => ({ ...current, [key]: value }));
  const save = () => {
    const overrides = Object.fromEntries(FIELDS.flatMap(({ key }) => values[key] === source[key] ? [] : [[key, values[key] ?? ""]])) as StoryDocumentation;
    store.setStoryDocumentation(story.id, Object.keys(overrides).length ? overrides : undefined);
    store.save();
  };

  return <DesignerSurface className="designer-documentation-panel" data-testid="designer-documentation-panel">
    <div className="designer-documentation-scroll">
      <header className="designer-documentation-heading">
        <div className="designer-documentation-title">
          <h2><DocumentIcon aria-hidden="true" />Documentation</h2>
          <button type="button" className="designer-documentation-mode" aria-pressed={editing}
            aria-label={editing ? "Read documentation" : "Edit documentation"} title={editing ? "Read documentation" : "Edit documentation"}
            onClick={() => setEditing(current => !current)}>
            {editing ? <DocumentIcon aria-hidden="true" /> : <EditIcon aria-hidden="true" />}
          </button>
        </div>
        <p>{story.title ?? story.name ?? story.id}{component ? ` · ${component}` : ""}</p>
      </header>
      {editing ? <div className="designer-documentation-fields">
        {FIELDS.map(({ key, label, rows }) => {
          const fieldId = `documentation-${story.id}-${key}`;
          const inherited = source[key] ?? "";
          const overridden = values[key] !== inherited;
          return <div key={key} className="designer-documentation-field">
            <label htmlFor={fieldId}>{label}</label>
            <textarea id={fieldId} rows={rows} maxLength={20_000} value={values[key] ?? ""}
              onChange={event => updateField(key, event.currentTarget.value)} />
            {overridden && <button type="button" className="designer-documentation-restore"
              title={`Restore source ${label.toLowerCase()}`} aria-label={`Restore source ${label.toLowerCase()}`}
              onClick={() => updateField(key, inherited)}><UndoIcon aria-hidden="true" /></button>}
          </div>;
        })}
      </div> : <div className="designer-documentation-read" data-testid="documentation-readable">
        {FIELDS.map(({ key, label }) => <section key={key} data-documentation-section={key}>
          <h3>{label}</h3>
          <DocumentationMarkdown text={values[key] || "No saved text in this section."} />
        </section>)}
      </div>}
      <ArchitectureReference />
      <details className="designer-documentation-api">
        <summary>Story API ({properties.length})</summary>
        {properties.length ? <dl>{properties.map(([key, type]) => (
          <div key={key}>
            <dt>{type.name ?? key}<span>{type.table?.category ?? "Properties"} · {controlSummary(type)}{type.table?.defaultValue?.summary ? ` · ${type.table.defaultValue.summary}` : ""}</span></dt>
            {type.description && <dd>{type.description}</dd>}
          </div>
        ))}</dl> : <p>No component controls are declared for this story.</p>}
      </details>
    </div>
    {changed && <div className="designer-panel-footer">
      <div className="designer-category-actions">
        <button className="designer-category-reset" type="button" onClick={() => setEdits(savedValues)}><UndoIcon aria-hidden="true" />Reset</button>
        <button className="designer-category-save" type="button" disabled={state.issues.some(issue => issue.severity === "error")} onClick={save}>Save changes</button>
      </div>
      {state.message && <p className="designer-hint" role={state.message.startsWith("Save failed:") ? "alert" : "status"}>{state.message}</p>}
    </div>}
  </DesignerSurface>;
}