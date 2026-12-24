import { useId, useRef, type ChangeEvent, type FormEvent, type FormHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { Button } from "../Button.js";
import { Input } from "../Input.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { Spinner } from "../primitives-display/Spinner.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { FieldFrame, cx, fieldIds, idList, mergeStyle, useControllableState, type CompositeSize } from "./internal.js";

export interface SearchInputProps extends Omit<FormHTMLAttributes<HTMLFormElement>, "onSubmit" | "defaultValue" | "children"> {
  /** Names both the search landmark and the field. */
  label?: string;
  labelHidden?: boolean;
  description?: string;
  placeholder?: string;
  size?: CompositeSize;
  shape?: string;
  /** Shows a spinner, sets aria-busy and announces `loadingLabel` politely. */
  loading?: boolean;
  disabled?: boolean;
  /** Adds a visible submit button. */
  showSubmit?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called on submit (Enter or the search button). */
  onSearch?: (value: string) => void;
  /** Name of the search field for native form submission (default "q"). */
  name?: string;
  submitLabel?: string;
  clearLabel?: string;
  loadingLabel?: string;
  /** Extra attributes for the <input type="search">. */
  inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "type">;
  recipe?: string;
}

/**
 * Search landmark (`<form role="search">`) around a labelled search field. "Clear search" appears only when
 * there is text and returns focus to the field; Escape clears too. Submitting calls `onSearch` (native
 * submission happens only when an `action` is given).
 */
export function SearchInput({
  label,
  labelHidden,
  description,
  placeholder,
  size,
  shape,
  loading,
  disabled,
  showSubmit,
  value,
  defaultValue = "",
  onValueChange,
  onSearch,
  name = "q",
  submitLabel = "Search",
  clearLabel = "Clear search",
  loadingLabel = "Searching",
  inputProps,
  recipe,
  className,
  style,
  id,
  ...rest
}: SearchInputProps) {
  const { values, style: tokens } = useComponentProps("search-input", definedProps({ label, labelHidden, description, placeholder, size, shape, loading, disabled, showSubmit }), recipe);
  const autoId = useId();
  const fieldId = inputProps?.id ?? `uxms-search-input${autoId}`;
  const ids = fieldIds(fieldId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useControllableState(value, defaultValue, onValueChange);
  const isDisabled = values["disabled"] === true;
  const isLoading = values["loading"] === true;
  const fieldSize = values["size"] as CompositeSize;
  const helper = values["description"] as string;

  const clear = () => {
    setText("");
    inputRef.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    inputProps?.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && text) {
      event.preventDefault();
      setText("");
    }
  };
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!rest.action) event.preventDefault();
    if (isDisabled) return;
    onSearch?.(text);
  };

  return (
    <form
      {...rest}
      id={id}
      role="search"
      aria-labelledby={rest["aria-label"] ? undefined : ids.labelId}
      aria-busy={isLoading || undefined}
      className={cx("uxms-search-input", className)}
      style={mergeStyle(tokens, style)}
      data-size={fieldSize}
      data-disabled={isDisabled || undefined}
      data-loading={isLoading || undefined}
      onSubmit={handleSubmit}
    >
      <FieldFrame
        block="search-input"
        htmlFor={fieldId}
        labelId={ids.labelId}
        label={values["label"] as string}
        labelHidden={values["labelHidden"] === true}
        size={fieldSize}
        description={helper}
        descriptionId={ids.descriptionId}
        status="default"
        messageId={ids.messageId}
      >
        <div className="uxms-search-input__row">
          <Input
            inputProps={inputProps}
            autoComplete={inputProps?.autoComplete ?? "off"}
            enterKeyHint={inputProps?.enterKeyHint ?? "search"}
            ref={inputRef}
            id={fieldId}
            name={name}
            inputType="search"
            className="uxms-search-input__input"
            label={values["label"] as string}
            labelHidden
            labelStyle="standard"
            description=""
            message=""
            status="default"
            size={fieldSize}
            shape={values["shape"] as string}
            fullWidth
            leadingIcon
            iconStart="action.search"
            value={text}
            placeholder={(values["placeholder"] as string) || undefined}
            disabled={isDisabled}
            readOnly={inputProps?.readOnly}
            aria-describedby={idList(helper && ids.descriptionId, inputProps?.["aria-describedby"])}
            aria-labelledby={inputProps?.["aria-labelledby"] ?? (inputProps?.["aria-label"] ? undefined : ids.labelId)}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              inputProps?.onChange?.(event);
              setText(event.target.value);
            }}
            onKeyDown={handleKeyDown}
            endAdornment={<>
              {/* Always mounted so the change to "Searching" is announced; only shown while loading. */}
              <span className={isLoading ? "uxms-search-input__spinner" : "uxms-visually-hidden"}>
                <Spinner size="sm">{isLoading ? loadingLabel : ""}</Spinner>
              </span>
              {text && !isDisabled ? (
                <IconButton iconStart="action.close" label={clearLabel} appearance="ghost" size="sm" className="uxms-search-input__clear" onClick={clear} />
              ) : null}
            </>}
          />
          {values["showSubmit"] === true ? <Button type="submit" label={submitLabel} size={fieldSize} disabled={isDisabled} className="uxms-search-input__submit" /> : null}
        </div>
      </FieldFrame>
    </form>
  );
}
