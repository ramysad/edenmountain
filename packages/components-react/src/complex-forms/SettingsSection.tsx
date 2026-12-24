import { Children, cloneElement, isValidElement, useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Input } from "../Input.js";
import { Select } from "../Select.js";
import { cx, idList, mergeStyle } from "../composites/internal.js";
import { NumberInput } from "../primitives-forms/NumberInput.js";
import { RadioGroup } from "../primitives-forms/RadioGroup.js";
import { Switch } from "../primitives-forms/Switch.js";
import { Textarea } from "../primitives-forms/Textarea.js";
import { ValidationMessage } from "../primitives-forms/ValidationMessage.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { headingTag, isPromise, type ComplexHeadingLevel } from "./internal.js";

/** Ids a settings row hands to a render-function control. */
export interface SettingsRowControlProps {
  /** Id of the visible row label: use it as the control's aria-labelledby. */
  labelId: string;
  /** Id of the row description, when there is one: add it to aria-describedby. */
  descriptionId?: string;
  label: string;
}

export type SettingsRowControl = ReactNode | ((field: SettingsRowControlProps) => ReactNode);

export interface SettingsItem {
  id: string;
  label: string;
  description?: string;
  control: SettingsRowControl;
}

export interface SettingsRowProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  label: string;
  description?: string;
  /** The control (Switch, Select, Input…) or a render function receiving the label/description ids. */
  control?: SettingsRowControl;
  /** Alternative to `control`. */
  children?: SettingsRowControl;
}

/** Design-system fields that render their own label: the row passes its label to them and hides theirs visually. */
const SELF_LABELLED = new Set<unknown>([Switch, Select, Input, Textarea, RadioGroup, NumberInput]);
const NATIVE_CONTROLS = new Set(["input", "select", "textarea", "button"]);

/**
 * One setting: label and description on the start side, the control on the end side (stacked in narrow
 * containers). Design-system fields receive the row label as their own (visually hidden) label and the row
 * description through aria-describedby; native controls are labelled with aria-labelledby.
 */
export function SettingsRow({ label, description, control, children, className, ...rest }: SettingsRowProps) {
  const baseId = useId().replace(/:/g, "");
  const labelId = `uxms-settings-row${baseId}-label`;
  const descriptionId = description ? `uxms-settings-row${baseId}-description` : undefined;
  const content = control ?? children;
  let rendered: ReactNode = null;
  let labelSource: "row" | "control" | "self" = "self";
  let kind = "custom";
  if (typeof content === "function") rendered = content({ labelId, ...(descriptionId ? { descriptionId } : {}), label });
  else if (isValidElement(content)) {
    const element = content as ReactElement<Record<string, unknown>>;
    const props = element.props;
    const describedBy = idList(descriptionId, props["aria-describedby"] as string | undefined);
    if (SELF_LABELLED.has(element.type)) {
      kind = element.type === Switch ? "switch" : "field";
      const injectLabel = props["label"] === undefined;
      if (injectLabel) labelSource = "control";
      rendered = cloneElement(element, { ...(injectLabel ? { label } : {}), "aria-describedby": describedBy });
    } else if (typeof element.type === "string" && NATIVE_CONTROLS.has(element.type)) {
      kind = "native";
      labelSource = "row";
      rendered = cloneElement(element, {
        ...(props["aria-label"] === undefined && props["aria-labelledby"] === undefined ? { "aria-labelledby": labelId } : {}),
        "aria-describedby": describedBy,
      });
    } else rendered = element;
  } else rendered = content as ReactNode;

  return (
    <div {...rest} className={cx("uxms-settings-row", className)} data-control={kind} data-label-source={labelSource}>
      <div className="uxms-settings-row__text">
        {/* When the control carries the same label (visually hidden), the visible copy is hidden from assistive technology. */}
        <span className="uxms-settings-row__label" id={labelId} aria-hidden={labelSource === "control" || undefined}>
          {label}
        </span>
        {description ? (
          <p className="uxms-settings-row__description" id={descriptionId}>
            {description}
          </p>
        ) : null}
      </div>
      <div className="uxms-settings-row__control">{rendered}</div>
    </div>
  );
}

const DIGEST_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "never", label: "Never" },
];

/** Default content: a realistic Notifications section. */
export const DEFAULT_SETTINGS: SettingsItem[] = [
  { id: "product-updates", label: "Product updates", description: "New features and improvements, about once a month.", control: <Switch defaultChecked /> },
  { id: "mentions", label: "Comments and mentions", description: "When someone replies to you or mentions you in a project.", control: <Switch defaultChecked /> },
  { id: "security", label: "Security alerts", description: "Sign-ins from new devices and password changes. Always on to keep your account safe.", control: <Switch defaultChecked disabled /> },
  { id: "digest", label: "Activity digest", description: "A summary of activity in your workspaces.", control: <Select options={DIGEST_OPTIONS} defaultValue="weekly" /> },
];

