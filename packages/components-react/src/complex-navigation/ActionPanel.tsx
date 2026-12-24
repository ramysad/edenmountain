import { createElement, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Icon } from "../Icon.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, headingTag, mergeStyle, subHeadingTag } from "./internal.js";
import { moveFocusBeforeRemoval } from "../composites-feedback/internal.js";

export interface ActionPanelAction {
  id: string;
  label: string;
  icon?: string;
  /** One line under the label explaining the outcome. */
  description?: string;
  /** Destructive action, shown in the danger tone. */
  danger?: boolean;
  disabled?: boolean;
}

export interface ActionPanelSection {
  id?: string;
  title: string;
  actions: ActionPanelAction[];
}

export interface ActionPanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Name of the selected object; names the region. */
  title?: string;
  description?: string;
  headingLevel?: "h1" | "h2" | "h3" | "h4";
  sections?: ActionPanelSection[];
  onAction?: (id: string, action: ActionPanelAction) => void;
  /** Show a "Close" button (schema `dismissible`). */
  dismissible?: boolean;
  /** Called by the Close button; without it the panel hides itself (and moves focus on). */
  onClose?: () => void;
  closeLabel?: string;
  /** Stays in view while the page scrolls (schema `sticky`). */
  sticky?: boolean;
  /** Alias of `sticky`: "sticky" or "inline". */
  variant?: "inline" | "sticky";
  /** Landmark element: a region (`section`, default) or complementary content (`aside`). */
  as?: "section" | "aside";
  shape?: string;
  elevation?: string;
  /** Details about the object, e.g. a DescriptionList. */
  children?: ReactNode;
  recipe?: string;
}

export const DEFAULT_ACTION_PANEL_SECTIONS: ActionPanelSection[] = [
  {
    id: "send",
    title: "Send",
    actions: [
      { id: "email", label: "Email to customer", icon: "object.mail", description: "Sends the PDF to billing@northwind.example" },
      { id: "link", label: "Copy payment link", icon: "object.link" },
    ],
  },
  {
    id: "manage",
    title: "Manage",
    actions: [
      { id: "edit", label: "Edit invoice", icon: "action.edit" },
      { id: "download", label: "Download PDF", icon: "action.download" },
      { id: "void", label: "Void invoice", icon: "action.delete", description: "Keeps a record but cancels the amount due", danger: true },
    ],
  },
];

/**
 * Inspector for the selected object: a region named by its heading, with optional details and titled
 * groups of action buttons. Sticky panels stay in view while a long list scrolls; on narrow screens the
 * panel takes the full width.
 */
export function ActionPanel({
  title,
  description,
  headingLevel,
  sections = DEFAULT_ACTION_PANEL_SECTIONS,
  onAction,
  dismissible,
  onClose,
  closeLabel = "Close",
  sticky,
  variant,
  as = "section",
  shape,
  elevation,
  children,
  recipe,
  className,
  style,
  ...rest
}: ActionPanelProps) {
  const { values, style: tokens } = useComponentProps(
    "action-panel",
    definedProps({ title, description, headingLevel, dismissible, sticky: sticky ?? (variant ? variant === "sticky" : undefined), shape, elevation }),
    recipe,
  );
  const [hidden, setHidden] = useState(false);
  const baseId = `uxms-action-panel${useId().replace(/:/g, "")}`;
  const titleId = `${baseId}-title`;
  const tag = headingTag(values["headingLevel"], "h2");
  const sectionTag = subHeadingTag(tag);
  const text = ((values["description"] as string) ?? "").trim();
  if (hidden) return null;

  const close = (button: HTMLElement) => {
    if (onClose) {
      onClose();
      return;
    }
    moveFocusBeforeRemoval(button.closest(".uxms-action-panel"));
    setHidden(true);
  };

  return createElement(
    as,
    {
      ...rest,
      className: cx("uxms-action-panel", className),
      style: mergeStyle(tokens, style),
      "aria-labelledby": titleId,
      "data-sticky": values["sticky"] === true || undefined,
    },
    <>
      <div className="uxms-action-panel__header">
        {createElement(tag, { id: titleId, className: "uxms-action-panel__title" }, values["title"] as string)}
        {values["dismissible"] === true && (
          <IconButton className="uxms-action-panel__close" iconStart="action.close" label={closeLabel} appearance="ghost" size="sm" onClick={(event) => close(event.currentTarget)} />
        )}
      </div>
      {text && <p className="uxms-action-panel__description">{text}</p>}
      {children !== undefined && children !== null && children !== false && <div className="uxms-action-panel__details">{children}</div>}
      {sections.map((section, index) => {
        const sectionId = `${baseId}-section-${section.id ?? index}`;
        return (
          <div key={section.id ?? index} className="uxms-action-panel__section" role="group" aria-labelledby={sectionId}>
            {createElement(sectionTag, { id: sectionId, className: "uxms-action-panel__section-title" }, section.title)}
            <ul role="list" className="uxms-action-panel__actions">
              {section.actions.map((action) => {
                const labelId = `${sectionId}-${action.id}-label`;
                const descriptionId = action.description ? `${sectionId}-${action.id}-description` : undefined;
                return (
                  <li key={action.id}>
                    <button
                      type="button"
                      className="uxms-action-panel__action"
                      data-danger={action.danger || undefined}
                      disabled={action.disabled}
                      aria-labelledby={labelId}
                      aria-describedby={descriptionId}
                      onClick={() => onAction?.(action.id, action)}
                    >
                      {action.icon && <Icon name={action.icon} className="uxms-action-panel__action-icon" size="md" />}
                      <span className="uxms-action-panel__action-text">
                        <span id={labelId} className="uxms-action-panel__action-label">
                          {action.label}
                        </span>
                        {action.description && (
                          <span id={descriptionId} className="uxms-action-panel__action-description">
                            {action.description}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>,
  );
}
