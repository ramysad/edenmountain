import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";
import type { HTMLAttributes } from "react";

const SUPPORTED_CURRENCIES = typeof Intl.supportedValuesOf === "function"
  ? new Set(Intl.supportedValuesOf("currency"))
  : undefined;

export interface PriceProps extends HTMLAttributes<HTMLSpanElement> {
  amount: number;
  currency: string;
  locale?: string;
  showOriginal?: boolean;
  originalAmount?: number;
  showUnit?: boolean;
  unitAmount?: number;
  unitLabel?: string;
}

function formatCurrency(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale || undefined, { style: "currency", currency }).format(amount);
}

/** Locale-aware non-interactive price with optional comparison and unit amounts. */
export function Price({
  amount,
  currency,
  locale,
  showOriginal,
  originalAmount,
  showUnit,
  unitAmount,
  unitLabel,
  className,
  style,
  ...rest
}: PriceProps) {
  const { values, style: tokens } = useComponentProps(
    "price",
    definedProps({ amount, currency, locale, showOriginal, originalAmount, showUnit, unitAmount, unitLabel }),
  );
  const current = values["amount"] as number;
  const code = String(values["currency"] ?? "");
  const language = String(values["locale"] ?? "");
  const compareAt = values["showOriginal"] === true ? values["originalAmount"] as number : undefined;
  const unitValue = values["showUnit"] === true ? values["unitAmount"] as number : undefined;
  const unit = String(values["unitLabel"] ?? "").trim();
  let error: string | undefined;
  if (!Number.isFinite(current) || current < 0) {
    error = "Price amount must be a non-negative finite number.";
  } else if (!/^[A-Z]{3}$/.test(code) || (SUPPORTED_CURRENCIES && !SUPPORTED_CURRENCIES.has(code))) {
    error = "Currency must be a three-letter ISO 4217 code.";
  } else if (compareAt !== undefined && (!Number.isFinite(compareAt) || compareAt <= current)) {
    error = "Original price must be greater than the current price.";
  } else if (unitValue !== undefined && (!Number.isFinite(unitValue) || unitValue < 0)) {
    error = "Unit price must be a non-negative finite number.";
  } else if (unitValue !== undefined && !unit) {
    error = "A unit label is required when a unit price is shown.";
  }

  let currentText: string | undefined;
  let originalText: string | undefined;
  let unitText: string | undefined;
  if (!error) {
    try {
      currentText = formatCurrency(current, code, language);
      if (compareAt !== undefined) originalText = formatCurrency(compareAt, code, language);
      if (unitValue !== undefined) unitText = formatCurrency(unitValue, code, language);
    } catch (cause) {
      if (!(cause instanceof RangeError)) throw cause;
      error = "Use a supported locale and currency code.";
    }
  }

  return (
    <span
      {...rest}
      className={cx("uxms-price", className)}
      style={mergeStyle(tokens, style)}
      data-currency={code || undefined}
      aria-invalid={error ? true : undefined}
    >
      {error ? (
        <span className="uxms-price__error" role="alert">{error}</span>
      ) : (
        <>
          <span className="uxms-price__current">{currentText}</span>
          {originalText && <del className="uxms-price__original">{originalText}</del>}
          {unitText && <span className="uxms-price__unit">{unitText} / {unit}</span>}
        </>
      )}
    </span>
  );
}
