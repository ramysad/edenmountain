import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { Button, type ButtonProps } from "../Button.js";
import { Card, type CardProps } from "../Card.js";
import { Icon } from "../Icon.js";
import type { AvatarPresence, AvatarSize } from "../primitives-display/Avatar.js";
import { Avatar } from "../primitives-display/Avatar.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { Tooltip } from "../primitives-navigation/Tooltip.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { CardChips } from "./CardChips.js";
import { cardTokenOverrides } from "./card-token-overrides.js";
import { readCardTextItems } from "./card-list-items.js";

export interface UserCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  name: string;
  userRole?: string;
  organization?: string;
  /** Shows the description (`bio`) under the role. */
  showUserBio?: boolean;
  bio?: string;
  showChips?: boolean;
  /** Serialized `{ id, label }` rows shown as display-only Tag chips. */
  chips?: string;
  showAvatar?: boolean;
  avatarSrc?: string;
  avatarSize?: AvatarSize;
  presence?: AvatarPresence;
  userOrientation?: "vertical" | "horizontal";
  /** Stacked (vertical) alignment of the Avatar, details, chips and stats. */
  userAlign?: "start" | "center";
  interactive?: boolean;
  profileHref?: string;
  ctaVariant?: CardProps["ctaVariant"];
  ctaLabel?: string;
  ctaIconStart?: string;
  ctaIconEnd?: string;
  surface?: string;
  shape?: string;
  elevation?: string;
  border?: string;
  padding?: string;
  titleLevel?: "h2" | "h3" | "h4";
  presenceLabels?: Partial<Record<Exclude<AvatarPresence, "none">, string>>;
  showUserStats?: boolean;
  /** Shows each stat's decorative icon beside its label. */
  showUserStatIcons?: boolean;
  /** Serialized `{ id, value, label, icon? }` rows (up to four) shown as a description list. */
  userStats?: string;
  /** Independent contact action. Not rendered on a linked card. */
  showUserAction?: boolean;
  userActionLabel?: string;
  userActionVariant?: ButtonProps["variant"];
  userActionFullWidth?: boolean;
  onAction?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
  /** Bookmark toggle beside the action. Not rendered on a linked card. */
  showUserSave?: boolean;
  /** Initial saved state, or controlled when paired with onSaveChange. */
  userSaved?: boolean;
  userSaveLabel?: string;
  onSaveChange?: (saved: boolean) => void;
  /** Share button at the card's top trailing corner. Not rendered on a linked card. */
  showUserShare?: boolean;
  userShareLabel?: string;
  onShare?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
}

const MAX_STATS = 4;

const PRESENCE_LABELS: Record<Exclude<AvatarPresence, "none">, string> = {
  online: "Online",
  away: "Away",
  busy: "Busy",
  offline: "Offline",
};

