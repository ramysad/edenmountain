import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { Button, Calendar, Card, Checkbox, DataTable, Dialog, Input, Select, Tabs } from "@uxms/components-react";
import { SALES_COLUMNS, SALES_ROWS } from "../../DataTable.stories.js";
import { Specimen } from "../../support.js";

const meta = { title: "Studio/Archive/Patterns/Product patterns", parameters: { controls: { disable: true } } } satisfies Meta;
export default meta;

function FormPattern() {
  const [submitted, setSubmitted] = useState(false);
  return (
    <Specimen title="Booking form" note="Composed only from registered components; every field has a visible label, linked help and announced errors.">
      <form
        style={{ display: "grid", gap: "1rem", maxInlineSize: "34rem" }}
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <Input label="Full name" autoComplete="name" />
        <Input label="Email address" inputType="email" description="We send the confirmation here." />
        <Select label="Studio location" placeholder="Choose a location" options={[{ value: "beirut", label: "Beirut" }, { value: "dubai", label: "Dubai" }, { value: "paris", label: "Paris" }]} />
        <Calendar label="Session date" today="2026-10-28" min="2026-10-28" max="2026-12-31" />
        <Checkbox label="I accept the cancellation policy" status={submitted ? "error" : "default"} message="Accept the policy to book." />
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <Button type="submit" label="Book session" />
          <Button appearance="ghost" type="reset" label="Clear" onClick={() => setSubmitted(false)} />
        </div>
      </form>
    </Specimen>
  );
}

function DashboardPattern() {
  const [open, setOpen] = useState(false);
  const stats = [
    ["Revenue", "$1.1M", "+12% vs Q2"],
    ["Active teams", "348", "+41 this month"],
    ["Published themes", "27", "3 awaiting approval"],
  ] as const;
  return (
    <Specimen title="Analytics dashboard" note="A page template: analytics cards, adaptive tabs, a sortable table and a confirmation dialog, all themed by the same tokens.">
      <div style={{ display: "grid", gap: "1.5rem" }}>
        <div className="specimen__grid">
          {stats.map(([label, value, delta]) => (
            <Card key={label} recipe="card.analytics" eyebrow={label} title={value}>{delta}</Card>
          ))}
        </div>
        <Tabs
          label="Reporting period"
          items={[
            { id: "q3", label: "Q3 2026", content: <DataTable caption="Revenue by product, Q3" columns={SALES_COLUMNS} rows={SALES_ROWS} striped defaultSort={{ key: "revenue", direction: "descending" }} /> },
            { id: "q2", label: "Q2 2026", content: <DataTable caption="Revenue by product, Q2" columns={SALES_COLUMNS} rows={SALES_ROWS.slice(0, 3)} striped /> },
            { id: "ytd", label: "Year to date", content: <p>Year-to-date figures are being reconciled.</p> },
          ]}
        />
        <div>
          <Button label="Export report" iconStart="action.download" onClick={() => setOpen(true)} />
          <Dialog
            open={open}
            onClose={() => setOpen(false)}
            title="Export report?"
            description="A CSV with every row in the current view will download."
            actions={
              <>
                <Button appearance="outline" label="Cancel" onClick={() => setOpen(false)} />
                <Button label="Export" onClick={() => setOpen(false)} />
              </>
            }
          />
        </div>
      </div>
    </Specimen>
  );
}

export const Form: StoryObj = { render: () => <FormPattern /> };
export const Dashboard: StoryObj = { render: () => <DashboardPattern /> };
