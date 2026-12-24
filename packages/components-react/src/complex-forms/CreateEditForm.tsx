import { useEffect, useId, useRef, useState, type FormEvent, type FormHTMLAttributes, type MouseEvent } from "react";
import { Button } from "../Button.js";
import type { IsoDate } from "../Calendar.js";
import { Alert } from "../composites-feedback/Alert.js";
import { SuccessConfirmation, type SuccessConfirmationItem } from "../composites-feedback/SuccessConfirmation.js";
import { FormField } from "../composites/FormField.js";
import { Link } from "../primitives-display/Link.js";
import { cx, mergeStyle, type CompositeSize } from "../composites/internal.js";
import { RadioGroup } from "../primitives-forms/RadioGroup.js";
import { Switch } from "../primitives-forms/Switch.js";
import { Textarea } from "../primitives-forms/Textarea.js";
import { ValidationMessage } from "../primitives-forms/ValidationMessage.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { DatePicker } from "./DatePicker.js";
import { formatDateLong, resolveDateLocale } from "./dates.js";
import { EMAIL_PATTERN, headingTag, isPromise, subHeadingTag, type ComplexHeadingLevel } from "./internal.js";

export type CreateEditFormMode = "create" | "edit";
export type CreateEditFormValue = string | boolean;
export type CreateEditFormValues = Record<string, CreateEditFormValue>;
export type CreateEditFormFieldType = "text" | "email" | "textarea" | "select" | "date" | "switch" | "radio";

export interface CreateEditFormOption {
  value: string;
  label: string;
  description?: string;
}

export interface CreateEditFormField {
  name: string;
  label: string;
  type: CreateEditFormFieldType;
  required?: boolean;
  description?: string;
  /** Choices for "select" and "radio" fields. */
  options?: CreateEditFormOption[];
  /** Extra check run on submit; return a message to report a problem. */
  validate?: (value: CreateEditFormValue, values: CreateEditFormValues) => string | null | undefined;
  /** Message when a required field is empty (defaults to "Enter …" / "Choose …"). */
  requiredMessage?: string;
  placeholder?: string;
  autoComplete?: string;
  /** Limits for "date" fields (ISO). */
  min?: IsoDate;
  max?: IsoDate;
}

export interface CreateEditFormSection {
  id: string;
  title: string;
  description?: string;
  fields: CreateEditFormField[];
}

export interface CreateEditFormProblem {
  name: string;
  message: string;
}

const VISIBILITY_OPTIONS: CreateEditFormOption[] = [
  { value: "private", label: "Private", description: "Only people you invite" },
  { value: "team", label: "Team", description: "Everyone in your organisation" },
  { value: "public", label: "Public", description: "Anyone with the link can view" },
];

export const DEFAULT_CREATE_EDIT_FORM_SECTIONS: CreateEditFormSection[] = [
  {
    id: "details",
    title: "Project details",
    fields: [
      {
        name: "name",
        label: "Project name",
        type: "text",
        required: true,
        description: "Shown in the sidebar and in notifications.",
        requiredMessage: "Enter a project name",
        autoComplete: "off",
        validate: (value) => (typeof value === "string" && value.trim().length > 60 ? "Project name must be 60 characters or fewer" : null),
      },
      { name: "ownerEmail", label: "Owner email", type: "email", required: true, description: "We send status updates to this person.", requiredMessage: "Enter the project owner's email address", autoComplete: "email" },
      { name: "description", label: "Description", type: "textarea", description: "What the project is for and who it helps." },
    ],
  },
  {
    id: "access",
    title: "Access and schedule",
    fields: [
      { name: "visibility", label: "Visibility", type: "radio", required: true, options: VISIBILITY_OPTIONS, requiredMessage: "Choose who can see the project" },
      { name: "dueDate", label: "Due date", type: "date", description: "Leave empty if there is no deadline." },
      { name: "notifications", label: "Email me when the project changes", type: "switch" },
    ],
  },
];

