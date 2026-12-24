import { useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type InputHTMLAttributes, type MouseEvent } from "react";
import { Icon } from "../Icon.js";
import { IconButton } from "./IconButton.js";
import type { FieldStatus } from "../Checkbox.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FieldMessage, classNames, idList } from "./field.js";

export interface FileUploadProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "disabled" | "multiple" | "value" | "defaultValue"> {
  label?: string;
  description?: string;
  message?: string;
  status?: FieldStatus;
  shape?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Largest accepted file in bytes; bigger files are rejected with a message. */
  maxSize?: number;
  /** Controlled file list (use with onFilesChange). */
  files?: File[];
  defaultFiles?: File[];
  onFilesChange?: (files: File[]) => void;
  /** Visible text of the picker button. */
  buttonLabel?: string;
  /** Prompt shown in the dropzone. */
  dropLabel?: string;
  /** Accessible name of each remove button. */
  removeLabel?: (fileName: string) => string;
  recipe?: string;
}

/** Human-readable size, e.g. 2.4 MB. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 10 ? Math.round(size) : Math.round(size * 10) / 10} ${units[unit]}`;
}

function matchesAccept(file: File, accept: string | undefined): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => (rule.startsWith(".") ? name.endsWith(rule) : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : type === rule));
}

const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * Native file input (visually hidden, still focusable) inside a dropzone. The visible "Choose files" button
 * is the input's <label>, so Enter/Space and clicks open the platform picker; dropped files are validated
 * against `accept` and `maxSize`, and additions/removals are announced politely.
 */
