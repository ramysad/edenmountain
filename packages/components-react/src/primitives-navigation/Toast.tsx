import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { IconButton } from "../primitives-forms/IconButton.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export type ToastStatus = "info" | "success" | "warning" | "error";

const STATUS_ICONS: Record<ToastStatus, string> = { info: "status.info", success: "status.success", warning: "status.warning", error: "status.error" };
const STATUS_LABELS: Record<ToastStatus, string> = { info: "Information", success: "Success", warning: "Warning", error: "Error" };

export interface ToastProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  toastStatus?: ToastStatus;
  title?: string;
  description?: string;
  /** Optional action button text; pair with onAction. */
  actionLabel?: string;
  onAction?: () => void;
  /** Called by the dismiss button; without it the toast hides itself. */
  onDismiss?: () => void;
  dismissLabel?: string;
  /** Visually hidden status prefix read before the title. */
  statusLabels?: Partial<Record<ToastStatus, string>>;
  /**
   * A standalone toast is its own live region (role="status", or "alert" for errors). Inside a Toaster the
   * region announces new toasts, so items are not live regions themselves.
   */
  live?: boolean;
  shape?: string;
  elevation?: string;
  recipe?: string;
}

/** Notification item: status icon, title, description, an optional action and a "Dismiss notification" button. */
export function Toast({
  toastStatus,
  title,
  description,
  actionLabel,
  onAction,
  onDismiss,
  dismissLabel = "Dismiss notification",
  statusLabels,
  live = true,
  shape,
  elevation,
  recipe,
  className,
  style,
  ...rest
}: ToastProps) {
  const { values, style: tokens } = useComponentProps("toast", definedProps({ toastStatus, title, description, actionLabel, shape, elevation }), recipe);
  const [dismissed, setDismissed] = useState(false);
  const status = ((values["toastStatus"] as ToastStatus) || "info") as ToastStatus;
  const action = values["actionLabel"] as string;
  const detail = values["description"] as string;
  const labels = { ...STATUS_LABELS, ...statusLabels };
  if (dismissed) return null;
  return (
    <div
      role={live ? (status === "error" ? "alert" : "status") : undefined}
      {...rest}
      className={cx("uxms-toast", className)}
      style={mergeStyle(tokens, style)}
      data-status={status}
    >
      <Icon name={STATUS_ICONS[status]} size="1.25em" className="uxms-toast__icon" />
      <div className="uxms-toast__body">
        <p className="uxms-toast__title">
          <span className="uxms-visually-hidden">{labels[status]}: </span>
          {values["title"] as string}
        </p>
        {detail && <p className="uxms-toast__description">{detail}</p>}
        {action && (
          <div className="uxms-toast__actions">
            <Button className="uxms-toast__action" appearance="outline" size="sm" tone={status === "error" ? "tone.danger" : "tone.neutral"} label={action} onClick={onAction} />
          </div>
        )}
      </div>
      <IconButton
        className="uxms-toast__dismiss"
        iconStart="action.close"
        label={dismissLabel}
        appearance="ghost"
        size="sm"
        onClick={() => {
          if (onDismiss) onDismiss();
          else setDismissed(true);
        }}
      />
    </div>
  );
}

export interface ToastOptions {
  id?: string;
  toastStatus?: ToastStatus;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Auto-dismiss delay in ms (0 or Infinity keeps it). Toasts with an action never auto-dismiss. */
  duration?: number;
}

export interface ToasterToast extends ToastOptions {
  id: string;
}

export interface ToasterProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  toasts: ToasterToast[];
  onDismiss: (id: string) => void;
  /** Accessible name of the notification region. */
  label?: string;
  /** Default auto-dismiss delay in ms. */
  duration?: number;
  placement?: "bottom-end" | "bottom-start" | "top-end" | "top-start";
  dismissLabel?: string;
}

function ToasterItem({ toast, paused, duration, onDismiss, dismissLabel, onUserDismiss }: { toast: ToasterToast; paused: boolean; duration: number; onDismiss: (id: string) => void; dismissLabel: string; onUserDismiss: (id: string) => void }) {
  const delay = toast.duration ?? duration;
  const persistent = Boolean(toast.actionLabel) || !Number.isFinite(delay) || delay <= 0;
  const remaining = useRef(delay);
  useEffect(() => {
    if (persistent || paused) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), Math.max(0, remaining.current));
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, persistent, onDismiss, toast.id]);
  return (
    <li className="uxms-toaster__item" data-toast-id={toast.id}>
      <Toast
        live={false}
        toastStatus={toast.toastStatus ?? "info"}
        title={toast.title}
        description={toast.description ?? ""}
        actionLabel={toast.actionLabel ?? ""}
        onAction={() => {
          toast.onAction?.();
          onUserDismiss(toast.id);
        }}
        onDismiss={() => onUserDismiss(toast.id)}
        dismissLabel={dismissLabel}
      />
    </li>
  );
}

