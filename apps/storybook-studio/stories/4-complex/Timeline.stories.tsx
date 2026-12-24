import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";
import { presetPlayground } from "../preset-playground.js";
import type { Meta, StoryObj } from "@storybook/react";
import { Timeline, type TimelineEvent } from "@uxms/components-react";
import { Row, Specimen, schemaBooleanArgs, primitiveArgTypes, hiddenArgTypes } from "../support.js";

const meta = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/4 Complex components/Data and content/Timeline",
  id: "studio-4-complex-components-timeline",
  component: Timeline,
  parameters: { uxms: { component: "timeline" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("timeline"), ...hiddenArgTypes("locale", "timeZone") },
  args: { ...schemaBooleanArgs("timeline"), label: "Incident timeline", locale: "en-GB", timeZone: "UTC", headingLevel: "h2" },
} satisfies Meta<typeof Timeline>;
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

const DEPLOY: TimelineEvent[] = [
  { id: "d1", title: "Build started", time: "2026-10-29T08:00:00Z", icon: "action.refresh" },
  { id: "d2", title: "Tests passed", description: "1,284 tests in 6 min 12 s.", time: "2026-10-29T08:07:00Z", status: "success" },
  { id: "d3", title: "Canary at 5%", description: "Error budget burn 0.2×.", time: "2026-10-29T08:20:00Z" },
  { id: "d4", title: "Promoted to production", time: "2026-10-29T09:02:00Z", status: "success" },
];

 const __studioPreset_Incident: Story = {
  name: "Incident and deployment",
  parameters: { controls: { include: ["compact"] } },
  render: (args) => (
    <Specimen
      title="Incident and deployment timelines"
      note="An ordered list grouped under day headings. Each marker pairs a status icon with hidden status text (“Warning:”, “Error:”, “Success:”), so the status does not rely on colour; every time is a <time datetime> formatted for the locale, with the full date in its title."
    >
      <Row label="incident">
        <Timeline {...args} label="Checkout incident timeline" />
      </Row>
      <Row label="compact">
        <Timeline label="Release 2026.10.29 deployment" compact locale="en-GB" timeZone="UTC" headingLevel="h2" events={DEPLOY} />
      </Row>
      <Row label="arabic">
        <div lang="ar" dir="rtl">
          <Timeline
            label="الخط الزمني للنشر"
            locale="ar"
            timeZone="UTC"
            headingLevel="h2"
            compact
            statusLabels={{ success: "نجاح", warning: "تحذير", danger: "خطأ" }}
            events={[
              { id: "a1", title: "بدأ البناء", time: "2026-10-29T08:00:00Z" },
              { id: "a2", title: "نجحت الاختبارات", time: "2026-10-29T08:07:00Z", status: "success" },
              { id: "a3", title: "تحذير زمن الاستجابة", time: "2026-10-29T08:20:00Z", status: "warning" },
            ]}
          />
        </div>
      </Row>
    </Specimen>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Incident and deployment": __studioPreset_Incident,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
