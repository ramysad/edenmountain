import type { ComponentDefinition } from "@uxms/component-registry";
import { useStudioRuntime } from "@uxms/components-react";
import { Fragment } from "react";
import { Markdown } from "@storybook/addon-docs/blocks";

interface IndexEntry { id: string; title: string; type: string }
type PreviewGlobal = { __STORYBOOK_PREVIEW__?: { storyStoreValue?: { storyIndex?: { entries?: Record<string, IndexEntry> } } } };

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Docs page of a component in the Studio catalog, matched by its registry name; its Playground when it has no Docs yet. */
function docsHref(definition: ComponentDefinition): string | undefined {
  const entries = Object.values((globalThis as PreviewGlobal).__STORYBOOK_PREVIEW__?.storyStoreValue?.storyIndex?.entries ?? {});
  // "Wizard / multi-step flow" is catalogued as "Wizard"; "Create / edit form" as "Create and edit form".
  const names = new Set([definition.name, definition.name.split(" / ")[0]!, definition.name.replace(" / ", " and ")].map(normalize));
  const matches = entries.filter(item => item.title.startsWith("Studio/") && names.has(normalize(item.title.split("/").at(-1) ?? "")));
  const entry = matches.find(item => item.type === "docs") ?? matches.find(item => item.id.endsWith("--playground")) ?? matches[0];
  if (!entry) return undefined;
  let base = "/";
  try { base = (window.top?.location.pathname ?? "/").replace(/iframe\.html$/, ""); } catch { /* cross-origin manager: fall back to the root */ }
  return `${base}?path=/${entry.type === "docs" ? "docs" : "story"}/${entry.id}`;
}

function ComponentLinks({ definitions }: { definitions: readonly ComponentDefinition[] }) {
  return <>{definitions.map((definition, index) => {
    const href = docsHref(definition);
    return <Fragment key={definition.id}>
      {index > 0 ? ", " : null}
      {href ? <a href={href} target="_top">{definition.name}</a> : definition.name}
    </Fragment>;
  })}</>;
}

/**
 * "Built with" lists the registry components this one renders (edits to them flow in); "Used in" is the reverse
 * lookup (edits here reach them). Both come from `ComponentDefinition.composes`, kept in sync with source by
 * components-react's composition test. `note` records parts deliberately kept native, with the reason.
 */
export function RelatedComponents({ componentId, note }: { componentId: string; note?: string }) {
  const { context } = useStudioRuntime();
  const definition = context.components.require(componentId);
  const all = context.components.list();
  const builtWith = (definition.composes ?? []).flatMap(id => context.components.get(id) ?? []);
  const usedIn = all.filter(item => item.composes?.includes(componentId)).sort((a, b) => a.name.localeCompare(b.name));
  const name = definition.name;
  return <>
    <Markdown>{"## Related components"}</Markdown>
    {builtWith.length || usedIn.length
      ? <div className="component-docs-reference" role="region" aria-label={`${name} related components`} tabIndex={0}>
        <table className="related-components">
          <thead><tr><th scope="col">Relationship</th><th scope="col">Components</th></tr></thead>
          <tbody>
            {builtWith.length ? <tr>
              <th scope="row">Built with<span>Edits to {builtWith.length > 1 ? "these components" : "this component"} also change {name}.</span></th>
              <td><ComponentLinks definitions={builtWith} /></td>
            </tr> : null}
            {usedIn.length ? <tr>
              <th scope="row">Used in<span>Edits to {name} also change {usedIn.length > 1 ? `these ${usedIn.length} components` : "this component"}.</span></th>
              <td><ComponentLinks definitions={usedIn} /></td>
            </tr> : null}
          </tbody>
        </table>
      </div>
      : <Markdown>{`${name} does not render other registry components, and none render it: its edits stay local.`}</Markdown>}
    {note ? <Markdown>{note}</Markdown> : null}
  </>;
}
