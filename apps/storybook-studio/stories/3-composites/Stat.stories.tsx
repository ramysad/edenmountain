import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Grid, Stat, type StatProps } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, hiddenArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const COPY = {
  en: {
    users: "Monthly active users",
    conversion: "Conversion rate",
    load: "Median page load",
    errors: "Error rate",
    revenue: "Revenue",
    aov: "Average order value",
    vsMonth: "vs last month",
    vsWeek: "vs last week",
    seconds: "s",
    loading: "Loading",
    trendLabels: undefined,
  },
  ar: {
    users: "المستخدمون النشطون شهريًا",
    conversion: "معدل التحويل",
    load: "متوسط زمن التحميل",
    errors: "معدل الأخطاء",
    revenue: "الإيرادات",
    aov: "متوسط قيمة الطلب",
    vsMonth: "مقارنة بالشهر الماضي",
    vsWeek: "مقارنة بالأسبوع الماضي",
    seconds: "ث",
    loading: "جارٍ التحميل",
    trendLabels: { up: "ارتفع بمقدار", down: "انخفض بمقدار", flat: "تغيّر بمقدار" },
  },
} as const;

const STAT_CONTROLS = primitiveArgTypes("stat");
type StatArgs = StatProps & { sparkline?: boolean };

const meta: Meta<StatArgs> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Display/Card/Stats card",
  id: "studio-3-composites-stat",
  component: Stat,
  parameters: { uxms: { component: "stat" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer } },
  argTypes: {
    ...primitiveArgTypes("stat"),
    ...hiddenArgTypes("series", "value", "unit", "formatDelta", "trendLabels"),
    tone: { ...STAT_CONTROLS.tone, if: { arg: "sparkline", truthy: true } },
    sparkline: {
      name: "Sparkline",
      description: "Show the decorative trend line below the change (aria-hidden; the value and change carry the meaning).",
      control: { type: "boolean" },
      studioOrder: STAT_CONTROLS.tone!.studioOrder! - 0.5,
      table: { category: "Stat", defaultValue: { summary: "true" } },
    },
  },
  // A stat is a dashboard tile: shown at a tile width so the sparkline keeps its shape instead of flattening across the canvas.
  render: ({ sparkline, series, ...args }: StatArgs) => (
    <div style={{ inlineSize: "min(100%, 20rem)" }}>
      <Stat {...args} series={sparkline === false ? undefined : series} />
    </div>
  ),
  args: { ...(({
    ...schemaBooleanArgs("stat"),
    label: "Monthly active users",
    statValue: "12,480",
    delta: "8.2",
    trend: "up",
    comparison: "vs last month",
    series: [9800, 10150, 9900, 10700, 11200, 11050, 11900, 12480],
    sparkline: true,
  })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_DashboardRow: Story = {
  name: "Dashboard row",
  parameters: { controls: { include: ["size", "shape"] } },
  render: (args, { globals }) => {
    const copy = storyGlobals(globals).dir === "rtl" ? COPY.ar : COPY.en;
    const shared = { size: args.size, shape: args.shape, trendLabels: copy.trendLabels, loadingLabel: copy.loading };
    return (
      <Specimen title="Dashboard row" note="Each stat is a group named by its label. The change is shown with an arrow and colour and read as “increased by” or “decreased by”; for metrics where lower is better (invertTrend) a decrease is shown as good. Sparklines are decorative (aria-hidden) and mirror in RTL with the timeline; up and down arrows never mirror.">
        <Grid as="ul" minItemWidth="sm" gap="spacing.md" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          <li>
            <Stat {...shared} label={copy.users} value="12,480" delta={8.2} comparison={copy.vsMonth} series={[9800, 10150, 9900, 10700, 11200, 11050, 11900, 12480]} />
          </li>
          <li>
            <Stat {...shared} label={copy.conversion} value="3.4" unit="%" delta={-0.6} deltaUnit=" pts" comparison={copy.vsMonth} tone="tone.warning" series={[4.1, 4.0, 3.9, 4.0, 3.7, 3.6, 3.5, 3.4]} />
          </li>
          <li>
            <Stat {...shared} label={copy.load} value="1.2" unit={copy.seconds} delta={-18} invertTrend comparison={copy.vsWeek} tone="tone.success" series={[1.6, 1.55, 1.5, 1.45, 1.4, 1.3, 1.25, 1.2]} />
          </li>
          <li>
            <Stat {...shared} label={copy.errors} value="0.42" unit="%" delta={0.05} deltaUnit=" pts" invertTrend comparison={copy.vsWeek} tone="tone.danger" series={[0.3, 0.32, 0.31, 0.35, 0.37, 0.36, 0.4, 0.42]} />
          </li>
          <li>
            <Stat {...shared} label={copy.revenue} value="$48,200" delta={0} comparison={copy.vsMonth} tone="tone.neutral" series={[48100, 48300, 48150, 48200, 48250, 48180, 48220, 48200]} />
          </li>
          <li>
            <Stat {...shared} label={copy.aov} value="" loading />
          </li>
        </Grid>
      </Specimen>
    );
  },
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Dashboard row": __studioPreset_DashboardRow,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
