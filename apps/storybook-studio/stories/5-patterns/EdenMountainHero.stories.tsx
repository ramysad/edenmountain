import type { Meta, StoryObj } from "@storybook/react";
import type { ComponentProps, CSSProperties } from "react";
import { EdenMainNavigation } from "@uxms/components-react";
import { TemplateCanvas } from "../6-templates/template-support.js";
import { EdenMountainHero } from "./eden-mountain-hero/EdenMountainHero.js";

const meta = {
  title: "Studio/5 Patterns/Eden Mountain hero",
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    uxms: { system: "studio" },
    docs: {
      description: {
        component: "Mountain-to-map variants reveal a map and sequenced city markers on scroll. The digital landscape, also used on the homepage, uses the Eden Mountain artwork to shape a shimmering particle surface. Each city sends a small ripple through nearby dots that gently settles as the label fades in, and a second ripple as its dot fades away. The pointer lifts a local peak. All terrain is illustrative, not geographic elevation data. Reduced motion shows static scenes. Navigation is included as composition context.",
      },
    },
  },
  globals: { uxmsTheme: "eden-mountain" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const LOGO = new URL("../../../../src/assets/brand/logo-h.svg", import.meta.url).href;
const LOGO_MARK = new URL("../../../../src/assets/brand/logomark.svg", import.meta.url).href;
const FRAME: CSSProperties = {
  minBlockSize: "100vh",
  background: "var(--uxms-brand-accent-900)",
};

function HeroPatternPreview({ mapVariant, sceneVariant }: ComponentProps<typeof EdenMountainHero>) {
  return (
    <TemplateCanvas>
      <div id="top" className="eden-page eden-home" style={FRAME}>
        <EdenMainNavigation logoSrc={LOGO} logoMarkSrc={LOGO_MARK} />
        <EdenMountainHero mapVariant={mapVariant} sceneVariant={sceneVariant} />
      </div>
    </TemplateCanvas>
  );
}

export const Playground: Story = {
  name: "Playground",
  render: () => <HeroPatternPreview mapVariant="dotted" />,
};

export const PerspectiveMap: Story = {
  name: "Perspective map",
  render: () => <HeroPatternPreview mapVariant="perspective" />,
};

export const ContourMap: Story = {
  name: "Elevation lines",
  render: () => <HeroPatternPreview mapVariant="contour" />,
};

export const DigitalLandscape: Story = {
  name: "Digital landscape",
  render: () => <HeroPatternPreview sceneVariant="digital-landscape" />,
};
