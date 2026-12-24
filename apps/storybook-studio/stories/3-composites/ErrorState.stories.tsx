import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, ErrorState, Grid, Stack } from "@uxms/components-react";
import { Specimen, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const DETAILS = `GET /api/v2/projects?team=design 503 Service Unavailable
Request ID: 7f3c9a12-4be1-4c55-9d0e-2a61f0c8e4b7
Time: 2026-10-29T08:14:52Z
Region: eu-central-1`;

const content = (name: string, description: string) => ({ name, description, control: { type: "text" as const }, table: { category: "Content" } });

const meta: Meta<typeof ErrorState> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Error state",
  id: "studio-3-composites-errorstate",
  component: ErrorState,
  parameters: { uxms: { component: "error-state" }, docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" } },
  argTypes: {
    ...primitiveArgTypes("error-state"),
    retryLabel: content("Retry label", "Label of the solid Try again Button, shown when the application can repeat the request."),
    supportLabel: content("Support link", "Label of the support Link."),
    supportHref: content("Support link URL", "Where the support Link goes. Leave empty to hide the link."),
    onRetry: { control: false, table: { disable: true } },
  },
  args: {
    ...schemaBooleanArgs("error-state"),
    title: "We couldn't load your projects",
    description: "Check your connection and try again. If it keeps happening, contact support and include the technical details.",
    details: DETAILS,
    retryLabel: "Try again",
    supportLabel: "Contact support",
    supportHref: "#support",
    onRetry: () => undefined,
  },
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

/** Retrying takes a moment, fails again the first time, then succeeds. */
function RetryDemo() {
  const [phase, setPhase] = useState<"idle" | "error" | "retrying" | "loaded">("idle");
  const [attempt, setAttempt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const retry = () => {
    setPhase("retrying");
    timer.current = setTimeout(() => {
      setAttempt((n) => n + 1);
      setPhase(attempt >= 1 ? "loaded" : "error");
    }, 1500);
  };
  return (
    <Stack gap="spacing.md">
      <div>
        <Button
          appearance="outline"
          label={phase === "idle" ? "Load projects" : "Reset the demo"}
          onClick={() => {
            clearTimeout(timer.current);
            setAttempt(0);
            setPhase(phase === "idle" ? "error" : "idle");
          }}
        />
      </div>
      {(phase === "error" || phase === "retrying") && (
        <ErrorState
          live
          headingLevel="h2"
          title="We couldn't load your projects"
          description={attempt > 0 ? "Still no luck. Wait a minute and try again, or contact support." : "The server didn't respond. Check your connection and try again."}
          details={DETAILS}
          loading={phase === "retrying"}
          onRetry={retry}
          supportHref="#support"
        />
      )}
      {phase === "loaded" && <p role="status">12 projects loaded.</p>}
    </Stack>
  );
}

 const __studioPreset_WithDetails: Story = {
  name: "With technical details",
  parameters: { controls: { include: ["size", "align"] } },
  render: (args) => (
    <Specimen title="Error state with details" note="The live error state (role=alert) is announced when it replaces content after an action. “Try again” keeps its name while busy and the change is announced; technical details stay collapsed in a native <details> with a copy button for support requests.">
      <RetryDemo />
      <Grid minItemWidth="md" gap="spacing.md">
        <ErrorState {...args} live={false} loading={false} headingLevel="h2" />
        <ErrorState
          {...args}
          live={false}
          loading
          size="sm"
          align="start"
          headingLevel="h2"
          iconStart="object.chart"
          title="Revenue chart unavailable"
          description="We're retrying automatically."
          details=""
          supportHref={undefined}
          secondaryAction={{ label: "Open raw data", href: "#raw" }}
        />
      </Grid>
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "With technical details": __studioPreset_WithDetails,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
