import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addons } from "storybook/preview-api";
import { StudioInspectionProvider, type InspectionInstance, type StudioInspectionOptions } from "@uxms/components-react";
import type { PropertyValues } from "@uxms/property-registry";
import { EVENTS } from "./constants.js";
import { elementProperties, readElementScenes, type NestedElement } from "./nested-elements.js";

const marker = "--uxms-inspection-instance";
const readonlySelector = 'button,a[href],input,select,textarea,img,[role="button"],[role="switch"],[role="checkbox"],[role="radio"],.uxms-icon,h1,h2,h3,h4,h5,h6,solid-button,solid-input';

export function InspectionPreview({ storyId, scene, serialized, editing = false, children }: {
  storyId: string; scene: string; serialized: unknown; editing?: boolean; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const instances = useRef(new Map<string, InspectionInstance>());
  const nodes = useRef(new Map<string, HTMLElement>());
  const elements = useRef<NestedElement[]>([]);
  const selected = useRef("");
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const schedule = useRef<() => void>(() => {});
  const [bindings, setBindings] = useState<Record<string, NestedElement>>({});
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const scenes = useMemo(() => {
    try { return readElementScenes(serialized); } catch { return {}; }
  }, [serialized]);
  const overrides = useMemo(() => Object.fromEntries(Object.entries(bindings).map(([id, element]) => [id, elementProperties(element, scenes[scene]) as PropertyValues])), [bindings, scenes, scene]);
  const value = useMemo<StudioInspectionOptions>(() => ({
    overrides,
    onRegister(instance) { instances.current.set(instance.id, instance); schedule.current(); },
    onUnregister(id) { instances.current.delete(id); schedule.current(); },
  }), [overrides]);

  useEffect(() => {
    const channel = addons.getChannel();
    let frame: number | undefined;
    let disposed = false;
    let last = "";
    const documents = new Map<Document, () => void>();
    const paintSelection = () => {
      for (const [id, element] of nodes.current) {
        if (editingRef.current && id === selected.current) element.setAttribute("data-uxms-element-selected", "true");
        else element.removeAttribute("data-uxms-element-selected");
      }
    };
    const publish = () => channel.emit(EVENTS.ELEMENTS, { storyId, scene: sceneRef.current, elements: elements.current });
    const choose = (id: string, fromCanvas: boolean) => {
      selected.current = id;
      paintSelection();
      if (fromCanvas) channel.emit(EVENTS.ELEMENT_PICK, { storyId, id });
    };
    const click = (event: MouseEvent) => {
      if (!editingRef.current) return;
      const target = event.composedPath().find(candidate => (candidate as Element)?.nodeType === 1 && (candidate as Element).hasAttribute("data-uxms-element-id")) as HTMLElement | undefined;
      const entry = elements.current.find(candidate => candidate.id === target?.getAttribute("data-uxms-element-id"));
      if (!entry || entry.parent === "canvas") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      choose(entry.id, true);
    };
    const scan = () => {
      frame = undefined;
      if (disposed || !root.current) return;
      const next: NestedElement[] = [];
      const nextNodes = new Map<string, HTMLElement>();
      const nextBindings: Record<string, NestedElement> = {};
      const counts = new Map<string, number>();
      const seen = new Set<string>();
      const roots: Array<{ root: ParentNode; prefix: string }> = [{ root: root.current, prefix: "canvas" }];
      const attach = (document: Document) => {
        if (documents.has(document)) return;
        document.addEventListener("click", click, true);
        const style = document.createElement("style");
        style.textContent = '[data-uxms-element-selected="true"]{outline:2px solid Highlight!important;outline-offset:3px!important}';
        document.head.appendChild(style);
        documents.set(document, () => { document.removeEventListener("click", click, true); style.remove(); });
      };
      while (roots.length) {
        const scope = roots.shift()!;
        attach(scope.root.ownerDocument ?? scope.root as Document);
        for (const element of scope.root.querySelectorAll<HTMLElement>(`[style*="${marker}"],${readonlySelector}`)) {
          if (next.length >= 200) break;
          const runtimeId = element.style.getPropertyValue(marker).trim();
          const instance = instances.current.get(runtimeId);
          if (runtimeId && (!instance || seen.has(runtimeId))) continue;
          if (runtimeId) seen.add(runtimeId);
          const ancestor = element.parentElement?.closest<HTMLElement>("[data-uxms-element-id]");
          const parent = ancestor?.getAttribute("data-uxms-element-id") ?? scope.prefix;
          const component = instance?.component ?? (element.classList.contains("uxms-icon") ? "icon" : element.tagName.toLowerCase());
          const countKey = `${parent}|${component}`;
          const order = counts.get(countKey) ?? 0;
          counts.set(countKey, order + 1);
          const id = `${parent}/${component}:${order}`;
          const text = (element.getAttribute("aria-label") || instance?.values.label || element.textContent || component).toString().trim().replace(/\s+/g, " ").slice(0, 60);
          const entry: NestedElement = { id, component, parent, label: `${component.replaceAll("-", " ")} ${order + 1}: ${text}`, values: instance?.values ?? {}, editable: Boolean(instance) };
          entry.locked = [
            ...(instance?.authored.disabled === true ? ["disabled"] : []),
            ...(component === "button" && element.querySelector(".uxms-button__label")?.childElementCount ? ["label"] : []),
          ];
          element.setAttribute("data-uxms-element-id", id);
          next.push(entry);
          nextNodes.set(id, element);
          if (instance) nextBindings[runtimeId] = entry;
        }
        for (const element of scope.root.querySelectorAll<HTMLElement>("*")) {
          if (element.shadowRoot) roots.push({ root: element.shadowRoot, prefix: element.getAttribute("data-uxms-element-id") ?? scope.prefix });
          if (element.tagName === "IFRAME") {
            try {
              const iframe = element as HTMLIFrameElement;
              if (iframe.contentDocument?.body) roots.push({ root: iframe.contentDocument.body, prefix: `${scope.prefix}/frame` });
            } catch {}
          }
        }
      }
      elements.current = next;
      nodes.current = nextNodes;
      paintSelection();
      setBindings(previous => {
        const identity = (entries: Record<string, NestedElement>) => Object.entries(entries).map(([key, element]) => [key, element.id, element.parent, element.component]);
        return JSON.stringify(identity(previous)) === JSON.stringify(identity(nextBindings)) ? previous : nextBindings;
      });
      const signature = JSON.stringify([sceneRef.current, next]);
      if (signature !== last) { last = signature; publish(); }
    };
    const enqueue = () => { if (!disposed && frame === undefined) frame = requestAnimationFrame(scan); };
    schedule.current = enqueue;
    const select = (message: { storyId: string; id: string }) => { if (message.storyId === storyId) choose(message.id, false); };
    const request = () => { publish(); enqueue(); };
    channel.on(EVENTS.ELEMENT_SELECT, select);
    channel.on(EVENTS.REQUEST_ELEMENTS, request);
    const observer = new MutationObserver(enqueue);
    if (root.current) {
      observer.observe(root.current, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "aria-label", "disabled"] });
      root.current.addEventListener("load", enqueue, true);
    }
    enqueue();
    return () => {
      disposed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer.disconnect();
      root.current?.removeEventListener("load", enqueue, true);
      documents.forEach(dispose => dispose());
      channel.off(EVENTS.ELEMENT_SELECT, select);
      channel.off(EVENTS.REQUEST_ELEMENTS, request);
      for (const element of nodes.current.values()) { element.removeAttribute("data-uxms-element-id"); element.removeAttribute("data-uxms-element-selected"); }
    };
  }, [storyId]);
  useEffect(() => { selected.current = ""; schedule.current(); }, [scene]);
  useEffect(() => { schedule.current(); }, [serialized]);
  useEffect(() => { schedule.current(); }, [editing]);

  return <StudioInspectionProvider value={value}><div ref={root} data-uxms-editing={editing} style={{ display: "contents" }}>{children}</div></StudioInspectionProvider>;
}