/** Person profile summary composed from Card and Avatar. */
export function UserCard({
  name,
  userRole,
  organization,
  showUserBio,
  bio,
  showChips,
  chips,
  showAvatar,
  avatarSrc,
  avatarSize,
  presence,
  userOrientation,
  userAlign,
  interactive,
  profileHref,
  ctaVariant,
  ctaLabel,
  ctaIconStart,
  ctaIconEnd,
  surface,
  shape,
  elevation,
  border,
  padding,
  titleLevel,
  presenceLabels,
  showUserStats,
  showUserStatIcons,
  userStats,
  showUserAction,
  userActionLabel,
  userActionVariant,
  userActionFullWidth,
  onAction,
  showUserSave,
  userSaved,
  userSaveLabel,
  onSaveChange,
  showUserShare,
  userShareLabel,
  onShare,
  className,
  style,
  ...rest
}: UserCardProps) {
  const { values, style: tokens } = useComponentProps(
    "user-card",
    definedProps({
      name,
      userRole,
      organization,
      showUserBio,
      bio,
      showChips,
      chips,
      showAvatar,
      avatarSrc,
      avatarSize,
      presence,
      userOrientation,
      userAlign,
      interactive,
      profileHref,
      ctaVariant,
      ctaLabel,
      ctaIconStart,
      ctaIconEnd,
      surface,
      shape,
      elevation,
      border,
      padding,
      titleLevel,
      showUserStats,
      showUserStatIcons,
      userStats,
      showUserAction,
      userActionLabel,
      userActionVariant,
      userActionFullWidth,
      showUserSave,
      userSaved,
      userSaveLabel,
      showUserShare,
      userShareLabel,
    }),
  );
  const person = String(values["name"] ?? "").trim();
  const role = String(values["userRole"] ?? "").trim();
  const team = String(values["organization"] ?? "").trim();
  const biography = values["showUserBio"] === true ? String(values["bio"] ?? "").trim() : "";
  const status = values["presence"] as AvatarPresence;
  const statusText = status !== "none" ? (presenceLabels?.[status] ?? PRESENCE_LABELS[status]) : "";
  const linked = values["interactive"] === true && Boolean(String(values["profileHref"] ?? ""));
  const stats = values["showUserStats"] === true
    ? readCardTextItems(String(values["userStats"] ?? ""), "Stats")
    : { items: [] };
  const statRows = stats.items.filter(item => item.label.trim() && item.value?.trim()).slice(0, MAX_STATS);
  const statIcons = values["showUserStatIcons"] === true;
  const actionText = String(values["userActionLabel"] ?? "").trim();
  const action = !linked && values["showUserAction"] === true && actionText ? (
    <Button
      className="uxms-user-card__action"
      variant={values["userActionVariant"] as ButtonProps["variant"]}
      label={actionText}
      fullWidth={values["userActionFullWidth"] !== false}
      onClick={onAction}
    />
  ) : undefined;
  const saveText = String(values["userSaveLabel"] ?? "").trim();
  const save = !linked && values["showUserSave"] === true && saveText ? (
    <Tooltip label={saveText}>
      <IconButton
        className="uxms-user-card__save"
        iconStart="object.bookmark"
        label={saveText}
        appearance="outline"
        tone="tone.neutral"
        shape="shape.circle"
        toggle
        selected={values["userSaved"] === true}
        pressed={onSaveChange && userSaved !== undefined ? userSaved : undefined}
        onPressedChange={onSaveChange}
      />
    </Tooltip>
  ) : undefined;
  const shareText = String(values["userShareLabel"] ?? "").trim();
  const share = !linked && values["showUserShare"] === true && shareText ? (
    <Tooltip label={shareText}>
      <IconButton iconStart="action.share" label={shareText} appearance="ghost" tone="tone.neutral" shape="shape.circle" onClick={onShare} />
    </Tooltip>
  ) : undefined;
  const title: ReactNode = (
    <>
      {person}
      {statusText && <span className="uxms-visually-hidden">, {statusText}</span>}
    </>
  );

  return (
    <Card
      {...rest}
      className={["uxms-user-card", className].filter(Boolean).join(" ")}
      style={{ ...tokens, ...cardTokenOverrides("user-card"), ...style }}
      data-user-avatar={values["showAvatar"] === true || undefined}
      data-user-orientation={values["userOrientation"] as string}
      data-user-share={share ? true : undefined}
      data-user-align={values["userOrientation"] !== "horizontal" && values["userAlign"] === "center" ? "center" : undefined}
      surface={values["surface"] as string}
      shape={values["shape"] as string}
      elevation={values["elevation"] as string}
      border={values["border"] as string}
      padding={values["padding"] as string}
      media={false}
      interactive={values["interactive"] === true}
      href={String(values["profileHref"] ?? "")}
      ctaVariant={values["ctaVariant"] as CardProps["ctaVariant"]}
      ctaLabel={String(values["ctaLabel"] ?? "")}
      ctaIconStart={String(values["ctaIconStart"] ?? "none")}
      ctaIconEnd={String(values["ctaIconEnd"] ?? "none")}
      titleLevel={values["titleLevel"] as UserCardProps["titleLevel"]}
      leading={values["showAvatar"] === true ? (
        <Avatar
          aria-hidden="true"
          label={person}
          src={String(values["avatarSrc"] ?? "")}
          avatarVariant="image"
          size={values["avatarSize"] as UserCardProps["avatarSize"]}
          presence={status}
          presenceLabels={presenceLabels}
        />
      ) : undefined}
      title={title}
      cornerActions={share}
      actions={action || save ? <>{action}{save}</> : undefined}
    >
      {(role || team) && (
        <div className="uxms-user-card__details">
          {role && <p className="uxms-user-card__role">{role}</p>}
          {team && <p className="uxms-user-card__organization">{team}</p>}
        </div>
      )}
      <CardChips show={values["showChips"] === true} value={String(values["chips"] ?? "")} />
      {biography && <p className="uxms-user-card__bio">{biography}</p>}
      {"error" in stats && <p className="uxms-user-card__error" role="alert">{stats.error}</p>}
      {statRows.length > 0 && (
        <dl className="uxms-user-card__stats">
          {statRows.map(item => (
            <div key={item.id} className="uxms-user-card__stat">
              <dt className="uxms-user-card__stat-label">
                {statIcons && item.icon && <Icon className="uxms-user-card__stat-icon" name={item.icon} size="xs" />}
                {item.label}
              </dt>
              <dd className="uxms-user-card__stat-value">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
