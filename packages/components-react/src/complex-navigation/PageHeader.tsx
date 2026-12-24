import { createElement, type HTMLAttributes, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Badge } from "../primitives-display/Badge.js";
import { Breadcrumb, type BreadcrumbItem } from "../primitives-navigation/Breadcrumb.js";
import { DropdownMenu } from "../primitives-navigation/DropdownMenu.js";
import type { MenuItem, MenuSelectableItem } from "../primitives-navigation/Menu.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, headingTag, mergeStyle } from "./internal.js";

export interface PageHeaderMeta {
  label: string;
  value: ReactNode;
}

export interface PageHeaderAction {
  id: string;
  label: string;
  icon?: string;
  /** Tone choice id, e.g. "tone.danger". */
  tone?: string;
  disabled?: boolean;
}

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Page heading. */
  title?: string;
  /** Heading element for the title (h1 by default: one per page). */
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  description?: string;
  /** Trail to this page; the last item is the current page. Omit for none. */
  breadcrumb?: BreadcrumbItem[];
  breadcrumbLabel?: string;
  /** Status badge text (empty = none). */
  statusLabel?: string;
  /** Alias of `statusLabel`. */
  status?: string;
  /** Tone of the status badge. */
  tone?: string;
  /** Facts shown in a row under the title, e.g. owner and due date. */
  meta?: PageHeaderMeta[];
  primaryAction?: PageHeaderAction;
  secondaryActions?: PageHeaderAction[];
  /** Items of the "More actions" menu button (omit for none). */
  moreActions?: MenuItem[];
  moreLabel?: string;
  /** Receives the id of any primary, secondary or menu action. */
  onAction?: (id: string) => void;
  /** Replaces the generated action buttons. */
  actions?: ReactNode;
  /** Sub-navigation under the header, usually Tabs. */
  tabs?: ReactNode;
  recipe?: string;
}

/**
 * Page header: breadcrumb, heading with a status badge, description, a meta description list, actions
 * (secondary, primary, then a "More actions" menu button) and a tabs slot. On narrow screens the actions
 * wrap below the title.
 */
export function PageHeader({
  title,
  headingLevel,
  description,
  breadcrumb,
  breadcrumbLabel,
  statusLabel,
  status,
  tone,
  meta = [],
  primaryAction,
  secondaryActions = [],
  moreActions,
  moreLabel = "More actions",
  onAction,
  actions,
  tabs,
  recipe,
  className,
  style,
  ...rest
}: PageHeaderProps) {
  const { values, style: tokens } = useComponentProps("page-header", definedProps({ title, headingLevel, description, statusLabel: statusLabel ?? status, tone }), recipe);
  const heading = (values["title"] as string) ?? "";
  const text = ((values["description"] as string) ?? "").trim();
  const badge = ((values["statusLabel"] as string) ?? "").trim();
  const badgeTone = values["tone"] as string;
  const hasActions = actions !== undefined || primaryAction || secondaryActions.length > 0 || (moreActions?.length ?? 0) > 0;

  const actionButton = (action: PageHeaderAction, primary: boolean) => (
    <Button
      key={action.id}
      appearance={primary ? "solid" : "outline"}
      size="md"
      tone={action.tone}
      iconStart={action.icon ?? "none"}
      label={action.label}
      disabled={action.disabled}
      onClick={() => onAction?.(action.id)}
    />
  );

  return (
    <div {...rest} className={cx("uxms-page-header", className)} style={mergeStyle(tokens, style)} data-has-tabs={tabs ? "" : undefined}>
      {breadcrumb && breadcrumb.length > 0 && <Breadcrumb className="uxms-page-header__breadcrumb" items={breadcrumb} label={breadcrumbLabel} />}
      <div className="uxms-page-header__main">
        <div className="uxms-page-header__heading">
          <div className="uxms-page-header__title-row">
            {createElement(headingTag(values["headingLevel"], "h1"), { className: "uxms-page-header__title" }, heading)}
            {badge && <Badge className="uxms-page-header__status" label={badge} tone={badgeTone} badgeVariant="subtle" size="md" />}
          </div>
          {text && <p className="uxms-page-header__description">{text}</p>}
          {meta.length > 0 && (
            <dl className="uxms-page-header__meta">
              {meta.map((entry) => (
                <div key={entry.label} className="uxms-page-header__meta-item">
                  <dt>{entry.label}</dt>
                  <dd>{entry.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {hasActions && (
          <div className="uxms-page-header__actions">
            {actions ?? (
              <>
                {secondaryActions.map((action) => actionButton(action, false))}
                {primaryAction && actionButton(primaryAction, true)}
                {moreActions && moreActions.length > 0 && (
                  <DropdownMenu
                    className="uxms-page-header__more"
                    label={moreLabel}
                    appearance="outline"
                    size="md"
                    iconStart="nav.more"
                    menuAlign="end"
                    items={moreActions}
                    onAction={(id: string, _item: MenuSelectableItem) => onAction?.(id)}
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>
      {tabs && <div className="uxms-page-header__tabs">{tabs}</div>}
    </div>
  );
}