const CREATE_VALUES: CreateEditFormValues = { name: "", ownerEmail: "", description: "", visibility: "private", dueDate: "", notifications: true };
const EDIT_VALUES: CreateEditFormValues = {
  name: "Atlas website redesign",
  ownerEmail: "layla.haddad@example.com",
  description: "Rebuild the marketing site on the new design system, with accessible components and faster pages.",
  visibility: "team",
  dueDate: "2026-12-15",
  notifications: true,
};

const lower = (text: string) => text.charAt(0).toLocaleLowerCase() + text.slice(1);
const isEmpty = (value: CreateEditFormValue | undefined) => (typeof value === "boolean" ? value === false : !value || !String(value).trim());

function initialValues(fields: CreateEditFormField[], mode: CreateEditFormMode, usingDefaults: boolean, given: CreateEditFormValues | undefined): CreateEditFormValues {
  const base: CreateEditFormValues = usingDefaults ? { ...(mode === "edit" ? EDIT_VALUES : CREATE_VALUES) } : {};
  for (const field of fields) if (!(field.name in base)) base[field.name] = field.type === "switch" ? false : "";
  return { ...base, ...given };
}

export interface CreateEditFormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, "title" | "onSubmit" | "defaultValue"> {
  /** "create" or "edit": changes the default title, submit label and success message. */
  mode?: CreateEditFormMode;
  /** Schema name for `mode` (Studio and Storybook controls). */
  formMode?: CreateEditFormMode;
  /** Heading; empty uses the mode's title ("Create project" / "Edit project"). */
  title?: string;
  headingLevel?: ComplexHeadingLevel;
  description?: string;
  size?: CompositeSize;
  /** Show the submit button busy (Studio preview of the saving state). */
  loading?: boolean;
  /** Field groups, each a fieldset with a heading. Defaults to a project form. */
  sections?: CreateEditFormSection[];
  /** A flat list of fields (one untitled group); ignored when `sections` is given. */
  fields?: CreateEditFormField[];
  values?: CreateEditFormValues;
  defaultValues?: CreateEditFormValues;
  onValuesChange?: (values: CreateEditFormValues) => void;
  /** Called with valid values; return a promise to show the saving state. A rejection shows an error. */
  onSubmit?: (values: CreateEditFormValues) => void | Promise<void>;
  /** Called after a successful submit instead of showing the built-in confirmation. */
  onSuccess?: (values: CreateEditFormValues) => void;
  /** Cancel handler; without one, Cancel restores the initial values. */
  onCancel?: () => void;
  /** Called with the problems found when a submit is blocked. */
  onInvalidSubmit?: (problems: CreateEditFormProblem[]) => void;
  createTitle?: string;
  editTitle?: string;
  submitLabel?: string;
  cancelLabel?: string;
  successTitle?: string;
  successDescription?: string;
  submitErrorMessage?: string;
  requiredNote?: string | false;
  /** Error summary heading for `count` problems. */
  summaryTitle?: (count: number) => string;
  locale?: string;
  today?: IsoDate;
  recipe?: string;
}

/**
 * Create or edit form built from field descriptions. Submitting validates every field: problems appear inline
 * and in an error summary at the top (role="alert", focused, with links that move focus to each field). Valid
 * values go to `onSubmit`; a returned promise shows the saving state, then a success confirmation.
 */
