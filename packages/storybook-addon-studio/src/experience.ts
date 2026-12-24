import { createContext, useContext, useEffect, useRef, useState } from "react";
import { CANVAS_ANNOTATIONS_KEY, CANVAS_GRID_KEY } from "./constants.js";
import { canonicalJson, type StudioContext } from "@uxms/configuration-compiler";
import type { StudioConfiguration, ValidationIssue } from "@uxms/validation-engine";
import { FOUNDATION_FIELDS } from "@uxms/token-registry";

/* Who is using the Studio and how much they want to see. ------------------------------------- */

export type StudioRole = "designer" | "developer" | "admin";
export type StudioLevel = "basic" | "advanced";

export const ROLES: Array<{ id: StudioRole; label: string; summary: string }> = [
  { id: "designer", label: "Designer", summary: "Brand, components and accessibility" },
  { id: "developer", label: "Developer", summary: "Tokens, code, QA and release" },
  { id: "admin", label: "Administrator", summary: "Everything, including registrations and approvals" },
];

export interface Experience {
  role: StudioRole;
  /** Advanced shows every module and expands "More options"; basic shows the essentials. */
  advanced: boolean;
}

/** Defaults to the full Studio so isolated module renders (tests, docs) show everything. */
export const ExperienceContext = createContext<Experience>({ role: "admin", advanced: true });
export const useExperience = () => useContext(ExperienceContext);

export function readPersistentState<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const stored = window.localStorage.getItem(key);
    return allowed.find(value => value === stored) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Like useState, persisted in localStorage; storage failures fall back to memory. */
export function usePersistentState<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => readPersistentState(key, fallback, allowed));
  const set = (next: T) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, next);
      window.dispatchEvent(new Event("uxms:persistent-state"));
    } catch {
      // Storage is optional; the value still applies for this session.
    }
  };
  useEffect(() => {
    const sync = () => {
      const stored = window.localStorage.getItem(key) as T | null;
      if (stored && allowed.includes(stored)) setValue(stored);
    };
    window.addEventListener("storage", sync);
    window.addEventListener("uxms:persistent-state", sync);
    return () => { window.removeEventListener("storage", sync); window.removeEventListener("uxms:persistent-state", sync); };
  }, [key]);
  return [value, set];
}

/** Composites, Complex components, Patterns (including archived patterns) and Templates gather many controls, so their categories collapse. */
export function hasCollapsibleControls(title: string | undefined): boolean {
  return /^Studio\/(?:[3-6] |Archive\/Patterns\/)/.test(title ?? "");
}

function readPersistentList(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** A persisted list of strings, kept in sync across panels and tabs like usePersistentState. */
export function usePersistentList(key: string): [readonly string[], (next: readonly string[]) => void] {
  const [value, setValue] = useState<readonly string[]>(() => readPersistentList(key));
  const set = (next: readonly string[]) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event("uxms:persistent-state"));
    } catch {
      // Storage is optional; the value still applies for this session.
    }
  };
  useEffect(() => {
    const sync = () => setValue(readPersistentList(key));
    window.addEventListener("storage", sync);
    window.addEventListener("uxms:persistent-state", sync);
    return () => { window.removeEventListener("storage", sync); window.removeEventListener("uxms:persistent-state", sync); };
  }, [key]);
  return [value, set];
}

export function useCanvasAnnotationPreference(enabled: unknown, onChange: (enabled: boolean) => void, active = true): void {
  const [saved, setSaved] = usePersistentState(CANVAS_ANNOTATIONS_KEY, "off", ["off", "on"]);
  const previous = useRef<{ global: boolean; saved: string }>();
  const pending = useRef<boolean>();
  useEffect(() => {
    if (!active || typeof enabled !== "boolean") return;
    if (pending.current !== undefined) {
      if (enabled !== pending.current) return;
      pending.current = undefined;
    }
    if (!previous.current || previous.current.global !== enabled) {
      const next = enabled ? "on" : "off";
      previous.current = { global: enabled, saved: next };
      if (saved !== next) setSaved(next);
    } else if (previous.current.saved !== saved) {
      const next = saved === "on";
      previous.current = { global: next, saved };
      if (enabled !== next) {
        pending.current = next;
        onChange(next);
      }
    }
  }, [active, enabled, saved, setSaved, onChange]);
}

