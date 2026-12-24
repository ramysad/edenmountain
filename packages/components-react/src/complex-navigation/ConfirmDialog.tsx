import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Dialog } from "../Dialog.js";
import { Input } from "../Input.js";
import { Alert } from "../composites-feedback/Alert.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { LiveRegion, cx, mergeStyle, useAnnouncer, useIsomorphicLayoutEffect, useOpenState } from "./internal.js";

export interface ConfirmDialogProps {
  /** Question naming the action, e.g. "Delete project?"; the dialog's accessible name. */
  title?: string;
  /** Consequence of confirming (linked with aria-describedby). */
  description?: string;
  /** "tone.danger" for destructive actions (Cancel is focused first), otherwise e.g. "tone.accent". */
  tone?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Word that must be typed exactly before Confirm is enabled (empty = not required). */
  confirmText?: string;
  /** Label of the type-to-confirm field. */
  confirmTextLabel?: (text: string) => string;
  /** Runs on Confirm. A returned promise shows a loading Confirm button; a rejection keeps the dialog open with an error. */
  onConfirm?: () => unknown;
  /** Called when the dialog closes without confirming. */
  onCancel?: () => void;
  /** Open state (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Text of the trigger button rendered while the dialog manages its own state. */
  triggerLabel?: string;
  hideTrigger?: boolean;
  errorTitle?: string;
  /** Turns a rejection into a message (default: the Error message, else a generic sentence). */
  errorMessage?: (error: unknown) => string;
  /** Announced politely while an async confirmation runs. */
  pendingLabel?: string;
  size?: "sm" | "md" | "lg";
  /** Extra content under the description. */
  children?: ReactNode;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
}

const defaultErrorMessage = (error: unknown) => (error instanceof Error && error.message ? error.message : "Something went wrong. Try again.");

/**
 * Confirmation flow on the core Dialog. Destructive confirmations (danger tone) focus Cancel first, others
 * focus Confirm. With `confirmText`, Confirm stays disabled until the word is typed exactly. An async
 * `onConfirm` shows a loading Confirm button; if it rejects, the dialog stays open with an error alert, and
 * when it succeeds the dialog closes and focus returns to the opener.
 */
export function ConfirmDialog({
  title,
  description,
  tone,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmText,
  confirmTextLabel = (text) => `Type ${text} to confirm`,
  onConfirm,
  onCancel,
  open,
  defaultOpen,
  onOpenChange,
  triggerLabel,
  hideTrigger,
  errorTitle = "The action did not complete",
  errorMessage = defaultErrorMessage,
  pendingLabel = "Working…",
  size = "sm",
  children,
  recipe,
  className,
  style,
}: ConfirmDialogProps) {
  const { values, style: tokens } = useComponentProps(
    "confirm-dialog",
    definedProps({ title, description, tone, confirmLabel, confirmText, open, triggerLabel }),
    recipe,
  );
  const controlled = open !== undefined && onOpenChange !== undefined;
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [announcement, announce] = useAnnouncer();
  /** One open-to-close session: who opened it, whether it was confirmed and whether closing was handled. */
  const session = useRef({ opener: null as HTMLElement | null, confirmed: false, settled: true });
  const baseId = `uxms-confirm-dialog${useId().replace(/:/g, "")}`;
  const triggerId = `${baseId}-trigger`;
  const cancelId = `${baseId}-cancel`;
  const confirmId = `${baseId}-confirm`;
  const textId = `${baseId}-text`;
  const toneId = (values["tone"] as string) || "tone.danger";
  const danger = toneId === "tone.danger";
  const word = ((values["confirmText"] as string) ?? "").trim();
  const text = ((values["description"] as string) ?? "").trim();
  const canConfirm = !word || typed === word;

  // Before the Dialog's showModal() (a passive effect) moves focus, remember the opener.
  useIsomorphicLayoutEffect(() => {
    if (!isOpen) return;
    const active = document.activeElement;
    session.current = { opener: active instanceof HTMLElement && active !== document.body ? active : null, confirmed: false, settled: false };
  }, [isOpen]);

  // Closing is settled once, whichever way it happened (Escape and the close button go through the Dialog's
  // close event; Cancel and a successful confirmation set `open`): focus goes back to the opener — or the
  // trigger when the dialog was open on load — and onCancel runs unless it was confirmed.
  const settle = () => {
    const current = session.current;
    if (current.settled) return;
    current.settled = true;
    const active = document.activeElement;
    const lost = !active || active === document.body || active.closest("dialog:not([open])") !== null;
    if (lost) (current.opener?.isConnected ? current.opener : document.getElementById(triggerId))?.focus();
    if (!current.confirmed) onCancel?.();
  };

  // Runs after the Dialog has called showModal() (child effects run first), replacing the browser's
  // default of focusing the first control (the close button).
  useEffect(() => {
    if (!isOpen) {
      settle();
      return;
    }
    setTyped("");
    setError(undefined);
    setPending(false);
    const target = danger ? cancelId : word ? textId : confirmId;
    document.getElementById(target)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleClose = () => {
    setOpen(false);
    settle();
  };

  const confirm = async () => {
    if (!canConfirm || pending) return;
    setError(undefined);
    let result: unknown;
    try {
      result = onConfirm?.();
    } catch (failure) {
      setError(errorMessage(failure));
      return;
    }
    if (result && typeof (result as PromiseLike<unknown>).then === "function") {
      setPending(true);
      announce(pendingLabel);
      try {
        await result;
      } catch (failure) {
        setPending(false);
        setError(errorMessage(failure));
        document.getElementById(confirmId)?.focus();
        return;
      }
      setPending(false);
    }
    session.current.confirmed = true;
    setOpen(false);
  };

  const onTextKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && canConfirm) {
      event.preventDefault();
      void confirm();
    }
  };

  return (
    <>
      {!controlled && !hideTrigger && (
        <Button
          id={triggerId}
          className="uxms-confirm-dialog__trigger"
          appearance="outline"
          tone={toneId}
          iconStart={danger ? "action.delete" : "none"}
          label={values["triggerLabel"] as string}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        />
      )}
      <Dialog
        className={cx("uxms-confirm-dialog", className)}
        style={mergeStyle(tokens, style)}
        open={isOpen}
        onClose={handleClose}
        title={values["title"] as string}
        description={text || undefined}
        size={size}
        dismissible={!pending}
        actions={
          <>
            <Button id={cancelId} appearance="outline" label={cancelLabel} disabled={pending} onClick={() => setOpen(false)} />
            <Button
              id={confirmId}
              appearance="solid"
              tone={toneId}
              label={values["confirmLabel"] as string}
              disabled={!canConfirm}
              loading={pending}
              onClick={() => void confirm()}
            />
            <LiveRegion message={announcement} />
          </>
        }
      >
        {(children !== undefined || word || error) && (
          <div className="uxms-confirm-dialog__content" data-tone={danger ? "danger" : undefined}>
            {children}
            {word && (
              <Input
                id={textId}
                className="uxms-confirm-dialog__text"
                label={confirmTextLabel(word)}
                value={typed}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={pending}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={onTextKeyDown}
              />
            )}
            {error && <Alert className="uxms-confirm-dialog__error" alertStatus="error" live title={errorTitle} description={error} />}
          </div>
        )}
      </Dialog>
    </>
  );
}
