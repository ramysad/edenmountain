import { Fragment } from "react";
import { docBlocks, docInline, type Docs } from "../model/docs.js";
import { Glyph } from "./ui.js";

function Inline({ text }: { text: string }) {
  return (
    <>
      {docInline(text).map((span, index) =>
        span.kind === "code" ? <code key={index}>{span.text}</code>
        : span.kind === "strong" ? <strong key={index}>{span.text}</strong>
        : span.kind === "link" ? <a key={index} href={span.href} target="_blank" rel="noopener noreferrer">{span.text}</a>
        : <Fragment key={index}>{span.text}</Fragment>,
      )}
    </>
  );
}

function DocText({ text }: { text: string }) {
  return (
    <>
      {docBlocks(text).map((block, index) =>
        block.kind === "list" ? (
          <ul key={index}>
            {block.items.map((item, itemIndex) => <li key={itemIndex}><Inline text={item} /></li>)}
          </ul>
        ) : (
          <p key={index} className={block.kind === "heading" ? "ed-docs__subhead" : undefined}><Inline text={block.text} /></p>
        ),
      )}
    </>
  );
}

/** The Studio's Documentation panel, read-only: Summary, Usage, Accessibility and Implementation notes. */
export function DocsPanel({ docs }: { docs: Docs }) {
  const edited = docs.sections.some((section) => section.edited);
  return (
    <div className="ed-docs" data-testid="builder-documentation">
      <p className="ed-docs__source">{docs.source}</p>
      {edited ? <p className="ed-note"><Glyph name="pencil" size={12} /> Includes text edited in Studio.</p> : null}
      {docs.sections.map((section) => (
        <section key={section.key} className="ed-docs__section" data-documentation-section={section.key}>
          <h3>{section.label}</h3>
          <DocText text={section.text || "No saved text in this section."} />
        </section>
      ))}
      {docs.properties.length ? (
        <details className="ed-docs__api">
          <summary>{docs.propertiesLabel} ({docs.properties.length})</summary>
          <dl>
            {docs.properties.map((property) => (
              <div key={property.key}>
                <dt>{property.name}<span>{property.summary}</span></dt>
                {property.description ? <dd>{property.description}</dd> : null}
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      {docs.docsUrl || docs.editUrl ? (
        <div className="ed-docs__links">
          {docs.docsUrl ? (
            <a className="ed-button" href={docs.docsUrl} target="_blank" rel="noopener noreferrer" data-tip="The component's Docs page in the Studio">
              <Glyph name="book-open" size={14} /> Studio docs<span className="ed-visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : null}
          {docs.editUrl ? (
            <a className="ed-button" href={docs.editUrl} target="_blank" rel="noopener noreferrer" data-tip="The Playground with its Documentation panel, where this text is edited for everyone">
              <Glyph name="pencil" size={14} /> Edit in Studio<span className="ed-visually-hidden"> (opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
