import type { StudioContext } from "@uxms/configuration-compiler";
import type { ChoiceCategory } from "@uxms/token-registry";
import type { ResolveResult } from "@uxms/token-resolver";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { useMemo } from "react";
import { STUDIO_URL } from "../model/docs.js";
import type { LinkState } from "../model/persistence.js";
import { choicePreview } from "./previews.js";
import { Glyph, Preview } from "./ui.js";

const CATEGORIES: ReadonlyArray<{ id: ChoiceCategory; label: string }> = [
  { id: "tone", label: "Tones" },
  { id: "surface", label: "Surfaces" },
  { id: "spacing", label: "Spacing" },
  { id: "shape", label: "Corners" },
  { id: "elevation", label: "Elevation" },
  { id: "border", label: "Borders" },
];

/**
 * The design system Builder is linked to, read-only. Values belong to the design system: they are
 * changed in Studio and reach Builder live. Builder adds structure (components, sections, pages)
 * and publishes it back into the system.
 */
export function SystemPanel({ ctx, systemLabel, themeLabel, link, configuration, compiled }: { ctx: StudioContext; systemLabel: string; themeLabel: string; link: LinkState; configuration: StudioConfiguration; compiled: ResolveResult }) {
  const groups = useMemo(
    () =>
      CATEGORIES.flatMap((category) => {
        let choices: ReturnType<StudioContext["choices"]["list"]> = [];
        try {
          choices = ctx.choices.list(category.id);
        } catch {
          choices = [];
        }
        return choices.length ? [{ ...category, choices: choices.slice(0, 18) }] : [];
      }),
    [ctx],
  );
  const linked = link === "live";
  return (
    <div className="ed-panel">
      <div className="ed-panel__scroll">
        <section className="ed-library" aria-labelledby="system-link">
          <h3 id="system-link" className="ed-library__title">
            {systemLabel}
            <span className="ed-library__description">{themeLabel} · configuration revision {configuration.revision ?? 0}</span>
          </h3>
          <ol className="ed-flow">
            <li>
              <Glyph name="palette" size={14} />
              <span><strong>Values live in the design system.</strong> Colors, type, spacing, corners and motion are changed in Studio. {linked ? "Builder is linked: Studio edits restyle every page here immediately." : "Start the config server to see Studio edits here immediately."}</span>
            </li>
            <li>
              <Glyph name="component" size={14} />
              <span><strong>Builder adds structure.</strong> Components, sections and pages are built from the system’s primitives and components, and only reference its values.</span>
            </li>
            <li>
              <Glyph name="upload" size={14} />
              <span><strong>Publish sends it back.</strong> The library appears in Studio under 5 Patterns; the site publishes your pages. Both keep a version history.</span>
            </li>
          </ol>
          <a className="ed-button" href={STUDIO_URL} target="_blank" rel="noopener noreferrer">
            <Glyph name="external-link" size={14} /> Change values in Studio
          </a>
        </section>
        {groups.map((group) => (
          <section key={group.id} className="ed-library" aria-labelledby={`system-${group.id}`}>
            <h3 id={`system-${group.id}`} className="ed-library__title">{group.label}</h3>
            <ul className="ed-swatches" aria-label={`${group.label} in ${systemLabel}`}>
              {group.choices.map((choice) => {
                const preview = choicePreview(choice, compiled);
                return (
                  <li key={choice.id} className="ed-swatch" title={`${choice.label} · ${choice.id}`}>
                    {preview ? <Preview preview={preview} /> : <span className="ed-preview" aria-hidden="true" />}
                    <span className="ed-swatch__label">{choice.label}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
