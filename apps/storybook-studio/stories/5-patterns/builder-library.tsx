import { builderAssetBase, builderServerUrl, createPatternNode, fetchPublishedLibrary, renderNodes, subscribePublished, type LibraryDocument, type PatternDocument } from "@uxms/builder-runtime";
import { EmptyState, useStudioRuntime } from "@uxms/components-react";
import { useEffect, useState } from "react";

/** Where Builder runs locally; the library is built there and published into this design system. */
export const BUILDER_URL = "http://127.0.0.1:6030/";

/**
 * The components and sections Builder published into the selected design system. They render
 * inside Studio's provider, so every value (color, type, spacing, shape) is the one Studio is
 * editing right now; Builder only supplies the structure. A new publish appears without a reload.
 */
export function BuilderLibrary() {
  const { context: ctx } = useStudioRuntime();
  const systemId = ctx.profile.id;
  const [library, setLibrary] = useState<LibraryDocument | null | undefined>();

  useEffect(() => {
    const baseUrl = builderServerUrl(typeof window !== "undefined" ? window.localStorage : undefined);
    if (!baseUrl) {
      setLibrary(null);
      return;
    }
    let cancelled = false;
    const load = () =>
      fetchPublishedLibrary(baseUrl, systemId)
        .then((published) => !cancelled && setLibrary(published ?? null))
        .catch(() => !cancelled && setLibrary(null));
    void load();
    const stop = subscribePublished(baseUrl, systemId, (channel) => channel === "library" && void load());
    return () => {
      cancelled = true;
      stop();
    };
  }, [systemId]);

  if (!library || !library.items.length) {
    return (
      <EmptyState
        lang="en"
        dir="auto"
        headingLevel="h2"
        title="No patterns yet"
        description="Patterns are built in Builder from this system’s components, then published here, where they render with the system’s live values. The earlier patterns are in Archive, under Patterns."
      />
    );
  }
  const components = library.items.filter((item) => item.kind === "component");
  const sections = library.items.filter((item) => item.kind === "section");
  const published = new Date(library.publishedAt);
  return (
    <div className="builder-library" lang="en" dir="auto">
      <p className="builder-library__meta">
        Published from Builder as v{library.version}
        {Number.isNaN(published.getTime()) ? "" : ` on ${published.toLocaleDateString(undefined, { dateStyle: "medium" })}`}
        {library.note ? ` · ${library.note}` : ""} ·{" "}
        <a href={BUILDER_URL} target="_blank" rel="noopener noreferrer">
          Open Builder
        </a>
      </p>
      {components.length ? <LibraryGroup title="Components" items={components} library={library} /> : null}
      {sections.length ? <LibraryGroup title="Sections" items={sections} library={library} /> : null}
    </div>
  );
}

function LibraryGroup({ title, items, library }: { title: string; items: readonly PatternDocument[]; library: LibraryDocument }) {
  const { context: ctx } = useStudioRuntime();
  // Uploaded images and videos are served by the same config server the library came from.
  const serverUrl = builderServerUrl(typeof window !== "undefined" ? window.localStorage : undefined);
  const assetBase = serverUrl ? builderAssetBase(serverUrl, ctx.profile.id) : undefined;
  return (
    <section className="builder-library__group" aria-labelledby={`builder-${title}`}>
      <h2 id={`builder-${title}`} className="builder-library__title">
        {title} ({items.length})
      </h2>
      {items.map((item) => {
        const previews = [{ id: "", name: "Base" }, ...item.api.variants];
        return (
          <article key={item.id} className="builder-library__item" aria-labelledby={`builder-item-${item.id}`}>
            <header className="builder-library__head">
              <h3 id={`builder-item-${item.id}`}>{item.name}</h3>
              <p>
                {item.category}
                {item.description ? ` · ${item.description}` : ""}
              </p>
              {item.api.props.length || item.api.slots.length ? (
                <p className="builder-library__api">
                  {[...item.api.props.map((prop) => prop.label), ...item.api.slots.map((slot) => `${slot.label} (slot)`)].join(" · ")}
                </p>
              ) : null}
            </header>
            <div className={item.kind === "component" ? "builder-library__variants" : "builder-library__section"}>
              {(item.kind === "component" ? previews : previews.slice(0, 1)).map((variant) => (
                <figure key={variant.id || "base"} className="builder-library__preview">
                  <div>{renderNodes([createPatternNode(item.id, variant.id ? { variant: variant.id } : {})], { ctx, patterns: library.items, ...(assetBase ? { assetBase } : {}) })}</div>
                  {item.kind === "component" ? <figcaption>{variant.name}</figcaption> : null}
                </figure>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}
