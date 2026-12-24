import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Banner, Inline, Link, Stack, type AlertStatus } from "@uxms/components-react";
import { Specimen, contentActions, primitiveArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const COPY = {
  en: {
    page: "Acme Analytics",
    nav: "Primary",
    links: ["Dashboard", "Reports", "Settings"],
    heading: "Quarterly overview",
    body: "Revenue, retention and support volume for every team, updated hourly.",
    banner: { title: "Planned maintenance on Saturday", description: "Reports are read-only from 02:00 to 04:00 UTC.", action: "See the status page" },
    dismiss: "Dismiss",
    statusLabels: undefined,
  },
  ar: {
    page: "أكمي للتحليلات",
    nav: "الرئيسية",
    links: ["لوحة التحكم", "التقارير", "الإعدادات"],
    heading: "نظرة ربع سنوية",
    body: "الإيرادات والاحتفاظ وحجم الدعم لكل فريق، تُحدَّث كل ساعة.",
    banner: { title: "صيانة مخططة يوم السبت", description: "ستكون التقارير للقراءة فقط من 02:00 إلى 04:00 بالتوقيت العالمي.", action: "صفحة الحالة" },
    dismiss: "إغلاق",
    statusLabels: { info: "معلومة", success: "نجاح", warning: "تحذير", error: "خطأ" },
  },
} as const;

const STATUS_COPY: Record<AlertStatus, { title: string; description: string; action: string }> = {
  info: { title: "New reporting dashboard", description: "Compare teams side by side and export any chart.", action: "Take the tour" },
  success: { title: "Your domain is verified", description: "Emails from reports@acme.example now reach inboxes.", action: "Send a test email" },
  warning: { title: "Your trial ends in 3 days", description: "Choose a plan to keep your dashboards and alerts.", action: "Compare plans" },
  error: { title: "Data sync paused", description: "We can't reach your warehouse. Numbers may be up to 6 hours old.", action: "Reconnect" },
};

const ACTIONS = contentActions({
  action: { name: "Action", description: "Label of the banner's one action: a Link that navigates, or a Button that acts on the page." },
});

const meta: Meta<typeof Banner> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Banner",
  id: "studio-3-composites-banner",
  component: Banner,
  parameters: {
    uxms: { component: "banner" },
    docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" },
  },
  argTypes: { ...primitiveArgTypes("banner"), ...ACTIONS.argTypes },
  args: {
    ...schemaBooleanArgs("banner"),
    title: "New reporting dashboard",
    description: "Compare teams side by side and export any chart.",
    ...ACTIONS.args({ action: { label: "Take the tour", href: "#tour" } }),
  },
  render: (args) => <Banner {...ACTIONS.apply(args)} />,
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

 const __studioPreset_OverPageHeader: Story = {
  name: "Over a page header",
  parameters: { controls: { include: ["alertStatus", "alertVariant", "dismissible", "sticky"] } },
  args: { alertStatus: "warning", dismissible: true },
  render: (raw, { globals }) => {
    const args = ACTIONS.apply(raw);
    const copy = storyGlobals(globals).dir === "rtl" ? COPY.ar : COPY.en;
    return (
      <Specimen title="Banner over a page header" note="The banner is the first thing in the layout: a region named by its title, so screen-reader users can find or skip it. Dismissing moves focus to the next control; whether to remember the choice is up to the onDismiss callback. Sticky banners stay in view inside the scroll container.">
        <div style={{ border: "1px solid var(--uxms-semantic-color-border-default)", borderRadius: "12px", overflow: "hidden" }}>
          <div tabIndex={0} role="region" aria-label="Page preview" style={{ maxBlockSize: "22rem", overflowY: "auto" }}>
            <Banner
              {...args}
              title={copy.banner.title}
              description={copy.banner.description}
              action={{ label: copy.banner.action, href: "#status" }}
              dismissLabel={copy.dismiss}
              statusLabels={copy.statusLabels}
            />
            <Inline justify="between" align="center" gap="spacing.md" style={{ padding: "12px 20px", borderBlockEnd: "1px solid var(--uxms-semantic-color-border-default)" }}>
              <strong>{copy.page}</strong>
              <nav aria-label={copy.nav}>
                <Inline as="ul" gap="spacing.md" style={{ margin: 0, padding: 0, listStyle: "none" }}>
                  {copy.links.map((label) => (
                    <li key={label}>
                      <Link href={`#${label}`} underline="hover" label={label} />
                    </li>
                  ))}
                </Inline>
              </nav>
            </Inline>
            <Stack gap="spacing.sm" style={{ padding: "20px" }}>
              <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-xl)" }}>{copy.heading}</h2>
              {Array.from({ length: 6 }, (_, index) => (
                <p key={index} style={{ margin: 0 }}>
                  {copy.body}
                </p>
              ))}
            </Stack>
          </div>
        </div>
      </Specimen>
    );
  },
};

 const __studioPreset_Statuses: Story = {
  parameters: { controls: { include: ["alertVariant", "dismissible"] } },
  render: (raw) => { const args = ACTIONS.apply(raw); return (
    <Specimen title="Banner statuses" note="Each status pairs an icon and a visually hidden status word with its colour. A link action navigates; a button action does something on the page. Banners wrap cleanly at 375px: the action drops below the text.">
      <Stack gap="spacing.md">
        {(Object.keys(STATUS_COPY) as AlertStatus[]).map((status, index) => (
          <Banner
            key={status}
            {...args}
            alertStatus={status}
            sticky={false}
            title={STATUS_COPY[status].title}
            description={STATUS_COPY[status].description}
            action={index % 2 === 0 ? { label: STATUS_COPY[status].action, href: `#${status}` } : { label: STATUS_COPY[status].action, onClick: () => undefined }}
          />
        ))}
        <Banner {...args} alertStatus="info" alertVariant="solid" sticky={false} dismissible title="We've updated our privacy notice" description="Here is what changed and why." action={{ label: "Read the notice", href: "#privacy" }} />
        <Banner {...args} alertStatus="error" alertVariant="outline" sticky={false} dismissible title="Two-factor authentication is off" description="Turn it on to protect your workspace." action={{ label: "Turn on", onClick: () => undefined }} />
      </Stack>
    </Specimen>
  ); },
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Over a page header": __studioPreset_OverPageHeader,
  "Statuses": __studioPreset_Statuses,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
