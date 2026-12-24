import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { Icon } from "../Icon.js";
import type { FieldStatus } from "../Checkbox.js";

/** Internal helpers shared by the form primitives (not re-exported from the package). */

export function classNames(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

/** Space-separated id list for aria-describedby / aria-labelledby, or undefined when empty. */
export function idList(...ids: Array<string | false | null | undefined>): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

/** Visible status message: errors interrupt (role="alert"), other statuses are polite (role="status"). */
export function FieldMessage({ block, id, status, message, pack, weight }: { block: string; id: string; status: FieldStatus; message: string; pack?: IconPack; weight?: IconWeight }) {
  if (status === "default" || !message) return null;
  return (
    <p className={`uxms-${block}__message`} id={id} role={status === "error" ? "alert" : "status"}>
      <Icon name={`status.${status}`} {...(pack ? { pack } : {})} {...(weight ? { weight } : {})} />
      <span>{message}</span>
    </p>
  );
}

/** Visual required marker; the native `required` attribute is what assistive technology announces. */
export function RequiredMark({ block }: { block: string }) {
  return (
    <span className={`uxms-${block}__required`} aria-hidden="true">
      *
    </span>
  );
}

export function clampNumber(value: number, min: number | undefined, max: number | undefined): number {
  let next = value;
  if (max !== undefined && next > max) next = max;
  if (min !== undefined && next < min) next = min;
  return next;
}

/** Number of decimals in a step, so repeated additions don't drift (0.1 + 0.2). */
export function stepPrecision(step: number): number {
  const text = String(step);
  if (text.includes("e-")) return Number(text.split("e-")[1]);
  return text.includes(".") ? text.split(".")[1]!.length : 0;
}
