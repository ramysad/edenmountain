import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ComponentDefinition } from "@uxms/component-registry";

const SOURCE = resolve(__dirname, "../src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Body of `export function Name` / `export const Name`, up to the next top-level export. */
function exportBody(source: string, name: string): string | undefined {
  const start = source.search(new RegExp(`export (?:function|const) ${name}\\b`));
  if (start < 0) return undefined;
  const next = source.slice(start + 1).search(/\nexport /);
  return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
}

/** Body of a top-level helper component (exported or not), up to the next top-level declaration. */
function helperBody(source: string, name: string): string | undefined {
  const start = source.search(new RegExp(`^(?:export )?(?:function|const) ${name}\\b`, "m"));
  if (start < 0) return undefined;
  const next = source.slice(start + 1).search(/\n(?:export |function |const |interface |type )/);
  return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
}

/** Registry ids each component renders, read from its components-react source. */
export function deriveComposition(definitions: readonly ComponentDefinition[]): Map<string, string[]> {
  const byExport = new Map(definitions.map((definition) => [definition.reactExport, definition.id]));
  const sources = sourceFiles(SOURCE).map((file) => readFileSync(file, "utf8"));
  const result = new Map<string, string[]>();
  for (const definition of definitions) {
    const body = sources.map((source) => exportBody(source, definition.reactExport)).find(Boolean) ?? "";
    const used = new Set<string>();
    // Follow internal helper components (for example FeedbackActions) so registry parts they render count.
    const seen = new Set<string>();
    const ids = new Set(definitions.map((entry) => entry.id));
    const visit = (text: string) => {
      // Decorative faces (Card's call to action) render another component's design through its props.
      for (const call of text.matchAll(/useComponentProps\(([^,]+),/g)) {
        for (const match of call[1]!.matchAll(/"([a-z-]+)"/g)) {
          if (ids.has(match[1]!) && match[1] !== definition.id) used.add(match[1]!);
        }
      }
      for (const match of text.matchAll(/<([A-Z]\w*)[\s/>]/g)) {
        const tag = match[1]!;
        const id = byExport.get(tag);
        if (id) {
          if (id !== definition.id) used.add(id);
        } else if (!seen.has(tag)) {
          seen.add(tag);
          const helper = sources.map((source) => helperBody(source, tag)).find(Boolean);
          if (helper) visit(helper);
        }
      }
    };
    visit(body);
    result.set(definition.id, [...used].sort());
  }
  return result;
}
