import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import type { Meta, StoryObj } from "@storybook/react";
import { Button, Cluster, Stack, Toast, ToastProvider, useToast, type ToastOptions } from "@uxms/components-react";
import { Specimen, primitiveArgTypes as schemaArgTypes, schemaBooleanArgs } from "../support.js";

const meta: Meta<typeof Toast> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Toast",
  // Pinned to the original id so links, bookmarks and tests survive the move.
  id: "studio-2-primitives-toast",
  component: Toast,
  parameters: { docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" }, uxms: { component: "toast" } },
  argTypes: { ...(schemaArgTypes("toast")) },
  args: { ...(({ ...schemaBooleanArgs("toast"), title: "Draft saved", description: "Your changes are stored on this device." })) }
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <div style={{ maxInlineSize: "26rem" }}>
      <Toast {...args} />
    </div>
  ),
};

 const __studioPreset_Statuses: Story = {
  parameters: { controls: { include: ["shape", "elevation"] } },
  render: (args) => (
    <Specimen
      title="Notification statuses"
      note='Each status has its own icon and accent plus hidden status text ("Error: …"), so colour is never the only cue. The dismiss button is named "Dismiss notification". These examples are static (not live regions); see the demo for announcements.'
    >
      <Stack gap="spacing.md" style={{ maxInlineSize: "26rem" }}>
        <Toast shape={args.shape} elevation={args.elevation} live={false} toastStatus="info" title="New version available" description="Reload to get the latest features." actionLabel="Reload" />
        <Toast shape={args.shape} elevation={args.elevation} live={false} toastStatus="success" title="Invoice sent" description="Layla Haddad will receive it by email." />
        <Toast shape={args.shape} elevation={args.elevation} live={false} toastStatus="warning" title="Storage almost full" description="You have used 92% of 10 GB." />
        <Toast shape={args.shape} elevation={args.elevation} live={false} toastStatus="error" title="Upload failed" description="Brief.pdf is larger than 25 MB." actionLabel="Try again" />
      </Stack>
    </Specimen>
  ),
};

const EXAMPLES: Record<string, ToastOptions> = {
  info: { toastStatus: "info", title: "Sync scheduled", description: "We will sync your calendar overnight." },
  success: { toastStatus: "success", title: "Profile updated", description: "Your new photo is visible to your team." },
  warning: { toastStatus: "warning", title: "Connection unstable", description: "Changes are saved locally until you are back online." },
  error: { toastStatus: "error", title: "Payment declined", description: "Check the card details and try again.", actionLabel: "Retry" },
};

function ToastButtons() {
  const { toast, dismissAll } = useToast();
  return (
    <Cluster as="div" role="group" aria-label="Show a notification">
      <Button label="Info" appearance="outline" onClick={() => toast(EXAMPLES["info"]!)} />
      <Button label="Success" appearance="outline" tone="tone.success" onClick={() => toast(EXAMPLES["success"]!)} />
      <Button label="Warning" appearance="outline" tone="tone.warning" onClick={() => toast(EXAMPLES["warning"]!)} />
      <Button label="Error with action" appearance="outline" tone="tone.danger" onClick={() => toast({ ...EXAMPLES["error"]!, onAction: () => toast(EXAMPLES["success"]!) })} />
      <Button label="Dismiss all" appearance="ghost" onClick={dismissAll} />
    </Cluster>
  );
}

 const __studioPreset_Demo: Story = {
  parameters: { controls: { include: [] } },
  render: () => (
    <ToastProvider>
      <Specimen
        title="Toast demo"
        note='Toasts appear in a "Notifications" region at the bottom end of the screen. New toasts are announced politely (errors assertively), auto-dismiss after 6 seconds, pause while hovered or focused, and toasts with an action stay until handled or dismissed.'
      >
        <ToastButtons />
      </Specimen>
    </ToastProvider>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Statuses": __studioPreset_Statuses,
  "Demo": __studioPreset_Demo,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