export function CreateEditForm({
  mode,
  formMode: schemaMode,
  title,
  headingLevel,
  description,
  size,
  loading,
  sections,
  fields,
  values,
  defaultValues,
  onValuesChange,
  onSubmit,
  onSuccess,
  onCancel,
  onInvalidSubmit,
  createTitle = "Create project",
  editTitle = "Edit project",
  submitLabel,
  cancelLabel = "Cancel",
  successTitle,
  successDescription,
  submitErrorMessage = "The project couldn't be saved. Check your connection and try again.",
  requiredNote = "Fields marked with an asterisk (*) are required.",
  summaryTitle = (count) => (count === 1 ? "There is 1 problem" : `There are ${count} problems`),
  locale,
  today,
  recipe,
  id,
  className,
  style,
  ...rest
}: CreateEditFormProps) {
  const { values: props, style: tokens } = useComponentProps("create-edit-form", definedProps({ formMode: mode ?? schemaMode, title, headingLevel, description, size, loading }), recipe);
  const formMode: CreateEditFormMode = props["formMode"] === "edit" ? "edit" : "create";
  const usingDefaults = !sections && !fields;
  const groups: CreateEditFormSection[] = sections ?? (fields ? [{ id: "fields", title: "", fields }] : DEFAULT_CREATE_EDIT_FORM_SECTIONS);
  const allFields = groups.flatMap((group) => group.fields);
  const baseId = useId().replace(/:/g, "");
  const formId = id ?? `uxms-create-edit-form${baseId}`;
  const titleId = `${formId}-title`;
  const summaryId = `${formId}-summary`;
  const fieldId = (name: string) => `${formId}-${name}`;
  const lang = resolveDateLocale(locale);

  const [initial, setInitial] = useState(() => initialValues(allFields, formMode, usingDefaults, defaultValues));
  const [internal, setInternal] = useState<CreateEditFormValues>(initial);
  const current = values ?? internal;
  const latest = useRef(current);
  latest.current = current;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<CreateEditFormProblem[]>([]);
  const [dateErrors, setDateErrors] = useState<Record<string, string | null>>({});
  const [focusSummary, setFocusSummary] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [done, setDone] = useState<CreateEditFormValues | null>(null);
  const [focusTitle, setFocusTitle] = useState(0);
  // Remounting the fields on Cancel also clears text a date field could not parse.
  const [resetKey, setResetKey] = useState(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (focusSummary) document.getElementById(summaryId)?.focus();
  }, [focusSummary, summaryId]);
  useEffect(() => {
    if (focusTitle) document.getElementById(titleId)?.focus();
  }, [focusTitle, titleId]);
  // The built-in sample values follow the mode (an empty create form, a filled-in edit form).
  const previousMode = useRef(formMode);
  useEffect(() => {
    if (previousMode.current === formMode) return;
    previousMode.current = formMode;
    if (!usingDefaults || defaultValues) return;
    const next = initialValues(allFields, formMode, true, undefined);
    setInitial(next);
    latest.current = next;
    setInternal(next);
    setErrors({});
    setSummary([]);
    setDone(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formMode]);

  const check = (field: CreateEditFormField, all: CreateEditFormValues, dateProblems = dateErrors): string | null => {
    const value = all[field.name];
    if (field.type === "date" && dateProblems[field.name]) return dateProblems[field.name] ?? null;
    if (field.required && isEmpty(value)) {
      if (field.requiredMessage) return field.requiredMessage;
      if (field.type === "switch") return `Turn on “${field.label}” to continue`;
      return `${field.type === "select" || field.type === "radio" ? "Choose" : "Enter"} ${lower(field.label)}`;
    }
    if (field.type === "email" && typeof value === "string" && value.trim() && !EMAIL_PATTERN.test(value.trim())) return "Enter an email address in the format name@example.com";
    return field.validate?.(value ?? "", all) ?? null;
  };

  const setValue = (field: CreateEditFormField, value: CreateEditFormValue, dateProblem?: string | null) => {
    const next = { ...latest.current, [field.name]: value };
    latest.current = next;
    if (!values) setInternal(next);
    onValuesChange?.(next);
    const nextDateErrors = dateProblem !== undefined ? { ...dateErrors, [field.name]: dateProblem } : dateErrors;
    if (dateProblem !== undefined) setDateErrors(nextDateErrors);
    // Errors clear as soon as a field is fixed; new problems wait for the next submit.
    if (errors[field.name] && !check(field, next, nextDateErrors)) {
      setErrors((old) => {
        const copy = { ...old };
        delete copy[field.name];
        return copy;
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const all = latest.current;
    const problems: CreateEditFormProblem[] = [];
    const nextErrors: Record<string, string> = {};
    for (const field of allFields) {
      const problem = check(field, all);
      if (problem) {
        problems.push({ name: field.name, message: problem });
        nextErrors[field.name] = problem;
      }
    }
    setErrors(nextErrors);
    setSubmitError(false);
    if (problems.length) {
      setSummary(problems);
      setFocusSummary((n) => n + 1);
      onInvalidSubmit?.(problems);
      return;
    }
    setSummary([]);
    const succeed = () => {
      if (!mounted.current) return;
      setSaving(false);
      if (onSuccess) onSuccess(all);
      else setDone(all);
    };
    const result = onSubmit?.(all);
    if (isPromise(result)) {
      setSaving(true);
      result.then(succeed, () => {
        if (!mounted.current) return;
        setSaving(false);
        setSubmitError(true);
        setFocusSummary((n) => n + 1);
      });
    } else succeed();
  };

  const cancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    latest.current = initial;
    if (!values) setInternal(initial);
    onValuesChange?.(initial);
    setErrors({});
    setSummary([]);
    setDateErrors({});
    setSubmitError(false);
    setResetKey((key) => key + 1);
  };

  const focusTarget = (field: CreateEditFormField) => {
    if (field.type !== "radio") return fieldId(field.name);
    const options = field.options ?? [];
    const index = Math.max(0, options.findIndex((option) => option.value === current[field.name]));
    return `${fieldId(field.name)}-option-${index}`;
  };
  const jumpTo = (event: MouseEvent<HTMLAnchorElement>, field: CreateEditFormField) => {
    event.preventDefault();
    const target = document.getElementById(focusTarget(field));
    target?.focus();
    target?.scrollIntoView?.({ block: "center" });
  };

  const Heading = headingTag(props["headingLevel"]);
  const SectionHeading = subHeadingTag(props["headingLevel"]);
  const heading = ((props["title"] as string) ?? "").trim() || (formMode === "edit" ? editTitle : createTitle);
  const submitText = submitLabel ?? (formMode === "edit" ? "Save changes" : createTitle);
  const sizeValue = props["size"] as CompositeSize;
  const isSaving = saving || props["loading"] === true;
  const helper = ((props["description"] as string) ?? "").trim();
  const hasRequired = allFields.some((field) => field.required);

  if (done) {
    const display = (field: CreateEditFormField): string => {
      const value = done[field.name];
      if (field.type === "date" && typeof value === "string") return formatDateLong(value, lang);
      if (field.options) return field.options.find((option) => option.value === value)?.label ?? String(value);
      return String(value);
    };
    const items: SuccessConfirmationItem[] = allFields
      .filter((field) => field.type !== "switch" && field.type !== "textarea" && !isEmpty(done[field.name]))
      .slice(0, 4)
      .map((field) => ({ id: field.name, label: field.label, value: field.type === "email" ? <span dir="ltr">{display(field)}</span> : display(field) }));
    return (
      <div id={formId} className={cx("uxms-create-edit-form", className)} style={mergeStyle(tokens, style)} data-state="success">
        <SuccessConfirmation
          autoFocus
          headingLevel={headingTag(props["headingLevel"])}
          title={successTitle ?? (formMode === "edit" ? "Changes saved" : "Project created")}
          description={successDescription ?? (formMode === "edit" ? "Everyone on the project can see the update now." : "Invite people to start working on it together.")}
          items={items}
          primaryAction={{ label: formMode === "edit" ? "Keep editing" : "Create another project", onClick: () => {
            if (formMode === "create") {
              latest.current = initial;
              if (!values) setInternal(initial);
            }
            setDone(null);
            setFocusTitle((n) => n + 1);
          } }}
        />
      </div>
    );
  }

  const renderField = (field: CreateEditFormField) => {
    const fid = fieldId(field.name);
    const value = current[field.name];
    const error = errors[field.name];
    const status = error ? ("error" as const) : ("default" as const);
    const common = { label: field.label, ...(field.description ? { description: field.description } : {}), status, message: error ?? "", required: field.required === true, size: sizeValue };
    switch (field.type) {
      case "textarea":
        return <Textarea key={field.name} id={fid} name={field.name} rows={4} fullWidth placeholder={field.placeholder} value={String(value ?? "")} onChange={(event) => setValue(field, event.target.value)} {...common} />;
      case "radio":
        return (
          <RadioGroup
            key={field.name}
            id={fid}
            name={field.name}
            options={field.options ?? []}
            value={String(value ?? "")}
            onValueChange={(next) => setValue(field, next)}
            {...common}
          />
        );
      case "date":
        return (
          <DatePicker
            key={field.name}
            id={fid}
            name={field.name}
            value={typeof value === "string" ? value : ""}
            onValueChange={(next, detail) => setValue(field, next, detail.error)}
            min={field.min}
            max={field.max}
            locale={locale}
            today={today}
            {...common}
          />
        );
      case "switch":
        return (
          <div key={field.name} className="uxms-create-edit-form__switch">
            <Switch
              id={fid}
              name={field.name}
              label={field.label}
              description={field.description}
              size={sizeValue}
              checked={value === true}
              onCheckedChange={(next) => setValue(field, next)}
              aria-describedby={error ? `${fid}-error` : undefined}
              aria-invalid={error ? true : undefined}
            />
            <ValidationMessage id={`${fid}-error`} status={status} message={error ?? ""} size="sm" />
          </div>
        );
      case "select":
        return (
          <FormField key={field.name} controlId={fid} {...common}>
            <select name={field.name} value={String(value ?? "")} onChange={(event) => setValue(field, event.target.value)}>
              <option value="">{field.placeholder ?? "Choose an option"}</option>
              {(field.options ?? []).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
        );
      default:
        return (
          <FormField key={field.name} controlId={fid} {...common}>
            <input
              type={field.type === "email" ? "email" : "text"}
              name={field.name}
              value={String(value ?? "")}
              placeholder={field.placeholder}
              autoComplete={field.autoComplete}
              dir={field.type === "email" ? "ltr" : undefined}
              {...(field.type === "email" ? { inputMode: "email" as const } : {})}
              onChange={(event) => setValue(field, event.target.value)}
            />
          </FormField>
        );
    }
  };

  return (
    <form
      {...rest}
      id={formId}
      noValidate
      aria-labelledby={titleId}
      aria-busy={isSaving || undefined}
      className={cx("uxms-create-edit-form", className)}
      style={mergeStyle(tokens, style)}
      data-mode={formMode}
      data-size={sizeValue}
      onSubmit={handleSubmit}
    >
      <div className="uxms-create-edit-form__header">
        <Heading id={titleId} tabIndex={-1} className="uxms-create-edit-form__title">
          {heading}
        </Heading>
        {helper ? <p className="uxms-create-edit-form__description">{helper}</p> : null}
        {hasRequired && requiredNote ? <p className="uxms-create-edit-form__note">{requiredNote}</p> : null}
      </div>
      {submitError ? (
        <Alert id={summaryId} tabIndex={-1} className="uxms-create-edit-form__summary" alertStatus="error" live title={submitErrorMessage} />
      ) : summary.length > 0 ? (
        <Alert id={summaryId} tabIndex={-1} className="uxms-create-edit-form__summary" alertStatus="error" live title={summaryTitle(summary.length)}>
          <ul className="uxms-create-edit-form__summary-list">
            {summary.map((problem) => {
              const field = allFields.find((f) => f.name === problem.name)!;
              return (
                <li key={problem.name}>
                  <Link className="uxms-create-edit-form__summary-link" href={`#${focusTarget(field)}`} onClick={(event) => jumpTo(event, field)}>
                    {problem.message}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Alert>
      ) : null}
      {groups.map((group) =>
        group.title ? (
          <fieldset key={`${group.id}-${resetKey}`} className="uxms-create-edit-form__section">
            <legend className="uxms-create-edit-form__legend">
              <SectionHeading className="uxms-create-edit-form__section-title">{group.title}</SectionHeading>
            </legend>
            {group.description ? <p className="uxms-create-edit-form__section-description">{group.description}</p> : null}
            <div className="uxms-create-edit-form__fields">{group.fields.map(renderField)}</div>
          </fieldset>
        ) : (
          <div key={`${group.id}-${resetKey}`} className="uxms-create-edit-form__fields">
            {group.fields.map(renderField)}
          </div>
        ),
      )}
      <div className="uxms-create-edit-form__actions">
        <Button type="submit" label={submitText} loading={isSaving} size={sizeValue} />
        <Button appearance="outline" label={cancelLabel} disabled={isSaving} size={sizeValue} onClick={cancel} />
      </div>
    </form>
  );
}
