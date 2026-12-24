import { useEffect, useState, type HTMLAttributes } from "react";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export type AvatarPresence = "none" | "online" | "away" | "busy" | "offline";
export type AvatarSize = "sm" | "md" | "lg" | "xl" | "2xl";

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Person's name: the image alt text and the source of the initials. */
  label?: string;
  /** Alias of `label`. */
  name?: string;
  /** Photo URL; initials (or a user icon) are shown when it is missing or fails to load. */
  src?: string;
  avatarVariant?: "icon" | "initials" | "image";
  /** Approved semantic intent for the background and foreground. */
  tone?: string;
  /** Foundation size: S/M/L follow control heights; XL and 2XL suit profile headers. */
  size?: AvatarSize;
  /** Studio Controls alias of `size`; `size` wins when both are set. */
  avatarSize?: AvatarSize;
  shape?: string;
  presence?: AvatarPresence;
  /** Visually hidden presence text, e.g. { online: "متصل" }. */
  presenceLabels?: Partial<Record<Exclude<AvatarPresence, "none">, string>>;
  recipe?: string;
}

const PRESENCE_LABELS: Record<Exclude<AvatarPresence, "none">, string> = { online: "Online", away: "Away", busy: "Busy", offline: "Offline" };

/** Up to two initials from the first and last words of a name (script-agnostic, surrogate-safe). */
export function avatarInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const first = words[0];
  if (!first) return "";
  const initial = (word: string) => Array.from(word.replace(/^[^\p{L}\p{N}]+/u, ""))[0] ?? "";
  const a = initial(first);
  const b = words.length > 1 ? initial(words[words.length - 1]!) : "";
  // A zero-width non-joiner keeps joining scripts (e.g. Arabic) from fusing the two initials into one glyph.
  const joiner = b && /\p{Script=Arabic}/u.test(a + b) ? "\u200c" : "";
  return (a + joiner + b).toLocaleUpperCase();
}

/** Person image with initials or icon fallback and an optional presence indicator. */
export function Avatar({ label, name, src, avatarVariant, tone, size, avatarSize, shape, presence, presenceLabels, recipe, className, style, ...rest }: AvatarProps) {
  const { values, style: tokens } = useComponentProps("avatar", definedProps({ label: name ?? label, src, avatarVariant, tone, avatarSize: size ?? avatarSize, shape, presence }), recipe);
  const person = ((values["label"] as string) ?? "").trim();
  const photo = values["src"] as string;
  const variant = values["avatarVariant"] as NonNullable<AvatarProps["avatarVariant"]>;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo]);
  const status = values["presence"] as AvatarPresence;
  const initials = avatarInitials(person);
  const showImage = variant === "image" && Boolean(photo) && !failed;
  const showInitials = variant !== "icon" && Boolean(initials);
  return (
    <span
      {...rest}
      className={cx("uxms-avatar", className)}
      style={mergeStyle(tokens, style)}
      data-size={values["avatarSize"] as string}
      data-variant={variant}
      data-presence={status !== "none" ? status : undefined}
      data-fallback={showImage ? undefined : showInitials ? "initials" : "icon"}
    >
      <span className="uxms-avatar__frame">
        {showImage ? (
          <img className="uxms-avatar__image" src={photo} alt={person} onError={() => setFailed(true)} />
        ) : showInitials ? (
          <span className="uxms-avatar__initials" role="img" aria-label={person}>
            <span aria-hidden="true">{initials}</span>
          </span>
        ) : (
          <svg className="uxms-avatar__icon" viewBox="0 0 100 100" focusable="false"
            role={person ? "img" : undefined} aria-label={person || undefined} aria-hidden={person ? undefined : true}>
            <rect width="100" height="100" fill="var(--uxms-component-avatar-bg)" />
            <g fill="currentColor">
              <circle cx="50" cy="36" r="21" />
              <path d="M8 100a42 38 0 0 1 84 0Z" />
            </g>
          </svg>
        )}
      </span>
      {status !== "none" && (
        <>
          <span className="uxms-avatar__presence" aria-hidden="true" />
          <span className="uxms-visually-hidden">{presenceLabels?.[status] ?? PRESENCE_LABELS[status]}</span>
        </>
      )}
    </span>
  );
}
