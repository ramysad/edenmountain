import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../Button.js";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { LiveRegion, cx, foldText, matchRank, mergeStyle, useAnnouncer, useModalDialog, useOpenState, useScrollActiveIntoView } from "./internal.js";

export interface CommandPaletteCommand {
  id: string;
  label: string;
  /** Heading the command is listed under, e.g. "Navigation". */
  group?: string;
  icon?: string;
  /** Visible shortcut hint, e.g. "G then D" (hidden from assistive technology; use `keyshortcuts`). */
  shortcut?: string;
  /** Machine-readable shortcut for aria-keyshortcuts, e.g. "Control+Comma". */
  keyshortcuts?: string;
  /** Other words that find the command, e.g. ["preferences"] for "Settings". */
  keywords?: string[];
  disabled?: boolean;
}

export interface CommandPaletteProps {
  /** Accessible name of the dialog. */
  label?: string;
  placeholder?: string;
  /** Accessible name of the search field. */
  inputLabel?: string;
  /** Accessible name of the result list. */
  listLabel?: string;
  commands?: CommandPaletteCommand[];
  /** Runs a command; the palette closes first and focus returns to where it was. */
  onSelect?: (id: string, command: CommandPaletteCommand) => void;
  /** Open state (schema); controlled when used with onOpenChange. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Ctrl+K / ⌘K opens it from anywhere except other text fields (schema `hotkey`). */
  hotkey?: boolean;
  /** Text of the trigger button rendered while the palette manages its own state. */
  triggerLabel?: string;
  hideTrigger?: boolean;
  emptyMessage?: (query: string) => string;
  /** Polite announcement of the number of results. */
  resultsMessage?: (count: number) => string;
  shape?: string;
  elevation?: string;
  recipe?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

export const DEFAULT_COMMANDS: CommandPaletteCommand[] = [
  { id: "go-dashboard", label: "Go to dashboard", group: "Navigation", icon: "object.dashboard", keywords: ["home", "overview"], shortcut: "G D" },
  { id: "go-projects", label: "Go to projects", group: "Navigation", icon: "object.folder", shortcut: "G P" },
  { id: "go-inbox", label: "Go to inbox", group: "Navigation", icon: "object.inbox", keywords: ["messages", "mail"], shortcut: "G I" },
  { id: "open-settings", label: "Open settings", group: "Navigation", icon: "action.settings", keywords: ["preferences", "configuration"], shortcut: "Ctrl ,", keyshortcuts: "Control+Comma" },
  { id: "create-project", label: "Create project", group: "Actions", icon: "action.add", keywords: ["new", "add"] },
  { id: "invite", label: "Invite teammate", group: "Actions", icon: "object.team", keywords: ["member", "user", "share"] },
  { id: "upload", label: "Upload file", group: "Actions", icon: "action.upload", keywords: ["import", "attach"] },
  { id: "export", label: "Export report", group: "Actions", icon: "action.download", keywords: ["csv", "pdf", "download"] },
  { id: "sign-out", label: "Sign out", group: "Actions", icon: "action.sign-out", keywords: ["log out", "logout"] },
  { id: "recent-website", label: "Website redesign", group: "Recent", icon: "object.folder" },
  { id: "recent-cafe", label: "Café menu photos", group: "Recent", icon: "object.image" },
  { id: "recent-planning", label: "Q3 planning notes", group: "Recent", icon: "object.file" },
];

/** Lower is better: label prefix, keyword prefix, label word start, keyword word start, label substring, keyword substring. */
function commandScore(command: CommandPaletteCommand, query: string): number | undefined {
  if (!query) return 0;
  const label = matchRank(command.label, query);
  let best = label === undefined ? Infinity : label * 2;
  for (const keyword of command.keywords ?? []) {
    const rank = matchRank(keyword, query);
    if (rank !== undefined) best = Math.min(best, rank * 2 + 1);
  }
  return best === Infinity ? undefined : best;
}

/** Ranks and groups commands; groups follow their best match. */
export function filterCommands(commands: CommandPaletteCommand[], query: string): Array<{ group: string; commands: CommandPaletteCommand[] }> {
  const folded = foldText(query.trim());
  const ranked = commands
    .map((command, index) => ({ command, index, score: commandScore(command, folded) }))
    .filter((entry): entry is { command: CommandPaletteCommand; index: number; score: number } => entry.score !== undefined)
    .sort((a, b) => a.score - b.score || a.index - b.index);
  const groups: Array<{ group: string; commands: CommandPaletteCommand[] }> = [];
  for (const { command } of ranked) {
    const name = command.group ?? "";
    let group = groups.find((candidate) => candidate.group === name);
    if (!group) groups.push((group = { group: name, commands: [] }));
    group.commands.push(command);
  }
  return groups;
}

/** Wraps the folded match of `query` in a <mark>, mapping back onto the original characters. */
function highlight(text: string, query: string): ReactNode {
  const needle = foldText(query.trim());
  if (!needle) return text;
  const chars = Array.from(text);
  const folded = chars.map((ch) => foldText(ch));
  const joined = folded.join("");
  const at = joined.indexOf(needle);
  if (at < 0) return text;
  let position = 0;
  let start = -1;
  let end = chars.length;
  for (let i = 0; i < chars.length; i++) {
    if (start < 0 && position + (folded[i]?.length ?? 0) > at) start = i;
    position += folded[i]?.length ?? 0;
    if (position >= at + needle.length) {
      end = i + 1;
      break;
    }
  }
  if (start < 0) return text;
  return (
    <>
      {chars.slice(0, start).join("")}
      <mark className="uxms-command-palette__match">{chars.slice(start, end).join("")}</mark>
      {chars.slice(end).join("")}
    </>
  );
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file", "image"].includes(target.type);
  return target.getAttribute("role") === "combobox" || target.getAttribute("role") === "textbox";
}

/**
 * Command palette: a modal <dialog> holding a combobox (focus stays in the field; aria-activedescendant
 * points at the active option) over a grouped listbox. Arrow keys wrap, Enter runs the command and closes,
 * Escape clears the search and then closes, and the number of results is announced politely.
 */
export function CommandPalette({
  label,
  placeholder,
  inputLabel = "Search commands",
  listLabel = "Commands",
  commands = DEFAULT_COMMANDS,
  onSelect,
  open,
  defaultOpen,
  onOpenChange,
  hotkey,
  triggerLabel,
  hideTrigger,
  emptyMessage = (query) => (query.trim() ? `No commands match “${query.trim()}”` : "No commands available"),
  resultsMessage = (count) => (count === 1 ? "1 result" : `${count} results`),
  shape,
  elevation,
  recipe,
  className,
  style,
  id,
}: CommandPaletteProps) {
  const { values, style: tokens } = useComponentProps("command-palette", definedProps({ label, placeholder, hotkey, open, triggerLabel, shape, elevation }), recipe);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const [isOpen, setOpen] = useOpenState(open, defaultOpen ?? values["open"] === true, onOpenChange);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [announcement, announce] = useAnnouncer();
  const [isMac, setIsMac] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const baseId = `uxms-command-palette${useId().replace(/:/g, "")}`;
  const listId = `${baseId}-list`;
  const triggerId = `${baseId}-trigger`;
  const hotkeyOn = values["hotkey"] === true;
  const latest = useRef({ query, isOpen });
  latest.current = { query, isOpen };

  const groups = useMemo(() => filterCommands(commands, query), [commands, query]);
  const flat = useMemo(() => groups.flatMap((group) => group.commands), [groups]);
  const count = flat.length;
  const activeIndex = count ? Math.min(active, count - 1) : -1;
  const activeCommand = activeIndex >= 0 ? flat[activeIndex] : undefined;
  const optionId = (command: CommandPaletteCommand) => `${baseId}-option-${command.id}`;
  const activeId = activeCommand ? optionId(activeCommand) : undefined;
  useScrollActiveIntoView(isOpen ? activeId : undefined);

  const { dialogProps, requestClose } = useModalDialog({
    isOpen,
    dismissible: true,
    onOpened: () => inputRef.current?.focus(),
    onClosed: () => {
      setQuery("");
      setActive(0);
      setOpen(false);
    },
    onEscape: () => {
      if (!latest.current.query) return false;
      setQuery("");
      setActive(0);
      return true;
    },
    fallbackFocus: () => document.getElementById(triggerId),
  });

  useEffect(() => {
    if (typeof navigator !== "undefined") setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
  }, []);

  // The result count is announced after each change of the search (not when the palette opens).
  const announced = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      announced.current = false;
      return;
    }
    if (!announced.current && !query) return;
    announced.current = true;
    announce(count ? resultsMessage(count) : emptyMessage(query));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, isOpen]);

  useEffect(() => {
    if (!hotkeyOn) return;
    const handler = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() !== "k" && event.code !== "KeyK") return;
      const inside = event.target === inputRef.current;
      if (!inside && isTextEntry(event.target)) return;
      event.preventDefault();
      if (latest.current.isOpen) requestClose();
      else setOpen(true);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [hotkeyOn, requestClose, setOpen]);

  const run = (command: CommandPaletteCommand | undefined) => {
    if (!command || command.disabled) return;
    requestClose();
    onSelect?.(command.id, command);
  };

  const move = (delta: 1 | -1) => {
    if (!count) return;
    let next = activeIndex;
    for (let step = 0; step < count; step++) {
      next = (next + delta + count) % count;
      if (!flat[next]?.disabled) break;
    }
    setActive(next);
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        return;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        return;
      case "Enter":
        event.preventDefault();
        run(activeCommand);
        return;
      case "Escape":
        event.preventDefault();
        if (query) {
          setQuery("");
          setActive(0);
        } else requestClose();
        return;
    }
  };

  const shortcutHint = isMac ? "⌘ K" : "Ctrl K";
  const hasResults = count > 0;

  return (
    <>
      {!controlled && !hideTrigger && (
        <Button
          id={triggerId}
          className="uxms-command-palette__trigger"
          appearance="outline"
          iconStart="action.search"
          aria-haspopup="dialog"
          aria-keyshortcuts={hotkeyOn ? "Control+K Meta+K" : undefined}
          onClick={() => setOpen(true)}
        >
          <span className="uxms-command-palette__trigger-text">{values["triggerLabel"] as string}</span>
          {hotkeyOn && (
            <kbd className="uxms-command-palette__kbd" aria-hidden="true">
              {shortcutHint}
            </kbd>
          )}
        </Button>
      )}
      <dialog
        {...dialogProps}
        id={id}
        className={cx("uxms-command-palette", className)}
        style={mergeStyle(tokens, style)}
        aria-label={(values["label"] as string) || undefined}
      >
        <div className="uxms-command-palette__surface">
          <div className="uxms-command-palette__search">
            <Icon name="action.search" className="uxms-command-palette__search-icon" size="1.25em" />
            <input
              ref={inputRef}
              className="uxms-command-palette__input"
              type="text"
              role="combobox"
              aria-label={inputLabel}
              aria-expanded={hasResults}
              aria-controls={hasResults ? listId : undefined}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder={(values["placeholder"] as string) || undefined}
              value={query}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
            />
          </div>
          {hasResults ? (
            <div id={listId} role="listbox" aria-label={listLabel} className="uxms-command-palette__list">
              {groups.map((group, groupIndex) => {
                const options = group.commands.map((command) => {
                  const isActive = command === activeCommand;
                  return (
                    <div
                      key={command.id}
                      id={optionId(command)}
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={command.disabled || undefined}
                      aria-keyshortcuts={command.keyshortcuts}
                      className="uxms-command-palette__option"
                      data-active={isActive || undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => {
                        const index = flat.indexOf(command);
                        if (index !== activeIndex && !command.disabled) setActive(index);
                      }}
                      onClick={() => run(command)}
                    >
                      {command.icon && <Icon name={command.icon} className="uxms-command-palette__option-icon" size="1.25em" />}
                      <span className="uxms-command-palette__option-label">{highlight(command.label, query)}</span>
                      {command.shortcut && (
                        <kbd className="uxms-command-palette__kbd uxms-command-palette__shortcut" aria-hidden="true">
                          {command.shortcut}
                        </kbd>
                      )}
                    </div>
                  );
                });
                if (!group.group) return <div key={`group-${groupIndex}`} role="presentation" className="uxms-command-palette__ungrouped">{options}</div>;
                const groupId = `${baseId}-group-${groupIndex}`;
                return (
                  <div key={group.group} role="group" aria-labelledby={groupId} className="uxms-command-palette__group">
                    <div id={groupId} role="presentation" className="uxms-command-palette__group-label">
                      {group.group}
                    </div>
                    {options}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="uxms-command-palette__empty">
              <Icon name="status.empty" size="1.25em" />
              <span>{emptyMessage(query)}</span>
            </p>
          )}
          <LiveRegion message={announcement} />
          <div className="uxms-command-palette__hints" aria-hidden="true">
            <span>
              <kbd className="uxms-command-palette__kbd">↑</kbd>
              <kbd className="uxms-command-palette__kbd">↓</kbd> to move
            </span>
            <span>
              <kbd className="uxms-command-palette__kbd">Enter</kbd> to run
            </span>
            <span>
              <kbd className="uxms-command-palette__kbd">Esc</kbd> to clear or close
            </span>
          </div>
        </div>
      </dialog>
    </>
  );
}
