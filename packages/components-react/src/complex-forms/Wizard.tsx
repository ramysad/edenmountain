import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Input } from "../Input.js";
import { SuccessConfirmation } from "../composites-feedback/SuccessConfirmation.js";
import { LiveRegion, cx, mergeStyle, useAnnouncer, useControllableState } from "../composites/internal.js";
import { DescriptionList } from "../primitives-display/DescriptionList.js";
import { RadioGroup } from "../primitives-forms/RadioGroup.js";
import { Switch } from "../primitives-forms/Switch.js";
import { Textarea } from "../primitives-forms/Textarea.js";
import { ValidationMessage } from "../primitives-forms/ValidationMessage.js";
import { ProgressStepper } from "../primitives-navigation/ProgressStepper.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { EMAIL_PATTERN, headingTag, isPromise, subHeadingTag, type ComplexHeadingLevel } from "./internal.js";

export type WizardValue = string | boolean;
export type WizardValues = Record<string, WizardValue>;

/** What step content, validators and summaries receive. */
export interface WizardApi {
  values: WizardValues;
  setValue: (name: string, value: WizardValue) => void;
  /** Zero-based index of the current step. */
  stepIndex: number;
  stepCount: number;
  /** The current step's validation message after a blocked Next, otherwise null. */
  error: string | null;
  goTo: (index: number) => void;
}

export interface WizardSummaryItem {
  label: string;
  value: ReactNode;
}

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  content?: ReactNode | ((api: WizardApi) => ReactNode);
  /** Runs on Next/Finish; return a message to stay on the step. */
  validate?: (api: WizardApi) => string | null | undefined;
  /** Rows describing this step's answers on a review step. */
  summary?: (values: WizardValues) => WizardSummaryItem[];
  /** A review step: without `content` it lists every earlier step's summary with a Change button. */
  review?: boolean;
}

const TEAM_SIZES = [
  { value: "1", label: "Just me" },
  { value: "2-10", label: "2–10 people" },
  { value: "11-50", label: "11–50 people" },
  { value: "51+", label: "More than 50 people" },
];

const text = (values: WizardValues, name: string) => {
  const value = values[name];
  return typeof value === "string" ? value.trim() : "";
};
const inviteList = (values: WizardValues) =>
  text(values, "invites")
    .split(/[\s,;]+/)
    .filter(Boolean);

/** Default content: a four-step workspace onboarding (Account, Workspace, Invite team, Review). */
export const DEFAULT_WIZARD_STEPS: WizardStep[] = [
  {
    id: "account",
    title: "Account",
    description: "Your name and email",
    validate: ({ values }) => {
      const missingName = !text(values, "fullName");
      const badEmail = !EMAIL_PATTERN.test(text(values, "email"));
      if (missingName && badEmail) return "Enter your full name and your work email address";
      if (missingName) return "Enter your full name";
      if (badEmail) return "Enter your work email address in the format name@example.com";
      return null;
    },
    content: ({ values, setValue }) => (
      <>
        <Input label="Full name" autoComplete="name" required fullWidth value={String(values["fullName"] ?? "")} onChange={(event) => setValue("fullName", event.target.value)} />
        <Input label="Work email" inputType="email" required fullWidth value={String(values["email"] ?? "")} onChange={(event) => setValue("email", event.target.value)} />
      </>
    ),
    summary: (values) => [
      { label: "Full name", value: text(values, "fullName") },
      { label: "Work email", value: <span dir="ltr">{text(values, "email")}</span> },
    ],
  },
  {
    id: "workspace",
    title: "Workspace",
    description: "Name and team size",
    validate: ({ values }) => (text(values, "workspace") ? null : "Enter a workspace name"),
    content: ({ values, setValue }) => (
      <>
        <Input
          label="Workspace name"
          description="Usually your company or team name. You can change it later."
          required
          fullWidth
          value={String(values["workspace"] ?? "")}
          onChange={(event) => setValue("workspace", event.target.value)}
        />
        <RadioGroup label="Team size" options={TEAM_SIZES} value={String(values["teamSize"] ?? "2-10")} onValueChange={(next) => setValue("teamSize", next)} />
      </>
    ),
    summary: (values) => [
      { label: "Workspace name", value: text(values, "workspace") },
      { label: "Team size", value: TEAM_SIZES.find((size) => size.value === values["teamSize"])?.label ?? "" },
    ],
  },
  {
    id: "invite",
    title: "Invite team",
    description: "Optional",
    validate: ({ values }) => {
      const invalid = inviteList(values).filter((address) => !EMAIL_PATTERN.test(address));
      return invalid.length ? `Check these email addresses: ${invalid.join(", ")}` : null;
    },
    content: ({ values, setValue }) => (
      <>
        <Textarea
          label="Email addresses"
          description="Separate addresses with commas. You can also invite people later."
          rows={3}
          fullWidth
          value={String(values["invites"] ?? "")}
          onChange={(event) => setValue("invites", event.target.value)}
        />
        <Switch label="Send a welcome email with a getting-started guide" checked={values["welcome"] === true} onCheckedChange={(next) => setValue("welcome", next)} />
      </>
    ),
    summary: (values) => {
      const count = inviteList(values).length;
      return [
        { label: "Invitations", value: count === 0 ? "None yet" : `${count} ${count === 1 ? "person" : "people"}` },
        { label: "Welcome email", value: values["welcome"] === true ? "On" : "Off" },
      ];
    },
  },
  { id: "review", title: "Review", description: "Check and finish", review: true },
];

