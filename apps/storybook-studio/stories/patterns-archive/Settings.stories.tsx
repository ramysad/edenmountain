import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RadioGroup, Select, SettingsRow, SettingsSection, Switch } from "@uxms/components-react";
import { Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Settings",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my device" },
];
const TEXT_SIZES = [
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
  { value: "larger", label: "Larger" },
];
const DIGESTS = [
  { value: "daily", label: "Daily, at 8:00" },
  { value: "weekly", label: "Weekly, on Monday" },
  { value: "never", label: "Never" },
];

const labelOf = (options: Array<{ value: string; label: string }>, value: string) => options.find((option) => option.value === value)?.label ?? value;

/** Instant apply: every change takes effect at once and is confirmed politely; no save bar. */
function AppearanceSettings() {
  const [theme, setTheme] = useState("system");
  const [textSize, setTextSize] = useState("default");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <div className="pattern-stack">
      <SettingsSection title="Appearance" headingLevel="h3" description="Changes apply straight away on this device." dirty={false} divided>
        <SettingsRow
          label="Theme"
          control={
            <RadioGroup
              options={THEMES}
              value={theme}
              onValueChange={(next) => {
                setTheme(next);
                setMessage(`Theme set to ${labelOf(THEMES, next)}.`);
              }}
            />
          }
        />
        <SettingsRow
          label="Text size"
          description="Makes text larger without zooming the whole page."
          control={
            <Select
              options={TEXT_SIZES}
              value={textSize}
              onChange={(event) => {
                setTextSize(event.target.value);
                setMessage(`Text size set to ${labelOf(TEXT_SIZES, event.target.value)}.`);
              }}
            />
          }
        />
        <SettingsRow
          label="Reduce motion"
          description="Turns off animated transitions and parallax effects."
          control={
            <Switch
              checked={reduceMotion}
              onCheckedChange={(next) => {
                setReduceMotion(next);
                setMessage(`Reduce motion turned ${next ? "on" : "off"}.`);
              }}
            />
          }
        />
      </SettingsSection>
      <p className="pattern-status" role="status">
        {message}
      </p>
    </div>
  );
}

/** Explicit save: related changes are collected and saved together from the save bar. */
function EmailSettings() {
  return (
    <SettingsSection
      title="Email notifications"
      headingLevel="h3"
      description="Choose what we email you about. Save to apply your changes."
      divided
      onSave={() => delay(900)}
      saveLabel="Save notifications"
      discardLabel="Discard changes"
    >
      <SettingsRow label="Comments and mentions" description="When someone replies to you or mentions you in a project." control={<Switch defaultChecked />} />
      <SettingsRow label="Task assignments" description="When a task is assigned to you or its due date changes." control={<Switch defaultChecked />} />
      <SettingsRow label="Product news" description="New features and improvements, about once a month." control={<Switch />} />
      <SettingsRow label="Activity digest" description="A summary of activity in your projects." control={<Select options={DIGESTS} defaultValue="weekly" />} />
    </SettingsSection>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Preferences people set once and revisit occasionally: appearance, notifications, privacy, account details.",
    "Apply instantly when each setting is independent, low-risk, easy to reverse and visible at once (theme, text size, motion).",
    "Save explicitly when settings are related, consequential, need checking by the server, or include typed text (notifications, billing, profile).",
  ],
  avoidWhen: ["The changes create or edit a record: see Create and edit.", "Setting up something for the first time in several dependent steps: see Onboarding."],
  anatomy: [
    { component: "SettingsSection", story: "AccountSettingsPage", role: "A titled group of rows and, for explicit saving, the unsaved-changes save bar." },
    { component: "Switch", role: "On/off settings." },
    { component: "Select", role: "A choice among several values, such as text size or digest frequency." },
    { component: "RadioGroup", role: "A visible choice among a few options: the theme." },
  ],
  behaviour: [
    "Never mix the two models in one section: a section either applies every change at once or saves them all together.",
    "Instant: apply the change, then confirm it in a polite status message (“Theme set to Dark.”). No Save button.",
    "Explicit: the first change shows the save bar (“You have unsaved changes”) with Discard and Save. Save shows a busy state, then “Changes saved”.",
    "Discard restores the saved values. After saving or discarding, focus moves to the section heading.",
    "In a product, warn before people leave a page with unsaved changes.",
  ],
  accessibility: [
    "Each section is a region named by its heading; each row’s label names its control and the description is linked with aria-describedby.",
    'The save bar’s status is a role="status" message, so “You have unsaved changes” and “Changes saved” are announced politely.',
    "Instant changes are confirmed in a polite status message rather than a toast that interrupts.",
    'Switches are native buttons with role="switch"; Space and Enter toggle them.',
  ],
  dos: [
    "Label settings with what they do, not how they work: “Reduce motion”, not “Disable CSS transitions”.",
    "Put the effect of a setting in its description.",
    "Group settings by what people are trying to control.",
  ],
  donts: [
    "Don’t put a single Save button at the bottom of a long page of unrelated sections.",
    "Don’t apply consequential changes (billing, privacy) without an explicit save.",
    "Don’t disable Save until something changes without explaining why; show the save bar only when there are changes.",
  ],
};

function SettingsPattern() {
  return (
    <Pattern
      title="Settings"
      summary="Settings grouped into titled sections, with two saving models: instant apply for independent, low-risk preferences and an explicit save bar for related or consequential ones."
      guide={GUIDE}
    >
      <PatternExample description="Appearance applies changes at once and confirms them politely. Change a notification setting to see the save bar, then save or discard.">
        <div className="pattern-stack pattern-stack--narrow">
          <AppearanceSettings />
          <EmailSettings />
        </div>
      </PatternExample>
    </Pattern>
  );
}

export const Settings: StoryObj = {
  name: "Settings",
  render: () => <SettingsPattern />,
};
