import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  Checkbox,
  CreateEditForm,
  SegmentedControl,
  SuccessConfirmation,
  ToastProvider,
  useToast,
  type CreateEditFormMode,
  type CreateEditFormSection,
  type CreateEditFormValues,
} from "@uxms/components-react";
import { PATTERN_TODAY, Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Create and edit",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const COUNTRIES = [
  { value: "lb", label: "Lebanon" },
  { value: "ae", label: "United Arab Emirates" },
  { value: "fr", label: "France" },
  { value: "de", label: "Germany" },
  { value: "gb", label: "United Kingdom" },
];
const PLANS = [
  { value: "starter", label: "Starter", description: "Up to 5 people" },
  { value: "growth", label: "Growth", description: "Up to 50 people, priority support" },
  { value: "enterprise", label: "Enterprise", description: "Unlimited people, single sign-on and audit logs" },
];

const SECTIONS: CreateEditFormSection[] = [
  {
    id: "company",
    title: "Company",
    fields: [
      {
        name: "company",
        label: "Company name",
        type: "text",
        required: true,
        autoComplete: "organization",
        requiredMessage: "Enter the company name",
        validate: (value) => (typeof value === "string" && value.trim().length > 80 ? "Company name must be 80 characters or fewer" : null),
      },
      {
        name: "email",
        label: "Billing email",
        type: "email",
        required: true,
        description: "Invoices and receipts go to this address.",
        autoComplete: "email",
        requiredMessage: "Enter a billing email address",
      },
      {
        name: "country",
        label: "Billing country",
        type: "select",
        required: true,
        options: COUNTRIES,
        placeholder: "Choose a country",
        requiredMessage: "Choose the country the company is billed in",
      },
    ],
  },
  {
    id: "plan",
    title: "Plan",
    fields: [
      { name: "plan", label: "Plan", type: "radio", required: true, options: PLANS, requiredMessage: "Choose a plan" },
      { name: "renewal", label: "Renewal date", type: "date", min: PATTERN_TODAY, description: "Leave empty to renew one year from today." },
      { name: "reminders", label: "Email invoice reminders to the billing contact", type: "switch" },
    ],
  },
];

const CREATE_VALUES: CreateEditFormValues = { company: "", email: "", country: "", plan: "growth", renewal: "", reminders: true };
const EDIT_VALUES: CreateEditFormValues = { company: "Cedar Health", email: "billing@cedarhealth.example", country: "lb", plan: "growth", renewal: "2027-03-01", reminders: true };

const label = (options: Array<{ value: string; label: string }>, value: unknown) => options.find((option) => option.value === value)?.label ?? String(value ?? "");

