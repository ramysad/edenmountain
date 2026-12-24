import type { HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import { Link } from "../primitives-display/Link.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ContactDetailsProps extends HTMLAttributes<HTMLElement> {
  /** Email address; shown as a mailto link (empty hides it). */
  email?: string;
  /** Phone number as written; shown as a tel link (empty hides it). */
  phone?: string;
  /** Location or address as plain text (empty hides it). */
  location?: string;
  /** A subtle rule under each row. */
  divided?: boolean;
  recipe?: string;
}

/** Digits and a leading + only, so "+91 00000 00000" dials as tel:+910000000000. */
function telHref(phone: string): string {
  const trimmed = phone.trim();
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${trimmed.replace(/\D/g, "")}`;
}

/**
 * Contact information in an <address>: an email link, a phone link and a location, each led by its icon.
 * Icons are decorative because each value is self-describing; empty values are omitted.
 */
export function ContactDetails({ email, phone, location, divided, recipe, className, style, ...rest }: ContactDetailsProps) {
  const { values, style: tokens } = useComponentProps("contact-details", definedProps({ email, phone, location, divided }), recipe);
  const mail = ((values["email"] as string) || "").trim();
  const tel = ((values["phone"] as string) || "").trim();
  const place = ((values["location"] as string) || "").trim();
  if (!mail && !tel && !place) return null;
  return (
    <address {...rest} className={cx("uxms-contact-details", className)} style={mergeStyle(tokens, style)} data-divided={values["divided"] === true || undefined}>
      <ul className="uxms-contact-details__list">
        {mail ? (
          <li className="uxms-contact-details__item">
            <Icon name="object.mail" className="uxms-contact-details__icon" />
            <Link className="uxms-contact-details__link" href={`mailto:${mail}`} label={mail} underline="hover" dir="ltr" />
          </li>
        ) : null}
        {tel ? (
          <li className="uxms-contact-details__item">
            <Icon name="object.phone" className="uxms-contact-details__icon" />
            <Link className="uxms-contact-details__link" href={telHref(tel)} label={tel} underline="hover" dir="ltr" />
          </li>
        ) : null}
        {place ? (
          <li className="uxms-contact-details__item">
            <Icon name="object.location" className="uxms-contact-details__icon" />
            <span className="uxms-contact-details__text">{place}</span>
          </li>
        ) : null}
      </ul>
    </address>
  );
}
