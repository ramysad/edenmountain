import { useRef, type HTMLAttributes, type ReactNode } from "react";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useClipboardCopy } from "./internal.js";

export interface KeyValueRowProps extends HTMLAttributes<HTMLDListElement> {
  /** Term. */
  label?: string;
  /** Value; `children` is used when omitted. */
  value?: ReactNode;
  kvLayout?: "inline" | "stacked";
  /** Adds a "Copy <label>" button that writes the value to the clipboard and announces the result. */
  copyable?: boolean;
  /** Text to copy when the value is not plain text. */
  copyValue?: string;
  /** Accessible name of the copy button (default "Copy <label>"). */
  copyLabel?: string;
  copiedLabel?: string;
  copyFailedLabel?: string;
  /** Called after a copy attempt with the text and whether it reached the clipboard. */
  onCopied?: (text: string, copied: boolean) => void;
  recipe?: string;
  children?: ReactNode;
}

/** Term and value pair rendered as a single-group description list. */
export function KeyValueRow({ label, value, kvLayout, copyable, copyValue, copyLabel, copiedLabel = "Copied", copyFailedLabel = "Copy failed", onCopied, recipe, className, style, children, ...rest }: KeyValueRowProps) {
  const { values, style: tokens } = useComponentProps("key-value-row", definedProps({ label, kvLayout, copyable }), recipe);
  const valueRef = useRef<HTMLSpanElement>(null);
  const { status, copy } = useClipboardCopy();
  const term = values["label"] as string;
  const content = value ?? children ?? "—";
  const handleCopy = async () => {
    const text = copyValue ?? (typeof content === "string" || typeof content === "number" ? String(content) : (valueRef.current?.textContent ?? ""));
    const copied = await copy(text);
    onCopied?.(text, copied);
  };
  return (
    <dl {...rest} className={cx("uxms-key-value-row", className)} style={mergeStyle(tokens, style)} data-layout={values["kvLayout"] as string}>
      <dt className="uxms-key-value-row__term">{term}</dt>
      <dd className="uxms-key-value-row__value">
        <span className="uxms-key-value-row__text" ref={valueRef}>{content}</span>
        {values["copyable"] === true && (
          <>
            <IconButton
              className="uxms-key-value-row__copy"
              iconStart={status === "copied" ? "action.check" : "action.copy"}
              label={copyLabel ?? `Copy ${term}`}
              appearance="ghost"
              size="sm"
              tone={status === "copied" ? "tone.success" : "tone.neutral"}
              data-status={status}
              onClick={() => void handleCopy()}
            />
            <span className="uxms-visually-hidden" role="status">{status === "copied" ? copiedLabel : status === "failed" ? copyFailedLabel : ""}</span>
          </>
        )}
      </dd>
    </dl>
  );
}
