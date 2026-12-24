import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button, Checkbox, CommandPalette, DEFAULT_COMMANDS, Dialog, Drawer, DropdownMenu, IconButton, Input, Link, Popover, RadioGroup, Table, Tooltip } from "@uxms/components-react";
import { Pattern, PatternExample, PatternPanel, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Overlays",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const STATUS_OPTIONS = [
  { value: "all", label: "All invoices" },
  { value: "due", label: "Due" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

function RenameDialog({ onDone }: { onDone: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Checkout redesign");
  const [draft, setDraft] = useState(name);
  return (
    <>
      <Button
        appearance="outline"
        iconStart="action.edit"
        label="Rename project"
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(name);
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Rename project"
        description="The new name appears everywhere the project is listed."
        actions={
          <>
            <Button appearance="outline" label="Cancel" onClick={() => setOpen(false)} />
            <Button
              label="Save name"
              onClick={() => {
                const next = draft.trim() || name;
                setName(next);
                setOpen(false);
                onDone(`Project renamed to “${next}”.`);
              }}
            />
          </>
        }
      >
        <Input label="Project name" value={draft} onChange={(event) => setDraft(event.target.value)} />
      </Dialog>
    </>
  );
}

function OverlayGallery() {
  const [last, setLast] = useState("");
  const [status, setStatus] = useState("all");
  const [unpaidOnly, setUnpaidOnly] = useState(false);

  return (
    <div className="pattern-stack">
      <div className="pattern-panels">
        <PatternPanel title="Tooltip" description="A short, plain-text description of a control. Never interactive, never essential.">
          <div className="pattern-row">
            <Tooltip label="Download INV-2041 as a PDF (120 KB)">
              <IconButton iconStart="action.download" appearance="outline" label="Download invoice" onClick={() => setLast("Downloaded INV-2041.pdf.")} />
            </Tooltip>
          </div>
        </PatternPanel>
        <PatternPanel title="Popover" description="Extra detail or a few controls next to their trigger. The rest of the page stays usable.">
          <div className="pattern-row">
            <Popover label="When will it arrive?" title="Delivery estimate" appearance="outline" iconStart="object.clock">
              <p className="pattern-overlay-text">Orders placed before 14:00 ship the same day. Most arrive in two to three working days.</p>
              <p className="pattern-overlay-text">
                <Link href="#delivery-policy" label="Read the delivery policy" />
              </p>
            </Popover>
          </div>
        </PatternPanel>
        <PatternPanel title="Dropdown menu" description="A list of actions or options behind one button.">
          <div className="pattern-row">
            <DropdownMenu
              label="Project actions"
              appearance="outline"
              items={[
                { id: "duplicate", label: "Duplicate", icon: "action.copy" },
                { id: "move", label: "Move to folder…", icon: "object.folder" },
                { id: "share", label: "Copy link", icon: "object.link" },
                { type: "separator" },
                { id: "archive", label: "Archive", icon: "object.inbox", danger: true },
              ]}
              onAction={(_id, item) => setLast(`Chose “${item.label}” from Project actions.`)}
            />
          </div>
        </PatternPanel>
        <PatternPanel title="Drawer" description="A secondary task beside the page — filters, details, a short form — in a modal side sheet.">
          <div className="pattern-row">
            <Drawer
              title="Filter invoices"
              description="Narrow the list by status and balance."
              side="end"
              size="sm"
              triggerLabel="Filters"
              triggerIcon="action.filter"
              footer={(close) => (
                <>
                  <Button
                    appearance="outline"
                    label="Reset"
                    onClick={() => {
                      setStatus("all");
                      setUnpaidOnly(false);
                    }}
                  />
                  <Button
                    label="Show results"
                    onClick={() => {
                      close();
                      setLast(`Filters applied: ${STATUS_OPTIONS.find((option) => option.value === status)?.label ?? ""}${unpaidOnly ? ", with a balance" : ""}.`);
                    }}
                  />
                </>
              )}
            >
              <div className="pattern-stack">
                <RadioGroup label="Status" options={STATUS_OPTIONS} value={status} onValueChange={setStatus} />
                <Checkbox label="Only invoices with a balance" checked={unpaidOnly} onChange={(event) => setUnpaidOnly(event.target.checked)} />
              </div>
            </Drawer>
          </div>
        </PatternPanel>
        <PatternPanel title="Dialog" description="A short task or decision that must be finished or cancelled before going on.">
          <div className="pattern-row">
            <RenameDialog onDone={setLast} />
          </div>
        </PatternPanel>
        <PatternPanel title="Command palette" description="Search across commands and pages from anywhere, with Ctrl+K or ⌘K.">
          <div className="pattern-row">
            <CommandPalette label="Command palette" triggerLabel="Search commands" hotkey commands={DEFAULT_COMMANDS} onSelect={(_id, command) => setLast(`Ran “${command.label}”.`)} />
          </div>
        </PatternPanel>
      </div>
      <p className="pattern-status" role="status">
        {last}
      </p>
    </div>
  );
}

const DECISION = (
  <Table
    caption="Choosing an overlay"
    columns={[
      { key: "overlay", label: "Overlay", rowHeader: true },
      { key: "modal", label: "Blocks the page" },
      { key: "use", label: "Use for" },
      { key: "focus", label: "Focus" },
    ]}
    rows={[
      { overlay: "Tooltip", modal: "No", use: "A short description of a control", focus: "Stays on the trigger; Escape hides it" },
      { overlay: "Popover", modal: "No", use: "Extra detail or a few controls", focus: "Moves into the panel; Escape returns it to the trigger" },
      { overlay: "Dropdown menu", modal: "No", use: "A list of actions or options", focus: "First item; Escape or choosing returns it to the button" },
      { overlay: "Drawer", modal: "Yes", use: "A secondary task beside the page", focus: "Kept inside; returns to the opener on close" },
      { overlay: "Dialog", modal: "Yes", use: "A short task or decision", focus: "Kept inside; returns to the opener on close" },
      { overlay: "Command palette", modal: "Yes", use: "Finding commands and pages", focus: "Search field; returns to where it was" },
    ]}
  />
);

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Pick the lightest overlay that does the job: a tooltip before a popover, a popover before a dialog.",
    "Use a modal overlay (drawer, dialog, command palette) only when people must finish or cancel before going on.",
  ],
  avoidWhen: ["The content is essential to the task: put it on the page.", "The task is long or has several steps: give it its own page."],
  decision: DECISION,
  anatomy: [
    { component: "Tooltip", role: "Describes the download button (aria-describedby)." },
    { component: "IconButton", role: "The icon-only trigger the tooltip describes; its name comes from its label." },
    { component: "Popover", story: "Open", role: "Non-modal dialog with the delivery estimate and a link." },
    { component: "DropdownMenu", story: "MoreActions", role: "Menu button with project actions." },
    { component: "Drawer", story: "Filters", role: "Modal side sheet with invoice filters and Reset / Show results." },
    { component: "Dialog", role: "Modal dialog with a rename form." },
    { component: "CommandPalette", role: "Modal search over commands, also opened with Ctrl+K or ⌘K." },
  ],
  behaviour: [
    "Every overlay closes with Escape. Non-modal overlays also close when people press outside them.",
    "Focus returns to the element that opened the overlay — unless that element is gone, then to the next logical place.",
    "Tooltips appear after a short delay on hover and immediately on focus, and stay while the pointer is over them.",
    "Overlays open inside the viewport: at 375 pixels they fit the screen width, and drawers become full-width sheets.",
    "Only one overlay at a time; opening a dialog from a menu closes the menu first.",
  ],
  accessibility: [
    'Triggers expose what they open: aria-haspopup="menu" or "dialog" and aria-expanded for non-modal overlays.',
    "Modal overlays use the native <dialog> with showModal(): the rest of the page is inert and focus stays inside.",
    "Tooltips hold plain text only and must not repeat the trigger’s accessible name; never put links or buttons in them.",
    "Popovers, drawers and dialogs are named by their titles; menus by their buttons.",
  ],
  dos: [
    "Name triggers after what they open: “Filters”, “Rename project”.",
    "Keep dialogs to one question or one short form, with the safe action easy to reach.",
    "Return focus to the trigger when an overlay closes.",
  ],
  donts: ["Don’t open an overlay on hover other than a tooltip.", "Don’t stack a dialog on top of another dialog.", "Don’t put essential information or interactive content in a tooltip."],
};

function OverlaysPattern() {
  return (
    <Pattern
      title="Overlays"
      summary="When to use a tooltip, popover, dropdown menu, drawer, dialog or command palette — each shown live — and how each one handles focus as it opens and closes."
      guide={GUIDE}
    >
      <PatternExample description="Open each overlay with the mouse or keyboard and close it with Escape: focus goes back to the button that opened it. The command palette also opens with Ctrl+K or ⌘K.">
        <OverlayGallery />
      </PatternExample>
    </Pattern>
  );
}

export const Overlays: StoryObj = {
  name: "Overlays",
  render: () => <OverlaysPattern />,
};
