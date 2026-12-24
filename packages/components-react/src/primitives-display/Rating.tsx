import type { CSSProperties, HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface RatingProps extends HTMLAttributes<HTMLSpanElement> {
  ratingValue?: number;
  reviewCount?: number;
  reviewLabel?: string;
  locale?: string;
}

/** Read-only rating summary with proportional stars and a localized numeric score. */
export function Rating({
  ratingValue,
  reviewCount,
  reviewLabel,
  locale,
  className,
  style,
  ...rest
}: RatingProps) {
  const { values, style: tokens } = useComponentProps(
    "rating",
    definedProps({ ratingValue, reviewCount, reviewLabel, locale }),
  );
  const value = values["ratingValue"] as number;
  const count = values["reviewCount"] as number;
  const label = String(values["reviewLabel"] ?? "").trim();
  const language = String(values["locale"] ?? "");
  let number: Intl.NumberFormat | undefined;
  let error: string | undefined;

  if (!Number.isFinite(value) || value < 0 || value > 5) {
    error = "Rating must be a finite number from 0 to 5.";
  } else if (!Number.isInteger(count) || count < 0) {
    error = "Review count must be a non-negative whole number.";
  } else {
    try {
      number = new Intl.NumberFormat(language || undefined, { maximumFractionDigits: 1 });
    } catch (cause) {
      if (!(cause instanceof RangeError)) throw cause;
      error = "Use a supported locale.";
    }
  }

  const score = number?.format(value);
  const maximum = number?.format(5);
  const reviews = count > 0 && label ? `${number?.format(count)} ${label}` : "";
  const accessibleSummary = `${score} out of ${maximum} stars${reviews ? `, ${reviews}` : ""}`;

  return (
    <span
      {...rest}
      className={cx("uxms-rating", className)}
      style={mergeStyle(tokens, style)}
      role={error ? undefined : "img"}
      aria-label={error ? undefined : accessibleSummary}
      aria-invalid={error ? true : undefined}
    >
      {error ? (
        <span className="uxms-rating__error" role="alert">{error}</span>
      ) : (
        <>
          <span className="uxms-rating__stars" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => {
              const fill = Math.round(Math.max(0, Math.min(1, value - index)) * 1000) / 10;
              return (
                <span className="uxms-rating__star" key={index}>
                  <Icon name="object.star" pack="carbon" size="sm" />
                  <span
                    className="uxms-rating__fill"
                    style={{ inlineSize: `${fill}%` } as CSSProperties}
                  >
                    <Icon name="object.star" pack="carbon" size="sm" weight="fill" />
                  </span>
                </span>
              );
            })}
          </span>
          <span className="uxms-rating__summary">
            <span className="uxms-rating__value">{score}</span>
            {reviews && <span className="uxms-rating__reviews">({reviews})</span>}
          </span>
        </>
      )}
    </span>
  );
}
