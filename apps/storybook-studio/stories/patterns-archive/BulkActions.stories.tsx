import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Badge, BulkActionBar, Button, ConfirmDialog, DataTable, ToastProvider, useToast, type TableColumn } from "@uxms/components-react";
import { Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Bulk actions",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

type Member = {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Member" | "Guest";
  status: "Active" | "Invited";
  lastActive: string;
};

const MEMBERS: Member[] = [
  { id: "m01", name: "Maya Haddad", email: "maya.haddad@northwind.example", role: "Admin", status: "Active", lastActive: "Today" },
  { id: "m02", name: "Omar Khalil", email: "omar.khalil@northwind.example", role: "Member", status: "Active", lastActive: "Yesterday" },
  { id: "m03", name: "Lina Saab", email: "lina.saab@northwind.example", role: "Member", status: "Invited", lastActive: "Not yet" },
  { id: "m04", name: "Daniel Park", email: "daniel.park@northwind.example", role: "Member", status: "Active", lastActive: "3 days ago" },
  { id: "m05", name: "Sofia Rossi", email: "sofia.rossi@partner.example", role: "Guest", status: "Active", lastActive: "Last week" },
  { id: "m06", name: "Karim Nassar", email: "karim.nassar@northwind.example", role: "Member", status: "Invited", lastActive: "Not yet" },
  { id: "m07", name: "Hana Ito", email: "hana.ito@northwind.example", role: "Admin", status: "Active", lastActive: "Today" },
  { id: "m08", name: "Julien Moreau", email: "julien.moreau@partner.example", role: "Guest", status: "Active", lastActive: "2 weeks ago" },
  { id: "m09", name: "Amira Saleh", email: "amira.saleh@northwind.example", role: "Member", status: "Invited", lastActive: "Not yet" },
  { id: "m10", name: "Noah Fischer", email: "noah.fischer@northwind.example", role: "Member", status: "Active", lastActive: "Yesterday" },
  { id: "m11", name: "Rana Aziz", email: "rana.aziz@northwind.example", role: "Member", status: "Active", lastActive: "4 days ago" },
  { id: "m12", name: "Tomás Silva", email: "tomas.silva@partner.example", role: "Guest", status: "Invited", lastActive: "Not yet" },
];

const COLUMNS: TableColumn<Member>[] = [
  { key: "name", header: "Name", rowHeader: true },
  { key: "email", header: "Email", format: (value) => <span dir="ltr">{String(value)}</span> },
  { key: "role", header: "Role" },
  { key: "status", header: "Status", format: (value) => <Badge size="sm" label={String(value)} tone={value === "Active" ? "tone.success" : "tone.warning"} /> },
  { key: "lastActive", header: "Last active", sortable: false },
];

const people = (count: number) => `${count} ${count === 1 ? "member" : "members"}`;

/** "Maya Haddad, Omar Khalil and Lina Saab" — at most four names, then "and N more". */
function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length > 4) return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function MemberDirectory() {
  const { toast } = useToast();
  const wrapRef = useRef<HTMLDivElement>(null);
  const confirmed = useRef(false);
  const [rows, setRows] = useState<Member[]>(MEMBERS);
  const [selected, setSelected] = useState<string[]>(["m03", "m06"]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  const selectedRows = useMemo(() => rows.filter((row) => selected.includes(row.id)), [rows, selected]);
  const invited = selectedRows.filter((row) => row.status === "Invited");
  const selectAll = useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return wrapRef.current?.querySelector<HTMLElement>('thead input[type="checkbox"]') ?? null;
      },
    }),
    [],
  );

  // After a removal the bar and the button that opened the dialog are gone: continue from "Select all".
  useEffect(() => {
    if (!focusRequest) return;
    const root = wrapRef.current;
    (root?.querySelector<HTMLElement>('thead input[type="checkbox"]:not(:disabled)') ?? root?.querySelector<HTMLElement>('[role="region"][tabindex="0"]'))?.focus();
  }, [focusRequest]);

  const remove = () => {
    const removed = selectedRows;
    setRows((current) => current.filter((row) => !selected.includes(row.id)));
    setSelected([]);
    setFocusRequest((n) => n + 1);
    toast({
      toastStatus: "success",
      title: `${people(removed.length)} removed`,
      description: `${nameList(removed.map((row) => row.name))} no longer ${removed.length === 1 ? "has" : "have"} access to Northwind Studio.`,
    });
  };

  return (
    <div ref={wrapRef} className="pattern-stack">
      <DataTable<Member>
        caption="Workspace members"
        columns={COLUMNS}
        rows={rows}
        rowKey={(row) => row.id}
        rowLabel={(row) => row.name}
        selectable
        selectedKeys={selected}
        onSelectionChange={setSelected}
        sortable
        pageSize={6}
        locale="en"
      />
      <BulkActionBar
        label="Member actions"
        selectedCount={selected.length}
        onClearSelection={() => setSelected([])}
        returnFocusRef={selectAll}
        maxVisibleActions={3}
        actions={[
          {
            id: "resend",
            label: "Resend invitation",
            icon: "object.mail",
            disabled: invited.length === 0,
            onSelect: () => toast({ toastStatus: "success", title: "Invitations resent", description: `${nameList(invited.map((row) => row.name))} will get a new email invitation.` }),
          },
          {
            id: "export",
            label: "Export to CSV",
            icon: "action.download",
            onSelect: () => toast({ toastStatus: "info", title: "Export ready", description: `members.csv has ${selectedRows.length} ${selectedRows.length === 1 ? "row" : "rows"}.` }),
          },
          { id: "remove", label: "Remove", icon: "action.delete", tone: "tone.danger", onSelect: () => setConfirmOpen(true) },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open && confirmed.current) {
            confirmed.current = false;
            remove();
          }
        }}
        hideTrigger
        tone="tone.danger"
        title={`Remove ${people(selectedRows.length)}?`}
        description="They lose access to every project in Northwind Studio straight away. Their comments and files stay."
        confirmLabel={`Remove ${people(selectedRows.length)}`}
        pendingLabel="Removing members…"
        onConfirm={async () => {
          await delay(800);
          confirmed.current = true;
        }}
      >
        <p className="pattern-confirm-list">{nameList(selectedRows.map((row) => row.name))}</p>
      </ConfirmDialog>
      {rows.length < MEMBERS.length ? (
        <div className="pattern-row">
          <Button
            appearance="ghost"
            size="sm"
            iconStart="action.undo"
            label="Reset the example"
            onClick={() => {
              setRows(MEMBERS);
              setSelected([]);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "People routinely apply the same action to many items: export rows, resend invitations, change roles, remove people.",
    "The action is identical for every item and needs no per-item input.",
  ],
  avoidWhen: ["Each item needs its own decision or details: use row action menus or an edit form.", "Lists are short and actions are rare: a row action menu is quicker than selecting."],
  anatomy: [
    { component: "DataTable", story: "SelectionPaginationActions", role: "Checkbox column with “Select all” (mixed when some rows on the page are selected); selected rows expose aria-selected." },
    { component: "BulkActionBar", story: "Workflow", role: "Toolbar shown while rows are selected: the count, Clear selection and the actions." },
    { component: "ConfirmDialog", story: "DeleteProject", role: "Confirms the destructive action, names the people affected and shows progress while it runs." },
    { component: "Toast", story: "Demo", role: "Reports the outcome once the action has finished." },
    { component: "Badge", role: "Shows each member’s status in the table." },
  ],
  behaviour: [
    "The bar appears only while something is selected and always shows the count (“2 selected”). Selections persist across pages, so the count includes rows on other pages.",
    "Disable actions that do not apply to the selection: Resend invitation needs at least one invited person.",
    "Non-destructive actions run straight away; destructive ones confirm first, naming the count and the people.",
    "After a removal, clear the selection, report the result in a toast and move focus to “Select all”: the bar and the button that was pressed are gone.",
  ],
  accessibility: [
    'The bar is a role="toolbar" with one tab stop; arrow keys move between actions in the reading direction, Home and End jump to the ends.',
    "Changes to the selection count are announced politely; Clear selection returns focus to “Select all”.",
    "Row checkboxes are named from the row (“Select Lina Saab”), so a screen reader user knows what each one selects.",
    "The confirmation is a modal dialog: Cancel is focused first for destructive actions, and the busy Confirm button keeps its name while the request runs.",
  ],
  dos: [
    "Put the number in destructive labels: “Remove 2 members”.",
    "List the affected items in the confirmation when there are only a few.",
    "Keep the bar next to the table so the connection between selection and actions is obvious.",
  ],
  donts: ["Don’t hide bulk actions in a menu that appears only on hover.", "Don’t run a destructive bulk action without a confirmation or an undo.", "Don’t leave removed or moved items selected."],
};

function BulkActionsPattern() {
  return (
    <ToastProvider>
      <Pattern
        title="Bulk actions"
        summary="Select several rows, act on all of them at once, confirm when the action cannot be undone and report the result — without losing the person’s place in the table."
        guide={GUIDE}
      >
        <PatternExample description="Two invited members are selected. Resend their invitations, export the selection, or remove people to see the confirmation, the progress state and the toast.">
          <MemberDirectory />
        </PatternExample>
      </Pattern>
    </ToastProvider>
  );
}

export const BulkActions: StoryObj = {
  name: "Bulk actions",
  render: () => <BulkActionsPattern />,
};
