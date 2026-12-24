import { useEffect, useRef, useState, type RefObject } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, ConfirmDialog, Table, ToastProvider, useToast } from "@uxms/components-react";
import { Pattern, PatternExample, PatternPanel, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Destructive confirmation",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

interface Item {
  id: string;
  title: string;
  detail: string;
}

/** Focus target after an item disappears: the next item's button, else the previous one, else the panel heading. */
function useFocusAfterRemoval(listRef: RefObject<HTMLUListElement>, headingRef: RefObject<HTMLHeadingElement>) {
  const [target, setTarget] = useState<{ id: string | null; n: number }>({ id: null, n: 0 });
  useEffect(() => {
    if (!target.n) return;
    const button = target.id ? listRef.current?.querySelector<HTMLButtonElement>(`[data-item="${target.id}"] button`) : null;
    (button ?? headingRef.current)?.focus();
  }, [target, listRef, headingRef]);
  return (items: Item[], removedId: string) => {
    const index = items.findIndex((item) => item.id === removedId);
    const next = items[index + 1] ?? items[index - 1] ?? null;
    setTarget((current) => ({ id: next?.id ?? null, n: current.n + 1 }));
  };
}

const DRAFTS: Item[] = [
  { id: "INV-2049", title: "INV-2049 · Cedar Health", detail: "Draft · $1,240.00" },
  { id: "INV-2050", title: "INV-2050 · Atlas Logistics", detail: "Draft · $860.00" },
  { id: "INV-2051", title: "INV-2051 · Nour Bakery", detail: "Draft · $320.00" },
];

/** Irreversible, one visible item: a simple confirmation. */
function DeleteDrafts() {
  const { toast } = useToast();
  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmed = useRef(false);
  const [drafts, setDrafts] = useState(DRAFTS);
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState<Item>(DRAFTS[0]!);
  const [focusFirst, setFocusFirst] = useState(0);
  const focusAfter = useFocusAfterRemoval(listRef, headingRef);
  useEffect(() => {
    if (focusFirst) listRef.current?.querySelector("button")?.focus();
  }, [focusFirst]);

  return (
    <PatternPanel title="Confirm" description="Irreversible, but limited to one item people can see." headingRef={headingRef}>
      {drafts.length > 0 ? (
        <ul ref={listRef} className="pattern-items" aria-label="Draft invoices">
          {drafts.map((draft) => (
            <li key={draft.id} data-item={draft.id} className="pattern-item">
              <span className="pattern-item__text">
                <span className="pattern-item__title">{draft.title}</span>
                <span className="pattern-item__detail">{draft.detail}</span>
              </span>
              <Button
                appearance="outline"
                tone="tone.danger"
                size="sm"
                iconStart="action.delete"
                label="Delete"
                aria-label={`Delete draft ${draft.id}`}
                aria-haspopup="dialog"
                onClick={() => {
                  setSubject(draft);
                  setOpen(true);
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="pattern-row">
          <p className="pattern-status">No drafts left.</p>
          <Button
            appearance="ghost"
            size="sm"
            iconStart="action.undo"
            label="Reset the drafts"
            onClick={() => {
              setDrafts(DRAFTS);
              setFocusFirst((n) => n + 1);
            }}
          />
        </div>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next && confirmed.current) {
            confirmed.current = false;
            focusAfter(drafts, subject.id);
            setDrafts((current) => current.filter((draft) => draft.id !== subject.id));
            toast({ toastStatus: "success", title: `Draft ${subject.id} deleted` });
          }
        }}
        hideTrigger
        tone="tone.danger"
        title={`Delete draft ${subject.id}?`}
        description="The draft and its line items are deleted permanently. Invoices you have already sent are not affected."
        confirmLabel="Delete draft"
        pendingLabel="Deleting the draft…"
        onConfirm={async () => {
          await delay(600);
          confirmed.current = true;
        }}
      />
    </PatternPanel>
  );
}

/** Irreversible and high impact: type the name to confirm. */
function DeleteWorkspace() {
  const { toast } = useToast();
  const actionsRef = useRef<HTMLDivElement>(null);
  const confirmed = useRef(false);
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  // The button that was pressed is replaced by the other state's button: keep focus on the row's button.
  const [focusAction, setFocusAction] = useState(0);
  useEffect(() => {
    if (focusAction) actionsRef.current?.querySelector("button")?.focus();
  }, [focusAction]);

  return (
    <PatternPanel title="Type to confirm" description="Irreversible and high impact: other people’s work is deleted too.">
      <dl className="pattern-facts">
        <div>
          <dt>Workspace</dt>
          <dd>Northwind Studio</dd>
        </div>
        <div>
          <dt>Contents</dt>
          <dd>38 projects, 1.2 GB of files</dd>
        </div>
        <div>
          <dt>Members</dt>
          <dd>12 people</dd>
        </div>
      </dl>
      {deleted ? (
        <div ref={actionsRef} className="pattern-row">
          <p className="pattern-status">Northwind Studio was deleted.</p>
          <Button
            appearance="ghost"
            size="sm"
            iconStart="action.undo"
            label="Reset the example"
            onClick={() => {
              setDeleted(false);
              setFocusAction((n) => n + 1);
            }}
          />
        </div>
      ) : (
        <div ref={actionsRef} className="pattern-row">
          <Button appearance="outline" tone="tone.danger" iconStart="action.delete" label="Delete workspace…" aria-haspopup="dialog" onClick={() => setOpen(true)} />
        </div>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next && confirmed.current) {
            confirmed.current = false;
            setDeleted(true);
            setFocusAction((n) => n + 1);
            toast({ toastStatus: "success", title: "Workspace deleted", description: "Members were told by email. Exports stay available for 30 days." });
          }
        }}
        hideTrigger
        tone="tone.danger"
        title="Delete Northwind Studio?"
        description="This permanently deletes 38 projects with their files and comments, for all 12 members. It cannot be undone."
        confirmText="northwind-studio"
        confirmTextLabel={(text) => `Type ${text} to confirm`}
        confirmLabel="Delete workspace"
        pendingLabel="Deleting the workspace…"
        onConfirm={async () => {
          await delay(900);
          confirmed.current = true;
        }}
      />
    </PatternPanel>
  );
}

const CONVERSATIONS: Item[] = [
  { id: "c1", title: "Cedar Health", detail: "Can we move the kickoff to Thursday?" },
  { id: "c2", title: "Atlas Logistics", detail: "Signed contract attached." },
  { id: "c3", title: "Nour Bakery", detail: "Thanks — the new menu photos look great." },
];

/** Reversible: act at once and offer Undo. */
function ArchiveConversations() {
  const { toast } = useToast();
  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [archived, setArchived] = useState<string[]>([]);
  const [restored, setRestored] = useState<{ id: string; n: number } | null>(null);
  const focusAfter = useFocusAfterRemoval(listRef, headingRef);
  const visible = CONVERSATIONS.filter((item) => !archived.includes(item.id));

  useEffect(() => {
    if (restored) listRef.current?.querySelector<HTMLButtonElement>(`[data-item="${restored.id}"] button`)?.focus();
  }, [restored]);

  const archive = (item: Item) => {
    focusAfter(visible, item.id);
    setArchived((current) => [...current, item.id]);
    toast({
      toastStatus: "info",
      title: `Conversation with ${item.title} archived`,
      actionLabel: "Undo",
      onAction: () => {
        setArchived((current) => current.filter((id) => id !== item.id));
        setRestored((current) => ({ id: item.id, n: (current?.n ?? 0) + 1 }));
      },
    });
  };

  return (
    <PatternPanel title="Undo" description="Reversible: archived conversations can be brought back." headingRef={headingRef}>
      <ul ref={listRef} className="pattern-items" aria-label="Inbox conversations">
        {visible.map((item) => (
          <li key={item.id} data-item={item.id} className="pattern-item">
            <span className="pattern-item__text">
              <span className="pattern-item__title">{item.title}</span>
              <span className="pattern-item__detail">{item.detail}</span>
            </span>
            <Button appearance="outline" size="sm" iconStart="object.inbox" label="Archive" aria-label={`Archive conversation with ${item.title}`} onClick={() => archive(item)} />
          </li>
        ))}
      </ul>
      {visible.length === 0 ? <p className="pattern-status">Inbox zero. Use Undo in the notifications to bring conversations back.</p> : null}
    </PatternPanel>
  );
}

const DECISION = (
  <Table
    caption="Choosing a confirmation"
    columns={[
      { key: "situation", label: "Situation", rowHeader: true },
      { key: "pattern", label: "Use" },
      { key: "example", label: "Example" },
    ]}
    rows={[
      { situation: "The action can be reversed (archive, move, hide)", pattern: "Act at once, offer Undo in a toast", example: "Archive a conversation" },
      { situation: "Irreversible, one item people can see", pattern: "Confirmation dialog", example: "Delete a draft invoice" },
      { situation: "Irreversible and high impact: many items, other people’s work, a whole account", pattern: "Type-to-confirm dialog", example: "Delete a workspace" },
    ]}
  />
);

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "An action deletes, overwrites or removes access to something people care about.",
    "Match the friction to the risk: Undo for reversible actions, a confirmation for irreversible ones, typing the name when the impact is large.",
  ],
  avoidWhen: ["The action is frequent and easy to reverse: confirmations there teach people to press Confirm without reading."],
  decision: DECISION,
  anatomy: [
    { component: "ConfirmDialog", story: "DeleteProject", role: "Names the item and the consequence; Cancel is focused first; optional type-to-confirm field; busy Confirm while the request runs." },
    { component: "Toast", story: "Demo", role: "Reports the outcome; with an Undo action it stays until it is handled or dismissed." },
    { component: "Button", role: "Danger-toned triggers that name the item, e.g. “Delete draft INV-2049”." },
    { component: "Table", role: "The decision table below the example." },
  ],
  behaviour: [
    "Confirm: the title names the item (“Delete draft INV-2049?”), the description states the consequence, and the Confirm button repeats the verb.",
    "Type to confirm: Confirm stays disabled until the exact name is typed; the field’s label says what to type.",
    "Undo: act at once, then offer Undo in a toast. Restoring puts the item back where it was and focuses it again.",
    "When an item disappears, move focus to the next item, the previous one, or the list heading when none are left.",
    "If the action fails, keep the dialog open with an error so people can try again.",
  ],
  accessibility: [
    "Destructive dialogs focus Cancel first, so a reflexive Enter does not delete anything.",
    'The dialog is named by its question and described by its consequence (aria-describedby); triggers announce aria-haspopup="dialog".',
    "Toasts with an action never time out, so Undo stays available for as long as people need (WCAG 2.2.1 Timing Adjustable).",
    "Focus never stays on a removed element: it moves to the next item’s button or the panel heading.",
  ],
  dos: [
    "Phrase the title as a question that names the item.",
    "Use the danger tone only on the destructive buttons.",
    "Say what is not affected as well (“Invoices you have already sent are not affected”).",
  ],
  donts: [
    "Don’t ask “Are you sure?” with OK and Cancel buttons.",
    "Don’t confirm reversible actions; offer Undo instead.",
    "Don’t make people type a word for routine actions; reserve it for high-impact ones.",
  ],
};

function DestructiveConfirmationPattern() {
  return (
    <ToastProvider>
      <Pattern
        title="Destructive confirmation"
        summary="Three levels of protection for actions that remove things: Undo for reversible actions, a confirmation dialog for irreversible ones, and type-to-confirm when the impact is large."
        guide={GUIDE}
      >
        <PatternExample description="Each panel shows one level. Delete a draft, delete the workspace by typing its name, or archive a conversation and bring it back with Undo.">
          <div className="pattern-panels">
            <DeleteDrafts />
            <DeleteWorkspace />
            <ArchiveConversations />
          </div>
        </PatternExample>
      </Pattern>
    </ToastProvider>
  );
}

export const DestructiveConfirmation: StoryObj = {
  name: "Destructive confirmation",
  render: () => <DestructiveConfirmationPattern />,
};