export const DEFAULT_WIZARD_VALUES: WizardValues = { fullName: "", email: "", workspace: "", teamSize: "2-10", invites: "", welcome: true };

export interface WizardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: string;
  headingLevel?: ComplexHeadingLevel;
  description?: string;
  /** Step to start on (1-based, schema). */
  currentStep?: number;
  onStepChange?: (step: number) => void;
  /** Steps; defaults to a four-step workspace onboarding. */
  steps?: WizardStep[];
  values?: WizardValues;
  defaultValues?: WizardValues;
  onValuesChange?: (values: WizardValues) => void;
  /** Called by Finish once the last step is valid; return a promise to show the busy state. */
  onFinish?: (values: WizardValues) => void | Promise<void>;
  /** Called after finishing instead of showing the built-in confirmation. */
  onSuccess?: (values: WizardValues) => void;
  backLabel?: string;
  nextLabel?: string;
  finishLabel?: string;
  changeLabel?: string;
  progressLabel?: string;
  /** Polite announcement on step change. */
  stepLabel?: (step: number, total: number, title: string) => string;
  /** Visible counter above the step heading. */
  counterLabel?: (step: number, total: number) => string;
  successTitle?: string;
  successDescription?: string;
  finishErrorMessage?: string;
  recipe?: string;
}

/**
 * Multi-step flow: a ProgressStepper, the current step's content and Back / Next / Finish. Next runs the step's
 * validation and stays put with a message when it fails. On every step change focus moves to the step heading
 * and "Step 2 of 4: Workspace" is announced politely. Finish shows a success confirmation.
 */
