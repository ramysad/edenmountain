import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Alert, Button, Link, Stack, StudioProvider, type AlertProps, type AlertStatus, type AlertVariant } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, schemaBooleanArgs, storyGlobals } from "../support.js";

const STATUSES: AlertStatus[] = ["info", "success", "warning", "error"];
const VARIANTS: AlertVariant[] = ["subtle", "outline", "solid"];

const COPY = {
  en: {
    statusLabels: undefined,
    dismiss: "Dismiss",
    light: "Light mode",
    dark: "Dark mode",
    info: ["Scheduled maintenance", "Reports are read-only on Saturday from 02:00 to 04:00 UTC."],
    success: ["Changes saved", "Your notification settings now apply to every project."],
    warning: ["Storage almost full", "You have used 46 GB of 50 GB. Archive old files or upgrade your plan."],
    error: ["Payment failed", "Your card was declined. Update your billing details to keep your workspace."],
  },
  ar: {
    statusLabels: { info: "معلومة", success: "نجاح", warning: "تحذير", error: "خطأ" },
    dismiss: "إغلاق",
    light: "الوضع الفاتح",
    dark: "الوضع الداكن",
    info: ["صيانة مجدولة", "ستكون التقارير للقراءة فقط يوم السبت من 02:00 إلى 04:00 بالتوقيت العالمي."],
    success: ["تم حفظ التغييرات", "تنطبق إعدادات الإشعارات الآن على جميع المشاريع."],
    warning: ["مساحة التخزين شبه ممتلئة", "استخدمت 46 غيغابايت من 50. أرشف الملفات القديمة أو رقِّ خطتك."],
    error: ["فشل الدفع", "تم رفض بطاقتك. حدّث بيانات الفوترة للاحتفاظ بمساحة العمل."],
  },
} as const;

const meta: Meta<typeof Alert> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Alert",
  id: "studio-3-composites-alert",
  component: Alert,
  parameters: { uxms: { component: "alert" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: { ...primitiveArgTypes("alert") },
  args: { ...(({ ...schemaBooleanArgs("alert"), title: "Scheduled maintenance", description: "Reports are read-only on Saturday from 02:00 to 04:00 UTC." })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

function StatusColumn({ args, copy, variant }: { args: AlertProps; copy: (typeof COPY)[keyof typeof COPY]; variant: AlertVariant }) {
  return (
    <Stack gap="spacing.sm">
      {STATUSES.map((status) => (
        <Alert
          key={status}
          {...args}
          alertStatus={status}
          alertVariant={variant}
          live={false}
          title={copy[status][0]}
          description={copy[status][1]}
          dismissLabel={copy.dismiss}
          statusLabels={copy.statusLabels}
        />
      ))}
    </Stack>
  );
}

 const __studioPreset_Statuses: Story = {
  parameters: { controls: { include: ["alertVariant", "shape", "dismissible"] } },
  render: (args, { globals }) => {
    const g = storyGlobals(globals);
    const copy = g.dir === "rtl" ? COPY.ar : COPY.en;
    return (
      <Specimen
        title="Alert statuses"
        note="Every status pairs an icon and a visually hidden status word with its colour, so meaning never depends on colour alone. Tinted alerts use the status subtle fill with primary text; solid alerts use the status fill with its paired foreground, and nested buttons follow it."
      >
        <div className="specimen__grid specimen__grid--wide">
          {(["light", "dark"] as const).map((mode) => (
            <StudioProvider key={mode} theme={g.theme} mode={mode} density={g.density} dir={g.dir} lang={g.dir === "rtl" ? "ar" : "en"} motion={g.motion} contrast={g.contrast}>
              <Stack gap="spacing.md" style={{ padding: "16px" }}>
                <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>{mode === "light" ? copy.light : copy.dark}</h2>
                {VARIANTS.map((variant) => (
                  <StatusColumn key={variant} args={args} copy={copy} variant={variant} />
                ))}
              </Stack>
            </StudioProvider>
          ))}
        </div>
      </Specimen>
    );
  },
};

function SubmitDemo(args: AlertProps) {
  const [attempts, setAttempts] = useState(0);
  const [saved, setSaved] = useState(true);
  return (
    <Stack gap="spacing.md" style={{ maxInlineSize: "40rem" }}>
      <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Live error after an action</h2>
      <p style={{ margin: 0 }}>Submitting inserts an error alert with role=&quot;alert&quot;, so screen readers announce it immediately. Pressing the button again re-renders it with a new attempt count.</p>
      <div>
        <Button label="Pay invoice INV-2041" onClick={() => setAttempts((n) => n + 1)} />
      </div>
      {attempts > 0 && (
        <Alert {...args} key={attempts} alertStatus="error" alertVariant="subtle" live title="Payment failed" description={`Your card was declined (attempt ${attempts}). Check the card details or use another payment method.`} actions={<Link href="#billing" label="Update billing details" />} />
      )}
      <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Dismissible confirmation with actions</h2>
      <p style={{ margin: 0 }}>Dismiss hides the alert and moves focus to the next control instead of dropping it; nothing is remembered, the onDismiss callback decides.</p>
      {saved ? (
        <Alert
          {...args}
          alertStatus="success"
          alertVariant="outline"
          live={false}
          dismissible
          onDismiss={() => setSaved(false)}
          title="Project archived"
          description="“Website redesign” moved to the archive. Members keep read-only access."
          actions={<Link href="#archive" label="View archive" />}
        />
      ) : (
        <div>
          <Button appearance="outline" label="Show the alert again" onClick={() => setSaved(true)} />
        </div>
      )}
      <h2 style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-lg)" }}>Static warning in a form</h2>
      <Alert {...args} alertStatus="warning" alertVariant="subtle" live={false} title="" description="Changing the workspace URL breaks existing bookmarks and shared links." />
      <Alert {...args} alertStatus="error" alertVariant="solid" live={false} title="Your trial ended" description="Choose a plan to keep editing. Your data is safe for 30 days.">
        <p>
          Questions? <Link href="#sales" label="Talk to sales" />.
        </p>
      </Alert>
    </Stack>
  );
}

 const __studioPreset_InContext: Story = {
  parameters: { controls: { include: ["shape"] } },
  render: (args) => (
    <Specimen title="Alerts in context" note="Use live only for messages that appear in response to something the user did: errors interrupt (role=alert), other statuses wait politely (role=status). Alerts already on the page when it loads are plain content.">
      <SubmitDemo {...args} />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Statuses": __studioPreset_Statuses,
  "In Context": __studioPreset_InContext,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
