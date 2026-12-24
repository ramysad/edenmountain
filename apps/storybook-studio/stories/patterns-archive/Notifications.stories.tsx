import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Alert, Banner, Button, FormField, Input, Table, ToastProvider, useToast } from "@uxms/components-react";
import { Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

interface NotificationsArgs {
  showBanner: boolean;
  addressComplete: boolean;
  saveFails: boolean;
}

const meta = {
  title: "Studio/Patterns archive/Notifications and feedback",
  parameters: { controls: { disable: false } },
  args: { showBanner: true, addressComplete: false, saveFails: false } satisfies NotificationsArgs,
  argTypes: {
    showBanner: {
      name: "Maintenance banner",
      description: "Show the dismissible maintenance banner above the page. Dismissing it in the example does not change this setting.",
      control: "boolean",
      table: { category: "Preview" },
    },
    addressComplete: {
      name: "Billing address complete",
      description: "Hide the warning alert that asks for a postal code.",
      control: "boolean",
      table: { category: "Preview" },
    },
    saveFails: {
      name: "Saving fails",
      description: "Every save ends with the server-error alert, so you can see how a failure keeps what was typed. Turn it off to save normally.",
      control: "boolean",
      table: { category: "Behaviour" },
    },
  },
} satisfies Meta<NotificationsArgs>;
export default meta;

const TAKEN = ["layla", "admin", "support"];

type FieldState = { status: "default" | "error" | "success"; message: string };
const CLEAN: FieldState = { status: "default", message: "" };

function checkUsername(value: string): FieldState {
  const name = value.trim().toLocaleLowerCase("en");
  if (!name) return { status: "error", message: "Enter a username" };
  if (!/^[a-z0-9-]+$/.test(name)) return { status: "error", message: "Use only letters, numbers and hyphens" };
  if (TAKEN.includes(name)) return { status: "error", message: `“${name}” is taken. Try “${name}-haddad”.` };
  return { status: "success", message: `“${name}” is available` };
}

function ProfilePage({ showBanner, addressComplete: addressCompleteArg, saveFails }: NotificationsArgs) {
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [bannerOpen, setBannerOpen] = useState(showBanner);
  const [displayName, setDisplayName] = useState("Layla Haddad");
  const [username, setUsername] = useState("layla");
  const [postalCode, setPostalCode] = useState("");
  const [nameField, setNameField] = useState<FieldState>(CLEAN);
  const [usernameField, setUsernameField] = useState<FieldState>(CLEAN);
  const [addressComplete, setAddressComplete] = useState(addressCompleteArg);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => setBannerOpen(showBanner), [showBanner]);
  useEffect(() => setAddressComplete(addressCompleteArg), [addressCompleteArg]);

  const focusField = (name: string) => formRef.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const nameCheck: FieldState = displayName.trim() ? CLEAN : { status: "error", message: "Enter your display name" };
    const usernameCheck = checkUsername(username);
    setNameField(nameCheck);
    setUsernameField(usernameCheck);
    setSaveError(false);
    if (nameCheck.status === "error") return focusField("displayName");
    if (usernameCheck.status === "error") return focusField("username");
    setSaving(true);
    await delay(700);
    setSaving(false);
    if (saveFails) {
      setSaveError(true);
      return;
    }
    if (postalCode.trim()) setAddressComplete(true);
    toast({ toastStatus: "success", title: "Profile saved", description: "Your teammates see the new details straight away." });
  };

  return (
    <div className="pattern-stack">
      <div className="pattern-frame">
        {bannerOpen ? (
          <Banner
            alertStatus="info"
            title="Scheduled maintenance on Saturday 31 October"
            description="Billing and exports are unavailable from 02:00 to 04:00 UTC. Everything else keeps working."
            action={{ label: "View the status page", href: "#status" }}
            dismissible
            open={bannerOpen}
            onDismiss={() => setBannerOpen(false)}
          />
        ) : null}
        <div className="pattern-frame__body">
          <h3 className="pattern-frame__title">Profile</h3>
          {!addressComplete ? (
            <Alert
              alertStatus="warning"
              title="Your billing address is incomplete"
              description="Add a postal code so your invoices are valid in France."
              actions={<Button size="sm" appearance="outline" label="Add postal code" onClick={() => focusField("postalCode")} />}
            />
          ) : null}
          <form ref={formRef} className="pattern-form" noValidate aria-busy={saving || undefined} onSubmit={submit}>
            <Input
              name="displayName"
              label="Display name"
              required
              autoComplete="name"
              value={displayName}
              status={nameField.status}
              message={nameField.message}
              onChange={(event) => {
                setDisplayName(event.target.value);
                if (nameField.status === "error" && event.target.value.trim()) setNameField(CLEAN);
              }}
            />
            <FormField label="Username" description="Letters, numbers and hyphens. We check it when you leave the field." required status={usernameField.status} message={usernameField.message}>
              <input
                name="username"
                autoComplete="username"
                dir="ltr"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (usernameField.status !== "default") setUsernameField(CLEAN);
                }}
                onBlur={() => setUsernameField(checkUsername(username))}
              />
            </FormField>
            <Input name="postalCode" label="Postal code" autoComplete="postal-code" description="For example 75011." value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
            {saveError ? (
              <Alert
                alertStatus="error"
                live
                title="We couldn’t save your profile"
                description="The connection dropped. Everything you typed is still here — try again."
                dismissible
                onDismiss={() => setSaveError(false)}
              />
            ) : null}
            <div className="pattern-row">
              <Button type="submit" label="Save profile" loading={saving} />
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