export interface SettingsSectionProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  headingLevel?: ComplexHeadingLevel;
  description?: string;
  /** Rows to render (or pass SettingsRow children). Defaults to a Notifications section. */
  settings?: SettingsItem[];
  /** Initial unsaved state (schema): shows the save bar until the changes are saved or discarded. */
  showSaveBar?: boolean;
  /** Controlled unsaved state. Uncontrolled sections mark themselves dirty when a control inside changes. */
  dirty?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  /** Save handler; return a promise to show the saving state until it settles (a rejection keeps the changes). */
  onSave?: () => void | Promise<void>;
  /** Discard handler. Uncontrolled sections also remount their rows so uncontrolled controls return to their defaults. */
  onDiscard?: () => void;
  /** Draw a rule between rows. */
  divided?: boolean;
  unsavedLabel?: string;
  savingLabel?: string;
  savedLabel?: string;
  saveErrorLabel?: string;
  saveLabel?: string;
  discardLabel?: string;
  recipe?: string;
  children?: ReactNode;
}

const CHANGE_TRIGGERS = "[role='switch'], [role='checkbox'], [role='radio'], [role='option'], [aria-pressed]";

/**
 * A titled group of settings: `<section aria-labelledby>` with a heading, description and rows, plus a save
 * bar that appears with unsaved changes — "You have unsaved changes" (role="status"), Discard and Save (with a
 * saving state). After saving or discarding, focus moves to the section heading.
 */
export function SettingsSection({
  title,
  headingLevel,
  description,
  settings,
  showSaveBar,
  dirty,
  onDirtyChange,
  onSave,
  onDiscard,
  divided,
  unsavedLabel = "You have unsaved changes",
  savingLabel = "Saving changes…",
  savedLabel = "Changes saved",
  saveErrorLabel = "Your changes couldn't be saved. Try again.",
  saveLabel = "Save",
  discardLabel = "Discard",
  recipe,
  className,
  style,
  children,
  ...rest
}: SettingsSectionProps) {
  const { values, style: tokens } = useComponentProps("settings-section", definedProps({ title, headingLevel, description, showSaveBar, divided }), recipe);
  const baseId = useId().replace(/:/g, "");
  const titleId = `uxms-settings-section${baseId}-title`;
  const initialDirty = values["showSaveBar"] === true;
  const [internalDirty, setInternalDirty] = useState(initialDirty);
  useEffect(() => setInternalDirty(initialDirty), [initialDirty]);
  const isDirty = dirty ?? internalDirty;
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<"" | "saved" | "error">("");
  const [resetKey, setResetKey] = useState(0);
  const [focusHeading, setFocusHeading] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!focusHeading) return;
    headingRef.current?.focus();
    setFocusHeading(false);
  }, [focusHeading]);

  const setDirty = (next: boolean) => {
    if (dirty === undefined) setInternalDirty(next);
    if (next !== isDirty) onDirtyChange?.(next);
  };
  const markDirty = () => {
    if (saving) return;
    setFeedback("");
    if (!isDirty) setDirty(true);
  };

  const finishSave = () => {
    setSaving(false);
    setDirty(false);
    setFeedback("saved");
    setFocusHeading(true);
  };
  const save = () => {
    setFeedback("");
    const result = onSave?.();
    if (isPromise(result)) {
      setSaving(true);
      result.then(
        () => mounted.current && finishSave(),
        () => {
          if (!mounted.current) return;
          setSaving(false);
          setFeedback("error");
        },
      );
    } else finishSave();
  };
  const discard = () => {
    onDiscard?.();
    setDirty(false);
    setFeedback("");
    if (dirty === undefined) setResetKey((key) => key + 1);
    setFocusHeading(true);
  };

  const Heading = headingTag(values["headingLevel"]);
  const helper = ((values["description"] as string) ?? "").trim();
  // Generic renderers pass an empty children array when nothing is nested: fall back to the rows.
  const rows = Children.count(children) > 0 ? children : (settings ?? DEFAULT_SETTINGS).map((item) => <SettingsRow key={item.id} label={item.label} description={item.description} control={item.control} />);
  const status = isDirty ? (saving ? savingLabel : unsavedLabel) : feedback === "saved" ? savedLabel : "";
  const barState = isDirty ? (saving ? "saving" : "dirty") : feedback === "saved" ? "saved" : "clean";

  return (
    <section
      {...rest}
      aria-labelledby={titleId}
      className={cx("uxms-settings-section", className)}
      style={mergeStyle(tokens, style) as CSSProperties}
      data-dirty={isDirty || undefined}
      data-divided={values["divided"] === true || undefined}
    >
      <div className="uxms-settings-section__header">
        <Heading ref={headingRef} id={titleId} tabIndex={-1} className="uxms-settings-section__title">
          {values["title"] as string}
        </Heading>
        {helper ? <p className="uxms-settings-section__description">{helper}</p> : null}
      </div>
      <div
        key={resetKey}
        className="uxms-settings-section__rows"
        onChange={markDirty}
        onClick={(event: MouseEvent<HTMLDivElement>) => {
          const target = event.target as Element | null;
          if (target?.closest?.(CHANGE_TRIGGERS)) markDirty();
        }}
      >
        {rows}
      </div>
      <div className="uxms-settings-section__save-bar" data-state={barState}>
        <p className="uxms-settings-section__save-status" role="status">
          {status}
        </p>
        {feedback === "error" ? <ValidationMessage className="uxms-settings-section__save-error" status="error" message={saveErrorLabel} size="sm" /> : null}
        {isDirty ? (
          <div className="uxms-settings-section__save-actions">
            <Button appearance="outline" size="sm" label={discardLabel} disabled={saving} onClick={discard} />
            <Button size="sm" label={saveLabel} loading={saving} onClick={save} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
