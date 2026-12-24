import { useId, useRef, useState, type ChangeEvent, type ClipboardEvent, type FocusEvent, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent } from "react";
import type { FieldStatus } from "../Checkbox.js";
import { Tag } from "../primitives-display/Tag.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FieldFrame, LiveRegion, cx, fieldIds, idList, mergeStyle, useAnnouncer, useControllableState, type CompositeSize } from "./internal.js";

export interface TagInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "value" | "defaultValue" | "onChange" | "disabled" | "required" | "placeholder"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  size?: CompositeSize;
  shape?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (tags: string[]) => void;
  /** Most tags allowed (0 = no limit). */
  maxTags?: number;
  /** Return an error message to reject an entry. */
  validate?: (tag: string, tags: readonly string[]) => string | null | undefined | void;
  /** Keys that turn the typed text into a tag besides Enter (default comma and semicolon). Pasted text is split on them and on new lines. */
  separators?: string[];
  /** Turn leftover text into a tag when focus leaves (default true). */
  addOnBlur?: boolean;
  /** Submits each tag under this name. */
  name?: string;
  /** Visually hidden instructions linked to the field. */
  hint?: string;
  formatDuplicate?: (tag: string) => string;
  formatLimit?: (max: number) => string;
  recipe?: string;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Free text becomes removable tags on Enter, a separator key or a paste containing separators. Duplicates
 * (case-insensitive), entries rejected by `validate` and entries beyond the limit stay in the field with an
 * error message (role="alert"); additions and removals are announced politely.
 */
export function TagInput({
  label,
  description,
  message,
  status,
  size,
  shape,
  required,
  disabled,
  placeholder,
  value,
  defaultValue = [],
  onValueChange,
  maxTags,
  validate,
  separators = [",", ";"],
  addOnBlur = true,
  name,
  hint = "Press Enter or comma to add. Backspace removes the last entry.",
  formatDuplicate = (tag) => `“${tag}” is already added.`,
  formatLimit = (max) => `You can add up to ${max}.`,
  recipe,
  id,
  className,
  style,
  onKeyDown,
  onPaste,
  onBlur,
  ...rest
}: TagInputProps) {
  const { values, style: tokens } = useComponentProps("tag-input", definedProps({ label, description, message, status, size, shape, required, disabled, placeholder, maxTags }), recipe);
  const autoId = useId();
  const inputId = id ?? `uxms-tag-input${autoId}`;
  const ids = fieldIds(inputId);
  const hintId = `${inputId}-hint`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [tags, setTags] = useControllableState(value, defaultValue, onValueChange);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [announcement, announce] = useAnnouncer();
  const max = Math.max(0, Number(values["maxTags"]) || 0);
  const isDisabled = values["disabled"] === true;
  const splitPattern = new RegExp(`[${separators.map(escapeRegExp).join("")}\\n\\r]`);

  const addEntries = (raw: string) => {
    const parts = raw.split(splitPattern).map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) {
      setText("");
      return;
    }
    const next = [...tags];
    const added: string[] = [];
    const rejected: string[] = [];
    let problem = "";
    for (const part of parts) {
      let issue = "";
      if (max > 0 && next.length >= max) issue = formatLimit(max);
      else if (next.some((tag) => tag.toLocaleLowerCase() === part.toLocaleLowerCase())) issue = formatDuplicate(part);
      else issue = validate?.(part, next) || "";
      if (issue) {
        rejected.push(part);
        problem ||= issue;
      } else {
        next.push(part);
        added.push(part);
      }
    }
    if (added.length > 0) {
      setTags(next);
      announce(added.length === 1 ? `${added[0]} added` : `${added.length} entries added`);
    }
    setText(rejected.join(", "));
    setError(problem);
    if (problem) setErrorKey((key) => key + 1);
  };

  const removeAt = (index: number) => {
    const tag = tags[index];
    if (tag === undefined) return;
    setTags(tags.filter((_, i) => i !== index));
    setError("");
    announce(`${tag} removed`);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || isDisabled) return;
    if (event.key === "Enter" && text.trim()) {
      event.preventDefault();
      addEntries(text);
    } else if (separators.includes(event.key)) {
      event.preventDefault();
      addEntries(text);
    } else if (event.key === "Backspace" && text === "" && tags.length > 0) {
      event.preventDefault();
      removeAt(tags.length - 1);
    }
  };
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(event);
    if (event.defaultPrevented) return;
    const pasted = event.clipboardData.getData("text");
    if (!splitPattern.test(pasted)) return;
    event.preventDefault();
    addEntries(`${text}${pasted}`);
  };
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value);
    if (error) setError("");
  };
  const handleRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    if (addOnBlur && text.trim()) addEntries(text);
  };
  const focusInput = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget || (event.target as HTMLElement).classList.contains("uxms-tag-input__tags")) inputRef.current?.focus();
  };

  const propStatus = values["status"] as FieldStatus;
  const effectiveStatus: FieldStatus = error ? "error" : propStatus;
  const statusMessage = error || (propStatus !== "default" ? (values["message"] as string) : "");
  const helper = values["description"] as string;
  const fieldSize = values["size"] as CompositeSize;
  const fieldLabel = values["label"] as string;

  return (
    <div
      ref={rootRef}
      className={cx("uxms-tag-input", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      onBlur={handleRootBlur}
    >
      <FieldFrame
        block="tag-input"
        htmlFor={inputId}
        labelId={ids.labelId}
        label={fieldLabel}
        required={values["required"] === true}
        size={fieldSize}
        description={helper}
        descriptionId={ids.descriptionId}
        status={effectiveStatus}
        message={statusMessage}
        messageId={ids.messageId}
        messageKey={errorKey}
      >
        <div className="uxms-tag-input__control" onClick={focusInput}>
          {tags.length > 0 ? (
            <ul className="uxms-tag-input__tags" aria-label={fieldLabel}>
              {tags.map((tag, index) => (
                <li key={`${tag}-${index}`}>
                  <Tag label={tag} size="sm" removable disabled={isDisabled} onRemove={() => removeAt(index)} />
                </li>
              ))}
            </ul>
          ) : null}
          <input
            autoComplete="off"
            {...rest}
            ref={inputRef}
            id={inputId}
            type="text"
            className="uxms-tag-input__input"
            value={text}
            placeholder={(values["placeholder"] as string) || undefined}
            disabled={isDisabled}
            aria-required={values["required"] === true || undefined}
            aria-invalid={effectiveStatus === "error" || undefined}
            aria-describedby={idList(helper && ids.descriptionId, statusMessage && ids.messageId, hintId, rest["aria-describedby"])}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={onBlur}
          />
        </div>
      </FieldFrame>
      <span id={hintId} className="uxms-visually-hidden">
        {hint}
      </span>
      <LiveRegion message={announcement} />
      {name ? tags.map((tag) => <input key={tag} type="hidden" name={name} value={tag} />) : null}
    </div>
  );
}