export function FileUpload({
  label,
  description,
  message,
  status,
  shape,
  multiple,
  disabled,
  fullWidth,
  maxSize,
  files,
  defaultFiles,
  onFilesChange,
  buttonLabel,
  dropLabel = "Drag and drop here, or",
  removeLabel = (fileName) => `Remove ${fileName}`,
  recipe,
  id,
  className,
  style,
  accept,
  onChange,
  ...rest
}: FileUploadProps) {
  const { values, style: tokens } = useComponentProps("file-upload", definedProps({ label, description, message, status, shape, multiple, disabled, fullWidth }), recipe);
  const autoId = useId();
  const inputId = id ?? `uxms-file-upload${autoId}`;
  const labelId = `${inputId}-label`;
  const buttonId = `${inputId}-button`;
  const descriptionId = `${inputId}-description`;
  const messageId = `${inputId}-message`;
  const inputRef = useRef<HTMLInputElement>(null);
  const removeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [internal, setInternal] = useState<File[]>(defaultFiles ?? []);
  const selected = files ?? internal;
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [announcement, setAnnouncement] = useState({ id: 0, text: "" });
  const [focusIndex, setFocusIndex] = useState<number | undefined>();
  // Bumped on every pick so a rejected selection is cleared from the native input too.
  const [syncKey, setSyncKey] = useState(0);
  const allowMany = values["multiple"] === true;
  const isDisabled = values["disabled"] === true;
  const helper = values["description"] as string;
  const effectiveStatus: FieldStatus = errors.length ? "error" : (values["status"] as FieldStatus);
  const statusMessage = errors.length ? errors.join(" ") : effectiveStatus !== "default" ? (values["message"] as string) : "";

  // Mirror the list into the native input so plain form submission includes the files.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    if (typeof DataTransfer === "function") {
      try {
        const transfer = new DataTransfer();
        selected.forEach((file) => transfer.items.add(file));
        input.files = transfer.files;
        return;
      } catch {
        // Fall through: browsers without a constructible DataTransfer keep the list in React state only.
      }
    }
    input.value = "";
  }, [selected, syncKey]);

  useEffect(() => {
    if (focusIndex === undefined) return;
    const target = removeRefs.current[focusIndex];
    if (target) target.focus();
    else inputRef.current?.focus();
    setFocusIndex(undefined);
  }, [focusIndex]);

  const announce = (text: string) => setAnnouncement((previous) => ({ id: previous.id + 1, text }));
  const update = (next: File[]) => {
    if (files === undefined) setInternal(next);
    onFilesChange?.(next);
  };

  const add = (incoming: File[]) => {
    if (isDisabled || incoming.length === 0) return;
    const problems: string[] = [];
    const accepted: File[] = [];
    for (const file of incoming) {
      if (!matchesAccept(file, accept)) problems.push(`${file.name} isn't an accepted file type.`);
      else if (maxSize !== undefined && file.size > maxSize) problems.push(`${file.name} is larger than ${formatFileSize(maxSize)}.`);
      else accepted.push(file);
    }
    let added = accepted;
    if (!allowMany && accepted.length > 1) {
      problems.push("Only one file can be added; the first one was kept.");
      added = accepted.slice(0, 1);
    }
    added = added.filter((file) => !selected.some((existing) => sameFile(existing, file)));
    setErrors(problems);
    setSyncKey((key) => key + 1);
    if (added.length) {
      update(allowMany ? [...selected, ...added] : added);
      announce(added.length === 1 ? `Added ${added[0]!.name}.` : `Added ${added.length} files.`);
    }
  };

  const remove = (index: number) => {
    const file = selected[index];
    if (!file) return;
    const next = selected.filter((_, i) => i !== index);
    update(next);
    setErrors([]);
    announce(`Removed ${file.name}.`);
    setFocusIndex(next.length ? Math.min(index, next.length - 1) : -1);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    add(Array.from(event.target.files ?? []));
    onChange?.(event);
  };

  const handleDrag = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (isDisabled) return;
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    if (event.type === "dragleave") {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
    } else setDragging(true);
  };
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    add(Array.from(event.dataTransfer?.files ?? []));
  };
  // Pointer convenience: clicking anywhere in the dropzone opens the picker (keyboard users use the button).
  const handleZoneClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isDisabled || (event.target as Element).closest("label, input, button")) return;
    inputRef.current?.click();
  };

  const pickerText = buttonLabel ?? (allowMany ? "Choose files" : "Choose a file");

  return (
    <div
      className={classNames("uxms-file-upload", className)}
      style={{ ...(tokens as CSSProperties), ...style }}
      data-status={effectiveStatus}
      data-disabled={isDisabled || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <label className="uxms-file-upload__label" id={labelId} htmlFor={inputId}>
        {values["label"] as string}
      </label>
      {helper && (
        <p className="uxms-file-upload__description" id={descriptionId}>
          {helper}
        </p>
      )}
      <div
        className="uxms-file-upload__dropzone"
        data-dragging={dragging || undefined}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={handleZoneClick}
      >
        <Icon name="action.upload" className="uxms-file-upload__icon" />
        <span className="uxms-file-upload__prompt">{dropLabel}</span>
        <input
          {...rest}
          ref={inputRef}
          id={inputId}
          type="file"
          className="uxms-file-upload__input uxms-visually-hidden"
          accept={accept}
          multiple={allowMany}
          disabled={isDisabled}
          onChange={handleChange}
          aria-labelledby={`${labelId} ${buttonId}`}
          aria-describedby={idList(helper && descriptionId, statusMessage && messageId, rest["aria-describedby"])}
          aria-invalid={effectiveStatus === "error" || undefined}
        />
        <label className="uxms-file-upload__button" id={buttonId} htmlFor={inputId}>
          {pickerText}
        </label>
      </div>
      <FieldMessage block="file-upload" id={messageId} status={effectiveStatus} message={statusMessage} />
      {selected.length > 0 && (
        <ul className="uxms-file-upload__list" aria-label={`${values["label"] as string}: ${selected.length} selected`}>
          {selected.map((file, index) => (
            <li className="uxms-file-upload__item" key={`${file.name}-${file.size}-${file.lastModified}-${index}`}>
              <Icon name="object.file" className="uxms-file-upload__file-icon" />
              <span className="uxms-file-upload__name" dir="auto">
                {file.name}
              </span>
              <span className="uxms-file-upload__size" dir="auto">
                {formatFileSize(file.size)}
              </span>
              <IconButton
                className="uxms-file-upload__remove"
                ref={(node) => {
                  removeRefs.current[index] = node;
                }}
                iconStart="action.close"
                label={removeLabel(file.name)}
                appearance="ghost"
                size="sm"
                tone="tone.neutral"
                disabled={isDisabled}
                onClick={() => remove(index)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="uxms-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement.text && <span key={announcement.id}>{announcement.text}</span>}
      </div>
    </div>
  );
}
