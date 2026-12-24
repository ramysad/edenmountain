import { useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Button } from "../Button.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, useClipboardCopy } from "./internal.js";

export interface CodeBlockProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Source text (preferred: enables line numbers and exact copying). */
  code?: string;
  /** Alternative to `code`; plain strings behave like `code`. */
  children?: ReactNode;
  /** Language name shown in the header and used in the scroll region label. */
  language?: string;
  lineNumbers?: boolean;
  /** Wrap long lines instead of scrolling horizontally. */
  wrap?: boolean;
  shape?: string;
  /** Visible copy button text. */
  copyLabel?: string;
  copiedLabel?: string;
  copyFailedLabel?: string;
  /** Name of the scroll region (default "<language> code"). */
  regionLabel?: string;
  /** Called after a copy attempt with the text and whether it reached the clipboard. */
  onCopied?: (text: string, copied: boolean) => void;
  /** Stretch to the container width; by default the component is as wide as its content. */
  fullWidth?: boolean;
  recipe?: string;
}

/** Preformatted code with a language header and copy button; unwrapped code scrolls in a focusable region. */
export function CodeBlock({ code, children, language, lineNumbers, wrap, shape, copyLabel = "Copy", copiedLabel = "Copied", copyFailedLabel = "Copy failed", regionLabel, onCopied, fullWidth, recipe, className, style, ...rest }: CodeBlockProps) {
  const { values, style: tokens } = useComponentProps("code-block", definedProps({ language, lineNumbers, wrap, shape, fullWidth }), recipe);
  const codeRef = useRef<HTMLElement>(null);
  const { status, copy } = useClipboardCopy();
  const lang = ((values["language"] as string) ?? "").trim();
  const wrapping = values["wrap"] === true;
  const source = code ?? (typeof children === "string" ? children : undefined);
  const lines = source !== undefined ? source.replace(/\n$/, "").split("\n") : [];
  const numbered = values["lineNumbers"] === true && source !== undefined;
  const handleCopy = async () => {
    const text = source ?? codeRef.current?.textContent ?? "";
    const copied = await copy(text);
    onCopied?.(text, copied);
  };
  const scrollRegion = wrapping ? {} : { tabIndex: 0, role: "region", "aria-label": regionLabel ?? `${lang} code`.trim() };
  return (
    <div
      {...rest}
      className={cx("uxms-code-block", className)}
      style={mergeStyle(tokens, style)}
      data-wrap={wrapping || undefined}
      data-line-numbers={numbered || undefined}
      data-full-width={values["fullWidth"] === true || undefined}
    >
      <div className="uxms-code-block__header">
        {lang && <span className="uxms-code-block__language">{lang}</span>}
        <Button
          className="uxms-code-block__copy"
          variant="tertiary"
          intent="neutral"
          size="sm"
          iconStart={status === "copied" ? "action.check" : "action.copy"}
          data-status={status}
          onClick={handleCopy}
          aria-label={lang ? `${copyLabel} ${lang} code` : undefined}
        >
          {copyLabel}
        </Button>
        <span className="uxms-visually-hidden" role="status">{status === "copied" ? copiedLabel : status === "failed" ? copyFailedLabel : ""}</span>
      </div>
      <pre className="uxms-code-block__pre" dir="ltr" {...scrollRegion}>
        <code ref={codeRef} className="uxms-code-block__code" data-language={lang || undefined} style={numbered ? ({ "--_digits": String(lines.length).length } as CSSProperties) : undefined}>
          {numbered
            ? lines.map((line, index) => (
                <span key={index} className="uxms-code-block__line">
                  <span className="uxms-code-block__line-number" aria-hidden="true">{index + 1}</span>
                  <span className="uxms-code-block__line-text">{line}</span>
                </span>
              ))
            : (source ?? children)}
        </code>
      </pre>
    </div>
  );
}
