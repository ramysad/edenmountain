import { Icon } from "@uxms/components-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

/**
 * Builder chrome controls. Control choice follows the data (the repository Controls standard):
 * segments for short enumerations, switches for booleans, swatch dropdowns for approved choices,
 * unit-aware number fields for steps, real values with trailing Auto/Inherit provenance, and an
 * inline reset only when a value is set on the edited layer.
 */
export function Glyph({ name, size = 16, label }: { name: string; size?: number; label?: string }) {
  return <Icon name={name.includes(":") || name.includes(".") ? name : `lucide:${name}`} size={`${size}px`} {...(label ? { label } : {})} />;
}

export function IconButton({ icon, label, onClick, disabled, pressed, tone, size = 16, className }: { icon: string; label: string; onClick(): void; disabled?: boolean; pressed?: boolean; tone?: "danger" | "accent"; size?: number; className?: string }) {
  return (
    <button
      type="button"
      className={["ed-icon-button", tone ? `ed-icon-button--${tone}` : "", className ?? ""].filter(Boolean).join(" ")}
      aria-label={label}
      title={label}
      disabled={disabled}
      {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
      onClick={onClick}
    >
      <Glyph name={icon} size={size} />
    </button>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
  title?: string;
}

/** Radio group of short options; arrow keys move the choice like native radios. */
export function Segmented<T extends string>({ value, options, onChange, label, iconOnly, disabled }: { value: T | undefined; options: readonly SegmentOption<T>[]; onChange(value: T): void; label: string; iconOnly?: boolean; disabled?: boolean }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const move = (event: KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl" && (event.key === "ArrowLeft" || event.key === "ArrowRight");
    const next = (index + (rtl ? -delta : delta) + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div className="ed-segmented" role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(element) => {
            refs.current[index] = element;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={index === selectedIndex ? 0 : -1}
          disabled={disabled}
          title={option.title ?? option.label}
          aria-label={iconOnly ? option.title ?? option.label : undefined}
          className="ed-segmented__option"
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => move(event, index)}
        >
          {option.icon ? <Glyph name={option.icon} size={14} /> : null}
          {iconOnly && option.icon ? null : <span>{option.label}</span>}
        </button>
      ))}
    </div>
  );
}

export interface MenuOption {
  value: string;
  label: string;
  /** Explanation shown on hover (title), never printed under the row. */
  description?: string;
  /** Token name shown at the trailing edge of the row, in secondary ink. */
  token?: string;
  /** Provenance of the design default ("Auto" or "Inherit"), shown as secondary text on that option. */
  provenance?: string;
  /** Visual preview: a CSS background, radius, shadow or a glyph. */
  preview?: { kind: "color" | "gradient" | "radius" | "shadow" | "border"; css: string } | { kind: "icon"; name: string } | { kind: "text"; text: string };
  disabled?: boolean;
  group?: string;
}

/** Trailing provenance of an unedited value: Auto (design system) or Inherit (component master). */
export interface ProvenanceTag {
  text: string;
  title: string;
}

/** Menus with more than this many options get a search field. */
export const SEARCH_THRESHOLD = 6;

export function Preview({ preview }: { preview: NonNullable<MenuOption["preview"]> }) {
  switch (preview.kind) {
    case "color":
    case "gradient":
      return <span className="ed-preview ed-preview--fill" style={{ background: preview.css }} aria-hidden="true" />;
    case "radius":
      return <span className="ed-preview ed-preview--radius" style={{ borderStartStartRadius: preview.css }} aria-hidden="true" />;
    case "shadow":
      return <span className="ed-preview ed-preview--shadow" style={{ boxShadow: preview.css }} aria-hidden="true" />;
    case "border":
      return <span className="ed-preview ed-preview--border" style={{ border: preview.css }} aria-hidden="true" />;
    case "icon":
      return (
        <span className="ed-preview ed-preview--icon" aria-hidden="true">
          <Glyph name={preview.name} size={14} />
        </span>
      );
    case "text":
      return <span className="ed-preview ed-preview--text">{preview.text}</span>;
  }
}

/**
 * A listbox dropdown with previews in the trigger and every option. Keyboard: arrows, Home/End,
 * Enter/Space, Escape; menus with more than six options get a search field. `tag` shows trailing
 * provenance (Auto/Inherit) in the trigger while the value is not set on the edited layer. A value
 * that matches no option is shown as `fallbackLabel`, a display-only selected entry.
 */