/** Borrow the native Grid toggle while measuring, then restore its unrelated-story state. */
export function useCanvasGridPreference(enabled: boolean, onChange: ((enabled: boolean) => void) | undefined, active: boolean): "on" | "off" {
  const [saved, setSaved] = usePersistentState(CANVAS_GRID_KEY, "on", ["on", "off"]);
  const session = useRef<{ native: boolean; global: boolean; saved: string; pending?: boolean }>();
  const update = useRef(onChange);
  if (onChange) update.current = onChange;
  useEffect(() => {
    if (!active || !onChange) {
      const previous = session.current;
      session.current = undefined;
      if (previous) update.current?.(previous.native);
      return;
    }
    if (!session.current) {
      const next = saved === "on";
      session.current = { native: enabled, global: next, saved, pending: enabled !== next ? next : undefined };
      if (enabled !== next) onChange(next);
      return;
    }
    const previous = session.current;
    if (previous.pending !== undefined) {
      if (enabled !== previous.pending) return;
      previous.pending = undefined;
    }
    if (previous.global !== enabled) {
      const next = enabled ? "on" : "off";
      previous.global = enabled;
      previous.saved = next;
      if (saved !== next) setSaved(next);
    } else if (previous.saved !== saved) {
      const next = saved === "on";
      previous.global = next;
      previous.saved = saved;
      if (enabled !== next) {
        previous.pending = next;
        onChange(next);
      }
    }
  }, [active, enabled, saved, onChange, setSaved]);
  useEffect(() => () => {
    const previous = session.current;
    session.current = undefined;
    if (previous) update.current?.(previous.native);
  }, []);
  return saved;
}

/* Guided flow: four steps instead of sixteen modules. ----------------------------------------- */

export type StudioStep = "brand" | "components" | "check" | "release";

export const STEPS: Array<{ id: StudioStep; label: string; task: string; summary: string; start: string }> = [
  { id: "brand", label: "Brand", task: "Restyle my brand", summary: "Pick a starting look, then colour, type and shape.", start: "theme" },
  { id: "components", label: "Components", task: "Adjust a component", summary: "Change how one component looks and behaves everywhere.", start: "component" },
  { id: "check", label: "Check", task: "Check quality", summary: "Contrast, accessibility rules and validation.", start: "accessibility" },
  { id: "release", label: "Release", task: "Publish a release", summary: "Save, get approval, publish and export.", start: "release" },
];

export const START_MODULE = "start";

/* Unsaved changes in plain language. ---------------------------------------------------------- */

export interface ConfigurationChange {
  /** Dotted path into the configuration, e.g. `properties.components.button.shape`. */
  path: string;
  label: string;
  before: string;
  after: string;
}

const META_KEYS = new Set(["schemaVersion", "systemId", "profileVersion", "id", "revision", "updatedAt", "createdAt"]);
/** Subtrees compared as one change because their parts mean little on their own. */
const WHOLE_KEYS = new Set(["composition", "registry"]);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function leafDiff(base: unknown, draft: unknown, path: string[], out: string[][]) {
  if (isObject(base) || isObject(draft)) {
    const top = (path.length === 1 && WHOLE_KEYS.has(path[0]!)) || (path.length === 2 && (path[0] === "stories" || path[0] === "storyDocumentation"));
    if (!top && (isObject(base) || base === undefined) && (isObject(draft) || draft === undefined)) {
      const a = (base ?? {}) as Record<string, unknown>;
      const b = (draft ?? {}) as Record<string, unknown>;
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (path.length === 0 && META_KEYS.has(key)) continue;
        leafDiff(a[key], b[key], [...path, key], out);
      }
      return;
    }
  }
  if (canonicalJson(base) !== canonicalJson(draft)) out.push(path);
}

function describe(value: unknown, ctx: StudioContext): string {
  if (value === undefined) return "design value";
  if (typeof value === "string") return ctx.choices.get(value)?.label ?? ctx.fonts.get(value)?.label ?? value;
  if (typeof value === "boolean") return value ? "on" : "off";
  if (typeof value === "number") return String(value);
  return "edited";
}

