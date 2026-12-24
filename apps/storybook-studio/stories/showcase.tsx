import { useId, useMemo, type ReactNode } from "react";
import { compileTheme } from "@uxms/configuration-compiler";
import { useStudioRuntime } from "@uxms/components-react";

/** Docs eyebrow from a catalog title: "Studio/2 Primitives/Actions/Button" reads "Level 2 · Primitives · Actions". */
export function catalogEyebrow(title = ""): string {
  const [, level = "", ...rest] = title.split("/");
  if (level === "Archive") return "Archive";
  const match = level.match(/^(\d+) (.+)$/);
  const base = match ? `Level ${match[1]} · ${match[2]}` : level;
  return rest.length > 1 ? `${base} · ${rest[0]}` : base;
}

export function ComponentTokenCount({ componentId }: { componentId: string }) {
  const { context, configuration, themeId, mode, density, contrast, variableModes } = useStudioRuntime();
  const count = useMemo(() => {
    context.components.require(componentId);
    const result = compileTheme({ themeId, mode, density, contrast: contrast === "more" ? "more" : "standard",
      ...(variableModes ? { variableModes } : {}) }, configuration, context);
    return [...result.tokens.keys()].filter(path => path.startsWith(`component.${componentId}.`)).length;
  }, [context, configuration, themeId, mode, density, contrast, variableModes, componentId]);
  return <span className="foundation-token-count">{count} {count === 1 ? "token" : "tokens"}</span>;
}

export interface ShowcaseFact {
  label: string;
  value: ReactNode;
}

interface ShowcasePageProps {
  eyebrow: string;
  title: string;
  description?: string;
  headerMeta?: ReactNode;
  facts?: ShowcaseFact[];
  className?: string;
  children: ReactNode;
}

export function ShowcaseHeader({ eyebrow, title, description, headerMeta, facts = [], titleId }: Pick<ShowcasePageProps, "eyebrow" | "title" | "description" | "headerMeta" | "facts"> & { titleId?: string }) {
  return (
    <header className="showcase-hero" lang="en" dir="auto">
      {headerMeta ? <div className="showcase-hero__topline"><span className="showcase-eyebrow">{eyebrow}</span>{headerMeta}</div> : <span className="showcase-eyebrow">{eyebrow}</span>}
      <div className="showcase-hero__copy">
        <h1 id={titleId}>
          {title}<span className="showcase-dot" aria-hidden="true">.</span>
        </h1>
        {description && <p>{description}</p>}
      </div>
      {facts.length > 0 && (
        <dl className="showcase-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

/**
 * The shared documentation frame for every system shown in Studio. It borrows the editorial
 * hierarchy of the Solid showcase while its colours, type and spacing continue to resolve from
 * the active Studio theme. Storybook remains the only navigation and control surface.
 */
export function ShowcasePage({ eyebrow, title, description, headerMeta, facts, className, children }: ShowcasePageProps) {
  const titleId = useId();
  return (
    <main className={["showcase-page", className].filter(Boolean).join(" ")} aria-labelledby={titleId}>
      <ShowcaseHeader eyebrow={eyebrow} title={title} description={description} headerMeta={headerMeta} facts={facts} titleId={titleId} />
      <div className="showcase-page__content">{children}</div>
    </main>
  );
}

interface ShowcaseSectionProps {
  index?: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A numbered specimen section with one consistent title and metadata rhythm. */
export function ShowcaseSection({ index, title, description, meta, className, children }: ShowcaseSectionProps) {
  const titleId = useId();
  return (
    <section className={["showcase-section", className].filter(Boolean).join(" ")} aria-labelledby={titleId}>
      <header className="showcase-section__head" lang="en" dir="auto">
        <div className="showcase-section__title">
          {index && <span aria-hidden="true">{index}</span>}
          <h2 id={titleId}>{title}</h2>
        </div>
        {meta && <span className="showcase-section__meta">{meta}</span>}
        {description && <p>{description}</p>}
      </header>
      <div className="showcase-section__body">{children}</div>
    </section>
  );
}

export function ShowcasePrinciple({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <article className="showcase-principle">
      <span>{label}</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}