function CustomerForm() {
  const { toast } = useToast();
  const formId = "pattern-customer-form";
  const failNext = useRef(false);
  const [fail, setFail] = useState(false);
  const [mode, setMode] = useState<CreateEditFormMode>("create");
  const [editValues, setEditValues] = useState<CreateEditFormValues>(EDIT_VALUES);
  const [created, setCreated] = useState<CreateEditFormValues | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [focusTitle, setFocusTitle] = useState(0);

  useEffect(() => {
    if (focusTitle) document.getElementById(`${formId}-title`)?.focus();
  }, [focusTitle]);

  const save = async () => {
    await delay(1000);
    if (failNext.current) {
      failNext.current = false;
      setFail(false);
      throw new Error("The server did not respond");
    }
  };
  const openForm = (next: CreateEditFormMode, values?: CreateEditFormValues) => {
    if (values) setEditValues(values);
    setMode(next);
    setCreated(null);
    setFormKey((key) => key + 1);
    setFocusTitle((n) => n + 1);
  };

  return (
    <div className="pattern-stack">
      <div className="pattern-row pattern-row--end">
        <SegmentedControl
          label="Form mode"
          options={[
            { value: "create", label: "Create", icon: "action.add" },
            { value: "edit", label: "Edit", icon: "action.edit" },
          ]}
          value={mode}
          onValueChange={(next) => {
            setMode(next === "edit" ? "edit" : "create");
            setCreated(null);
            setFormKey((key) => key + 1);
          }}
        />
        <Checkbox
          label="Make the next save fail"
          description="Shows the error summary and keeps everything that was typed."
          checked={fail}
          onChange={(event) => {
            failNext.current = event.target.checked;
            setFail(event.target.checked);
          }}
        />
      </div>
      {created ? (
        <SuccessConfirmation
          autoFocus
          headingLevel="h3"
          title="Customer added"
          description={`${String(created["company"])} can now receive invoices. We sent a welcome email to the billing contact.`}
          items={[
            { id: "company", label: "Company", value: String(created["company"]) },
            { id: "email", label: "Billing email", value: <span dir="ltr">{String(created["email"])}</span> },
            { id: "country", label: "Billing country", value: label(COUNTRIES, created["country"]) },
            { id: "plan", label: "Plan", value: label(PLANS, created["plan"]) },
          ]}
          primaryAction={{ label: "Edit this customer", iconStart: "action.edit", onClick: () => openForm("edit", created) }}
          secondaryAction={{ label: "Add another customer", iconStart: "action.add", onClick: () => openForm("create") }}
        />
      ) : (
        <CreateEditForm
          key={`${mode}-${formKey}`}
          id={formId}
          mode={mode}
          headingLevel="h3"
          createTitle="Add customer"
          editTitle="Edit customer"
          description={mode === "edit" ? "Changes apply to the next invoice." : "Add a company you bill. You can change everything later."}
          requiredNote="Fields marked * are required."
          sections={SECTIONS}
          defaultValues={mode === "edit" ? editValues : CREATE_VALUES}
          locale="en-GB"
          today={PATTERN_TODAY}
          submitErrorMessage="We couldn’t save the customer. Check your connection and try again — nothing you typed was lost."
          onSubmit={save}
          onSuccess={(values) => {
            if (mode === "create") {
              setCreated(values);
              return;
            }
            setEditValues(values);
            toast({ toastStatus: "success", title: "Changes saved", description: `${String(values["company"])}’s billing details are up to date.` });
          }}
        />
      )}
    </div>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "People add a record or change an existing one: a customer, a project, a teammate, an address.",
    "Use the same form for both: the fields, order and validation stay identical, only the title, the submit label and the starting values change.",
  ],
  avoidWhen: [
    "Each field is an independent preference that should apply straight away: see Settings.",
    "The task has several dependent stages or more than about ten fields of different kinds: see Onboarding (a wizard).",
  ],
  anatomy: [
    { component: "CreateEditForm", story: "CreateProject", role: "Field groups, inline errors, the error summary and the saving state, in create or edit mode." },
    { component: "Alert", role: "The error summary at the top of the form (inside CreateEditForm), with links to each problem." },
    { component: "SuccessConfirmation", story: "PostSubmitFlow", role: "Replaces the form after creating: what was created, a summary and the next steps." },
    { component: "Toast", story: "Demo", role: "Confirms an edit without taking the person away from the form." },
    { component: "SegmentedControl", role: "Switches the example between create and edit (not part of the pattern itself)." },
  ],
  behaviour: [
    "Validate on submit. Show every problem inline and in a summary at the top, and move focus to the summary.",
    "After a failed submit, clear each error as soon as its field is fixed; new problems wait for the next submit, so people are not interrupted while typing.",
    "Check formats such as email addresses on submit (or when leaving the field), never on every keystroke.",
    "While saving, the submit button stays in place with a busy state and Cancel is disabled. A server error keeps every value and explains what to do.",
    "After creating, replace the form with a confirmation and the next steps. After editing, stay on the form and confirm with a toast.",
  ],
  accessibility: [
    "Every field has a visible label; hints and errors are linked with aria-describedby, and required fields are marked in text as well as with *.",
    'The error summary is role="alert" and receives focus; each link moves focus to the field with the problem.',
    "The form is aria-busy while saving and the busy button keeps its accessible name.",
    "The success confirmation receives focus on its heading, so screen readers read the outcome and Tab continues from there.",
  ],
  dos: [
    "Use action-specific titles and buttons: “Add customer” and “Save changes”, not “Submit”.",
    "Write errors that say how to fix the problem: “Enter a billing email address”.",
    "Keep what people typed when saving fails.",
  ],
  donts: [
    "Don’t disable the submit button until the form is valid — people cannot find out what is missing.",
    "Don’t show errors before people have had a chance to answer.",
    "Don’t use a toast as the only confirmation after creating something people need to act on next.",
  ],
};

function CreateAndEditPattern() {
  return (
    <ToastProvider>
      <Pattern
        title="Create and edit"
        summary="One form for creating and editing a record: clear labels, validation on submit with an error summary, a saving state, and a confirmation that matches what just happened."
        guide={GUIDE}
      >
        <PatternExample description="Submit the empty form to see the error summary. Then add a customer, or switch to Edit and save to see the toast. “Make the next save fail” shows the server-error state.">
          <CustomerForm />
        </PatternExample>
      </Pattern>
    </ToastProvider>
  );
}

export const CreateAndEdit: StoryObj = {
  name: "Create and edit",
  render: () => <CreateAndEditPattern />,
};
