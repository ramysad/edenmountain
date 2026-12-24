import { useId, useMemo, useState, type PropsWithChildren, type ReactNode } from "react";
import { DocsContainer, Source, type DocsContainerProps } from "@storybook/addon-docs/blocks";
import { create } from "storybook/theming";
import { Icon } from "@uxms/components-react";
import { MeasurementCanvas, StudioDocsProvider, readStudioGlobals } from "@uxms/storybook-addon-studio/preview";

/** Docs container that paints the whole page with the Studio system's own surfaces, text and type. */
export function StudioDocsContainer({ context, children, ...props }: PropsWithChildren<DocsContainerProps>) {
  const globals = context.getStoryContext(context.storyById()).globals;
  // Storybook's own blocks (ArgTypes, Source) follow the same light/dark mode and fonts as the Studio surfaces around them.
  const theme = useMemo(() => create({
    base: readStudioGlobals(globals).mode === "dark" ? "dark" : "light",
    fontBase: "var(--uxms-semantic-font-family-body)", fontCode: "var(--uxms-semantic-font-family-mono)",
  }), [globals]);
  return <StudioDocsProvider globals={globals} className="studio-docs">
    <DocsContainer context={context} {...props} theme={theme}>{children}</DocsContainer>
  </StudioDocsProvider>;
}

/** Docs pages and their previews render with the System intent; Playground keeps the designer's own Intent choice. */
export const DOCS_COLOR_INTENT = "system" as const;

export interface DocsPreviewView { grid: "on" | "off"; annotations: boolean }

/** One Docs preview window: a live example with its caption and its own Grid, Measure and Code toggles. */
export function DocsPreviewWindow({ label, description, code, children }: {
  label: string; description?: string; code: string; children: (view: DocsPreviewView) => ReactNode;
}) {
  const [codeOpen, setCodeOpen] = useState(false);
  const [grid, setGrid] = useState(false);
  const [annotations, setAnnotations] = useState(false);
  const id = useId();
  return <section className="component-docs-preview" aria-label={`${label} preview`}>
    {/* sb-unstyled keeps Storybook's Docs typography off the component, so previews render its own foundations. */}
    <div className="component-docs-preview__canvas sb-unstyled">{children({ grid: grid ? "on" : "off", annotations })}</div>
    <div className="component-docs-preview__bar sb-unstyled">
      <span className="component-docs-preview__label" title={description ? `${label} · ${description}` : label}>
        <strong>{label}</strong>{description ? <span> · {description}</span> : null}
      </span>
      <span className="component-docs-preview__actions">
        <button type="button" className="component-docs-preview__action" aria-pressed={grid} aria-label="Grid" title={grid ? "Hide grid" : "Show grid"}
          onClick={() => setGrid(value => !value)}><Icon name="lucide:grid-3x3" size="14px" /></button>
        <button type="button" className="component-docs-preview__action" aria-pressed={annotations} aria-label="Measure" title={annotations ? "Hide measurements" : "Show measurements"}
          onClick={() => setAnnotations(value => !value)}><Icon name="lucide:ruler" size="14px" /></button>
        <button type="button" className="component-docs-preview__action" aria-expanded={codeOpen} aria-controls={id} title={codeOpen ? "Hide code" : "Show code"}
          onClick={() => setCodeOpen(value => !value)}><Icon name="lucide:code" size="14px" /><span>Code</span></button>
      </span>
    </div>
    <div id={id} className="component-docs-preview__code" hidden={!codeOpen}>
      {codeOpen ? <Source dark language="tsx" code={code} /> : null}
    </div>
  </section>;
}

/** The measurement canvas a Docs window toggles: one component root inside a plain sizing wrapper. */
export function DocsMeasuredPreview({ target, parts, direction, view, children }: {
  target: string; parts?: Array<{ selector: string; label: string }>; direction?: "ltr" | "rtl"; view: DocsPreviewView; children: ReactNode;
}) {
  return <MeasurementCanvas target={target} parts={parts} direction={direction} grid={view.grid} annotations={view.annotations}>
    <div className="uxms-motion-frame">{children}</div>
  </MeasurementCanvas>;
}
