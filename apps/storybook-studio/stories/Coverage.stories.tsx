import { useMemo } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { useStudioConfiguration } from "@uxms/storybook-addon-studio/preview";
import { compileTheme } from "@uxms/configuration-compiler";
import { ICON_ALIASES } from "@uxms/icon-engine";
import { CHOICE_CATEGORIES, BREAKPOINTS, COLOR_MODES, DENSITIES } from "@uxms/token-registry";
import { argTypesFromSchema } from "@uxms/storybook-addon-studio";
import { COMPONENT_LEVELS } from "@uxms/component-registry";
import { studio, Specimen, storyGlobals } from "./support.js";

const meta = {
  title: "Studio/Quality/Coverage",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const levelOrder = COMPONENT_LEVELS.map((level) => level.id);
const components = studio.components.list().sort((a, b) => levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level) || a.name.localeCompare(b.name));
const levelLabel = (id: string) => COMPONENT_LEVELS.find((level) => level.id === id)?.label ?? id;
const byLevel = COMPONENT_LEVELS.map((level) => ({ ...level, items: components.filter((component) => component.level === level.id) }));
const componentMetrics = components.map((component) => {
  const generated = argTypesFromSchema(component.id, studio);
  const declared = component.properties.map((property) => property.property);
  return {
    component,
    propertyCount: declared.length,
    wiredCount: declared.filter((property) => Boolean(studio.properties.get(property) && generated[property])).length,
  };
});

const themeCases = studio.themes.flatMap((theme) =>
  COLOR_MODES.flatMap((mode) =>
    DENSITIES.map((density) => ({
      theme: theme.id,
      mode,
      density,
      issues: compileTheme({ themeId: theme.id, mode, density }, undefined, studio).issues,
    })),
  ),
);
const themeFailures = themeCases.filter((test) => test.issues.length > 0);

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="coverage__metric">
      <p className="coverage__label">{label}</p>
      <p className="coverage__value">{value}</p>
      <p className="coverage__detail">{detail}</p>
    </article>
  );
}

const MODE_LABELS: Record<string, string> = { light: "light", dark: "dark" };

/** Compiled token total for the toolbar's theme, mode and contrast with the active Studio configuration. */
function useTokenInventory(globals: Record<string, unknown>) {
  const g = storyGlobals(globals);
  const config = useStudioConfiguration();
  return useMemo(() => ({
    count: compileTheme({ themeId: g.theme, mode: g.mode, density: "comfortable", contrast: g.contrast === "more" ? "more" : "standard" }, config, studio).tokens.size,
    label: `${studio.themes.find((theme) => theme.id === g.theme)?.label ?? g.theme} · ${MODE_LABELS[g.mode] ?? g.mode}${g.contrast === "more" ? " · more contrast" : ""}${config ? " · active configuration" : ""}`,
  }), [g.theme, g.mode, g.contrast, config]);
}

function Evidence({ globals }: { globals: Record<string, unknown> }) {
  const tokens = useTokenInventory(globals);
  return (
    <Specimen
      title="Design coverage"
      note="An inventory of what the current registries and compiler can demonstrate. These counts are not release approval, visual QA, or accessibility certification."
    >
      <div className="coverage__grid" aria-label="Measured registry inventory">
        <Metric
          label="Registered components"
          value={String(components.length)}
          detail={byLevel.map((level) => `${level.label}: ${level.items.length}`).join(" · ")}
        />
        <Metric
          label="Foundation tokens"
          value={String(tokens.count)}
          detail={`Primitive, semantic and component tokens compiled for ${tokens.label}.`}
        />
        <Metric
          label="Properties wired to generated controls"
          value={`${componentMetrics.reduce((count, item) => count + item.wiredCount, 0)} / ${componentMetrics.reduce((count, item) => count + item.propertyCount, 0)}`}
          detail="Each component property has a shared registry definition and generated Storybook argType."
        />
        <Metric
          label="Theme compilation cases"
          value={`${themeCases.length - themeFailures.length} / ${themeCases.length}`}
          detail={`${studio.themes.length} themes × ${COLOR_MODES.length} modes × ${DENSITIES.length} densities; resolver issues: ${themeFailures.length}.`}
        />
        <Metric
          label="Approved choices"
          value={String(studio.choices.list().length)}
          detail={CHOICE_CATEGORIES.map((category) => `${category}: ${studio.choices.list(category).length}`).join(" · ")}
        />
        <Metric
          label="Recipes"
          value={String(studio.recipes.list().length)}
          detail={`${studio.recipes.list("card").length} Card recipes plus registered Button and Input recipes; all use the same component and resolver.`}
        />
        <Metric
          label="Typography registry"
          value={String(studio.fonts.list().length)}
          detail={`${studio.fonts.list().filter((font) => font.source.kind === "metadata-only").length} metadata-only fonts are not bundled and may not render.`}
        />
        <Metric
          label="Semantic icon aliases"
          value={String(ICON_ALIASES.length)}
          detail="Generated icon subset across the registered icon-pack adapters."
        />
        <Metric
          label="Responsive thresholds"
          value={String(BREAKPOINTS.length)}
          detail={BREAKPOINTS.map(({ id, minWidth }) => `${id} ${minWidth}px`).join(" · ")}
        />
      </div>

      <div className="coverage__components">
        <h3>Hierarchy</h3>
        <div className="coverage__table-wrap" tabIndex={0} role="region" aria-label="Components by hierarchy level">
          <table className="coverage__table">
            <thead>
              <tr><th scope="col">Level</th><th scope="col">Count</th><th scope="col">Components</th></tr>
            </thead>
            <tbody>
              {byLevel.map((level) => (
                <tr key={level.id}>
                  <th scope="row">{level.label}</th>
                  <td>{level.items.length}</td>
                  <td>{level.items.map((component) => component.name).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="coverage__components">
        <h3>Component registry detail</h3>
        {/* Focusable so keyboard users can scroll the table on narrow screens. */}
        <div className="coverage__table-wrap" tabIndex={0} role="region" aria-label="Component registry detail table">
          <table className="coverage__table">
            <thead>
              <tr>
                <th scope="col">Component</th>
                <th scope="col">Level</th>
                <th scope="col">Family</th>
                <th scope="col">Maturity</th>
                <th scope="col">Properties</th>
                <th scope="col">Variants</th>
                <th scope="col">Declared states</th>
                <th scope="col">Slots</th>
              </tr>
            </thead>
            <tbody>
              {componentMetrics.map(({ component, propertyCount, wiredCount }) => (
                <tr key={component.id}>
                  <th scope="row">{component.name}</th>
                  <td>{levelLabel(component.level)}</td>
                  <td>{component.family}</td>
                  <td>{component.status}</td>
                  <td>{wiredCount}/{propertyCount} wired</td>
                  <td>{component.variants.length}</td>
                  <td>{component.states.length}</td>
                  <td>{component.slots.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="coverage__caveat">
        Not measured here: production CSS tokenization percentage, manual interaction quality,
        full screen-reader conformance, cross-browser visual parity, external publishing, or
        server-side persistence. Those require separate evidence and release checks.
      </p>
    </Specimen>
  );
}

export const RegistryAndThemeEvidence: StoryObj = {
  name: "Registry and theme evidence",
  render: (_args, { globals }) => <Evidence globals={globals} />,
};