export function Dropdown({ value, options, onChange, label, searchable, placeholder = "Choose…", disabled, describedBy, tag, fallbackLabel }: { value: string | undefined; options: readonly MenuOption[]; onChange(value: string): void; label: string; searchable?: boolean; placeholder?: string; disabled?: boolean; describedBy?: string; tag?: ProvenanceTag | undefined; fallbackLabel?: string | undefined }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const id = useId();
  const withSearch = searchable ?? options.length > SEARCH_THRESHOLD;
  const selected = options.find((option) => option.value === value);
  const shownLabel = selected?.label ?? (value !== undefined && fallbackLabel ? fallbackLabel : placeholder);
  const filtered = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return terms.length ? options.filter((option) => terms.every((term) => `${option.label} ${option.value} ${option.token ?? ""} ${option.description ?? ""}`.toLowerCase().includes(term))) : options;
  }, [options, query]);

  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const height = Math.min(320, Math.max(160, below - 12));
    const upward = below < 200 && rect.top > below;
    setPosition({ position: "fixed", insetInlineStart: rect.left, width: Math.max(rect.width, 220), maxHeight: upward ? Math.min(320, rect.top - 12) : height, ...(upward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
    const index = Math.max(0, filtered.findIndex((option) => option.value === value));
    setActive(index);
    (withSearch ? search.current : list.current)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!list.current?.parentElement?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const dismiss = () => setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (option: MenuOption | undefined) => {
    if (!option || option.disabled) return;
    onChange(option.value);
    setOpen(false);
    setQuery("");
    trigger.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => Math.min(filtered.length - 1, Math.max(0, index + delta)));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActive(event.key === "Home" ? 0 : filtered.length - 1);
    } else if (event.key === "Enter" || (event.key === " " && !withSearch)) {
      event.preventDefault();
      choose(filtered[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };
  const listId = `${id}-list`;
  return (
    <div className="ed-dropdown">
      <button
        ref={trigger}
        type="button"
        className="ed-dropdown__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${shownLabel}${tag ? ` (${tag.text})` : ""}`}
        title={tag ? `${shownLabel} · ${tag.title}` : selected?.description ?? shownLabel}
        {...(describedBy ? { "aria-describedby": describedBy } : {})}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {selected?.preview ? <Preview preview={selected.preview} /> : null}
        <span className="ed-dropdown__value">{shownLabel}</span>
        {tag ? <span className="ed-tag">{tag.text}</span> : null}
        <Glyph name="chevron-down" size={14} />
      </button>
      {open ? (
        <div className="ed-dropdown__popover" style={position} data-tip-placement="right">
          {withSearch ? (
            <input
              ref={search}
              className="ed-dropdown__search"
              type="search"
              value={query}
              placeholder="Search…"
              aria-label={`Search ${label}`}
              aria-controls={listId}
              aria-activedescendant={filtered[active] ? `${id}-${active}` : undefined}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
          ) : null}
          <div ref={list} id={listId} role="listbox" aria-label={label} tabIndex={-1} className="ed-dropdown__list" aria-activedescendant={filtered[active] ? `${id}-${active}` : undefined} onKeyDown={onKeyDown}>
            {!selected && value !== undefined && fallbackLabel && !query ? (
              <div className="ed-option ed-option--display" role="option" aria-selected="true" aria-disabled="true" title="The current value, from the design system">
                <span className="ed-option__text">
                  <span className="ed-option__label">{fallbackLabel}</span>
                </span>
                {tag ? <span className="ed-option__token">{tag.text}</span> : null}
                <Glyph name="check" size={14} />
              </div>
            ) : null}
            {filtered.length ? (
              filtered.map((option, index) => (
                <div
                  key={option.value}
                  id={`${id}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled || undefined}
                  className={["ed-option", index === active ? "ed-option--active" : ""].join(" ")}
                  title={[option.description, option.token].filter(Boolean).join(" · ") || undefined}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(option)}
                >
                  {option.preview ? <Preview preview={option.preview} /> : null}
                  <span className="ed-option__text">
                    <span className="ed-option__label">{option.label}</span>
                    {option.provenance ? <span className="ed-option__provenance">{option.provenance}</span> : null}
                  </span>
                  {option.token ? <span className="ed-option__token">{option.token}</span> : null}
                  {option.value === value ? <Glyph name="check" size={14} /> : <span className="ed-option__check" />}
                </div>
              ))
            ) : (
              <div className="ed-option ed-option--empty">No matches</div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface MenuAction {
  id: string;
  label: string;
  icon: string;
  /** Shortcut shown at the trailing edge, and its keys for assistive technology (`aria-keyshortcuts`). */
  shortcut?: { text: string; keys: string };
  disabled?: boolean;
  /** Why a disabled action is unavailable; shown on hover and focus. */
  unavailable?: string;
  tone?: "danger";
  run(): void;
}

export type MenuEntry = MenuAction | "separator";

/**
 * A context menu at a point (the pointer, or below a row opened from the keyboard). Arrow keys, Home and End move;
 * Enter or Space runs; Escape and Tab close and give focus back. Unavailable actions stay listed with the reason.
 */
export function ContextMenu({ label, at, entries, onClose }: { label: string; at: { x: number; y: number }; entries: readonly MenuEntry[]; onClose(restoreFocus: boolean): void }) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const id = useId();
  const [style, setStyle] = useState<CSSProperties>({ position: "fixed", left: at.x, top: at.y, visibility: "hidden" });
  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const focusItem = (index: number) => {
    const list = items();
    list[(index + list.length) % list.length]?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    const left = Math.max(4, Math.min(at.x, window.innerWidth - width - 4));
    const top = at.y + height > window.innerHeight - 4 ? Math.max(4, at.y - height) : at.y;
    setStyle({ position: "fixed", left, top });
    const focusFirst = () => focusItem(Math.max(0, items().findIndex((item) => item.getAttribute("aria-disabled") !== "true")));
    focusFirst();
    // The right click that opened the menu can still move focus to its row afterwards.
    const timer = window.setTimeout(() => {
      if (!element.contains(document.activeElement)) focusFirst();
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.x, at.y]);

  useEffect(() => {
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) close.current(false);
    };
    const dismiss = () => close.current(false);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("wheel", outside, { capture: true, passive: true });
    window.addEventListener("resize", dismiss);
    window.addEventListener("blur", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("wheel", outside, { capture: true });
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("blur", dismiss);
    };
  }, []);

  const run = (action: MenuAction) => {
    if (action.disabled) return;
    action.run();
    close.current(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") focusItem(index + 1);
    else if (event.key === "ArrowUp") focusItem(index < 0 ? -1 : index - 1);
    else if (event.key === "Home") focusItem(0);
    else if (event.key === "End") focusItem(list.length - 1);
    else if (event.key === "Escape" || event.key === "Tab") close.current(true);
    // Enter and Space press the focused item like any button.
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div ref={menu} className="ed-menu" role="menu" aria-label={label} style={style} onKeyDown={onKeyDown} onContextMenu={(event) => event.preventDefault()}>
      {entries.map((entry, index) =>
        entry === "separator" ? (
          <div key={`separator-${index}`} role="separator" className="ed-menu__separator" />
        ) : (
          <button
            key={entry.id}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={["ed-menu__item", entry.tone ? `ed-menu__item--${entry.tone}` : ""].filter(Boolean).join(" ")}
            aria-disabled={entry.disabled || undefined}
            {...(entry.shortcut ? { "aria-keyshortcuts": entry.shortcut.keys } : {})}
            {...(entry.disabled && entry.unavailable ? { "data-tip": entry.unavailable, "aria-describedby": `${id}-${entry.id}` } : {})}
            onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
            onClick={() => run(entry)}
          >
            <Glyph name={entry.icon} size={14} />
            <span className="ed-menu__label">{entry.label}</span>
            {entry.shortcut ? <kbd className="ed-menu__shortcut" aria-hidden="true">{entry.shortcut.text}</kbd> : null}
            {entry.disabled && entry.unavailable ? <span id={`${id}-${entry.id}`} hidden>{entry.unavailable}</span> : null}
          </button>
        ),
      )}
    </div>
  );
}

/** Text input or area; edits apply as you type (coalesced into one undo step per field). */
export function TextInput({ value, onChange, label, maxLength, multiline, placeholder, error, describedBy, dir }: { value: string; onChange(value: string): void; label: string; maxLength?: number; multiline?: boolean; placeholder?: string; error?: string | undefined; describedBy?: string; dir?: "ltr" | "rtl" | "auto" }) {
  const errorId = useId();
  const common = {
    value,
    "aria-label": label,
    maxLength,
    placeholder,
    dir: dir ?? "auto",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [error ? errorId : "", describedBy ?? ""].filter(Boolean).join(" ") || undefined,
  } as const;
  return (
    <div className="ed-text">
      {multiline ? <textarea className="ed-input ed-input--area" rows={3} {...common} onChange={(event) => onChange(event.target.value)} /> : <input className="ed-input" type="text" {...common} onChange={(event) => onChange(event.target.value)} />}
      {maxLength && value.length > maxLength * 0.8 ? <span className="ed-hint">{value.length}/{maxLength}</span> : null}
      {error ? (
        <span id={errorId} className="ed-field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Section({ title, children, actions, defaultOpen = true }: { title: string; children: ReactNode; actions?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="ed-section">
      <div className="ed-section__head">
        <button type="button" className="ed-section__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((current) => !current)}>
          <Glyph name={open ? "chevron-down" : "chevron-right"} size={14} />
          <span>{title}</span>
        </button>
        {actions}
      </div>
      {open ? (
        <div id={id} className="ed-section__body">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/** Non-modal confirmation and naming dialog built on the native <dialog> element. */
export function PromptDialog({ title, message, confirmLabel, initialValue, onConfirm, onCancel, tone, input, children }: { title: string; message?: string; confirmLabel: string; initialValue?: string; onConfirm(value: string): void; onCancel(): void; tone?: "danger"; input?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(initialValue ?? "");
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="ed-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          if (input && !value.trim()) return;
          onConfirm(value.trim());
        }}
      >
        <h2 id={titleId} className="ed-dialog__title">
          {title}
        </h2>
        {message ? <p className="ed-dialog__message">{message}</p> : null}
        {input ? <input className="ed-input" autoFocus value={value} maxLength={80} aria-label={title} onChange={(event) => setValue(event.target.value)} /> : null}
        {children}
        <div className="ed-dialog__actions">
          <button type="button" className="ed-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={["ed-button", tone === "danger" ? "ed-button--danger" : "ed-button--primary"].join(" ")} disabled={input && !value.trim()}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