/**
 * Notification region (role="region", "Notifications") listing toasts at a screen corner. New toasts are
 * announced through a polite live region, errors through an assertive one; auto-dismiss pauses while the
 * pointer or focus is inside, and toasts with an action stay until handled.
 */
export function Toaster({ toasts, onDismiss, label = "Notifications", duration = 6000, placement = "bottom-end", dismissLabel = "Dismiss notification", className, style, ...rest }: ToasterProps) {
  const regionRef = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const seen = useRef(new Set<string>());
  const [announcements, setAnnouncements] = useState<{ polite: { key: number; text: string }; assertive: { key: number; text: string } }>({
    polite: { key: 0, text: "" },
    assertive: { key: 0, text: "" },
  });
  const restoreFocus = useRef<HTMLElement | null>(null);
  const pendingFocus = useRef<string | "restore" | undefined>(undefined);

  useEffect(() => {
    const fresh = toasts.filter((toast) => !seen.current.has(toast.id));
    for (const toast of toasts) seen.current.add(toast.id);
    for (const id of [...seen.current]) if (!toasts.some((toast) => toast.id === id)) seen.current.delete(id);
    if (!fresh.length) return;
    setAnnouncements((current) => {
      const next = { ...current };
      for (const toast of fresh) {
        const status = toast.toastStatus ?? "info";
        const text = [`${STATUS_LABELS[status]}: ${toast.title}`, toast.description].filter(Boolean).join(". ");
        const channel = status === "error" ? "assertive" : "polite";
        next[channel] = { key: current[channel].key + 1, text };
      }
      return next;
    });
  }, [toasts]);

  // After a keyboard user dismisses a toast, focus moves to a neighbouring toast or back to where it came from.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = undefined;
    if (target === "restore") {
      restoreFocus.current?.focus();
      restoreFocus.current = null;
      return;
    }
    regionRef.current?.querySelector<HTMLElement>(`[data-toast-id="${target}"] .uxms-toast__dismiss`)?.focus();
  }, [toasts]);

  const userDismiss = useCallback(
    (id: string) => {
      const region = regionRef.current;
      if (region && typeof document !== "undefined" && region.contains(document.activeElement)) {
        const index = toasts.findIndex((toast) => toast.id === id);
        const neighbour = toasts[index + 1] ?? toasts[index - 1];
        pendingFocus.current = neighbour ? neighbour.id : "restore";
      }
      onDismiss(id);
    },
    [toasts, onDismiss],
  );

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const from = event.relatedTarget as HTMLElement | null;
    if (from && !event.currentTarget.contains(from)) restoreFocus.current = from;
    setFocused(true);
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
  };

  return (
    <section
      {...rest}
      ref={regionRef}
      role="region"
      aria-label={label}
      className={cx("uxms-toaster", className)}
      style={style}
      data-placement={placement}
      data-empty={toasts.length === 0 || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {toasts.length > 0 && (
        <ol className="uxms-toaster__list">
          {toasts.map((toast) => (
            <ToasterItem key={toast.id} toast={toast} paused={hovered || focused} duration={duration} onDismiss={onDismiss} dismissLabel={dismissLabel} onUserDismiss={userDismiss} />
          ))}
        </ol>
      )}
      <div className="uxms-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcements.polite.text && <p key={announcements.polite.key}>{announcements.polite.text}</p>}
      </div>
      <div className="uxms-visually-hidden" aria-live="assertive" aria-atomic="true">
        {announcements.assertive.text && <p key={announcements.assertive.key}>{announcements.assertive.text}</p>}
      </div>
    </section>
  );
}

export interface ToastApi {
  /** Shows a toast and returns its id. */
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export interface ToastProviderProps extends Omit<ToasterProps, "toasts" | "onDismiss" | "children"> {
  /** Most toasts shown at once; the oldest is removed first. */
  max?: number;
  children?: ReactNode;
}

/** Holds the toast queue, renders the Toaster region and exposes `useToast()` to its subtree. */
export function ToastProvider({ max = 4, children, ...toasterProps }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToasterToast[]>([]);
  const counter = useRef(0);
  const dismiss = useCallback((id: string) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const api = useMemo<ToastApi>(
    () => ({
      toast: (options) => {
        counter.current += 1;
        const id = options.id ?? `uxms-toast-${counter.current}`;
        setToasts((current) => [...current.filter((toast) => toast.id !== id), { ...options, id }].slice(-max));
        return id;
      },
      dismiss,
      dismissAll: () => setToasts([]),
    }),
    [dismiss, max],
  );
  return (
    <ToastContext.Provider value={api}>
      {children}
      <Toaster {...toasterProps} toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

/** Toast API from the nearest ToastProvider. */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast() must be used inside <ToastProvider>.");
  return context;
}
