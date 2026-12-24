import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Input, RadioGroup, Select, Switch, Wizard, type WizardStep, type WizardValues } from "@uxms/components-react";
import { Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";


const COUNTRIES = [
  { value: "lb", label: "Lebanon" },
  { value: "ae", label: "United Arab Emirates" },
  { value: "fr", label: "France" },
  { value: "de", label: "Germany" },
];
const PAYOUTS = [
  { value: "daily", label: "Daily", description: "Two working days after each sale" },
  { value: "weekly", label: "Weekly", description: "Every Monday" },
  { value: "monthly", label: "Monthly", description: "On the first working day of the month" },
];
const REGIONS = [
  { value: "domestic", label: "Domestic only" },
  { value: "region", label: "Domestic and neighbouring countries" },
  { value: "worldwide", label: "Worldwide" },
];

interface OnboardingArgs {
  prefilled: boolean;
  payout: string;
  pickup: boolean;
}

const meta = {
  title: "Studio/Patterns archive/Onboarding",
  parameters: { controls: { disable: false } },
  args: { prefilled: false, payout: "weekly", pickup: true } satisfies OnboardingArgs,
  argTypes: {
    prefilled: {
      name: "Sample answers",
      description: "Start with a store name, country and IBAN already filled in, to walk through the later steps quickly. Changing any control here starts the setup again.",
      control: "boolean",
      table: { category: "Preview" },
    },
    payout: {
      name: "Payout schedule",
      description: "The schedule selected when the payments step opens.",
      options: PAYOUTS.map((option) => option.value),
      control: { type: "inline-radio", labels: Object.fromEntries(PAYOUTS.map((option) => [option.value, option.label])) },
      table: { category: "Defaults" },
    },
    pickup: {
      name: "Local pickup",
      description: "Whether “Offer free local pickup” starts switched on in the shipping step.",
      control: "boolean",
      table: { category: "Defaults" },
    },
  },
} satisfies Meta<OnboardingArgs>;
export default meta;

const text = (values: WizardValues, name: string) => String(values[name] ?? "").trim();
const compactIban = (value: string) => value.replace(/\s+/g, "").toUpperCase();
const validIban = (value: string) => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(compactIban(value));
const labelOf = (options: Array<{ value: string; label: string }>, value: unknown) => options.find((option) => option.value === value)?.label ?? "";

const STEPS: WizardStep[] = [
  {
    id: "store",
    title: "Store details",
    description: "Name and country",
    validate: ({ values }) => {
      const missingName = !text(values, "storeName");
      const missingCountry = !text(values, "country");
      if (missingName && missingCountry) return "Enter your store name and choose a country";
      if (missingName) return "Enter your store name";
      if (missingCountry) return "Choose the country your store sells from";
      return null;
    },
    content: ({ values, setValue, error }) => (
      <>
        <Input
          label="Store name"
          description="Customers see this on receipts and in emails."
          required
          autoComplete="organization"
          status={error && !text(values, "storeName") ? "error" : "default"}
          value={String(values["storeName"] ?? "")}
          onChange={(event) => setValue("storeName", event.target.value)}
        />
        <Select
          label="Country"
          description="Sets your currency and tax rules."
          required
          placeholder="Choose a country"
          options={COUNTRIES}
          status={error && !text(values, "country") ? "error" : "default"}
          value={String(values["country"] ?? "")}
          onChange={(event) => setValue("country", event.target.value)}
        />
      </>
    ),
    summary: (values) => [
      { label: "Store name", value: text(values, "storeName") },
      { label: "Country", value: labelOf(COUNTRIES, values["country"]) },
    ],
  },
  {
    id: "payments",
    title: "Payments",
    description: "Where your money goes",
    validate: ({ values }) => (validIban(text(values, "iban")) ? null : "Enter an IBAN, for example LB62 0999 0000 0001 0019 0122 9114"),
    content: ({ values, setValue, error }) => (
      <>
        <Input
          label="IBAN"
          description="The bank account that receives your payouts. Spaces are fine."
          required
          autoComplete="off"
          dir="ltr"
          status={error ? "error" : "default"}
          value={String(values["iban"] ?? "")}
          onChange={(event) => setValue("iban", event.target.value)}
        />
        <RadioGroup label="Payout schedule" options={PAYOUTS} value={String(values["payout"] ?? "weekly")} onValueChange={(next) => setValue("payout", next)} />
      </>
    ),
    summary: (values) => [
      { label: "IBAN", value: <span dir="ltr">{`•••• ${compactIban(text(values, "iban")).slice(-4)}`}</span> },
      { label: "Payout schedule", value: labelOf(PAYOUTS, values["payout"]) },
    ],
  },
  {
    id: "shipping",
    title: "Shipping",
    description: "Optional",
    content: ({ values, setValue }) => (
      <>
        <RadioGroup label="Where do you ship?" options={REGIONS} value={String(values["regions"] ?? "domestic")} onValueChange={(next) => setValue("regions", next)} />
        <Switch label="Offer free local pickup" description="Customers collect orders from your shop." checked={values["pickup"] === true} onCheckedChange={(next) => setValue("pickup", next)} />
      </>
    ),
    summary: (values) => [
      { label: "Shipping", value: labelOf(REGIONS, values["regions"]) },
      { label: "Local pickup", value: values["pickup"] === true ? "Offered" : "Not offered" },
    ],
  },
  { id: "review", title: "Review", description: "Check and open your store", review: true },
];

const SAMPLE: WizardValues = { storeName: "Cedar & Salt", country: "lb", iban: "LB62 0999 0000 0001 0019 0122 9114" };
const startValues = ({ prefilled, payout, pickup }: OnboardingArgs): WizardValues => ({
  storeName: "",
  country: "",
  iban: "",
  ...(prefilled ? SAMPLE : {}),
  payout,
  regions: "domestic",
  pickup,
});

function StoreSetup(args: OnboardingArgs) {
  const [saved, setSaved] = useState("");
  return (
    <div className="pattern-stack">
      <Wizard
        key={`${args.prefilled}-${args.payout}-${args.pickup}`}
        title="Set up your store"
        headingLevel="h3"
        description="Four short steps, about three minutes. Your answers are saved after every step."
        steps={STEPS}
        defaultValues={startValues(args)}
        progressLabel="Store setup progress"
        finishLabel="Open my store"
        successTitle="Your store is open"
        successDescription="Add your first products next. Payouts start after your first sale."
        onStepChange={(step) => setSaved(`Progress saved. You can leave and continue from step ${step} of ${STEPS.length}.`)}
        onFinish={() => delay(1000)}
      />
      <p className="pattern-status" role="status">
        {saved}
      </p>
    </div>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "A first-run setup or an application with several groups of questions that depend on each other, done rarely.",
    "Keep it to three to five steps. Each step should be one topic people can answer without leaving the flow.",
  ],
  avoidWhen: ["Everything fits on one screen: a single form is faster to complete and to review.", "People need to compare or change answers often: use Settings with sections instead."],
  anatomy: [
    { component: "Wizard", story: "Onboarding", role: "Steps, Back / Next / Finish, per-step validation, the review step and the final confirmation." },
    { component: "ProgressStepper", story: "Checkout", role: "Shows every step and the current one (inside the wizard)." },
    { component: "Input", role: "Store name and IBAN." },
    { component: "Select", role: "Country, which sets the currency." },
    { component: "RadioGroup", role: "Payout schedule and shipping regions." },
    { component: "Switch", role: "An on/off choice: local pickup." },
  ],
  behaviour: [
    "Show the number of steps up front (“Four short steps, about three minutes”) and the current step in the stepper and above the heading.",
    "Validate only the current step, when people press Next; stay on the step and say what is missing.",
    "Back never loses answers. Mark optional steps as optional instead of letting people skip ahead past required ones.",
    "Save progress after every step and say so, so people can leave and continue later on any device.",
    "End with a review step with Change buttons, then a confirmation that says what happens next.",
  ],
  accessibility: [
    "On every step change, focus moves to the step heading and “Step 2 of 4: Payments” is announced politely.",
    'The current step in the stepper has aria-current="step"; completed and upcoming steps have hidden status text.',
    'A blocked Next shows the message with role="alert" and marks the incomplete fields aria-invalid.',
    "Finish shows a busy state while the request runs; the confirmation heading then receives focus.",
  ],
  dos: [
    "Ask for the minimum needed to get started; everything else can wait for Settings.",
    "Use one topic per step, named in the stepper with a short noun (“Payments”).",
    "Mask sensitive answers in the review (“•••• 9114”).",
  ],
  donts: ["Don’t validate steps people have not reached yet.", "Don’t hide the total number of steps or add steps on the way.", "Don’t throw answers away when people go back or leave."],
};

function OnboardingPattern(args: OnboardingArgs) {
  return (
    <Pattern
      title="Onboarding"
      summary="A short, step-by-step setup: a visible number of steps, validation per step, progress that is saved as people go, a review, and a confirmation that says what to do next."
      guide={GUIDE}
    >
      <PatternExample description="Press Next on the empty first step to see validation. Fill in the store and an IBAN (for example LB62 0999 0000 0001 0019 0122 9114), then review and open the store. Controls can pre-fill the answers and set the payout and pickup defaults.">
        <StoreSetup {...args} />
      </PatternExample>
    </Pattern>
  );
}

export const Onboarding: StoryObj<OnboardingArgs> = {
  name: "Onboarding",
  render: (args) => <OnboardingPattern prefilled={args.prefilled} payout={args.payout} pickup={args.pickup} />,
};
