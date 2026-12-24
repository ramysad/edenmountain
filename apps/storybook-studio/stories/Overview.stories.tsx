import type { Meta, StoryObj } from "@storybook/react";
import { Button, Card, Input } from "@uxms/components-react";
import { copyFor, studio } from "./support.js";
import { ShowcasePage, ShowcasePrinciple, ShowcaseSection } from "./showcase.js";

/**
 * The first vertical slice: Card, Button and Input rendered together. Theme, mode, density,
 * direction and motion come from the toolbar; colour, shape, elevation and overlay opacity come
 * from the Studio panel's global token slots, so one change updates all three components.
 */
const meta = {
  title: "Studio/Overview",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

export const VerticalSlice: StoryObj = {
  name: "Vertical slice",
  render: (_args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <ShowcasePage
        eyebrow="UX/UI Master Studio / System overview"
        title="One studio. Every system"
        description="A token-driven foundation where brand decisions, reusable recipes and production components resolve through one controlled model."
        facts={[
          { label: "Production components", value: String(studio.components.list().length).padStart(2, "0") },
          { label: "Registered recipes", value: String(studio.recipes.list().length).padStart(2, "0") },
          { label: "Resolution layers", value: "06" },
        ]}
      >
        <ShowcaseSection
          index="01"
          title="A working vertical slice"
          description="Card, Input and Button inherit the same live theme, density, direction and authored configuration."
          meta="Card / Input / Button"
        >
          <div className="showcase-stage">
            <div className="slice" data-testid="slice">
              <Card data-testid="slice-card" eyebrow={copy.cardEyebrow} title={copy.cardTitle} media>
                {copy.cardBody}
              </Card>
              <form className="slice__form" aria-label="Demo form" onSubmit={(event) => event.preventDefault()}>
                <Input data-testid="slice-input" label={copy.email} description={copy.emailHelp} inputType="email" iconStart="object.mail" placeholder="name@example.com" />
                <div className="slice__actions">
                  <Button data-testid="slice-button" type="submit" label={copy.continue} iconEnd="action.arrow-forward" />
                  <Button appearance="ghost" tone="tone.neutral" label={copy.save} />
                </div>
                <p className="slice__note">Demonstration only — nothing is submitted or stored.</p>
              </form>
            </div>
          </div>
        </ShowcaseSection>

        <ShowcaseSection
          index="02"
          title="How decisions travel"
          description="Every visual choice remains inspectable from registered input to rendered component."
          meta="Source → resolution → output"
        >
          <div className="showcase-principles">
            <ShowcasePrinciple label="01 / Foundation" title="Registered tokens">
              Primitive values become semantic roles. Themes and modes remap those roles without changing component code.
            </ShowcasePrinciple>
            <ShowcasePrinciple label="02 / Intent" title="Named recipes">
              Approved property bundles express repeatable design intent while instance values retain final precedence.
            </ShowcasePrinciple>
            <ShowcasePrinciple label="03 / Evidence" title="Visible validation">
              Typed registries, compatibility rules and provenance make each supported decision reviewable and exportable.
            </ShowcasePrinciple>
          </div>
        </ShowcaseSection>
      </ShowcasePage>
    );
  },
};
