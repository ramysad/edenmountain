import { Children, cloneElement, isValidElement, useId, useState, type HTMLAttributes, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { Avatar, type AvatarPresence, type AvatarProps } from "../primitives-display/Avatar.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle, type FeedbackSize } from "./internal.js";

export interface AvatarGroupPerson {
  name: string;
  /** Photo URL; initials are shown without it. */
  src?: string;
  presence?: AvatarPresence;
  /** Stable key (defaults to the name and index). */
  id?: string;
}

export interface AvatarGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Names the group, e.g. "Project members". */
  label?: string;
  people?: AvatarGroupPerson[];
  /** Avatars shown before the rest collapse into "+N" (1–10, default 4). */
  maxAvatars?: number;
  /** Alias of `maxAvatars`. */
  max?: number;
  size?: FeedbackSize;
  shape?: string;
  /** Accessible name of the overflow button (default "and N more"). */
  overflowLabel?: (count: number) => string;
  recipe?: string;
  /** Avatar elements, used when `people` is not given. */
  children?: ReactNode;
}

interface GroupEntry {
  key: string;
  name: string;
  node: ReactNode;
}

/** Overlapping avatars; the "+N" button reveals the remaining names as a list (no tooltips). */
export function AvatarGroup({ label, people, maxAvatars, max, size, shape, overflowLabel = (count) => `and ${count} more`, recipe, className, style, children, ...rest }: AvatarGroupProps) {
  const requested = maxAvatars ?? max;
  const { values, style: tokens } = useComponentProps(
    "avatar-group",
    definedProps({ label, maxAvatars: requested === undefined ? undefined : Math.min(10, Math.max(1, Math.round(requested))), size, shape }),
    recipe,
  );
  const [open, setOpen] = useState(false);
  const listId = `uxms-avatar-group${useId()}`;
  const avatarSize = values["size"] as FeedbackSize;
  const limit = Math.min(10, Math.max(1, Math.round(Number(values["maxAvatars"]) || 4)));

  const entries: GroupEntry[] = Array.isArray(people)
    ? people.map((person, index) => ({
        key: person.id ?? `${person.name}-${index}`,
        name: person.name,
        node: <Avatar label={person.name} src={person.src} presence={person.presence} size={avatarSize} shape={shape} />,
      }))
    : Children.toArray(children)
        .filter((child): child is ReactElement<AvatarProps> => isValidElement(child))
        .map((child, index) => ({
          key: String(child.key ?? index),
          name: String(child.props.name ?? child.props.label ?? ""),
          node: cloneElement(child, { size: child.props.size ?? avatarSize, shape: child.props.shape ?? shape }),
        }));
  const visible = entries.length > limit ? entries.slice(0, limit) : entries;
  const hidden = entries.length > limit ? entries.slice(limit) : [];

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div
      {...rest}
      role="group"
      aria-label={(values["label"] as string) || undefined}
      className={cx("uxms-avatar-group", className)}
      style={mergeStyle(tokens, style)}
      data-size={avatarSize}
    >
      <ul className="uxms-avatar-group__list" role="list">
        {visible.map((entry) => (
          <li key={entry.key} className="uxms-avatar-group__item">
            {entry.node}
          </li>
        ))}
        {hidden.length > 0 && (
          <li className="uxms-avatar-group__item">
            <button type="button" className="uxms-avatar-group__overflow" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((value) => !value)} onKeyDown={onKeyDown}>
              <span aria-hidden="true">{`+${hidden.length}`}</span>
              <span className="uxms-visually-hidden">{overflowLabel(hidden.length)}</span>
            </button>
          </li>
        )}
      </ul>
      {hidden.length > 0 && (
        <ul id={listId} className="uxms-avatar-group__more" role="list" hidden={!open}>
          {hidden.map((entry) => (
            <li key={entry.key} className="uxms-avatar-group__name" dir="auto">
              {entry.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
