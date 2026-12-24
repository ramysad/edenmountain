import { isStoryArgValue, type StoryArgs } from "@uxms/validation-engine";
import { canonicalJson } from "@uxms/configuration-compiler";

export interface EditableArgType {
  control?: unknown;
  table?: { disable?: boolean };
}

export function isControlEnabled(control: unknown): boolean {
  return Boolean(control) && !(typeof control === "object" && control !== null && "disable" in control && control.disable === true);
}

export function editableStoryArgs(args: Record<string, unknown>, types: Record<string, EditableArgType>): StoryArgs {
  const result: StoryArgs = {};
  for (const [key, value] of Object.entries(args)) {
    const type = types[key];
    if (isControlEnabled(type?.control) && !type?.table?.disable && !["__proto__", "prototype", "constructor"].includes(key) && isStoryArgValue(value)) result[key] = value;
  }
  return result;
}

/**
 * The latest editable args of a story for a palette edit. The store's draft is the one source of truth and is
 * current synchronously, so a rapid second edit never starts from Storybook `args` that have not caught up with the
 * first. Storybook's args seed the draft only until the story has an entry there.
 */
export function latestStoryArgs(stored: StoryArgs | undefined, args: Record<string, unknown>, types: Record<string, EditableArgType>): StoryArgs {
  return stored !== undefined ? { ...stored } : editableStoryArgs(args, types);
}

/** `patch` over `base`; an `undefined` value removes the key (Storybook deletes undefined args the same way). */
export function applyArgsPatch(base: StoryArgs, patch: Record<string, unknown>, types: Record<string, EditableArgType>): StoryArgs {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[key];
    else merged[key] = value;
  }
  return editableStoryArgs(merged, types);
}

/** Puts `keys` (all editable keys when omitted) back to the story's authored initial args, removing keys that have none. */
export function resetStoryArgs(base: StoryArgs, keys: readonly string[] | undefined, initial: Record<string, unknown>, types: Record<string, EditableArgType>): StoryArgs {
  const reset = keys ?? Object.keys(types);
  return applyArgsPatch(base, Object.fromEntries(reset.map((key) => [key, initial[key]])), types);
}

/**
 * Reconciles Storybook's instance state with revision state without echoing restored args back as edits.
 *
 * Storybook applies `updateArgs` patches in order but reports each intermediate state back late, so the sync keeps
 * a queue of the states it has asked for. A reported state found in the queue is an echo and never an edit, and a
 * patch is always computed against the last state asked for rather than the (possibly stale) reported args. Only a
 * state that matches neither is treated as a user edit and captured.
 */
export class StoryControlsSync {
  #started = false;
  #stored: string | undefined;
  #args = "";
  #inFlight: Array<{ serialized: string; target: Record<string, unknown> }> = [];
  /** Last state Storybook reported while requests are queued (the state before the first request until one is confirmed). */
  #confirmed: string | undefined;
  sync(args: Record<string, unknown>, initial: Record<string, unknown>, types: Record<string, EditableArgType>, stored: StoryArgs | undefined):
    { restore: Record<string, unknown> } | { capture: StoryArgs } | undefined {
    const snapshot = editableStoryArgs(args, types);
    const serialized = canonicalJson(snapshot);
    const saved = stored === undefined ? undefined : canonicalJson(stored);
    let echo = false;
    if (this.#inFlight.length) {
      // A report equal to the last confirmed state means "nothing newer applied yet", even when a queued request
      // happens to carry the same value, so the queue is only advanced by a state that differs from it.
      const index = serialized === this.#confirmed ? -1 : this.#inFlight.findIndex((entry) => entry.serialized === serialized);
      if (index >= 0) {
        this.#inFlight.splice(0, index + 1);
        this.#confirmed = serialized;
        echo = true;
      } else if (serialized === this.#confirmed) echo = true;
      else this.#inFlight = []; // a state we never asked for: a real edit, handled below
      if (!this.#inFlight.length) this.#confirmed = undefined;
    }
    if (!this.#started || saved !== this.#stored) {
      const restore = this.#started || stored !== undefined;
      this.#started = true;
      this.#stored = saved;
      this.#args = serialized;
      if (restore) {
        const target = { ...editableStoryArgs(initial, types), ...editableStoryArgs(stored ?? {}, types) };
        const targetSerialized = canonicalJson(target);
        const pending = this.#inFlight[this.#inFlight.length - 1]?.target;
        const base: Record<string, unknown> = pending ?? snapshot;
        this.#args = targetSerialized;
        const patch = Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(target)])]
          .filter((key) => canonicalJson(base[key]) !== canonicalJson(target[key]))
          .map((key) => [key, target[key]]));
        if (Object.keys(patch).length) {
          if (!this.#inFlight.length) this.#confirmed = serialized;
          this.#inFlight.push({ serialized: targetSerialized, target });
          return { restore: patch };
        }
      }
      return;
    }
    if (echo) return;
    if (serialized !== this.#args) {
      this.#args = serialized;
      this.#stored = serialized;
      return { capture: snapshot };
    }
  }
}

/**
 * Controls an example (preset) of a consolidated Playground shows: its `controls.include` list, plus the example
 * selector itself. `undefined` means the example declares no list and every control applies.
 */
export function exampleControlKeys(parameters: Record<string, unknown> | undefined, args: Record<string, unknown>): ReadonlySet<string> | undefined {
  const examples = parameters?.["studioExamples"] as Record<string, string[]> | undefined;
  const scenario = args["scenario"];
  const include = examples && typeof scenario === "string" ? examples[scenario] : undefined;
  return include ? new Set([...include, "scenario"]) : undefined;
}
