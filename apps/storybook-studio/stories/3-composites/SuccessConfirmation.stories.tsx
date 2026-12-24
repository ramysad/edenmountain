import { presetPlayground } from "../preset-playground.js";
import { PrimitiveDocsPage } from "../primitive-docs.js";
import { StudioDocsContainer } from "../docs-preview.js";

import { useId, useState, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Input, Select, Stack, SuccessConfirmation, type SuccessConfirmationItem } from "@uxms/components-react";
import { Specimen, contentActions, primitiveArgTypes, schemaBooleanArgs } from "../support.js";

const SUMMARY: SuccessConfirmationItem[] = [
  { label: "Reference", value: "APP-2026-0412" },
  { label: "Name", value: "Layla Haddad" },
  { label: "Email", value: <span dir="ltr">layla@example.com</span> },
  { label: "Plan", value: "Team (12 seats)" },
];

const ACTIONS = contentActions({
  primaryAction: { name: "Primary action", description: "Label of the main next step, a solid Button." },
  secondaryAction: { name: "Secondary action", description: "Label of an alternative step, an outline Button." },
});

const meta: Meta<typeof SuccessConfirmation> = {
  tags: ["autodocs"],
  includeStories: ["Playground"],
  title: "Studio/3 Composites/Feedback/Success confirmation",
  id: "studio-3-composites-successconfirmation",
  component: SuccessConfirmation,
  parameters: {
    uxms: { component: "success-confirmation" },
    docs: { page: PrimitiveDocsPage, container: StudioDocsContainer, previewLayout: "rows" },
  },
  // The summary is structured data (terms with rich values), so it stays authored in the example rather than a JSON field.
  argTypes: { ...primitiveArgTypes("success-confirmation"), ...ACTIONS.argTypes, items: { control: false, table: { disable: true } } },
  args: {
    ...schemaBooleanArgs("success-confirmation"),
    title: "Application submitted",
    description: "We've emailed you a copy. Most applications are reviewed within 3 working days.",
    items: SUMMARY,
    ...ACTIONS.args({
      primaryAction: { label: "Go to dashboard", href: "#dashboard" },
      secondaryAction: { label: "Download receipt", iconStart: "action.download", onClick: () => undefined },
    }),
  },
  render: (args) => <SuccessConfirmation {...ACTIONS.apply(args)} />,
};
export default meta;
type Story = StoryObj<typeof meta>;

 const __studioPreset_Playground: Story = {};

const PLANS = [
  { value: "Starter (3 seats)", label: "Starter (3 seats)" },
  { value: "Team (12 seats)", label: "Team (12 seats)" },
  { value: "Enterprise (unlimited)", label: "Enterprise (unlimited)" },
];

function SignupFlow() {
  const [submitted, setSubmitted] = useState<{ name: string; email: string; plan: string } | null>(null);
  const [name, setName] = useState("Layla Haddad");
  const [email, setEmail] = useState("layla@example.com");
  const [plan, setPlan] = useState("Team (12 seats)");
  const headingId = useId();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted({ name, email, plan });
  };
  if (submitted) {
    return (
      <SuccessConfirmation
        autoFocus
        headingLevel="h2"
        title="Application submitted"
        description={`We've emailed a copy to ${submitted.email}. Most applications are reviewed within 3 working days.`}
        items={[
          { label: "Reference", value: "APP-2026-0412" },
          { label: "Name", value: submitted.name },
          { label: "Email", value: <span dir="ltr">{submitted.email}</span> },
          { label: "Plan", value: submitted.plan },
        ]}
        primaryAction={{ label: "Go to dashboard", href: "#dashboard" }}
        secondaryAction={{ label: "Submit another application", onClick: () => setSubmitted(null) }}
      />
    );
  }
  return (
    <form onSubmit={submit} aria-labelledby={headingId} style={{ maxInlineSize: "28rem" }}>
      <Stack gap="spacing.md">
        <h2 id={headingId} style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-xl)" }}>
          Apply for a team workspace
        </h2>
        <Input label="Full name" value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" />
        <Input label="Work email" inputType="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
        <Select label="Plan" options={PLANS} value={plan} onChange={(event) => setPlan(event.target.value)} />
        <div>
          <Button type="submit" label="Submit application" />
        </div>
      </Stack>
    </form>
  );
}

 const __studioPreset_PostSubmitFlow: Story = {
  name: "After submitting a form",
  parameters: { controls: { include: ["size", "align"] } },
  render: () => (
    <Specimen title="Form submission success" note="Submitting replaces the form with the confirmation and moves focus to its heading (autoFocus, tabIndex=-1), so screen readers read the outcome and Tab continues to the next actions. “Submit another application” brings the form back.">
      <SignupFlow />
    </Specimen>
  ),
};

 const __studioPreset_ConfirmationPage: Story = {
  name: "Confirmation page",
  args: { autoFocus: true, size: "lg" },
  render: (args) => (
    <Specimen title="Confirmation page" note="On a dedicated confirmation page the heading receives focus on load. The summary is a description list, so each value is read with its term.">
      <SuccessConfirmation {...ACTIONS.apply(args)} headingLevel="h2" />
    </Specimen>
  ),
};



// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "After submitting a form": __studioPreset_PostSubmitFlow,
  "Confirmation page": __studioPreset_ConfirmationPage,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
