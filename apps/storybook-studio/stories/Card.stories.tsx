import { presetPlayground } from "./preset-playground.js";
import { PrimitiveDocsPage } from "./primitive-docs.js";
import { StudioDocsContainer } from "./docs-preview.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Card, Stat } from "@uxms/components-react";
import { Specimen, copyFor, primitiveArgTypes, schemaBooleanArgs, studio } from "./support.js";

const cardRecipes = studio.recipes.list("card");

const meta = {
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-card",
  component: Card,
  tags: ["autodocs"],
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows", relatedNote: "The title link stays a native anchor stretched over the card, so the whole card is one click target without nesting interactive elements; Link would add underline and colour rules that the card title does not use." }, uxms: { component: "card" } },
  argTypes: {
    ...primitiveArgTypes("card"),
    recipe: {
      name: "Recipe",
      options: ["", ...cardRecipes.map((recipe) => recipe.id)],
      control: { type: "select", labels: Object.fromEntries([["", "None"], ...cardRecipes.map((recipe) => [recipe.id, recipe.label])]) },
      table: { category: "Recipe" },
    },
    title: { control: false },
    href: { control: "text", if: { arg: "interactive", truthy: true }, table: { category: "Behaviour" } },
  },
  // `media: true` is explicit so the media-dependent controls (fill, overlay, opacity) are visible.
  args: { ...schemaBooleanArgs("card"), media: true, title: "Designing for every reading direction", ctaLabel: "Learn more" },
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <div style={{ maxInlineSize: args.orientation === "horizontal" ? 720 : 380 }}>
        <Card
          {...args}
          eyebrow={copy.cardEyebrow}
          title={copy.cardTitle}
          href={args.interactive ? (args.href ?? "#demo") : undefined}
          // The seeded English label follows the story locale until the designer types their own.
          ctaLabel={args.ctaLabel === undefined || args.ctaLabel === "Learn more" ? copy.learn : args.ctaLabel}
          actions={<Button appearance="outline" size="sm" label={copy.learn} iconEnd="action.arrow-forward" />}
        >
          {copy.cardBody}
        </Card>
      </div>
    );
  },
};

 const __studioPreset_Recipes: Story = {
  parameters: { controls: { include: ["shape", "overlayOpacity"] } },
  render: (args, { globals }) => {
    const copy = copyFor(globals);
    return (
      <Specimen title="Recipes" note="Recipes are named, reusable property bundles; instance values still win.">
        <div className="specimen__grid">
          {cardRecipes.map((recipe) => (
            <Card
              key={recipe.id}
              {...args}
              recipe={recipe.id}
              media={undefined}
              interactive={undefined}
              href={recipe.id === "card.interactive" ? "#card-recipe" : undefined}
              actions={recipe.id === "card.interactive" ? undefined : <Button appearance="outline" size="sm" label={copy.learn} />}
              eyebrow={recipe.id}
              title={recipe.label}
              lang="en"
              dir="auto"
            >
              {recipe.description}
            </Card>
          ))}
        </div>
      </Specimen>
    );
  },
};

 const __studioPreset_OverlayOpacity: Story = {
  name: "Overlay opacity steps",
  parameters: { controls: { include: ["overlay", "mediaFill"] } },
  render: (args) => (
    <Specimen title="Overlay opacity" note="Approved 10% steps from the opacity scale; no arbitrary values.">
      <div className="specimen__grid specimen__grid--steps">
        {[0, 20, 40, 60, 80, 100].map((step) => (
          <Card key={step} {...args} overlayOpacity={step} padding="spacing.sm" title={`${step}%`} />
        ))}
      </div>
    </Specimen>
  ),
};

 const __studioPreset_MotionAndStates: Story = {
  name: "Motion and states",
  parameters: { controls: { include: ["shape", "surface"] } },
  render: (args) => (
    <Specimen title="Motion presets" note="Each preset uses approved duration and easing tokens. Reduced motion (toolbar or OS) removes every animation.">
      <div className="specimen__grid specimen__grid--steps">
        {studio.choices.list("motion").map((choice) => (
          <Card key={choice.id} {...args} media={false} interactive={false} padding="spacing.sm" motion={choice.id} eyebrow={choice.tokens["duration"]?.replace("semantic.motion.duration.", "")} title={choice.label}>
            {choice.description}
          </Card>
        ))}
      </div>
      <div className="specimen__grid" style={{ marginBlockStart: "1.5rem" }}>
        <Card {...args} media={false} interactive={false} selected eyebrow="Selected" title="Announced after the title">
          Accent outline plus visually hidden text for assistive technology.
        </Card>
        <Card {...args} media={false} interactive={false} expandable motion="motion.expand" eyebrow="Expandable" title="Disclosure body">
          The button exposes aria-expanded and aria-controls; the body unfolds with the card's motion timing.
        </Card>
        <Card {...args} media={false} interactive={false} dragging eyebrow="Dragging" title="Lifted while moving">
          High elevation and a slight tilt; the tilt is removed under reduced motion.
        </Card>
      </div>
      <div style={{ display: "flex", gap: "0.5rem", marginBlockStart: "1.5rem" }} role="group" aria-label="Text style">
        <Button toggle selected appearance="outline" label="Bold" />
        <Button toggle appearance="outline" label="Italic" />
      </div>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Recipes": __studioPreset_Recipes,
  "Overlay opacity steps": __studioPreset_OverlayOpacity,
  "Motion and states": __studioPreset_MotionAndStates,
  "Eden Mountain editorial": {
    globals: { uxmsTheme: "eden-mountain" },
    render: () => (
      <Specimen title="Eden Mountain editorial" note="Opt-in Eden styling: borderless metrics and optional green frosted-glass Cards with soft gradient edges and pill actions. Other themes retain their defaults.">
        <div className="eden-page eden-editorial" style={{ display: "grid", gap: "1.5rem", padding: "2rem", borderRadius: "1rem" }}>
          <Stat label="ENORs Listed" value="308" delta="" comparison="" />
          <Card surface="surface.glass" media mediaAspect="16:9" interactive href="#eden-card-example" ctaVariant="secondary" ctaLabel="Find out more" eyebrow="FOR SELLERS" title="Transform unused assets into capital">
            Enterprise Non-Operating Rights.
          </Card>
          <Button label="Browse ENORs" />
        </div>
      </Specimen>
    ),
  },
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
