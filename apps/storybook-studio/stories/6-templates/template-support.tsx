import type { CSSProperties, ReactNode } from "react";

/**
 * Templates are whole pages, so their stories drop the canvas padding and fill the frame like a real page. The style
 * element is removed with the story.
 */
export function TemplateCanvas({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{".uxms-canvas:has(.template-canvas) { padding: 0; }"}</style>
      <div className="template-canvas">{children}</div>
    </>
  );
}

type RegionElement = "div" | "header" | "nav" | "footer" | "section";

const BOX: CSSProperties = {
  boxSizing: "border-box",
  display: "grid",
  alignContent: "start",
  gap: "var(--uxms-space-1)",
  minInlineSize: 0,
  padding: "var(--uxms-semantic-space-inset-sm)",
  border: "var(--uxms-semantic-border-width-strong) dashed var(--uxms-semantic-color-border-strong)",
  borderRadius: "var(--uxms-semantic-radius-surface)",
  background: "var(--uxms-semantic-color-surface-sunken)",
  color: "var(--uxms-semantic-color-text-primary)",
};
const NAME: CSSProperties = {
  margin: 0,
  color: "inherit",
  fontFamily: "var(--uxms-semantic-font-family-mono)",
  fontSize: "var(--uxms-semantic-font-size-sm)",
  fontWeight: "var(--uxms-semantic-font-weight-semibold)" as CSSProperties["fontWeight"],
  lineHeight: "var(--uxms-semantic-font-line-height-snug)",
  overflowWrap: "anywhere",
};
const NOTE: CSSProperties = {
  margin: 0,
  color: "var(--uxms-semantic-color-text-secondary)",
  fontSize: "var(--uxms-semantic-font-size-xs)",
  overflowWrap: "anywhere",
};

export interface RegionPlaceholderProps {
  /** Slot or region name shown in mono type, e.g. "header". */
  name: string;
  /** What belongs here and which landmark it becomes. */
  note?: string;
  /** Element to render: use header/nav/footer when the placeholder stands in for content that provides that landmark. */
  as?: RegionElement;
  /** Accessible name (needed for nav). */
  label?: string;
  /** Render the name as a heading, e.g. h1 for the main region so the page keeps one h1. */
  heading?: "h1" | "h2" | "h3";
  minBlockSize?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Dashed, labelled box that marks where a template slot renders. */
export function RegionPlaceholder({ name, note, as: Element = "div", label, heading, minBlockSize, style, children }: RegionPlaceholderProps) {
  const Title = heading ?? "p";
  return (
    <Element aria-label={label} className="template-region" style={{ ...BOX, minBlockSize, ...style }}>
      <Title style={NAME}>{name}</Title>
      {note && <p style={NOTE}>{note}</p>}
      {children}
    </Element>
  );
}
