import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { addons, useChannel } from "storybook/manager-api";
import { UndoIcon } from "@storybook/icons";
import { DesignerControls, type DesignerArgType } from "./designer-controls.js";
import { DesignerSurface } from "./designer-surface.js";
import { useStudio } from "./controls.js";
import { EVENTS } from "./constants.js";
import { editableStoryArgs, type EditableArgType } from "./story-controls.js";
import type { StudioStateStore } from "./store.js";
import { ELEMENT_OVERRIDES_ARG, elementProperties, nestedElementControlArgTypes, patchElementScene, readElementScenes, type ElementScenes, type NestedElement } from "./nested-elements.js";

export function NestedControls({ store, story, args, globals, updateArgs, onPick, children }: {
  store: StudioStateStore;
  story: { id: string; argTypes?: Record<string, EditableArgType> };
  args: Record<string, unknown>;
  globals: Record<string, unknown>;
  updateArgs: (patch: Record<string, unknown>) => void;
  onPick: () => void;
  children: ReactNode;
}) {
  const state = useStudio(store);
  const [elements, setElements] = useState<NestedElement[]>([]);
  const [selection, setSelection] = useState("");
  const [scope, setScope] = useState<"selected" | "matching">("selected");
  const [error, setError] = useState("");
  const scene = String(args.scenario ?? args.example ?? "default");
  const activeScene = useRef(scene);
  activeScene.current = scene;
  useChannel({
    [EVENTS.ELEMENTS]: (message: { storyId: string; scene: string; elements: NestedElement[] }) => {
      if (message.storyId === story.id && message.scene === activeScene.current && Array.isArray(message.elements)) setElements(message.elements.slice(0, 200));
    },
    [EVENTS.ELEMENT_PICK]: (message: { storyId: string; id: string }) => {
      if (message.storyId !== story.id) return;
      setSelection(message.id);
      setScope("selected");
      onPick();
    },
  }, [story.id, onPick]);
  useEffect(() => {
    setSelection("");
    setScope("selected");
    setElements([]);
    setError("");
    addons.getChannel().emit(EVENTS.REQUEST_ELEMENTS, { storyId: story.id });
  }, [story.id, scene]);
  useEffect(() => { addons.getChannel().emit(EVENTS.ELEMENT_SELECT, { storyId: story.id, id: selection }); }, [selection, story.id]);
  const element = elements.find(candidate => candidate.id === selection);
  const definition = element?.editable ? store.ctx.components.get(element.component) : undefined;
  const source = state.draft.stories?.[story.id]?.[ELEMENT_OVERRIDES_ARG] ?? args[ELEMENT_OVERRIDES_ARG];
  let scenes: ElementScenes = {};
  let parseError = "";
  try { scenes = readElementScenes(source); } catch (cause) { parseError = (cause as Error).message; }
  const commit = (next: ElementScenes) => {
    const serialized = JSON.stringify(next);
    const current = editableStoryArgs(args, story.argTypes ?? {});
    store.setStoryArgs(story.id, { ...current, [ELEMENT_OVERRIDES_ARG]: serialized });
    updateArgs({ [ELEMENT_OVERRIDES_ARG]: serialized });
    setError("");
  };
  const apply = (patch: Record<string, unknown>) => {
    if (!element || parseError) return;
    try { commit(patchElementScene(scenes, scene, element, elements, element.parent === "canvas" ? "selected" : scope, patch)); }
    catch (cause) { setError((cause as Error).message); }
  };
  const fields: Record<string, DesignerArgType> = definition ? Object.fromEntries(Object.entries(nestedElementControlArgTypes(definition.id, store.ctx)).map(([key, type]) => [key, {
    ...type,
    ...(element?.locked?.includes(key) ? { studioReadOnly: true, description: "Controlled by the parent component." } : {}),
    table: { ...type.table, category: definition.name },
  }])) : {};
  const overrides = element ? elementProperties(element, scenes[scene]) : {};
  const initial = element ? Object.fromEntries(Object.entries(element.values).filter(([key]) => !Object.hasOwn(overrides, key))) : {};
  const selectedFields = Object.fromEntries(Object.keys(fields).map(key => [key, element?.values[key]]));
  const selectorTypes: Record<string, DesignerArgType> = {
    element: { name: "Element", control: { type: "select", labels: { "": "Whole component", ...Object.fromEntries(elements.map(entry => [entry.id, entry.label])) } },
      options: ["", ...elements.map(entry => entry.id)], studioDropdown: true, studioFloatingDropdown: true, studioSearchableDropdown: elements.length > 6, table: { category: "Selection" } },
    ...(element?.editable && element.parent !== "canvas" ? { scope: { name: "Edit scope", control: { type: "inline-radio", labels: { selected: "Selected", matching: "Matching" } },
      options: ["selected", "matching"], studioDefaultValue: "selected", description: "Matching elements inside this composite only.", table: { category: "Selection" } } satisfies DesignerArgType } : {}),
  };
  return <DesignerSurface className="designer-nested-panel">
    {elements.length > 1 && <div className="designer-element-selector"><DesignerControls args={{ element: element?.id ?? "", scope }} initialArgs={{ element: "", scope: "selected" }} argTypes={selectorTypes}
      onChange={patch => {
        if (typeof patch.element === "string") { setSelection(patch.element); setScope("selected"); }
        if (patch.scope === "selected" || patch.scope === "matching") setScope(patch.scope);
      }} onReset={keys => { if (!keys || keys.includes("element")) setSelection(""); if (!keys || keys.includes("scope")) setScope("selected"); }}
      hideSearch hideCategoryHeadings hideResetAction /></div>}
    <div className="designer-element-inspector">{!element ? children : <DesignerSurface data-testid="nested-element-controls">
      {definition ? <DesignerControls args={selectedFields} initialArgs={initial} argTypes={fields} globals={globals}
        title={element.label} hideResetAction onChange={apply}
        onReset={keys => apply(Object.fromEntries((keys ?? Object.keys(overrides)).map(key => [key, undefined])))} />
        : <p className="designer-hint" role="status">Read-only: no registered primitive API.</p>}
      {(error || parseError) && <p className="designer-error" role="alert">{error || parseError}</p>}
      {definition && <div className="designer-panel-footer"><div className="designer-category-actions">
        <button className="designer-category-reset" type="button" onClick={() => {
          try { commit(readElementScenes(state.saved?.stories?.[story.id]?.[ELEMENT_OVERRIDES_ARG])); }
          catch (cause) { setError((cause as Error).message); }
        }}><UndoIcon aria-hidden="true" />Reset</button>
        <button className="designer-category-save" type="button" disabled={!state.dirty || state.issues.some(issue => issue.severity === "error")} onClick={() => store.save()}>Save changes</button>
      </div></div>}
    </DesignerSurface>}</div>
  </DesignerSurface>;
}