const DECISION = (
  <Table
    caption="Choosing a message"
    columns={[
      { key: "message", label: "Message", rowHeader: true },
      { key: "scope", label: "Scope" },
      { key: "lifetime", label: "Stays until" },
      { key: "announced", label: "Announced" },
      { key: "use", label: "Use for" },
    ]}
    rows={[
      { message: "ValidationMessage", scope: "One field", lifetime: "The field is fixed", announced: "Errors at once (alert); warnings and success politely", use: "A problem with what was typed" },
      {
        message: "Alert",
        scope: "A section or form",
        lifetime: "The situation changes or it is dismissed",
        announced: "Only with live, when it appears after an action",
        use: "Something about this part of the page",
      },
      {
        message: "Banner",
        scope: "The whole product",
        lifetime: "Dismissed or resolved",
        announced: "No; a region named by its title",
        use: "System-wide news: maintenance, an outage, a trial ending",
      },
      {
        message: "Toast",
        scope: "Global, brief",
        lifetime: "About 6 seconds, or until handled when it has an action",
        announced: "Politely (errors assertively)",
        use: "Confirming something people just did",
      },
    ]}
  />
);

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Choose the message by its scope and lifetime: a field, a section, the whole product, or a passing confirmation.",
    "Put the message as close as possible to what it is about, and keep it as long as it is true.",
  ],
  decision: DECISION,
  anatomy: [
    { component: "ValidationMessage", role: "Field-level message under the field, used by Input and FormField." },
    { component: "FormField", role: "Labels a native input and links its hint and ValidationMessage." },
    { component: "Alert", story: "Statuses", role: "Section-level message; live only when it appears because of an action." },
    { component: "Banner", story: "OverPageHeader", role: "Product-wide announcement at the top of the page, dismissible." },
    { component: "Toast", story: "Demo", role: "Brief confirmation after saving." },
    { component: "Input", role: "Display name and postal code fields with their own messages." },
  ],
  behaviour: [
    "Field messages appear on submit or when leaving the field, and clear as soon as the field is fixed.",
    "Section alerts stay until the situation changes: the billing warning disappears once a postal code is saved.",
    "Banners can be dismissed; remember the choice for the session so they do not come back on every page.",
    "Toasts confirm and disappear. Anything people must act on (a failed save) stays on the page as an Alert instead.",
  ],
  accessibility: [
    "Live regions must exist before their content changes: the Toaster region and each field’s message container are always rendered.",
    'Use polite announcements (role="status") for success and progress, and assertive ones (role="alert") only for errors that block the task.',
    "Do not announce messages that are already on the page when it loads: the banner and the billing alert are plain content.",
    "Status is never colour alone: each message has an icon and a visually hidden status word (“Warning:”).",
    "After a dismissal, focus moves to the next control instead of the top of the page.",
  ],
  dos: ["Say what happened and what to do next in one or two short sentences.", "Keep one banner at a time; queue the rest.", "Use a live Alert, not a toast, for errors people need to fix."],
  donts: [
    "Don’t show a toast for an error that needs action — it disappears before people can read it.",
    "Don’t stack several alerts about the same problem.",
    "Don’t make every message assertive: it interrupts whatever the screen reader is reading.",
  ],
};

function NotificationsPattern(args: NotificationsArgs) {
  return (
    <ToastProvider>
      <Pattern
        title="Notifications and feedback"
        summary="Four ways to tell people something — a field message, an inline alert, a banner and a toast — and how to choose between them by scope, lifetime and urgency."
        guide={GUIDE}
      >
        <PatternExample description="Leave the username field to check it (“layla” is taken), clear the display name and save, add a postal code to resolve the alert, or dismiss the banner. Control the banner, the address warning and whether saving fails in Controls.">
          <ProfilePage {...args} />
        </PatternExample>
      </Pattern>
    </ToastProvider>
  );
}

export const NotificationsAndFeedback: StoryObj<NotificationsArgs> = {
  name: "Notifications and feedback",
  render: (args) => <NotificationsPattern showBanner={args.showBanner} addressComplete={args.addressComplete} saveFails={args.saveFails} />,
};