export function Wizard({
  title,
  headingLevel,
  description,
  currentStep,
  onStepChange,
  steps = DEFAULT_WIZARD_STEPS,
  values,
  defaultValues,
  onValuesChange,
  onFinish,
  onSuccess,
  backLabel = "Back",
  nextLabel = "Next",
  finishLabel = "Finish",
  changeLabel = "Change",
  progressLabel = "Progress",
  stepLabel = (step, total, name) => `Step ${step} of ${total}: ${name}`,
  counterLabel = (step, total) => `Step ${step} of ${total}`,
  successTitle = "Your workspace is ready",
  successDescription = "We've saved your answers. You can change them any time in Settings.",
  finishErrorMessage = "Something went wrong while finishing. Try again.",
  recipe,
  className,
  style,
  ...rest
}: WizardProps) {
  const { values: props, style: tokens } = useComponentProps("wizard", definedProps({ title, headingLevel, description, currentStep }), recipe);
  const count = steps.length;
  const startIndex = Math.min(Math.max(0, Math.floor(Number(props["currentStep"] ?? 1)) - 1), Math.max(0, count - 1));
  const [index, setIndex] = useState(startIndex);
  useEffect(() => setIndex(startIndex), [startIndex]);
  const [data, setData] = useControllableState<WizardValues>(values, defaultValues ?? (steps === DEFAULT_WIZARD_STEPS ? DEFAULT_WIZARD_VALUES : {}), onValuesChange);
  const latest = useRef(data);
  latest.current = data;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [finishError, setFinishError] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, announce] = useAnnouncer();
  const [focusRequest, setFocusRequest] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (focusRequest) headingRef.current?.focus();
  }, [focusRequest]);

  const baseId = useId().replace(/:/g, "");
  const titleId = `uxms-wizard${baseId}-title`;
  const stepHeadingId = `uxms-wizard${baseId}-step`;
  const errorId = `uxms-wizard${baseId}-error`;
  const step = steps[Math.min(index, count - 1)];

  const goTo = (next: number) => {
    const target = Math.min(Math.max(0, next), count - 1);
    if (target === index) return;
    setIndex(target);
    setError(null);
    setFinishError(false);
    onStepChange?.(target + 1);
    announce(stepLabel(target + 1, count, steps[target]?.title ?? ""));
    setFocusRequest((n) => n + 1);
  };
  const setValue = (name: string, value: WizardValue) => {
    const next = { ...latest.current, [name]: value };
    latest.current = next;
    setData(next);
  };
  const api: WizardApi = { values: data, setValue, stepIndex: index, stepCount: count, error, goTo };

  const validate = () => {
    const problem = step?.validate?.({ ...api, values: latest.current }) ?? null;
    setError(problem);
    return !problem;
  };
  const next = () => {
    if (validate()) goTo(index + 1);
  };
  const finish = () => {
    if (!validate()) return;
    setFinishError(false);
    const succeed = () => {
      if (!mounted.current) return;
      setBusy(false);
      if (onSuccess) onSuccess(latest.current);
      else setFinished(true);
    };
    const result = onFinish?.(latest.current);
    if (isPromise(result)) {
      setBusy(true);
      result.then(succeed, () => {
        if (!mounted.current) return;
        setBusy(false);
        setFinishError(true);
      });
    } else succeed();
  };

  const Heading = headingTag(props["headingLevel"]);
  const StepHeading = subHeadingTag(props["headingLevel"]);
  const ReviewHeading = subHeadingTag(StepHeading);
  const helper = ((props["description"] as string) ?? "").trim();
  const isLast = index === count - 1;

  const review = () => (
    <div className="uxms-wizard__review">
      {steps.slice(0, index).map((earlier, position) =>
        earlier.summary ? (
          <div key={earlier.id} className="uxms-wizard__review-group">
            <div className="uxms-wizard__review-header">
              <ReviewHeading className="uxms-wizard__review-title">{earlier.title}</ReviewHeading>
              <Button appearance="ghost" size="sm" label={changeLabel} aria-label={`${changeLabel} ${earlier.title.toLocaleLowerCase()}`} onClick={() => goTo(position)} />
            </div>
            <DescriptionList
              kvLayout="inline"
              dlColumns={1}
              items={earlier.summary(data).map((item, row) => ({ id: `${earlier.id}-${row}`, term: item.label, details: item.value === "" ? "—" : item.value }))}
            />
          </div>
        ) : null,
      )}
    </div>
  );

  const content = step ? (typeof step.content === "function" ? step.content(api) : (step.content ?? (step.review ? review() : null))) : null;

  return (
    <div {...rest} className={cx("uxms-wizard", className)} style={mergeStyle(tokens, style)} data-state={finished ? "finished" : "active"} role="group" aria-labelledby={titleId}>
      <div className="uxms-wizard__header">
        <Heading id={titleId} className="uxms-wizard__title">
          {props["title"] as string}
        </Heading>
        {helper ? <p className="uxms-wizard__description">{helper}</p> : null}
      </div>
      <ProgressStepper
        className="uxms-wizard__progress"
        label={progressLabel}
        steps={steps.map((s) => ({ label: s.title, ...(s.description ? { description: s.description } : {}) }))}
        current={finished ? count + 1 : index + 1}
      />
      <LiveRegion message={message} />
      {finished ? (
        <SuccessConfirmation autoFocus className="uxms-wizard__success" headingLevel={StepHeading === "h5" || StepHeading === "h6" ? "h4" : StepHeading} title={successTitle} description={successDescription} />
      ) : step ? (
        <div className="uxms-wizard__step" role="group" aria-labelledby={stepHeadingId}>
          <p className="uxms-wizard__counter">{counterLabel(index + 1, count)}</p>
          <StepHeading ref={headingRef} id={stepHeadingId} tabIndex={-1} className="uxms-wizard__step-title">
            {step.title}
          </StepHeading>
          {step.description ? <p className="uxms-wizard__step-description">{step.description}</p> : null}
          <ValidationMessage id={errorId} status={error ? "error" : "default"} message={error ?? ""} className="uxms-wizard__error" key={error ?? ""} />
          {finishError ? <ValidationMessage className="uxms-wizard__error" status="error" message={finishErrorMessage} /> : null}
          <div className="uxms-wizard__content">{content}</div>
          <div className="uxms-wizard__actions">
            {index > 0 ? <Button appearance="outline" label={backLabel} iconStart="action.arrow-back" disabled={busy} onClick={() => goTo(index - 1)} /> : null}
            {isLast ? (
              <Button label={finishLabel} loading={busy} onClick={finish} aria-describedby={error ? errorId : undefined} />
            ) : (
              <Button label={nextLabel} iconEnd="action.arrow-forward" onClick={next} aria-describedby={error ? errorId : undefined} />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
