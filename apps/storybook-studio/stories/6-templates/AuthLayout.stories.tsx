import { presetPlayground } from "../preset-playground.js";
import { useState, type CSSProperties, type FormEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { AuthLayout, Button, Checkbox, Divider, Input, Link, Stack } from "@uxms/components-react";
import { schemaArgTypes, schemaBooleanArgs } from "../support.js";
import { RegionPlaceholder, TemplateCanvas } from "./template-support.js";

const meta = {
  includeStories: ["Playground"],
  title: "Studio/6 Templates/Auth layout",
  component: AuthLayout,
  parameters: { layout: "fullscreen", uxms: { component: "auth-layout" } },
  argTypes: schemaArgTypes("auth-layout"),
  args: { ...schemaBooleanArgs("auth-layout"), title: "Sign in to Acme Cloud", description: "Welcome back. Enter your details to continue." },
} satisfies Meta<typeof AuthLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

const MARK: CSSProperties = {
  display: "inline-grid",
  placeItems: "center",
  inlineSize: "var(--uxms-semantic-size-control-sm)",
  blockSize: "var(--uxms-semantic-size-control-sm)",
  borderRadius: "var(--uxms-semantic-radius-control)",
  background: "var(--uxms-semantic-color-accent-bg)",
  color: "var(--uxms-semantic-color-accent-fg)",
  fontWeight: 700,
};

const BRAND = (
  <a href="#home" style={{ display: "inline-flex", alignItems: "center", gap: "var(--uxms-space-2)", color: "inherit", fontWeight: 600, fontSize: "var(--uxms-semantic-font-size-lg)", textDecoration: "none" }}>
    <span style={MARK} aria-hidden="true">
      A
    </span>
    Acme Cloud
  </a>
);

function SignInForm() {
  const [message, setMessage] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("Signed in. Redirecting to your dashboard…");
  };
  return (
    <form onSubmit={submit} noValidate aria-label="Sign in">
      <Stack gap="spacing.md">
        <Input label="Email address" inputType="email" name="email" autoComplete="email" defaultValue="dana.kim@acme.example" />
        <Input label="Password" inputType="password" name="password" autoComplete="current-password" />
        <Checkbox label="Keep me signed in on this device" name="remember" />
        <Button type="submit" label="Sign in" fullWidth />
        <p role="status" style={{ margin: 0 }}>
          {message}
        </p>
        <Divider label="or" />
        <Button type="button" appearance="outline" iconStart="object.lock" label="Continue with single sign-on" fullWidth />
      </Stack>
    </form>
  );
}

const FOOTER = (
  <>
    <Link href="#forgot" label="Forgot password?" />
    <span>
      New to Acme Cloud? <Link href="#sign-up" label="Create an account" />
    </span>
  </>
);

const TESTIMONIAL = (
  <figure style={{ display: "grid", gap: "var(--uxms-space-3)", margin: 0 }}>
    <blockquote style={{ margin: 0, fontSize: "var(--uxms-semantic-font-size-xl)", fontWeight: 600, lineHeight: "var(--uxms-semantic-font-line-height-snug)" }}>
      “We replaced four tools with Acme Cloud and shipped our redesign a month early.”
    </blockquote>
    <figcaption>Maya Haddad, Head of Design at Cedar Health</figcaption>
  </figure>
);

 const __studioPreset_Playground: Story = {
  render: (args) => (
    <TemplateCanvas>
      <AuthLayout {...args} brand={BRAND} footer={FOOTER} aside={TESTIMONIAL} asideLabel="Customer story">
        <SignInForm />
      </AuthLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Regions: Story = {
  args: { authVariant: "split" },
  parameters: { controls: { include: ["authVariant"] } },
  render: (args) => (
    <TemplateCanvas>
      <AuthLayout
        authVariant={args.authVariant}
        title="title (h1)"
        description="description: one sentence under the heading."
        brand={<RegionPlaceholder name="brand" note="Logo or product name, above the card." />}
        footer={<RegionPlaceholder name="footer" note="Links such as “Create an account”." />}
        aside={<RegionPlaceholder name="aside" note="Split layout only, from 64rem: a labelled complementary panel when it holds text, a decorative gradient (aria-hidden) when empty." />}
        asideLabel="Brand panel"
      >
        <RegionPlaceholder name="children" note="The form. The card sits in <main id tabIndex=-1>." minBlockSize="14rem" />
      </AuthLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_Example: Story = {
  name: "Example (split sign-in)",
  args: { authVariant: "split" },
  parameters: { controls: { include: ["authVariant", "shape", "elevation"] } },
  render: (args) => (
    <TemplateCanvas>
      <AuthLayout authVariant={args.authVariant} shape={args.shape} elevation={args.elevation} brand={BRAND} footer={FOOTER} aside={TESTIMONIAL} asideLabel="Customer story">
        <SignInForm />
      </AuthLayout>
    </TemplateCanvas>
  ),
};

 const __studioPreset_SignUp: Story = {
  name: "Sign up (decorative panel)",
  args: { authVariant: "split" },
  parameters: { controls: { include: ["authVariant"] } },
  render: (args) => (
    <TemplateCanvas>
      <AuthLayout
        authVariant={args.authVariant}
        title="Create your account"
        description="Start a 14-day trial. No credit card needed."
        brand={BRAND}
        footer={
          <span>
            Already have an account? <Link href="#sign-in" label="Sign in" />
          </span>
        }
      >
        <form noValidate aria-label="Create account" onSubmit={(event) => event.preventDefault()}>
          <Stack gap="spacing.md">
            <Input label="Full name" name="name" autoComplete="name" />
            <Input label="Work email" inputType="email" name="email" autoComplete="email" />
            <Input label="Password" inputType="password" name="new-password" autoComplete="new-password" description="At least 12 characters." />
            <Checkbox label="I agree to the Terms of Service and Privacy Policy" name="terms" />
            <Button type="submit" label="Create account" fullWidth />
          </Stack>
        </form>
      </AuthLayout>
    </TemplateCanvas>
  ),
};


// Studio catalog: fixtures are selected through Playground Controls.
const __studioStoryPresets = {
  "Playground": __studioPreset_Playground,
  "Regions": __studioPreset_Regions,
  "Example (split sign-in)": __studioPreset_Example,
  "Sign up (decorative panel)": __studioPreset_SignUp,
};

export const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(
  meta,
  __studioStoryPresets,
  "Playground",
);