const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function labelFor(path: string[], ctx: StudioContext): string {
  const property = (id: string) => ctx.properties.get(id)?.label ?? id;
  const component = (id: string) => ctx.components.get(id)?.name ?? id;
  const [root, a, b, c, d] = path;
  switch (root) {
    case "name":
      return "Configuration name";
    case "tokens":
      return ctx.slots.find((slot) => slot.id === a)?.label ?? a!;
    case "recipes":
      return `${component(a!)} recipe`;
    case "foundations": {
      const token = path.slice(1).join(".");
      return FOUNDATION_FIELDS.get(token)?.label ?? token;
    }
    case "spacing":
      return `Space ${a} multiplier`;
    case "composition":
      return "Layout composition";
    case "stories":
      return a ? `Story controls and content · ${a}` : "Story controls and content";
    case "storyDocumentation":
      return `Documentation · ${a ?? "Story"}`;
    case "registry":
      return "Registered values";
    case "typography":
      if (a === "scale") return b === "base" ? "Base text size" : "Type scale ratio";
      if (a === "fluid") return "Fluid text sizes";
      if (a === "roles") return `${titleCase(b ?? "")} text · ${c === "latin" ? "Latin font" : c === "arabic" ? "Arabic font" : c ?? ""}`;
      return "Typography";
    case "properties":
      if (a === "global") return `All components · ${property(b!)}`;
      if (a === "components") return `${component(b!)} · ${property(c!)}`;
      if (a === "breakpoints") return `${c === "global" ? "All components" : component(d!)} · ${property(c === "global" ? d! : path[5]!)} at ${b} and wider`;
      return "Properties";
    default:
      return path.join(" › ");
  }
}

function get(config: unknown, path: string[]): unknown {
  return path.reduce<unknown>((node, key) => (isObject(node) ? node[key] : undefined), config);
}

/** Every leaf that differs between the baseline (saved or defaults) and the draft, labelled for people. */
export function configurationChanges(base: StudioConfiguration, draft: StudioConfiguration, ctx: StudioContext): ConfigurationChange[] {
  const paths: string[][] = [];
  leafDiff(base, draft, [], paths);
  return paths.map((path) => ({
    path: path.join("."),
    label: labelFor(path, ctx),
    before: describe(get(base, path), ctx),
    after: describe(get(draft, path), ctx),
  }));
}

/* One-click fixes for validation issues. ------------------------------------------------------ */

export interface IssueFix {
  label: string;
  /** Dotted configuration path to clear back to the design value. */
  path: string;
}

/** Clearing the offending layer value is always safe: it returns to the approved design value. */
export function fixFor(issue: ValidationIssue, ctx: StudioContext): IssueFix | undefined {
  const path = issue.path;
  if (path === "spacing") return { label: "Reset spacing scale", path };
  if (/^(tokens|foundations|recipes|typography)\./.test(path) || /^properties\.(global|components|breakpoints)\./.test(path) || path === "composition" || path.startsWith("composition.")) {
    return { label: "Reset to design value", path: path.startsWith("composition") ? "composition" : path };
  }
  if (issue.code.startsWith("rule:") && ctx.components.get(path)) {
    return { label: `Reset ${ctx.components.get(path)!.name} settings`, path: `properties.components.${path}` };
  }
  return undefined;
}

/** Issues that belong to a module, so each module can show its own checks. */
export function issuesForModule(moduleId: string, issues: readonly ValidationIssue[], componentId: string): ValidationIssue[] {
  const match: Record<string, (i: ValidationIssue) => boolean> = {
    token: (i) => i.path.startsWith("tokens.") || i.path.startsWith("foundations") || i.path === "spacing" || i.path.startsWith("registry"),
    color: (i) => /^tokens\.(accent|neutral)/.test(i.path) || i.code.includes("contrast"),
    typography: (i) => i.path.startsWith("typography"),
    shape: (i) => /^tokens\..*shape/.test(i.path),
    surface: (i) => /^tokens\.(surface|brand-gradient|overlay)/.test(i.path),
    theme: (i) => i.path.startsWith("properties.global"),
    responsive: (i) => i.path.startsWith("properties.breakpoints"),
    layout: (i) => i.path.startsWith("composition"),
    recipe: (i) => i.path === `recipes.${componentId}`,
    component: (i) => i.path === componentId || i.path.startsWith(`properties.components.${componentId}`),
    interaction: (i) => i.path === componentId && i.code.startsWith("rule:"),
  };
  const test = match[moduleId];
  return test ? issues.filter(test) : [];
}
