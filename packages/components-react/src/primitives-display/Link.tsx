import type { AnchorHTMLAttributes, ReactNode } from "react";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  /** Link text; `children` takes precedence when given. */
  label?: string;
  /** Approved tone choice id, e.g. "tone.accent". */
  tone?: string;
  /** "always" for links in running text; "hover" or "none" only where links are identifiable by position (navigation). */
  underline?: "always" | "hover" | "none";
  /** Opens in a new tab with rel="noopener noreferrer", an external icon and an announced hint. */
  external?: boolean;
  /** Visually hidden hint appended to external links. */
  externalLabel?: string;
  iconStart?: string;
  iconPack?: IconPack;
  iconWeight?: IconWeight;
  recipe?: string;
  children?: ReactNode;
}

function mergeRel(rel: string | undefined): string {
  return [...new Set(["noopener", "noreferrer", ...(rel ?? "").split(/\s+/).filter(Boolean)])].join(" ");
}

/** Native anchor with token colours, a visible focus ring and safe external-link behaviour.
 * Navigation links can opt into an expanding underline with `underline="none" className="uxms-link--expand"`.
 */
export function Link({ label, tone, underline, external, externalLabel = "(opens in a new tab)", iconStart, iconPack, iconWeight, recipe, href = "#", target, rel, className, style, children, ...rest }: LinkProps) {
  const { values, style: tokens } = useComponentProps("link", definedProps({ label, tone, underline, external, iconStart, iconPack, iconWeight }), recipe);
  const isExternal = values["external"] === true;
  const start = values["iconStart"] as string;
  const pack = values["iconPack"] as IconPack;
  const weight = values["iconWeight"] as IconWeight;
  return (
    <a
      {...rest}
      href={href}
      target={isExternal ? "_blank" : target}
      rel={isExternal ? mergeRel(rel) : rel}
      className={cx("uxms-link", className)}
      style={mergeStyle(tokens, style)}
      data-underline={values["underline"] as string}
      data-external={isExternal || undefined}
    >
      {start && start !== "none" && <Icon name={start} pack={pack} weight={weight} size="1.125em" className="uxms-link__icon" />}
      <span className="uxms-link__label">{children ?? (values["label"] as string)}</span>
      {isExternal && (
        <>
          <Icon name="action.external" pack={pack} weight={weight} size="1em" className="uxms-link__external" />
          <span className="uxms-visually-hidden"> {externalLabel}</span>
        </>
      )}
    </a>
  );
}
